
const path = require("path");
const fs = require("fs");

const Book = require("../models/Book");
const Chapter = require("../models/Chapter");
const Question = require("../models/Question");

const {
  extractQuestionsFromPdf,
} = require("../services/questionExtractionService");

const QUESTION_BANK_DIR = path.join(
  __dirname,
  "..",
  "private_uploads",
  "question_banks"
);

const ANSWER_KEY_DIR = path.join(
  __dirname,
  "..",
  "private_uploads",
  "answer_keys"
);

// Extract candidates from original Question Bank PDF.
exports.extractChapterQuestions = async (req, res) => {
  try {
    const { chapterId } = req.params;

    const chapter = await Chapter.findById(chapterId).select(
      "+questionBankFileName"
    );

    if (!chapter || !chapter.isActive) {
      return res.status(404).json({ message: "Chapter not found." });
    }

    if (!chapter.questionBankFileName) {
      return res.status(404).json({
        message: "Question Bank PDF is not uploaded for this chapter.",
      });
    }

    const book = await Book.findById(chapter.bookId);

    if (!book || !book.isActive) {
      return res.status(404).json({
        message: "Book not found or inactive.",
      });
    }

    const filePath = path.join(
      QUESTION_BANK_DIR,
      path.basename(chapter.questionBankFileName)
    );

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Question Bank PDF file not found on server.",
      });
    }

    const extraction = await extractQuestionsFromPdf(filePath);

    return res.status(200).json({
      message: "PDF extraction completed. Review candidates before saving.",
      chapterId: chapter._id,
      bookId: book._id,
      totalPages: extraction.totalPages,
      totalCandidates: extraction.totalCandidates,
      candidates: extraction.candidates,
      extractedText: extraction.extractedText,
      note: "Verify every candidate against the original PDF before saving or approving it.",
    });
  } catch (error) {
    console.error("Question extraction error:", error);

    return res.status(500).json({
      message: error.message || "Failed to extract questions.",
    });
  }
};

// Save reviewed candidates as pending questions.
// Duplicate questions from the same chapter are skipped.
exports.saveExtractedQuestions = async (req, res) => {
  try {
    const { chapterId } = req.params;
    const { questions } = req.body;

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        message: "Please provide at least one question.",
      });
    }

    const chapter = await Chapter.findById(chapterId).select(
      "+questionBankFileName"
    );

    if (!chapter || !chapter.isActive) {
      return res.status(404).json({ message: "Chapter not found." });
    }

    const book = await Book.findById(chapter.bookId);

    if (!book || !book.isActive) {
      return res.status(404).json({
        message: "Book not found or inactive.",
      });
    }

    const allowedTypes = [
      "mcq",
      "fill_blank",
      "true_false",
      "short_answer",
      "long_answer",
      "match",
      "other",
    ];

    const preparedQuestions = [];
    const skippedDuplicates = [];

    for (let index = 0; index < questions.length; index++) {
      const item = questions[index];

      if (
        typeof item.questionText !== "string" ||
        !item.questionText.trim()
      ) {
        return res.status(400).json({
          message: `Question ${index + 1} has empty question text.`,
        });
      }

      const questionType = item.questionType || "other";

      if (!allowedTypes.includes(questionType)) {
        return res.status(400).json({
          message: `Invalid question type for question ${index + 1}.`,
        });
      }

      const questionText = item.questionText.trim();

      const duplicate = await Question.findOne({
        chapterId: chapter._id,
        questionText,
        isActive: true,
      }).select("_id");

      if (duplicate) {
        skippedDuplicates.push(questionText);
        continue;
      }

      preparedQuestions.push({
        bookId: book._id,
        chapterId: chapter._id,
        questionNumber: String(
          item.questionNumber || index + 1
        ),
        questionText,
        questionType,
        options: Array.isArray(item.options) ? item.options : [],
        correctAnswer: "",
        answerExplanation: "",
        marks: Number(item.marks) > 0 ? Number(item.marks) : 1,
        difficulty: ["easy", "medium", "hard"].includes(item.difficulty)
          ? item.difficulty
          : "unclassified",
        source: {
          fileName: chapter.questionBankFileName,
          pageNumber:
            Number(item.pageNumber) > 0
              ? Number(item.pageNumber)
              : null,
          sourceQuestionNumber: String(
            item.sourceQuestionNumber ||
            item.questionNumber ||
            index + 1
          ),
        },
        verificationStatus: "pending",
        createdBy: req.user._id,
      });
    }

    const savedQuestions = preparedQuestions.length
      ? await Question.insertMany(preparedQuestions)
      : [];

    return res.status(201).json({
      message: "Question saving process completed.",
      totalSaved: savedQuestions.length,
      totalSkipped: skippedDuplicates.length,
      skippedDuplicates,
      questions: savedQuestions,
    });
  } catch (error) {
    console.error("Save extracted questions error:", error);

    return res.status(500).json({
      message: error.message || "Failed to save questions.",
    });
  }
};

// List questions for admin review.
exports.getChapterQuestions = async (req, res) => {
  try {
    const { chapterId } = req.params;

    const chapter = await Chapter.findById(chapterId);

    if (!chapter || !chapter.isActive) {
      return res.status(404).json({ message: "Chapter not found." });
    }

    const questions = await Question.find({
      chapterId,
      isActive: true,
    })
      .select("-__v")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      total: questions.length,
      questions,
    });
  } catch (error) {
    console.error("Get chapter questions error:", error);

    return res.status(500).json({
      message: "Failed to fetch questions.",
    });
  }
};

// Approve or reject a question after checking the original PDF.
exports.reviewQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const { verificationStatus } = req.body;

    if (!["approved", "rejected", "pending"].includes(verificationStatus)) {
      return res.status(400).json({
        message: "Invalid verification status.",
      });
    }

    const question = await Question.findById(questionId);

    if (!question || !question.isActive) {
      return res.status(404).json({ message: "Question not found." });
    }

    question.verificationStatus = verificationStatus;
    await question.save();

    return res.status(200).json({
      message: "Question review status updated.",
      question,
    });
  } catch (error) {
    console.error("Review question error:", error);

    return res.status(500).json({
      message: "Failed to update question review.",
    });
  }
};

// Extract text from the separately uploaded Answer Key PDF.
exports.extractAnswerKey = async (req, res) => {
  try {
    const { chapterId } = req.params;

    const chapter = await Chapter.findById(chapterId).select(
      "+answerKeyFileName"
    );

    if (!chapter || !chapter.isActive) {
      return res.status(404).json({ message: "Chapter not found." });
    }

    if (!chapter.answerKeyFileName) {
      return res.status(404).json({
        message: "Answer Key PDF is not uploaded for this chapter.",
      });
    }

    const filePath = path.join(
      ANSWER_KEY_DIR,
      path.basename(chapter.answerKeyFileName)
    );

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Answer Key PDF file not found on server.",
      });
    }

    const extraction = await extractQuestionsFromPdf(filePath);

    return res.status(200).json({
      message: "Answer Key extraction completed. Verify before mapping.",
      chapterId: chapter._id,
      totalPages: extraction.totalPages,
      extractedText: extraction.extractedText,
      candidates: extraction.candidates,
      note: "Extracted answer text is not automatically assigned to questions.",
    });
  } catch (error) {
    console.error("Answer Key extraction error:", error);

    return res.status(500).json({
      message: error.message || "Failed to extract Answer Key.",
    });
  }
};

// Manually map verified answers to their respective questions.
exports.saveAnswerKeyMappings = async (req, res) => {
  try {
    const { chapterId } = req.params;
    const { mappings } = req.body;

    if (!Array.isArray(mappings) || mappings.length === 0) {
      return res.status(400).json({
        message: "Please provide answer mappings.",
      });
    }

    const chapter = await Chapter.findById(chapterId);

    if (!chapter || !chapter.isActive) {
      return res.status(404).json({ message: "Chapter not found." });
    }

    const updatedQuestions = [];

    for (const mapping of mappings) {
      if (
        !mapping.questionId ||
        typeof mapping.correctAnswer !== "string" ||
        !mapping.correctAnswer.trim()
      ) {
        return res.status(400).json({
          message: "Every mapping requires a questionId and correctAnswer.",
        });
      }

      const question = await Question.findOne({
        _id: mapping.questionId,
        chapterId: chapter._id,
        isActive: true,
      });

      if (!question) {
        return res.status(404).json({
          message: `Question not found: ${mapping.questionId}`,
        });
      }

      question.correctAnswer = mapping.correctAnswer.trim();

      if (typeof mapping.answerExplanation === "string") {
        question.answerExplanation = mapping.answerExplanation.trim();
      }

      await question.save();

      updatedQuestions.push(question);
    }

    return res.status(200).json({
      message: "Answer mappings saved. Questions still require approval.",
      totalUpdated: updatedQuestions.length,
      questions: updatedQuestions,
    });
  } catch (error) {
    console.error("Save answer mappings error:", error);

    return res.status(500).json({
      message: error.message || "Failed to save answer mappings.",
    });
  }
};
