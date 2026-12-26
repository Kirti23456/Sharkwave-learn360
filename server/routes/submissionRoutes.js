
const express = require("express");
const router = express.Router();

const {
  submitAssignment,
  getMySubmissions,
  getAssignmentSubmissions,
  gradeSubmission,
  getChildSubmissions,
  getLinkedChildren,
  downloadAssignmentFile,
  downloadSubmissionFile,
} = require("../controllers/submissionController");

const { protect, authorize } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

router.use(protect);

// Student and parent routes
router.get("/my", authorize("student"), getMySubmissions);
router.get("/children", authorize("parent"), getLinkedChildren);
router.get("/child/:studentId", authorize("parent"), getChildSubmissions);

// Secure file downloads
router.get("/files/assignment/:id", downloadAssignmentFile);
router.get("/files/submission/:id", downloadSubmissionFile);

// Student submission
router.post(
  "/:id/submit",
  authorize("student"),
  upload.single("submissionFile"),
  submitAssignment
);

// Teacher/admin submission review
router.get(
  "/:id",
  authorize("teacher", "school_admin", "principal"),
  getAssignmentSubmissions
);

router.patch(
  "/:submissionId/grade",
  authorize("teacher", "school_admin", "principal"),
  gradeSubmission
);

module.exports = router;
