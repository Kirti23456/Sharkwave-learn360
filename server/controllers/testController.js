
const mongoose = require("mongoose");

const Test = require("../models/Test");
const TestAttempt = require("../models/TestAttempt");
const Question = require("../models/Question");
const Book = require("../models/Book");
const Chapter = require("../models/Chapter");
const Class = require("../models/Class");
const Section = require("../models/Section");
const User = require("../models/User");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// ==========================================
// TEACHER ACCESS
// ==========================================

const getTeacherAccess = async (teacher, classId, subject) => {
  try {
    const assignedClasses = (teacher.assignedClasses || []).map(
      (item) => String(item?._id || item)
    );

    if (!assignedClasses.includes(String(classId))) {
      console.log("Teacher class access denied:", {
        teacherId: String(teacher._id),
        requestedClass: String(classId),
        assignedClasses,
      });

      return false;
    }

    const assignedSubjects = (teacher.assignedSubjects || []).map(
      (item) => String(item?._id || item)
    );

    if (!assignedSubjects.length) {
      console.log("Teacher has no assigned subjects:", String(teacher._id));
      return false;
    }

    const Subject = mongoose.model("Subject");

    const subjectDocs = await Subject.find({
      _id: { $in: assignedSubjects },
      schoolId: teacher.schoolId,
    }).select("name");

    const normalize = (value) =>
      String(value || "").trim().toLowerCase().replace(/\s+/g, " ");

    const requestedSubject = normalize(subject);

    const hasSubjectAccess = subjectDocs.some(
      (item) => normalize(item.name) === requestedSubject
    );

    if (!hasSubjectAccess) {
      console.log("Teacher subject access denied:", {
        teacherId: String(teacher._id),
        requestedSubject,
        assignedSubjects: subjectDocs.map((item) => item.name),
      });

      return false;
    }

    return true;
  } catch (error) {
    console.error("Teacher access validation error:", error);
    return false;
  }
};

// ==========================================
// ANSWER KEY TEST ACCESS
// ==========================================

const getAnswerKeyTest = async (req, testId) => {
  if (!isValidId(testId)) return null;

  return Test.findOne({
    _id: testId,
    ...(req.user.role === "super_admin"
      ? {}
      : {
          schoolId: req.user.schoolId,
          ...(req.user.role === "teacher"
            ? { createdBy: req.user._id }
            : {}),
        }),
  }).populate("classId", "name grade");
};

// ==========================================
// GET TEST SETUP
// ==========================================

exports.getTestSetup = async (req, res) => {
  try {
    const user = req.user;

    if (!["teacher", "super_admin"].includes(user.role)) {
      return res.status(403).json({ message: "Access denied." });
    }

    const classFilter = {};

    if (user.role === "teacher") {
      classFilter._id = { $in: user.assignedClasses || [] };
    }

    if (user.role !== "super_admin") {
      classFilter.schoolId = user.schoolId;
    }

    const classes = await Class.find(classFilter).sort({ grade: 1 });

    const bookFilter = { isActive: true };

    if (user.role !== "super_admin") {
      bookFilter.schoolIds = user.schoolId;
    }

    const books = await Book.find(bookFilter).sort({
      grade: 1,
      subject: 1,
      title: 1,
    });

    return res.json({ classes, books });
  } catch (error) {
    console.error("Test setup error:", error);
    return res.status(500).json({ message: "Failed to load test setup." });
  }
};

// ==========================================
// GET TEST SECTIONS
// ==========================================

exports.getTestSections = async (req, res) => {
  try {
    const { classId } = req.params;

    if (!isValidId(classId)) {
      return res.status(400).json({ message: "Invalid class ID." });
    }

    const classDoc = await Class.findOne({
      _id: classId,
      ...(req.user.role !== "super_admin"
        ? { schoolId: req.user.schoolId }
        : {}),
    });

    if (!classDoc) {
      return res.status(404).json({ message: "Class not found." });
    }

    if (
      req.user.role === "teacher" &&
      !(req.user.assignedClasses || []).map(String).includes(String(classId))
    ) {
      return res.status(403).json({ message: "Class not assigned to you." });
    }

    const sections = await Section.find({
      classId,
      schoolId: classDoc.schoolId,
    }).sort({ name: 1 });

    return res.json({ sections });
  } catch (error) {
    console.error("Test sections error:", error);
    return res.status(500).json({ message: "Failed to load sections." });
  }
};

// ==========================================
// GET APPROVED PAPER QUESTIONS
// ==========================================

exports.getPaperQuestions = async (req, res) => {
  try {
    const { bookId, chapterId, questionType } = req.query;

    if (!isValidId(bookId)) {
      return res.status(400).json({ message: "Valid bookId is required." });
    }

    const book = await Book.findOne({
      _id: bookId,
      isActive: true,
      ...(req.user.role !== "super_admin"
        ? { schoolIds: req.user.schoolId }
        : {}),
    });

    if (!book) {
      return res.status(404).json({ message: "Book not available." });
    }

    const filter = {
      bookId,
      verificationStatus: "approved",
      isActive: true,
    };

    if (chapterId) {
      if (!isValidId(chapterId)) {
        return res.status(400).json({ message: "Invalid chapter ID." });
      }

      filter.chapterId = chapterId;
    }

    if (questionType) filter.questionType = questionType;

    const questions = await Question.find(filter)
      .select("-correctAnswer -answerExplanation -__v")
      .populate("chapterId", "title chapterNumber")
      .sort({ chapterId: 1, questionNumber: 1 });

    return res.json({ total: questions.length, questions });
  } catch (error) {
    console.error("Paper questions error:", error);
    return res.status(500).json({ message: "Failed to load questions." });
  }
};

// ==========================================
// CREATE MANUAL QUESTION
// ==========================================

exports.createManualQuestion = async (req, res) => {
  try {
    const {
      bookId,
      chapterId,
      classId,
      questionText,
      questionType,
      options,
      correctAnswer,
      answerExplanation,
      marks,
      difficulty,
    } = req.body;

    const allowedTypes = [
      "mcq",
      "fill_blank",
      "true_false",
      "short_answer",
      "long_answer",
      "match",
      "other",
    ];

    const allowedDifficulties = [
      "easy",
      "medium",
      "hard",
      "unclassified",
    ];

    if (
      !isValidId(bookId) ||
      !isValidId(chapterId) ||
      !isValidId(classId) ||
      typeof questionText !== "string" ||
      !questionText.trim() ||
      !allowedTypes.includes(questionType)
    ) {
      return res.status(400).json({
        message: "Please provide valid class, book, chapter and question details.",
      });
    }

    const classDoc = await Class.findOne({
      _id: classId,
      ...(req.user.role !== "super_admin"
        ? { schoolId: req.user.schoolId }
        : {}),
    });

    if (!classDoc) {
      return res.status(404).json({ message: "Selected class was not found." });
    }

    const book = await Book.findOne({
      _id: bookId,
      isActive: true,
      grade: classDoc.grade,
      schoolIds: classDoc.schoolId,
    });

    if (!book) {
      return res.status(404).json({
        message: "Selected book is not allocated to this class or school.",
      });
    }

    if (req.user.role === "teacher") {
      const allowed = await getTeacherAccess(
        req.user,
        classId,
        book.subject
      );

      if (!allowed) {
        return res.status(403).json({
          message: "This class or subject is not assigned to you.",
        });
      }
    }

    const chapter = await Chapter.findOne({
      _id: chapterId,
      bookId,
    });

    if (!chapter) {
      return res.status(404).json({
        message: "Selected chapter does not belong to this book.",
      });
    }

    const questionMarks = Number(marks ?? 1);

    if (!Number.isFinite(questionMarks) || questionMarks <= 0) {
      return res.status(400).json({
        message: "Question marks must be greater than zero.",
      });
    }

    const questionOptions = Array.isArray(options)
      ? options
          .filter(
            (option) =>
              option &&
              String(option.label || "").trim() &&
              String(option.text || "").trim()
          )
          .map((option) => ({
            label: String(option.label).trim(),
            text: String(option.text).trim(),
          }))
      : [];

    const normalizedAnswer = String(correctAnswer || "").trim();

    if (questionType === "mcq") {
      if (questionOptions.length < 2) {
        return res.status(400).json({
          message: "MCQ must have at least two options.",
        });
      }

      const validAnswer = questionOptions.some(
        (option) =>
          option.label.toLowerCase() === normalizedAnswer.toLowerCase() ||
          option.text.toLowerCase() === normalizedAnswer.toLowerCase()
      );

      if (!validAnswer) {
        return res.status(400).json({
          message: "Please select a valid correct MCQ option.",
        });
      }
    }

    if (
      questionType === "true_false" &&
      !["true", "false"].includes(normalizedAnswer.toLowerCase())
    ) {
      return res.status(400).json({
        message: "True/False question needs a valid correct answer.",
      });
    }

    if (questionType === "match" && questionOptions.length < 2) {
      return res.status(400).json({
        message: "Add at least two matching pairs.",
      });
    }

    if (questionType === "fill_blank" && !normalizedAnswer) {
      return res.status(400).json({
        message: "Please provide the correct answer for fill in the blank.",
      });
    }

    const question = await Question.create({
      bookId,
      chapterId,
      questionText: questionText.trim(),
      questionType,
      options: questionOptions,
      correctAnswer: normalizedAnswer,
      answerExplanation: String(answerExplanation || "").trim(),
      marks: questionMarks,
      difficulty: allowedDifficulties.includes(difficulty)
        ? difficulty
        : "unclassified",
      source: {
        fileName: "",
        pageNumber: null,
        sourceQuestionNumber: "",
      },
      verificationStatus: "approved",
      isActive: true,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      message: "Your question has been created successfully.",
      question: {
        _id: question._id,
        bookId: question.bookId,
        chapterId: question.chapterId,
        questionText: question.questionText,
        questionType: question.questionType,
        options: question.options,
        marks: question.marks,
        difficulty: question.difficulty,
        verificationStatus: question.verificationStatus,
        createdBy: req.user._id,
      },
    });
  } catch (error) {
    console.error("Create manual question error:", error);

    return res.status(500).json({
      message: "Failed to create manual question.",
    });
  }
};

// ==========================================
// CREATE DRAFT PAPER
// ==========================================

exports.createTest = async (req, res) => {
  try {
    const {
      title,
      bookId,
      classId,
      sectionId,
      subject,
      examName,
      instructions,
      selectionMode,
      selectedQuestions,
      totalMarks,
      duration,
      testType,
      startDate,
      endDate,
      schoolName,
      schoolAddress,
      schoolLogoUrl,
    } = req.body;

    if (
      !title ||
      !isValidId(bookId) ||
      !isValidId(classId) ||
      !subject ||
      !["manual", "random"].includes(selectionMode) ||
      !Array.isArray(selectedQuestions) ||
      !selectedQuestions.length ||
      Number(totalMarks) <= 0 ||
      Number(duration) <= 0
    ) {
      return res.status(400).json({
        message: "Please provide valid paper details and questions.",
      });
    }

    const classDoc = await Class.findOne({
      _id: classId,
      ...(req.user.role !== "super_admin"
        ? { schoolId: req.user.schoolId }
        : {}),
    });

    if (!classDoc) {
      return res.status(404).json({ message: "Class not found." });
    }

    if (req.user.role === "teacher") {
      const allowed = await getTeacherAccess(req.user, classId, subject);

      if (!allowed) {
        return res.status(403).json({
          message: "This class or subject is not assigned to you.",
        });
      }
    }

    const schoolId = classDoc.schoolId;

    const escapedSubject = subject.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const book = await Book.findOne({
      _id: bookId,
      grade: classDoc.grade,
      subject: { $regex: `^${escapedSubject}$`, $options: "i" },
      schoolIds: schoolId,
      isActive: true,
    });

    if (!book) {
      return res.status(400).json({
        message: "Selected book is not allocated to this school, class or subject.",
      });
    }

    if (sectionId) {
      if (!isValidId(sectionId)) {
        return res.status(400).json({ message: "Invalid section ID." });
      }

      const section = await Section.findOne({
        _id: sectionId,
        classId,
        schoolId,
      });

      if (!section) {
        return res.status(400).json({ message: "Invalid class section." });
      }
    }

    const ids = selectedQuestions.map((item) => item.questionId);

    if (ids.some((id) => !isValidId(id))) {
      return res.status(400).json({ message: "Invalid question ID." });
    }

    if (new Set(ids.map(String)).size !== ids.length) {
      return res.status(400).json({
        message: "Duplicate questions are not allowed in one paper.",
      });
    }

    const approvedQuestions = await Question.find({
      _id: { $in: ids },
      bookId,
      verificationStatus: "approved",
      isActive: true,
    }).select("_id");

    if (approvedQuestions.length !== ids.length) {
      return res.status(400).json({
        message: "Some questions are unavailable or not approved.",
      });
    }

    const prepared = selectedQuestions.map((item, index) => {
      const questionMarks = Number(item.marks);

      if (!Number.isFinite(questionMarks) || questionMarks <= 0) {
        throw new Error(`Invalid marks for question ${index + 1}.`);
      }

      return {
        questionId: item.questionId,
        marks: questionMarks,
        order: index + 1,
      };
    });

    const calculatedTotal = prepared.reduce(
      (sum, item) => sum + item.marks,
      0
    );

    if (Math.abs(calculatedTotal - Number(totalMarks)) > 0.001) {
      return res.status(400).json({
        message: `Total marks mismatch. Selected questions add up to ${calculatedTotal}.`,
      });
    }

    const school = await mongoose.model("School").findById(schoolId);

    const test = await Test.create({
      title: title.trim(),
      bookId,
      schoolId,
      classId,
      sectionId: sectionId || null,
      grade: classDoc.grade,
      subject: book.subject,
      examName: examName || "",
      instructions: instructions || "",
      selectionMode,
      selectedQuestions: prepared,
      totalQuestions: prepared.length,
      totalMarks: calculatedTotal,
      duration: Number(duration),
      testType: testType || "both",
      status: "draft",
      startDate: startDate || null,
      endDate: endDate || null,

      schoolName: String(
        schoolName || school?.name || ""
      ).trim(),

      schoolAddress: String(
        schoolAddress || school?.address || ""
      ).trim(),

      schoolLogoUrl: String(
        schoolLogoUrl || school?.logo || ""
      ).trim(),

      createdBy: req.user._id,
    });

    return res.status(201).json({
      message: "Draft paper created successfully.",
      test,
    });
  } catch (error) {
    console.error("Create test error:", error);

    return res.status(400).json({
      message: error.message || "Failed to create test.",
    });
  }
};

// ==========================================
// GET TESTS
// ==========================================

// ==========================================
// GET TESTS
// ==========================================

exports.getTests = async (req, res) => {
  try {
    const user = req.user;
    const filter = {};

    // ======================================
    // SCHOOL-LEVEL ISOLATION
    // ======================================

    if (user.role !== "super_admin") {
      filter.schoolId = user.schoolId;
    }

    // ======================================
    // TEACHER: ONLY THEIR OWN TESTS
    // ======================================

    if (user.role === "teacher") {
      filter.createdBy = user._id;
    }

    // ======================================
    // STUDENT: LIVE TESTS + PUBLISHED
    // ANSWER KEY TESTS
    // ======================================

    if (user.role === "student") {
      if (!user.classId) {
        return res.json({
          total: 0,
          tests: [],
        });
      }

      filter.classId = user.classId;

      filter.testType = {
        $in: ["online", "both"],
      };

      const sectionFilter = user.sectionId
        ? [
            { sectionId: null },
            { sectionId: user.sectionId },
          ]
        : [{ sectionId: null }];

      filter.$and = [
        {
          $or: [
            { status: "live" },
            { answerSheetPublished: true },
          ],
        },
        {
          $or: sectionFilter,
        },
      ];
    }

    // ======================================
    // PARENT: ONLY LINKED CHILDREN'S
    // LIVE TESTS
    // ======================================

    if (user.role === "parent") {
      const children = await User.find({
        _id: {
          $in: user.linkedStudents || [],
        },
        ...(user.schoolId
          ? { schoolId: user.schoolId }
          : {}),
      }).select("_id classId sectionId");

      if (!children.length) {
        return res.json({
          total: 0,
          tests: [],
        });
      }

      const childFilters = children
        .filter((child) => child.classId)
        .flatMap((child) => {
          const conditions = [
            {
              classId: child.classId,
              sectionId: null,
            },
          ];

          if (child.sectionId) {
            conditions.push({
              classId: child.classId,
              sectionId: child.sectionId,
            });
          }

          return conditions;
        });

      if (!childFilters.length) {
        return res.json({
          total: 0,
          tests: [],
        });
      }

      filter.status = "live";
      filter.$or = childFilters;
    }

    // ======================================
    // FETCH TESTS
    // ======================================

    let tests = await Test.find(filter)
      .populate("bookId", "title series")
      .populate("classId", "name grade")
      .populate("sectionId", "name")
      .populate("createdBy", "name")
      .sort({ createdAt: -1 });

    // ======================================
    // STUDENT ATTEMPT STATUS
    // ======================================

    if (user.role === "student") {
      const testIds = tests.map((test) => test._id);

      const attempts = testIds.length
        ? await TestAttempt.find({
            testId: {
              $in: testIds,
            },
            studentId: user._id,
          }).select(
            "testId status submittedAt obtainedMarks totalMarks"
          )
        : [];

      const attemptMap = new Map(
        attempts.map((attempt) => [
          String(attempt.testId),
          attempt,
        ])
      );

      tests = tests
        .map((test) => {
          const attempt = attemptMap.get(
            String(test._id)
          );

          const hasSubmitted = [
            "submitted",
            "evaluated",
          ].includes(attempt?.status);

          const canDownloadAnswerKey =
            Boolean(test.answerSheetPublished) &&
            hasSubmitted;

          return {
            ...test.toObject(),

            // Student's own attempt information
            attemptStatus: attempt?.status || null,

            attemptSubmittedAt:
              attempt?.submittedAt || null,

            obtainedMarks:
              attempt?.obtainedMarks ?? null,

            attemptTotalMarks:
              attempt?.totalMarks ?? null,

            hasSubmitted,

            // Answer Key availability
            canDownloadAnswerKey,
          };
        })

        // ==================================
        // KEEP LIVE TESTS VISIBLE.
        // DRAFT TESTS ONLY WHEN ANSWER KEY
        // IS PUBLISHED AND STUDENT HAS
        // SUBMITTED THEIR OWN ATTEMPT.
        // ==================================

        .filter((test) => {
          if (test.status === "live") {
            return true;
          }

          return test.canDownloadAnswerKey;
        });
    }

    // ======================================
    // RESPONSE
    // ======================================

    return res.json({
      total: tests.length,
      tests,
    });

  } catch (error) {
    console.error("Get tests error:", error);

    return res.status(500).json({
      message: "Failed to fetch tests.",
    });
  }
};

// ==========================================
// PUBLISH TEST
// ==========================================

exports.publishTest = async (req, res) => {
  try {
    const test = await Test.findOne({
      _id: req.params.testId,
      ...(req.user.role === "super_admin"
        ? {}
        : {
            schoolId: req.user.schoolId,
            createdBy: req.user._id,
          }),
    });

    if (!test) {
      return res.status(404).json({ message: "Test not found." });
    }

    if (test.status !== "draft") {
      return res.status(400).json({
        message: "Only draft tests can be published.",
      });
    }

    if (test.testType === "printable") {
      return res.status(400).json({
        message: "Printable-only papers do not need online publishing.",
      });
    }

    test.status = "live";
    await test.save();

    return res.json({ message: "Test published successfully.", test });
  } catch (error) {
    console.error("Publish test error:", error);
    return res.status(500).json({ message: "Failed to publish test." });
  }
};

// ==========================================
// GET STUDENT TEST
// ==========================================

exports.getStudentTest = async (req, res) => {
  try {
    const test = await Test.findOne({
      _id: req.params.testId,
      schoolId: req.user.schoolId,
      classId: req.user.classId,
      status: "live",
      testType: { $in: ["online", "both"] },
      $or: [
        { sectionId: null },
        { sectionId: req.user.sectionId },
      ],
    }).populate({
      path: "selectedQuestions.questionId",
      select: "questionText questionType options marks difficulty",
    });

    if (!test) {
      return res.status(404).json({ message: "Live test not found." });
    }

    const existingAttempt = await TestAttempt.findOne({
      testId: test._id,
      studentId: req.user._id,
    });

    if (existingAttempt) {
      return res.status(409).json({
        message: "You have already started or submitted this test.",
      });
    }

    if (test.startDate && Date.now() < new Date(test.startDate).getTime()) {
      return res.status(403).json({
        message: "Test has not started yet.",
      });
    }

    if (test.endDate && Date.now() > new Date(test.endDate).getTime()) {
      return res.status(403).json({
        message: "Test submission window is closed.",
      });
    }

    return res.json({ test });
  } catch (error) {
    console.error("Get student test error:", error);
    return res.status(500).json({ message: "Failed to load test." });
  }
};

// ==========================================
// START TEST ATTEMPT
// ==========================================

exports.startTestAttempt = async (req, res) => {
  try {
    const test = await Test.findOne({
      _id: req.params.testId,
      schoolId: req.user.schoolId,
      classId: req.user.classId,
      status: "live",
      testType: { $in: ["online", "both"] },
      $or: [
        { sectionId: null },
        { sectionId: req.user.sectionId },
      ],
    });

    if (!test) {
      return res.status(404).json({ message: "Live test not found." });
    }

    if (test.startDate && Date.now() < new Date(test.startDate).getTime()) {
      return res.status(403).json({ message: "Test has not started yet." });
    }

    if (test.endDate && Date.now() > new Date(test.endDate).getTime()) {
      return res.status(403).json({
        message: "Test submission window is closed.",
      });
    }

    const attempt = await TestAttempt.create({
      testId: test._id,
      studentId: req.user._id,
      totalMarks: test.totalMarks,
      answers: test.selectedQuestions.map((item) => ({
        questionId: item.questionId,
        answer: "",
      })),
    });

    return res.status(201).json({
      message: "Test attempt started.",
      attempt,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You have already attempted this test.",
      });
    }

    console.error("Start attempt error:", error);
    return res.status(500).json({ message: "Failed to start test." });
  }
};

// ==========================================
// SUBMIT TEST ATTEMPT
// ==========================================

exports.submitTestAttempt = async (req, res) => {
  try {
    const { answers } = req.body;

    if (!Array.isArray(answers)) {
      return res.status(400).json({ message: "Answers must be an array." });
    }

    const attempt = await TestAttempt.findOne({
      _id: req.params.attemptId,
      studentId: req.user._id,
      status: "in_progress",
    });

    if (!attempt) {
      return res.status(404).json({
        message: "Active test attempt not found.",
      });
    }

    const test = await Test.findById(attempt.testId);

    if (!test) {
      return res.status(404).json({
        message: "Test is unavailable.",
      });
    }

    const elapsed =
      (Date.now() - new Date(attempt.startedAt).getTime()) / 60000;

    if (elapsed > Number(test.duration) + 2) {
      return res.status(400).json({
        message: "Test duration has expired. Your attempt can no longer be submitted.",
      });
    }

    const questionIds = attempt.answers.map((item) =>
      String(item.questionId)
    );

    if (
      answers.some(
        (item) => !questionIds.includes(String(item.questionId))
      )
    ) {
      return res.status(400).json({
        message: "Invalid question submitted.",
      });
    }

    const questions = await Question.find({
      _id: { $in: questionIds },
    }).select("+correctAnswer");

    let obtainedMarks = 0;

    for (const answerItem of attempt.answers) {
      const submitted = answers.find(
        (item) => String(item.questionId) === String(answerItem.questionId)
      );

      answerItem.answer =
        typeof submitted?.answer === "string"
          ? submitted.answer.trim()
          : "";

      const question = questions.find(
        (item) => String(item._id) === String(answerItem.questionId)
      );

      const selected = test.selectedQuestions.find(
        (item) => String(item.questionId) === String(answerItem.questionId)
      );

      const marks = selected?.marks || 0;

      if (
        question &&
        ["mcq", "true_false"].includes(question.questionType) &&
        question.correctAnswer.trim()
      ) {
        const correct = question.correctAnswer.trim().toLowerCase();
        const given = answerItem.answer.trim().toLowerCase();

        answerItem.marksAwarded = correct === given ? marks : 0;
        answerItem.isEvaluated = true;
        obtainedMarks += answerItem.marksAwarded;
      } else if (
        question &&
        question.questionType === "fill_blank" &&
        question.correctAnswer
      ) {
        const normalize = (value) =>
          String(value || "").trim().toLowerCase().replace(/\s+/g, " ");

        const correct = normalize(question.correctAnswer);
        const given = normalize(answerItem.answer);

        answerItem.marksAwarded = correct === given ? marks : 0;
        answerItem.isEvaluated = true;
        obtainedMarks += answerItem.marksAwarded;
      } else {
        answerItem.marksAwarded = 0;
        answerItem.isEvaluated = false;
      }
    }

    attempt.obtainedMarks = obtainedMarks;
    attempt.status = "submitted";
    attempt.submittedAt = new Date();

    await attempt.save();

    return res.json({
      message: "Test submitted successfully.",
      obtainedMarks,
      totalMarks: attempt.totalMarks,
      status: attempt.status,
    });
  } catch (error) {
    console.error("Submit attempt error:", error);
    return res.status(500).json({ message: "Failed to submit test." });
  }
};

// ==========================================
// EVALUATE ATTEMPT
// ==========================================

exports.evaluateAttempt = async (req, res) => {
  try {
    const { answers } = req.body;

    if (!Array.isArray(answers)) {
      return res.status(400).json({
        message: "Evaluation answers are required.",
      });
    }

    const attempt = await TestAttempt.findById(req.params.attemptId);

    if (!attempt || attempt.status === "in_progress") {
      return res.status(404).json({
        message: "Submitted attempt not found.",
      });
    }

    const test = await Test.findOne({
      _id: attempt.testId,
      ...(req.user.role === "super_admin"
        ? {}
        : { schoolId: req.user.schoolId }),
    });

    if (!test) {
      return res.status(404).json({ message: "Test not found." });
    }

    if (
      req.user.role === "teacher" &&
      String(test.createdBy) !== String(req.user._id)
    ) {
      return res.status(403).json({
        message: "You can only evaluate tests created by you.",
      });
    }

    let obtainedMarks = 0;

    for (const item of attempt.answers) {
      const evaluation = answers.find(
        (answer) => String(answer.questionId) === String(item.questionId)
      );

      if (evaluation) {
        const selected = test.selectedQuestions.find(
          (question) => String(question.questionId) === String(item.questionId)
        );

        const marks = Number(evaluation.marksAwarded);

        if (
          !Number.isFinite(marks) ||
          marks < 0 ||
          marks > (selected?.marks || 0)
        ) {
          return res.status(400).json({
            message: "Invalid marks awarded.",
          });
        }

        item.marksAwarded = marks;
        item.teacherFeedback = evaluation.teacherFeedback || "";
        item.isEvaluated = true;
      }

      if (!item.isEvaluated) {
        return res.status(400).json({
          message: "Please evaluate every question before finalizing.",
        });
      }

      obtainedMarks += item.marksAwarded;
    }

    attempt.obtainedMarks = obtainedMarks;
    attempt.status = "evaluated";
    attempt.evaluatedBy = req.user._id;
    attempt.evaluatedAt = new Date();

    await attempt.save();

    return res.json({
      message: "Test evaluated successfully.",
      obtainedMarks,
      totalMarks: attempt.totalMarks,
      attempt,
    });
  } catch (error) {
    console.error("Evaluate attempt error:", error);
    return res.status(500).json({ message: "Failed to evaluate test." });
  }
};

// ==========================================
// GET TEST ATTEMPTS
// ==========================================

exports.getTestAttempts = async (req, res) => {
  try {
    const test = await Test.findOne({
      _id: req.params.testId,
      ...(req.user.role === "super_admin"
        ? {}
        : { schoolId: req.user.schoolId }),
      ...(req.user.role === "teacher"
        ? { createdBy: req.user._id }
        : {}),
    });

    if (!test) {
      return res.status(404).json({ message: "Test not found." });
    }

    const attempts = await TestAttempt.find({ testId: test._id })
      .populate("studentId", "name admissionNumber")
      .sort({ submittedAt: -1 });

    return res.json({ total: attempts.length, attempts });
  } catch (error) {
    console.error("Test attempts error:", error);
    return res.status(500).json({ message: "Failed to load attempts." });
  }
};

// ==========================================
// PUBLISH OFFICIAL ANSWER SHEET
// ==========================================

exports.publishAnswerSheet = async (req, res) => {
  try {
    const { testId } = req.params;

    const test = await getAnswerKeyTest(req, testId);

    if (!test) {
      return res.status(404).json({
        message: "Test not found.",
      });
    }

    if (!["online", "both"].includes(test.testType)) {
      return res.status(400).json({
        message: "Answer sheet cannot be published for this test.",
      });
    }

    const attempts = await TestAttempt.find({
      testId: test._id,
    });

    if (!attempts.length) {
      return res.status(400).json({
        message: "No student submissions found.",
      });
    }

    const pendingAttempts = attempts.filter(
      (attempt) => attempt.status !== "evaluated"
    );

    if (pendingAttempts.length) {
      return res.status(400).json({
        message: "Please evaluate all student submissions before publishing the answer sheet.",
        pendingCount: pendingAttempts.length,
      });
    }

    test.answerSheetPublished = true;
    test.answerSheetPublishedAt = new Date();
    test.answerSheetPublishedBy = req.user._id;

    await test.save();

    return res.status(200).json({
      message: "Official answer sheet published successfully.",
      answerSheetPublished: true,
      publishedAt: test.answerSheetPublishedAt,
    });
  } catch (error) {
    console.error("Publish Answer Sheet Error:", error);

    return res.status(500).json({
      message: "Failed to publish answer sheet.",
      error: error.message,
    });
  }
};

// ==========================================
// PREVIEW OFFICIAL ANSWER SHEET - TEACHER
// ==========================================

exports.getAnswerSheetPreview = async (req, res) => {
  try {
    if (!["teacher", "super_admin"].includes(req.user.role)) {
      return res.status(403).json({
        message: "Only teachers and Super Admin can preview answer sheets.",
      });
    }

    const test = await getAnswerKeyTest(req, req.params.testId);

    if (!test) {
      return res.status(404).json({
        message: "Question paper not found.",
      });
    }

    const questionIds = test.selectedQuestions.map(
      (item) => item.questionId
    );

    const questions = await Question.find({
      _id: { $in: questionIds },
    }).select(
      "questionText questionType options difficulty +correctAnswer +answerExplanation"
    );

    const questionMap = new Map(
      questions.map((question) => [
        String(question._id),
        question,
      ])
    );

    const sortedQuestions = [...test.selectedQuestions]
      .sort((a, b) => a.order - b.order)
      .map((item, index) => {
        const question = questionMap.get(
          String(item.questionId)
        );

        if (!question) return null;

        return {
          _id: question._id,
          questionId: question._id,
          questionNumber: index + 1,
          questionText: question.questionText || "",
          questionType: question.questionType || "other",
          options: question.options || [],
          correctAnswer: question.correctAnswer || "",
          answerExplanation: question.answerExplanation || "",
          marks: item.marks,
          order: item.order,
        };
      })
      .filter(Boolean);

    return res.json({
      test: {
        _id: test._id,
        title: test.title,
        examName: test.examName,
        subject: test.subject,
        grade: test.grade,
        className: test.classId?.name || "",
        totalMarks: test.totalMarks,
        totalQuestions: test.totalQuestions,
        answerSheetPublished: test.answerSheetPublished,
        answerSheetPublishedAt: test.answerSheetPublishedAt,
      },
      questions: sortedQuestions,
    });
  } catch (error) {
    console.error("Answer Sheet Preview Error:", error);

    return res.status(500).json({
      message: "Failed to load answer sheet preview.",
    });
  }
};

// ==========================================
// DOWNLOAD ANSWER SHEET PDF - TEACHER
// ==========================================

exports.downloadTeacherAnswerSheet = async (req, res) => {
  try {
    if (!["teacher", "super_admin"].includes(req.user.role)) {
      return res.status(403).json({
        message: "Access denied.",
      });
    }

    const test = await getAnswerKeyTest(req, req.params.testId);

    if (!test) {
      return res.status(404).json({
        message: "Question paper not found.",
      });
    }

    const questionIds = test.selectedQuestions.map(
      (item) => item.questionId
    );

    const questions = await Question.find({
      _id: { $in: questionIds },
    }).select("+correctAnswer +answerExplanation");

    const questionMap = new Map(
      questions.map((question) => [
        String(question._id),
        question,
      ])
    );

    const PDFDocument = require("pdfkit");

    const doc = new PDFDocument({
      size: "A4",
      margin: 45,
      bufferPages: true,
    });

    const safeTitle = String(test.title || "answer-key")
      .replace(/[^a-z0-9-_]/gi, "-")
      .slice(0, 60);

    res.setHeader("Content-Type", "application/pdf");

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="answer-key-${safeTitle}.pdf"`
    );

    doc.pipe(res);

    doc
      .font("Helvetica-Bold")
      .fontSize(18)
      .text("OFFICIAL ANSWER KEY", {
        align: "center",
      });

    doc.moveDown();

    doc.font("Helvetica-Bold").fontSize(14).text(
      test.title || "Test"
    );

    doc.font("Helvetica").fontSize(11);

    doc.text(`Subject: ${test.subject || "N/A"}`);
    doc.text(`Class: ${test.classId?.name || test.grade || "N/A"}`);
    doc.text(`Exam: ${test.examName || "N/A"}`);
    doc.text(`Total Questions: ${test.totalQuestions || 0}`);
    doc.text(`Total Marks: ${test.totalMarks || 0}`);

    doc.moveDown();

    doc
      .moveTo(45, doc.y)
      .lineTo(550, doc.y)
      .stroke();

    doc.moveDown();

    const sortedQuestions = [...test.selectedQuestions].sort(
      (a, b) => a.order - b.order
    );

    sortedQuestions.forEach((item, index) => {
      const question = questionMap.get(
        String(item.questionId)
      );

      if (!question) return;

      if (doc.y > 690) {
        doc.addPage();
      }

      doc
        .font("Helvetica-Bold")
        .fontSize(12)
        .text(
          `${index + 1}. ${question.questionText || ""}`
        );

      doc.moveDown(0.3);

      if (Array.isArray(question.options)) {
        question.options.forEach((option, optionIndex) => {
          const optionText =
            typeof option === "object"
              ? option.text || option.value || ""
              : option;

          doc
            .font("Helvetica")
            .fontSize(10)
            .text(
              `${String.fromCharCode(65 + optionIndex)}. ${optionText}`
            );
        });
      }

      doc.moveDown(0.3);

      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .text("Correct Answer:");

      doc
        .font("Helvetica")
        .text(String(question.correctAnswer || "Not provided"));

      if (question.answerExplanation) {
        doc
          .font("Helvetica-Bold")
          .text("Explanation:");

        doc
          .font("Helvetica")
          .text(String(question.answerExplanation));
      }

      doc
        .font("Helvetica-Oblique")
        .text(`Marks: ${item.marks}`);

      doc.moveDown();
    });

    doc.end();
  } catch (error) {
    console.error("Teacher Answer Sheet PDF Error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        message: "Failed to generate answer key PDF.",
        error: error.message,
      });
    }

    res.end();
  }
};

// ==========================================
// UNPUBLISH OFFICIAL ANSWER SHEET
// ==========================================

exports.unpublishAnswerSheet = async (req, res) => {
  try {
    if (!["teacher", "super_admin"].includes(req.user.role)) {
      return res.status(403).json({
        message: "Access denied.",
      });
    }

    const test = await getAnswerKeyTest(req, req.params.testId);

    if (!test) {
      return res.status(404).json({
        message: "Question paper not found.",
      });
    }

    if (!test.answerSheetPublished) {
      return res.status(400).json({
        message: "Answer sheet is already in Draft.",
      });
    }

    test.answerSheetPublished = false;
    test.answerSheetPublishedAt = null;
    test.answerSheetPublishedBy = null;

    await test.save();

    return res.json({
      message: "Answer sheet unpublished successfully.",
      answerSheetPublished: false,
      testStatus: test.status,
    });
  } catch (error) {
    console.error("Unpublish Answer Sheet Error:", error);

    return res.status(500).json({
      message: "Failed to unpublish answer sheet.",
    });
  }
};

// ==========================================
// DOWNLOAD OFFICIAL ANSWER SHEET - STUDENT
// ==========================================

exports.downloadAnswerSheet = async (req, res) => {
  try {
    if (req.user.role !== "student") {
      return res.status(403).json({
        message: "Only students can access this answer sheet endpoint.",
      });
    }

    const test = await Test.findOne({
      _id: req.params.testId,
      schoolId: req.user.schoolId,
      classId: req.user.classId,
      testType: { $in: ["online", "both"] },
      answerSheetPublished: true,
      $or: [
        { sectionId: null },
        { sectionId: req.user.sectionId },
      ],
    }).populate("classId", "name");

    if (!test) {
      return res.status(404).json({
        message: "Published answer sheet not found.",
      });
    }

    const attempt = await TestAttempt.findOne({
      testId: test._id,
      studentId: req.user._id,
      status: { $in: ["submitted", "evaluated"] },
    });

    if (!attempt) {
      return res.status(403).json({
        message: "You must submit the test before downloading its answer sheet.",
      });
    }

    const questionIds = test.selectedQuestions.map(
      (item) => item.questionId
    );

    const questions = await Question.find({
      _id: { $in: questionIds },
    }).select("+correctAnswer +answerExplanation");

    const questionMap = new Map(
      questions.map((question) => [
        String(question._id),
        question,
      ])
    );

    const PDFDocument = require("pdfkit");

    const doc = new PDFDocument({
      size: "A4",
      margin: 45,
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="answer-sheet-${test._id}.pdf"`
    );

    doc.pipe(res);

    doc.fontSize(18).text("OFFICIAL ANSWER SHEET", {
      align: "center",
    });

    doc.moveDown();

    doc.fontSize(14).text(test.title || "Test");
    doc.fontSize(11).text(`Subject: ${test.subject}`);
    doc.text(`Class: ${test.classId?.name || test.grade}`);
    doc.text(`Exam: ${test.examName || "N/A"}`);
    doc.text(`Total Marks: ${test.totalMarks}`);

    doc.moveDown();
    doc.moveTo(45, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown();

    const sortedQuestions = [...test.selectedQuestions].sort(
      (a, b) => a.order - b.order
    );

    sortedQuestions.forEach((item, index) => {
      const question = questionMap.get(String(item.questionId));

      if (!question) return;

      if (doc.y > 690) {
        doc.addPage();
      }

      doc.fontSize(12).font("Helvetica-Bold").text(
        `${index + 1}. ${question.questionText || ""}`,
        { continued: false }
      );

      doc.font("Helvetica").fontSize(10);

      if (Array.isArray(question.options)) {
        question.options.forEach((option, optionIndex) => {
          const optionText =
            typeof option === "object"
              ? option.text || option.value || ""
              : option;

          doc.text(
            `${String.fromCharCode(65 + optionIndex)}. ${optionText}`
          );
        });
      }

      doc.moveDown(0.3);

      doc.font("Helvetica-Bold").text("Correct Answer:");
      doc.font("Helvetica").text(
        String(question.correctAnswer || "Not provided")
      );

      if (question.answerExplanation) {
        doc.font("Helvetica-Bold").text("Explanation:");
        doc.font("Helvetica").text(String(question.answerExplanation));
      }

      doc.font("Helvetica-Oblique").text(`Marks: ${item.marks}`);

      doc.moveDown();
    });

    doc.end();
  } catch (error) {
    console.error("Download Answer Sheet Error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        message: "Failed to generate answer sheet.",
        error: error.message,
      });
    }

    res.end();
  }
};

// ==========================================
// PREVIEW SAVED QUESTION PAPER
// ==========================================

exports.getTestPreview = async (req, res) => {
  try {
    const test = await Test.findOne({
      _id: req.params.testId,
      ...(req.user.role === "super_admin"
        ? {}
        : {
            schoolId: req.user.schoolId,
            ...(req.user.role === "teacher"
              ? { createdBy: req.user._id }
              : {}),
          }),
    })
      .populate("bookId", "title series subject")
      .populate("classId", "name grade")
      .populate("sectionId", "name")
      .populate("createdBy", "name")
      .populate({
        path: "selectedQuestions.questionId",
        select:
          "questionText questionType options difficulty chapterId questionNumber",
        populate: {
          path: "chapterId",
          select: "title chapterNumber",
        },
      });

    if (!test) {
      return res.status(404).json({
        message: "Question paper not found.",
      });
    }

    const questions = [...test.selectedQuestions]
      .sort((a, b) => a.order - b.order)
      .map((item) => {
        const question = item.questionId;

        if (!question) return null;

        return {
          _id: question._id,
          questionId: question._id,
          questionText: question.questionText || "",
          questionType: question.questionType || "other",
          options: question.options || [],
          difficulty: question.difficulty || "unclassified",
          chapterId: question.chapterId || null,
          questionNumber: question.questionNumber || null,
          marks: item.marks,
          order: item.order,
        };
      })
      .filter(Boolean);

    return res.json({
      test,
      questions,
    });
  } catch (error) {
    console.error("Test preview error:", error);

    return res.status(500).json({
      message: "Failed to load question paper preview.",
    });
  }
};

// ==========================================
// UPDATE EXISTING DRAFT QUESTION PAPER
// ==========================================

exports.updateTest = async (req, res) => {
  try {
    const {
      title,
      bookId,
      classId,
      sectionId,
      subject,
      examName,
      instructions,
      selectionMode,
      selectedQuestions,
      totalMarks,
      duration,
      testType,
      startDate,
      endDate,
      schoolName,
      schoolAddress,
      schoolLogoUrl,
    } = req.body;

    const test = await Test.findOne({
      _id: req.params.testId,
      ...(req.user.role === "super_admin"
        ? {}
        : {
            schoolId: req.user.schoolId,
            createdBy: req.user._id,
          }),
    });

    if (!test) {
      return res.status(404).json({
        message: "Question paper not found.",
      });
    }

    if (test.status !== "draft") {
      return res.status(400).json({
        message: "Only draft papers can be edited.",
      });
    }

    const existingAttempts = await TestAttempt.find({
      testId: test._id,
      status: "in_progress",
    });

    const now = Date.now();

    for (const attempt of existingAttempts) {
      const startedAt = new Date(attempt.startedAt).getTime();
      const expiryTime =
        startedAt + (Number(test.duration) + 2) * 60 * 1000;

      if (Number.isFinite(startedAt) && now > expiryTime) {
        attempt.status = "submitted";
        attempt.submittedAt = new Date();
        await attempt.save();
      }
    }

    const activeAttempts = await TestAttempt.exists({
      testId: test._id,
      status: "in_progress",
    });

    if (activeAttempts) {
      return res.status(400).json({
        message:
          "This paper cannot be edited while students have active attempts. Please wait until their attempts are submitted.",
      });
    }

    if (
      !title ||
      !isValidId(bookId) ||
      !isValidId(classId) ||
      !subject ||
      !["manual", "random"].includes(selectionMode) ||
      !Array.isArray(selectedQuestions) ||
      !selectedQuestions.length ||
      !Number.isFinite(Number(totalMarks)) ||
      Number(totalMarks) <= 0 ||
      !Number.isFinite(Number(duration)) ||
      Number(duration) <= 0 ||
      !["online", "printable", "both"].includes(testType)
    ) {
      return res.status(400).json({
        message: "Please provide valid paper details and questions.",
      });
    }

    const classDoc = await Class.findOne({
      _id: classId,
      ...(req.user.role !== "super_admin"
        ? { schoolId: req.user.schoolId }
        : {}),
    });

    if (!classDoc) {
      return res.status(404).json({
        message: "Class not found.",
      });
    }

    if (req.user.role === "teacher") {
      const allowed = await getTeacherAccess(req.user, classId, subject);

      if (!allowed) {
        return res.status(403).json({
          message: "This class or subject is not assigned to you.",
        });
      }
    }

    const schoolId = classDoc.schoolId;

    const escapedSubject = subject.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const book = await Book.findOne({
      _id: bookId,
      grade: classDoc.grade,
      subject: {
        $regex: `^${escapedSubject}$`,
        $options: "i",
      },
      schoolIds: schoolId,
      isActive: true,
    });

    if (!book) {
      return res.status(400).json({
        message:
          "Selected book is not allocated to this school, class or subject.",
      });
    }

    let validSectionId = null;

    if (sectionId) {
      if (!isValidId(sectionId)) {
        return res.status(400).json({
          message: "Invalid section ID.",
        });
      }

      const section = await Section.findOne({
        _id: sectionId,
        classId,
        schoolId,
      });

      if (!section) {
        return res.status(400).json({
          message: "Invalid class section.",
        });
      }

      validSectionId = section._id;
    }

    const ids = selectedQuestions.map((item) => item.questionId);

    if (ids.some((id) => !isValidId(id))) {
      return res.status(400).json({
        message: "Invalid question ID.",
      });
    }

    if (new Set(ids.map(String)).size !== ids.length) {
      return res.status(400).json({
        message: "Duplicate questions are not allowed.",
      });
    }

    const approvedQuestions = await Question.find({
      _id: { $in: ids },
      bookId,
      verificationStatus: "approved",
      isActive: true,
    }).select("_id");

    if (approvedQuestions.length !== ids.length) {
      return res.status(400).json({
        message:
          "Some selected questions are unavailable or not approved.",
      });
    }

    const prepared = selectedQuestions.map((item, index) => {
      const marks = Number(item.marks);

      if (!Number.isFinite(marks) || marks <= 0) {
        throw new Error(`Invalid marks for question ${index + 1}.`);
      }

      return {
        questionId: item.questionId,
        marks,
        order: index + 1,
      };
    });

    const calculatedTotal = prepared.reduce(
      (sum, item) => sum + item.marks,
      0
    );

    if (Math.abs(calculatedTotal - Number(totalMarks)) > 0.001) {
      return res.status(400).json({
        message: `Total marks mismatch. Selected questions add up to ${calculatedTotal}.`,
      });
    }

    test.title = title.trim();
    test.bookId = book._id;
    test.schoolId = schoolId;
    test.classId = classDoc._id;
    test.sectionId = validSectionId;
    test.grade = classDoc.grade;
    test.subject = book.subject;
    test.examName = examName || "";
    test.instructions = instructions || "";
    test.selectionMode = selectionMode;
    test.selectedQuestions = prepared;
    test.totalQuestions = prepared.length;
    test.totalMarks = calculatedTotal;
    test.duration = Number(duration);
    test.testType = testType;
    test.startDate = startDate || null;
    test.endDate = endDate || null;

    if (schoolName !== undefined) {
      test.schoolName = String(schoolName || "").trim();
    }

    if (schoolAddress !== undefined) {
      test.schoolAddress = String(schoolAddress || "").trim();
    }

    if (schoolLogoUrl !== undefined) {
      test.schoolLogoUrl = String(schoolLogoUrl || "").trim();
    }

    await test.save();

    return res.json({
      message: "Question paper updated successfully.",
      test,
    });
  } catch (error) {
    console.error("Update test error:", error);

    return res.status(400).json({
      message: error.message || "Failed to update question paper.",
    });
  }
};

// ==========================================
// MOVE LIVE TEST TO DRAFT
// ==========================================

exports.unpublishTest = async (req, res) => {
  try {
    const test = await Test.findOne({
      _id: req.params.testId,
      ...(req.user.role === "super_admin"
        ? {}
        : {
            schoolId: req.user.schoolId,
            createdBy: req.user._id,
          }),
    });

    if (!test) {
      return res.status(404).json({
        message: "Question paper not found.",
      });
    }

    if (test.status !== "live") {
      return res.status(400).json({
        message: "Only live papers can be moved to Draft.",
      });
    }

    // Only question paper status changes here.
    // Answer Key publication remains independent.
    test.status = "draft";

    await test.save();

    return res.json({
      message:
        "Question paper moved to Draft successfully. Existing student attempts have been preserved.",
      test,
    });
  } catch (error) {
    console.error("Unpublish test error:", error);

    return res.status(500).json({
      message: "Failed to move question paper to Draft.",
    });
  }
};

// ==========================================
// ROUTE COMPATIBILITY EXPORTS
// ==========================================

exports.previewAnswerSheet = exports.getAnswerSheetPreview;

exports.downloadAnswerSheetPdf =
  exports.downloadTeacherAnswerSheet;
