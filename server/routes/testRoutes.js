
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const testController = require("../controllers/testController");

const { protect, authorize } = authMiddleware;

const {
  getTestSetup,
  getTestSections,
  getPaperQuestions,
  createManualQuestion,
  createTest,
  getTests,
  publishTest,
  getStudentTest,
  startTestAttempt,
  submitTestAttempt,
  evaluateAttempt,
  getTestAttempts,
  publishAnswerSheet,
  unpublishAnswerSheet,
  previewAnswerSheet,
  downloadAnswerSheet,
  downloadAnswerSheetPdf,
  getTestPreview,
  updateTest,
  unpublishTest,
} = testController;

// ==========================================
// VALIDATE REQUIRED CONTROLLER HANDLERS
// ==========================================

const requiredHandlers = {
  "authMiddleware.protect": protect,
  "authMiddleware.authorize": authorize,

  "testController.getTestSetup": getTestSetup,
  "testController.getTestSections": getTestSections,
  "testController.getPaperQuestions": getPaperQuestions,
  "testController.createManualQuestion": createManualQuestion,
  "testController.createTest": createTest,
  "testController.getTests": getTests,

  "testController.publishTest": publishTest,
  "testController.unpublishTest": unpublishTest,

  "testController.getStudentTest": getStudentTest,
  "testController.startTestAttempt": startTestAttempt,
  "testController.submitTestAttempt": submitTestAttempt,

  "testController.evaluateAttempt": evaluateAttempt,
  "testController.getTestAttempts": getTestAttempts,

  "testController.publishAnswerSheet": publishAnswerSheet,
  "testController.unpublishAnswerSheet": unpublishAnswerSheet,
  "testController.previewAnswerSheet": previewAnswerSheet,
  "testController.downloadAnswerSheet": downloadAnswerSheet,
  "testController.downloadAnswerSheetPdf": downloadAnswerSheetPdf,

  "testController.getTestPreview": getTestPreview,
  "testController.updateTest": updateTest,
};

Object.entries(requiredHandlers).forEach(([name, handler]) => {
  if (typeof handler !== "function") {
    throw new Error(
      `Test Routes Error: ${name} is missing or is not a function.`
    );
  }
});

// ==========================================
// PAPER BUILDER SETUP
// ==========================================

router.get(
  "/setup",
  protect,
  authorize("teacher", "super_admin"),
  getTestSetup
);

// ==========================================
// CLASS SECTIONS
// ==========================================

router.get(
  "/classes/:classId/sections",
  protect,
  authorize("teacher", "super_admin"),
  getTestSections
);

// ==========================================
// APPROVED QUESTIONS
// ==========================================

router.get(
  "/paper-questions",
  protect,
  authorize("teacher", "super_admin"),
  getPaperQuestions
);

// ==========================================
// CREATE MANUAL QUESTION
// ==========================================

router.post(
  "/manual-questions",
  protect,
  authorize("teacher", "super_admin"),
  createManualQuestion
);

// ==========================================
// CREATE QUESTION PAPER
// ==========================================

router.post(
  "/",
  protect,
  authorize("teacher", "super_admin"),
  createTest
);

// ==========================================
// LIST TESTS
// ==========================================

router.get(
  "/",
  protect,
  authorize(
    "teacher",
    "super_admin",
    "principal",
    "school_admin",
    "student",
    "parent"
  ),
  getTests
);

// ==========================================
// PREVIEW SAVED QUESTION PAPER
// ==========================================

router.get(
  "/:testId/preview",
  protect,
  authorize("teacher", "super_admin"),
  getTestPreview
);

// ==========================================
// UPDATE EXISTING DRAFT PAPER
// ==========================================

router.patch(
  "/:testId",
  protect,
  authorize("teacher", "super_admin"),
  updateTest
);

// ==========================================
// PUBLISH QUESTION PAPER
// ==========================================

router.patch(
  "/:testId/publish",
  protect,
  authorize("teacher", "super_admin"),
  publishTest
);

// ==========================================
// UNPUBLISH QUESTION PAPER
// This does NOT control Answer Key publishing.
// ==========================================

router.patch(
  "/:testId/unpublish",
  protect,
  authorize("teacher", "super_admin"),
  unpublishTest
);

// ==========================================
// STUDENT TEST
// ==========================================

router.get(
  "/:testId/student",
  protect,
  authorize("student"),
  getStudentTest
);

// ==========================================
// START TEST ATTEMPT
// ==========================================

router.post(
  "/:testId/start",
  protect,
  authorize("student"),
  startTestAttempt
);

// ==========================================
// SUBMIT TEST ATTEMPT
// ==========================================

router.post(
  "/attempts/:attemptId/submit",
  protect,
  authorize("student"),
  submitTestAttempt
);

// ==========================================
// TEST ATTEMPTS
// ==========================================

router.get(
  "/:testId/attempts",
  protect,
  authorize("teacher", "super_admin", "principal", "school_admin"),
  getTestAttempts
);

// ==========================================
// EVALUATE ATTEMPT
// ==========================================

router.patch(
  "/attempts/:attemptId/evaluate",
  protect,
  authorize("teacher", "super_admin"),
  evaluateAttempt
);

// ==========================================
// ANSWER KEY - TEACHER / SUPER ADMIN
// ==========================================

// Preview answer key with correct answers and explanations
router.get(
  "/:testId/answer-sheet/preview",
  protect,
  authorize("teacher", "super_admin"),
  previewAnswerSheet
);

// Download answer key as PDF
router.get(
  "/:testId/answer-sheet/pdf",
  protect,
  authorize("teacher", "super_admin"),
  downloadAnswerSheetPdf
);

// Publish answer key for eligible students
router.patch(
  "/:testId/publish-answer-sheet",
  protect,
  authorize("teacher", "super_admin"),
  publishAnswerSheet
);

// Unpublish answer key without changing question paper status
router.patch(
  "/:testId/unpublish-answer-sheet",
  protect,
  authorize("teacher", "super_admin"),
  unpublishAnswerSheet
);

// ==========================================
// ANSWER KEY - STUDENT ONLY
// Students can access only published answer keys
// after submitting their own test attempt.
// Parent access is intentionally not allowed.
// ==========================================

router.get(
  "/:testId/answer-sheet",
  protect,
  authorize("student"),
  downloadAnswerSheet
);

module.exports = router;
