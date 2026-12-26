
const mongoose = require("mongoose");

const Book = require("../models/Book");
const User = require("../models/User");
const Class = require("../models/Class");
const Section = require("../models/Section");
const School = require("../models/School");

// ==========================================
// HELPERS
// ==========================================

const normalizeRole = (role) =>
  String(role || "").trim().toLowerCase();

const normalizeId = (value) => {
  if (!value) return null;
  return value._id ? value._id : value;
};

const parseSchoolIds = (schoolIds) => {
  if (!schoolIds) return [];

  if (typeof schoolIds === "string") {
    try {
      const parsed = JSON.parse(schoolIds);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return schoolIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
    }
  }

  return Array.isArray(schoolIds) ? schoolIds : [schoolIds];
};

const validateSchools = async (schoolIds) => {
  const ids = parseSchoolIds(schoolIds);

  if (!ids.length) {
    return {
      valid: false,
      message: "Please assign this book to at least one school",
    };
  }

  const uniqueIds = [
    ...new Set(
      ids.map((id) => String(normalizeId(id))).filter(Boolean)
    ),
  ];

  if (uniqueIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return {
      valid: false,
      message: "One or more selected school IDs are invalid",
    };
  }

  const schools = await School.find({
    _id: { $in: uniqueIds },
    status: "active",
  }).select("_id");

  if (schools.length !== uniqueIds.length) {
    return {
      valid: false,
      message: "One or more selected schools are inactive or not found",
    };
  }

  return {
    valid: true,
    schoolIds: schools.map((school) => school._id),
  };
};

const getPopulatedBooks = async (filter) => {
  return await Book.find(filter)
    .populate("schoolIds", "name code")
    .sort({
      grade: 1,
      subject: 1,
      title: 1,
    });
};

// ==========================================
// CREATE BOOK
// ==========================================

const createBook = async (req, res) => {
  try {
    const {
      title,
      series,
      grade,
      subject,
      edition,
      description,
    } = req.body;

    if (!title || !grade || !subject) {
      return res.status(400).json({
        success: false,
        message: "Title, grade and subject are required",
      });
    }

    const numericGrade = Number(grade);

    if (
      !Number.isInteger(numericGrade) ||
      numericGrade < 1 ||
      numericGrade > 12
    ) {
      return res.status(400).json({
        success: false,
        message: "Grade must be between 1 and 12",
      });
    }

    const validation = await validateSchools(req.body.schoolIds);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const coverImage = req.files?.coverImage?.[0];
    const bookPdf = req.files?.bookPdf?.[0];

    const book = await Book.create({
      title: title.trim(),
      series: series || "",
      grade: numericGrade,
      subject: subject.trim(),
      edition: edition || "",
      description: description || "",

      coverImageUrl: coverImage
        ? `/uploads/books/${coverImage.filename}`
        : "",

      bookPdfUrl: bookPdf
        ? `/uploads/books/${bookPdf.filename}`
        : "",

      schoolIds: validation.schoolIds,
      createdBy: req.user._id,
    });

    const populatedBook = await Book.findById(book._id)
      .populate("schoolIds", "name code");

    return res.status(201).json({
      success: true,
      message: "Book uploaded successfully",
      book: populatedBook,
    });
  } catch (error) {
    console.error("BOOK UPLOAD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Book upload failed",
    });
  }
};

// ==========================================
// GET BOOKS
// ==========================================

const getBooks = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");

    const user = req.user;
    const role = normalizeRole(user.role);
    const schoolId = user.schoolId;

    console.log("========== BOOK ACCESS DEBUG ==========");
    console.log("Role:", role);
    console.log("User:", user._id);
    console.log("School:", schoolId);

    // PARENT: No Digital Resources access.
    // Check before any school or resource query.
    if (role === "parent") {
      return res.status(403).json({
        success: false,
        message: "Parents cannot access Digital Resources.",
      });
    }

    // SUPER ADMIN
    if (role === "super_admin") {
      const books = await getPopulatedBooks({
        isActive: true,
      });

      return res.json({
        success: true,
        books,
      });
    }

    // Validate school for all school-level users.
    const school = await School.findOne({
      _id: schoolId,
      status: "active",
    });

    if (!school) {
      return res.status(403).json({
        success: false,
        message: "Your school is not active.",
      });
    }

    // SCHOOL ADMIN / PRINCIPAL
    if (role === "school_admin" || role === "principal") {
      const books = await getPopulatedBooks({
        isActive: true,
        schoolIds: schoolId,
      });

      return res.json({
        success: true,
        books,
      });
    }

    // TEACHER: Only books for assigned classes.
    if (role === "teacher") {
      const teacher = await User.findOne({
        _id: user._id,
        schoolId,
        role: "teacher",
        isActive: true,
      }).select("assignedClasses schoolId");

      if (!teacher) {
        return res.status(403).json({
          success: false,
          message: "Teacher account is not active.",
        });
      }

      const assignedClassIds = (teacher.assignedClasses || [])
        .map(normalizeId)
        .filter(Boolean);

      if (!assignedClassIds.length) {
        return res.json({
          success: true,
          books: [],
        });
      }

      const classes = await Class.find({
        _id: { $in: assignedClassIds },
        schoolId,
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

      console.log("TEACHER ASSIGNED CLASS IDS:", assignedClassIds);
      console.log("TEACHER ASSIGNED GRADES:", grades);

      if (!grades.length) {
        return res.json({
          success: true,
          books: [],
        });
      }

      const books = await getPopulatedBooks({
        isActive: true,
        schoolIds: schoolId,
        grade: { $in: grades },
      });

      console.log("TEACHER BOOK COUNT:", books.length);

      return res.json({
        success: true,
        books,
      });
    }

    // STUDENT: Only their own class grade.
    if (role === "student") {
      const student = await User.findOne({
        _id: user._id,
        schoolId,
        role: "student",
        isActive: true,
      }).select("classId sectionId schoolId");

      if (!student) {
        return res.status(403).json({
          success: false,
          message: "Student account is not active.",
        });
      }

      let classId = student.classId;

      if (!classId && student.sectionId) {
        const section = await Section.findOne({
          _id: student.sectionId,
          schoolId,
        }).select("classId");

        classId = section?.classId;
      }

      if (!classId) {
        return res.json({
          success: true,
          books: [],
        });
      }

      const studentClass = await Class.findOne({
        _id: classId,
        schoolId,
      }).select("grade");

      if (!studentClass) {
        return res.json({
          success: true,
          books: [],
        });
      }

      const grade = Number(studentClass.grade);

      if (!Number.isInteger(grade)) {
        return res.json({
          success: true,
          books: [],
        });
      }

      const books = await getPopulatedBooks({
        isActive: true,
        schoolIds: schoolId,
        grade,
      });

      return res.json({
        success: true,
        books,
      });
    }

    return res.json({
      success: true,
      books: [],
    });
  } catch (error) {
    console.error("Get books error:", error);

    return res.status(500).json({
      success: false,
      message: "Books could not be loaded.",
    });
  }
};

// ==========================================
// UPDATE BOOK
// ==========================================

const updateBook = async (req, res) => {
  try {
    const updates = { ...req.body };

    if (updates.schoolIds !== undefined) {
      const validation = await validateSchools(updates.schoolIds);

      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: validation.message,
        });
      }

      updates.schoolIds = validation.schoolIds;
    }

    if (updates.grade !== undefined) {
      updates.grade = Number(updates.grade);

      if (
        !Number.isInteger(updates.grade) ||
        updates.grade < 1 ||
        updates.grade > 12
      ) {
        return res.status(400).json({
          success: false,
          message: "Grade must be between 1 and 12",
        });
      }
    }

    if (req.files?.coverImage?.[0]) {
      updates.coverImageUrl =
        `/uploads/books/${req.files.coverImage[0].filename}`;
    }

    if (req.files?.bookPdf?.[0]) {
      updates.bookPdfUrl =
        `/uploads/books/${req.files.bookPdf[0].filename}`;
    }

    delete updates._id;
    delete updates.createdBy;
    delete updates.__v;
    delete updates.isActive;

    const book = await Book.findByIdAndUpdate(
      req.params.id,
      updates,
      {
        new: true,
        runValidators: true,
      }
    ).populate("schoolIds", "name code");

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found",
      });
    }

    return res.json({
      success: true,
      message: "Book updated successfully",
      book,
    });
  } catch (error) {
    console.error("UPDATE BOOK ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Book update failed",
    });
  }
};

// ==========================================
// DEACTIVATE BOOK
// ==========================================

const deactivateBook = async (req, res) => {
  try {
    const book = await Book.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found",
      });
    }

    return res.json({
      success: true,
      message: "Book deactivated successfully",
    });
  } catch (error) {
    console.error("DEACTIVATE BOOK ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Book could not be removed",
    });
  }
};

module.exports = {
  createBook,
  getBooks,
  updateBook,
  deactivateBook,
};
