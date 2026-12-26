
const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");

const {
  extractChapterQuestions,
  saveExtractedQuestions,
  getChapterQuestions,
  reviewQuestion,
  extractAnswerKey,
  saveAnswerKeyMappings,
} = require("../controllers/questionController");

// Extract Question Bank PDF.
router.post(
  "/chapters/:chapterId/extract",
  protect,
  authorize("super_admin"),
  extractChapterQuestions
);

// Save extracted candidates as pending questions.
router.post(
  "/chapters/:chapterId",
  protect,
  authorize("super_admin"),
  saveExtractedQuestions
);

// View questions for review.
router.get(
  "/chapters/:chapterId",
  protect,
  authorize("super_admin"),
  getChapterQuestions
);

// Approve or reject questions.
router.patch(
  "/:questionId/review",
  protect,
  authorize("super_admin"),
  reviewQuestion
);

// Extract Answer Key PDF.
router.post(
  "/chapters/:chapterId/extract-answer-key",
  protect,
  authorize("super_admin"),
  extractAnswerKey
);

// Save manually verified answer mappings.
router.post(
  "/chapters/:chapterId/answer-mappings",
  protect,
  authorize("super_admin"),
  saveAnswerKeyMappings
);

module.exports = router;
