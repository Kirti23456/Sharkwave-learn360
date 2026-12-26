
const mongoose = require("mongoose");
const TeacherManual = require("../models/TeacherManual");
const Book = require("../models/Book");
const Chapter = require("../models/Chapter");
const Class = require("../models/Class");
const User = require("../models/User");
const School = require("../models/School");
const path = require("path");
const fs = require("fs");

const serverRoot = path.resolve(__dirname, "..");

const privateManualDir = path.join(
  serverRoot,
  "private_uploads",
  "manuals"
);

// ==========================================
// HELPERS
// ==========================================

const normalizeRole = (role) =>
  String(role || "").trim().toLowerCase();

const normalizeId = (value) => {
  if (!value) return null;
  return value._id ? value._id : value;
};

const parseSchoolIds = (value) => {
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return value
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
    }
  }

  return [];
};

// Resolve books a teacher is allowed to access.
// Both school and assigned class are checked.
const getTeacherAccessibleBookIds = async (teacherUser) => {
  const teacher = await User.findOne({
    _id: teacherUser._id,
    schoolId: teacherUser.schoolId,
    role: "teacher",
    isActive: true,
  }).select("assignedClasses schoolId");

  if (!teacher) {
    return {
      valid: false,
      message: "Teacher account is not active.",
      bookIds: [],
    };
  }

  const assignedClassIds = (teacher.assignedClasses || [])
    .map(normalizeId)
    .filter(Boolean);

  if (!assignedClassIds.length) {
    return {
      valid: true,
      bookIds: [],
    };
  }

  const classes = await Class.find({
    _id: { $in: assignedClassIds },
    schoolId: teacher.schoolId,
  }).select("_id grade");

  const grades = [
    ...new Set(
      classes
        .map((item) => Number(item.grade))
        .filter(
          (grade) =>
            Number.isInteger(grade) &&
            grade >= 1 &&
            grade <= 12
        )
    ),
  ];

  if (!grades.length) {
    return {
      valid: true,
      bookIds: [],
    };
  }

  const books = await Book.find({
    isActive: true,
    schoolIds: teacher.schoolId,
    grade: { $in: grades },
  }).select("_id");

  return {
    valid: true,
    bookIds: books.map((book) => book._id),
  };
};

const getManualFilePath = (savedPath) => {
  if (!savedPath) return null;

  const normalizedPath = String(savedPath).replace(/\\/g, "/");
  const fileName = path.posix.basename(normalizedPath);

  const candidates = [
    path.resolve(serverRoot, normalizedPath),
    path.join(privateManualDir, fileName),
  ];

  for (const candidate of candidates) {
    const relative = path.relative(serverRoot, candidate);

    if (
      relative.startsWith("..") ||
      path.isAbsolute(relative)
    ) {
      continue;
    }

    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch (error) {
      console.error("Manual path check error:", error.message);
    }
  }

  return null;
};

const saveUploadedPath = (file) => {
  if (!file) return null;

  return path
    .relative(serverRoot, file.path)
    .replace(/\\/g, "/");
};

const removeUploadedFile = (file) => {
  if (file?.path) {
    fs.unlink(file.path, () => {});
  }
};

const validateSchools = async (schoolIds, book) => {
  if (!schoolIds.length) {
    return {
      valid: false,
      message: "Please select at least one school.",
    };
  }

  const uniqueIds = [...new Set(schoolIds.map(String))];

  if (uniqueIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return {
      valid: false,
      message: "Invalid school selection.",
    };
  }

  const schools = await School.find({
    _id: { $in: uniqueIds },
    status: "active",
  }).select("_id");

  if (schools.length !== uniqueIds.length) {
    return {
      valid: false,
      message: "One or more selected schools are inactive or invalid.",
    };
  }

  const bookSchoolIds = (book.schoolIds || []).map((id) =>
    String(normalizeId(id))
  );

  const notAssignedToBook = uniqueIds.some(
    (id) => !bookSchoolIds.includes(id)
  );

  if (notAssignedToBook) {
    return {
      valid: false,
      message:
        "Manual can only be assigned to schools that have access to this book.",
    };
  }

  return {
    valid: true,
    schoolIds: schools.map((school) => school._id),
  };
};

// ==========================================
// CREATE MANUAL
// ==========================================

const createTeacherManual = async (req, res) => {
  try {
    const { bookId, chapterId, title, description } = req.body;

    if (!bookId || !title || !req.file) {
      removeUploadedFile(req.file);

      return res.status(400).json({
        success: false,
        message: "Book, title and manual PDF are required.",
      });
    }

    const book = await Book.findOne({
      _id: bookId,
      isActive: true,
    });

    if (!book) {
      removeUploadedFile(req.file);

      return res.status(404).json({
        success: false,
        message: "Book not found or inactive.",
      });
    }

    const schoolValidation = await validateSchools(
      parseSchoolIds(req.body.schoolIds),
      book
    );

    if (!schoolValidation.valid) {
      removeUploadedFile(req.file);

      return res.status(400).json({
        success: false,
        message: schoolValidation.message,
      });
    }

    if (chapterId) {
      const chapter = await Chapter.findOne({
        _id: chapterId,
        bookId,
        isActive: true,
      });

      if (!chapter) {
        removeUploadedFile(req.file);

        return res.status(400).json({
          success: false,
          message: "Invalid chapter for this book.",
        });
      }
    }

    const manual = await TeacherManual.create({
      bookId,
      chapterId: chapterId || null,
      schoolIds: schoolValidation.schoolIds,
      title,
      description: description || "",
      manualPdfUrl: saveUploadedPath(req.file),
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Teacher manual uploaded successfully.",
      manual,
    });
  } catch (error) {
    removeUploadedFile(req.file);
    console.error("Create teacher manual error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// GET MANUALS
// ==========================================

const getTeacherManuals = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");

    const role = normalizeRole(req.user.role);

    // Parents and students cannot access teacher manuals.
    if (role !== "super_admin" && role !== "teacher") {
      return res.status(403).json({
        success: false,
        message: "You do not have access to teacher manuals.",
      });
    }

    const filter = {
      isActive: true,
    };

    if (req.query.bookId) {
      filter.bookId = req.query.bookId;
    }

    if (req.query.chapterId) {
      filter.chapterId = req.query.chapterId;
    }

    if (role === "teacher") {
      if (!req.user.schoolId) {
        return res.status(400).json({
          success: false,
          message: "School information is missing.",
        });
      }

      const access = await getTeacherAccessibleBookIds(req.user);

      if (!access.valid) {
        return res.status(403).json({
          success: false,
          message: access.message,
        });
      }

      if (!access.bookIds.length) {
        return res.json({
          success: true,
          manuals: [],
        });
      }

      filter.schoolIds = req.user.schoolId;
      filter.bookId = {
        $in: access.bookIds,
      };
    }

    const manuals = await TeacherManual.find(filter)
      .populate("bookId", "title grade subject")
      .populate("chapterId", "chapterNumber title")
      .populate("schoolIds", "name code")
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      manuals,
    });
  } catch (error) {
    console.error("Get teacher manuals error:", error);

    return res.status(500).json({
      success: false,
      message: "Teacher manuals could not be loaded.",
    });
  }
};

// ==========================================
// DOWNLOAD / OPEN MANUAL
// ==========================================

const downloadTeacherManual = async (req, res) => {
  try {
    const role = normalizeRole(req.user.role);

    if (role !== "super_admin" && role !== "teacher") {
      return res.status(403).json({
        success: false,
        message: "You do not have access to teacher manuals.",
      });
    }

    const filter = {
      _id: req.params.id,
      isActive: true,
    };

    if (role === "teacher") {
      if (!req.user.schoolId) {
        return res.status(403).json({
          success: false,
          message: "School information is missing.",
        });
      }

      const access = await getTeacherAccessibleBookIds(req.user);

      if (!access.valid) {
        return res.status(403).json({
          success: false,
          message: access.message,
        });
      }

      if (!access.bookIds.length) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this manual.",
        });
      }

      filter.schoolIds = req.user.schoolId;
      filter.bookId = {
        $in: access.bookIds,
      };
    }

    const manual = await TeacherManual.findOne(filter);

    if (!manual) {
      return res.status(404).json({
        success: false,
        message: "Manual not found or you do not have access.",
      });
    }

    const filePath = getManualFilePath(manual.manualPdfUrl);

    if (!filePath) {
      return res.status(404).json({
        success: false,
        message: "Manual PDF file not found.",
      });
    }

    const stats = fs.statSync(filePath);

    const safeTitle = (manual.title || "Teacher-Manual")
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
      .trim();

    const filename = `${safeTitle || "Teacher-Manual"}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );
    res.setHeader("Content-Length", stats.size);
    res.setHeader("Cache-Control", "no-store");

    const stream = fs.createReadStream(filePath);

    stream.on("error", (error) => {
      console.error("Manual stream error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message: "Unable to read manual PDF.",
        });
      } else {
        res.destroy(error);
      }
    });

    stream.pipe(res);
  } catch (error) {
    console.error("Download manual error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
};

// ==========================================
// UPDATE MANUAL
// ==========================================

const updateTeacherManual = async (req, res) => {
  try {
    const manual = await TeacherManual.findById(req.params.id);

    if (!manual || !manual.isActive) {
      removeUploadedFile(req.file);

      return res.status(404).json({
        success: false,
        message: "Manual not found.",
      });
    }

    const { title, description, bookId, chapterId } = req.body;

    const finalBookId = bookId || manual.bookId;

    const book = await Book.findOne({
      _id: finalBookId,
      isActive: true,
    });

    if (!book) {
      removeUploadedFile(req.file);

      return res.status(404).json({
        success: false,
        message: "Book not found or inactive.",
      });
    }

    if (req.body.schoolIds !== undefined) {
      const schoolValidation = await validateSchools(
        parseSchoolIds(req.body.schoolIds),
        book
      );

      if (!schoolValidation.valid) {
        removeUploadedFile(req.file);

        return res.status(400).json({
          success: false,
          message: schoolValidation.message,
        });
      }

      manual.schoolIds = schoolValidation.schoolIds;
    } else if (bookId) {
      const oldSchoolIds = (manual.schoolIds || []).map(String);
      const newBookSchoolIds = (book.schoolIds || []).map(String);

      if (oldSchoolIds.some((id) => !newBookSchoolIds.includes(id))) {
        removeUploadedFile(req.file);

        return res.status(400).json({
          success: false,
          message:
            "Updated book does not provide access to all assigned manual schools. Update school selection too.",
        });
      }
    }

    if (chapterId !== undefined) {
      if (chapterId) {
        const chapter = await Chapter.findOne({
          _id: chapterId,
          bookId: finalBookId,
          isActive: true,
        });

        if (!chapter) {
          removeUploadedFile(req.file);

          return res.status(400).json({
            success: false,
            message: "Invalid chapter for this book.",
          });
        }

        manual.chapterId = chapterId;
      } else {
        manual.chapterId = null;
      }
    }

    manual.bookId = finalBookId;

    if (title !== undefined) manual.title = title;
    if (description !== undefined) manual.description = description;

    if (req.file) {
      const oldPath = getManualFilePath(manual.manualPdfUrl);

      manual.manualPdfUrl = saveUploadedPath(req.file);

      if (oldPath && fs.existsSync(oldPath)) {
        fs.unlink(oldPath, (error) => {
          if (error) console.error("Old manual cleanup error:", error);
        });
      }
    }

    await manual.save();

    return res.json({
      success: true,
      message: "Teacher manual updated successfully.",
      manual,
    });
  } catch (error) {
    removeUploadedFile(req.file);
    console.error("Update manual error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// DEACTIVATE MANUAL
// ==========================================

const deactivateTeacherManual = async (req, res) => {
  try {
    const manual = await TeacherManual.findById(req.params.id);

    if (!manual) {
      return res.status(404).json({
        success: false,
        message: "Manual not found.",
      });
    }

    const filePath = getManualFilePath(manual.manualPdfUrl);

    manual.isActive = false;
    await manual.save();

    if (filePath) {
      fs.unlink(filePath, (error) => {
        if (error) console.error("Manual file cleanup error:", error);
      });
    }

    return res.json({
      success: true,
      message: "Teacher manual deleted successfully.",
    });
  } catch (error) {
    console.error("Delete manual error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createTeacherManual,
  getTeacherManuals,
  downloadTeacherManual,
  updateTeacherManual,
  deactivateTeacherManual,
};
