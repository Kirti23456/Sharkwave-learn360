
const Chapter = require("../models/Chapter");
const Book = require("../models/Book");
const User = require("../models/User");
const Class = require("../models/Class");
const path = require("path");
const fs = require("fs");

// Convert ObjectId or populated document into ID string
const getId = (value) => {
  if (!value) return "";
  return String(value._id || value);
};

// Find grades accessible to the user
const getAccessibleGrades = async (user) => {
  const schoolId = getId(user.schoolId);

  if (!schoolId) return [];

  let classIds = [];

  if (user.role === "student") {
    if (user.classId) classIds = [getId(user.classId)];
  }

  if (user.role === "teacher") {
    classIds = (user.assignedClasses || []).map(getId);
  }

  if (user.role === "parent") {
    const children = await User.find({
      _id: { $in: user.linkedStudents || [] },
      schoolId,
      role: "student",
      isActive: true,
    }).select("classId");

    classIds = children
      .map((child) => getId(child.classId))
      .filter(Boolean);
  }

  if (user.role === "school_admin" || user.role === "principal") {
    const classes = await Class.find({ schoolId }).select("_id");
    classIds = classes.map((item) => getId(item._id));
  }

  if (!classIds.length) return [];

  const classes = await Class.find({
    _id: { $in: classIds },
    schoolId,
  }).select("grade");

  return [
    ...new Set(
      classes
        .map((item) => Number(item.grade))
        .filter((grade) => Number.isFinite(grade))
    ),
  ];
};

// Verify that the user can access a book
const canAccessBook = async (user, book) => {
  if (!book || !book.isActive) return false;

  if (user.role === "super_admin") return true;

  if (!user.schoolId) return false;

  const schoolId = getId(user.schoolId);
  const assignedSchools = (book.schoolIds || []).map(getId);

  if (!assignedSchools.includes(schoolId)) return false;

  if (
    user.role === "school_admin" ||
    user.role === "principal"
  ) {
    return true;
  }

  if (!["teacher", "student", "parent"].includes(user.role)) {
    return false;
  }

  const grades = await getAccessibleGrades(user);

  return grades.includes(Number(book.grade));
};

// CREATE CHAPTER - Super Admin only
const createChapter = async (req, res) => {
  try {
    const {
      bookId,
      chapterNumber,
      title,
      description,
    } = req.body;

    if (!bookId || !chapterNumber || !title?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Book, chapter number and title are required.",
      });
    }

    const book = await Book.findById(bookId);

    if (!book || !book.isActive) {
      return res.status(404).json({
        success: false,
        message: "Active book not found.",
      });
    }

    const readingPdf = req.files?.readingPdf?.[0];
    const animatedVideo = req.files?.animatedVideo?.[0];
    const questionBankPdf = req.files?.questionBankPdf?.[0];
    const answerKeyPdf = req.files?.answerKeyPdf?.[0];

    const chapter = await Chapter.create({
      bookId: book._id,
      chapterNumber: Number(chapterNumber),
      title: title.trim(),
      description: description || "",

      readingPdfUrl: readingPdf
        ? `/uploads/chapters/${readingPdf.filename}`
        : "",

      animatedVideoUrl: animatedVideo
        ? `/uploads/chapters/${animatedVideo.filename}`
        : "",

      questionBankFileName: questionBankPdf
        ? questionBankPdf.filename
        : "",

      answerKeyFileName: answerKeyPdf
        ? answerKeyPdf.filename
        : "",
    });

    return res.status(201).json({
      success: true,
      message: "Chapter and resources uploaded successfully.",
      chapter,
    });
  } catch (error) {
    console.error("CREATE CHAPTER ERROR:", error);

    return res.status(500).json({
      success: false,
      message:
        error.code === 11000
          ? "This chapter number already exists in the book."
          : error.message,
    });
  }
};

// GET CHAPTERS OF AN ACCESSIBLE BOOK
const getChapters = async (req, res) => {
  try {
    const book = await Book.findById(req.params.bookId);

    const allowed = await canAccessBook(req.user, book);

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You cannot access this book or its chapters.",
      });
    }

    const chapters = await Chapter.find({
      bookId: book._id,
      isActive: true,
    })
      .select("+questionBankFileName +answerKeyFileName")
      .sort({ chapterNumber: 1 });

    const safeChapters = chapters.map((chapter) => {
      const item = chapter.toObject();

      item.hasQuestionBank = Boolean(item.questionBankFileName);
      item.hasAnswerKey = Boolean(item.answerKeyFileName);

      delete item.questionBankFileName;
      delete item.answerKeyFileName;

      return item;
    });

    return res.json({
      success: true,
      book: {
        _id: book._id,
        title: book.title,
        grade: book.grade,
        subject: book.subject,
      },
      chapters: safeChapters,
    });
  } catch (error) {
    console.error("GET CHAPTERS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// UPDATE CHAPTER - Super Admin only
const updateChapter = async (req, res) => {
  try {
    const chapter = await Chapter.findById(req.params.id);

    if (!chapter) {
      return res.status(404).json({
        success: false,
        message: "Chapter not found.",
      });
    }

    const {
      chapterNumber,
      title,
      description,
    } = req.body;

    if (chapterNumber !== undefined && chapterNumber !== "") {
      const number = Number(chapterNumber);

      if (!Number.isFinite(number) || number < 1) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid chapter number.",
        });
      }

      chapter.chapterNumber = number;
    }

    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Chapter title cannot be empty.",
        });
      }

      chapter.title = title.trim();
    }

    if (description !== undefined) {
      chapter.description = description;
    }

    const readingPdf = req.files?.readingPdf?.[0];
    const animatedVideo = req.files?.animatedVideo?.[0];
    const questionBankPdf = req.files?.questionBankPdf?.[0];
    const answerKeyPdf = req.files?.answerKeyPdf?.[0];

    if (readingPdf) {
      chapter.readingPdfUrl =
        `/uploads/chapters/${readingPdf.filename}`;
    }

    if (animatedVideo) {
      chapter.animatedVideoUrl =
        `/uploads/chapters/${animatedVideo.filename}`;
    }

    if (questionBankPdf) {
      chapter.questionBankFileName = questionBankPdf.filename;
    }

    if (answerKeyPdf) {
      chapter.answerKeyFileName = answerKeyPdf.filename;
    }

    await chapter.save();

    return res.json({
      success: true,
      message: "Chapter and resources updated successfully.",
      chapter,
    });
  } catch (error) {
    console.error("UPDATE CHAPTER ERROR:", error);

    return res.status(500).json({
      success: false,
      message:
        error.code === 11000
          ? "This chapter number already exists in the book."
          : error.message,
    });
  }
};

// DEACTIVATE CHAPTER - Super Admin only
const deactivateChapter = async (req, res) => {
  try {
    const chapter = await Chapter.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!chapter) {
      return res.status(404).json({
        success: false,
        message: "Chapter not found.",
      });
    }

    return res.json({
      success: true,
      message: "Chapter deactivated successfully.",
    });
  } catch (error) {
    console.error("DEACTIVATE CHAPTER ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// COMMON PRIVATE PDF DOWNLOAD HANDLER
const downloadPrivatePdf = async (req, res, fileType) => {
  try {
    if (!req.user || !["super_admin", "teacher"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to download this PDF.",
      });
    }

    // IMPORTANT: Do not use an inclusion projection here.
    // It must retain isActive and bookId along with private filenames.
    const chapter = await Chapter.findById(req.params.id).select(
      "+questionBankFileName +answerKeyFileName"
    );

    if (!chapter || !chapter.isActive) {
      return res.status(404).json({
        success: false,
        message: "Chapter not found or inactive.",
      });
    }

    const book = await Book.findById(chapter.bookId);

    const allowed = await canAccessBook(req.user, book);

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You cannot access this chapter's resources.",
      });
    }

    const isQuestionBank = fileType === "questionBank";

    const filename = isQuestionBank
      ? chapter.questionBankFileName
      : chapter.answerKeyFileName;

    if (!filename) {
      return res.status(404).json({
        success: false,
        message: isQuestionBank
          ? "Question Bank PDF has not been uploaded."
          : "Answer Key PDF has not been uploaded.",
      });
    }

    const folder = isQuestionBank
      ? "question_banks"
      : "answer_keys";

    const filePath = path.resolve(
      __dirname,
      "..",
      "private_uploads",
      folder,
      path.basename(filename)
    );

    console.log("========== PRIVATE PDF DOWNLOAD ==========");
    console.log("Role:", req.user.role);
    console.log("Chapter:", chapter._id);
    console.log("File type:", fileType);
    console.log("Filename:", filename);
    console.log("File path:", filePath);
    console.log("File exists:", fs.existsSync(filePath));

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: "PDF file not found on the server.",
      });
    }

    return res.download(
      filePath,
      isQuestionBank ? "Question-Bank.pdf" : "Answer-Key.pdf",
      (error) => {
        if (error) {
          console.error("PDF DOWNLOAD STREAM ERROR:", error);

          if (!res.headersSent) {
            res.status(500).json({
              success: false,
              message: "PDF download failed.",
            });
          }
        }
      }
    );
  } catch (error) {
    console.error("PRIVATE PDF DOWNLOAD ERROR:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error.message || "Unable to download PDF.",
      });
    }
  }
};

// DOWNLOAD QUESTION BANK
const downloadQuestionBank = (req, res) =>
  downloadPrivatePdf(req, res, "questionBank");

// DOWNLOAD ANSWER KEY
const downloadAnswerKey = (req, res) =>
  downloadPrivatePdf(req, res, "answerKey");

module.exports = {
  createChapter,
  getChapters,
  updateChapter,
  deactivateChapter,
  downloadQuestionBank,
  downloadAnswerKey,
};
