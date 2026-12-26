
const express = require("express");
const router = express.Router();

const {
  createAssignment,
  getAssignments,
  getAssignmentById,
  updateAssignment,
  deactivateAssignment,
} = require("../controllers/assignmentController");

const { protect, authorize } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

router.use(protect);

router.get("/", getAssignments);

router.get("/:id", getAssignmentById);

router.post(
  "/",
  authorize("teacher", "school_admin", "principal"),
  upload.single("assignmentFile"),
  createAssignment
);

router.put(
  "/:id",
  authorize("teacher", "school_admin", "principal"),
  upload.single("assignmentFile"),
  updateAssignment
);

router.delete(
  "/:id",
  authorize("teacher", "school_admin", "principal"),
  deactivateAssignment
);

module.exports = router;