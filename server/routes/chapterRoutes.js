
const express = require("express");
const router = express.Router();

const {
  createChapter,
  getChapters,
  updateChapter,
  deactivateChapter,
  downloadQuestionBank,
  downloadAnswerKey,
} = require("../controllers/chapterController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const upload = require("../middleware/upload");

router.use(protect);

// Private Question Bank PDF - Teacher and Super Admin
router.get(
  "/:id/question-bank",
  authorize("super_admin", "teacher"),
  downloadQuestionBank
);

// Private Answer Key PDF - Teacher and Super Admin
router.get(
  "/:id/answer-key",
  authorize("super_admin", "teacher"),
  downloadAnswerKey
);

// Get chapters of an accessible book
router.get("/book/:bookId", getChapters);

// Create chapter with resource files
router.post(
  "/",
  authorize("super_admin"),
  upload.fields([
    { name: "readingPdf", maxCount: 1 },
    { name: "animatedVideo", maxCount: 1 },
    { name: "questionBankPdf", maxCount: 1 },
    { name: "answerKeyPdf", maxCount: 1 },
  ]),
  createChapter
);

// Update chapter resources
router.put(
  "/:id",
  authorize("super_admin"),
  upload.fields([
    { name: "readingPdf", maxCount: 1 },
    { name: "animatedVideo", maxCount: 1 },
    { name: "questionBankPdf", maxCount: 1 },
    { name: "answerKeyPdf", maxCount: 1 },
  ]),
  updateChapter
);

// Deactivate chapter
router.delete(
  "/:id",
  authorize("super_admin"),
  deactivateChapter
);

module.exports = router;
