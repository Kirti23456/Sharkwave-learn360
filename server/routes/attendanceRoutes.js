
const express = require("express");
const router = express.Router();

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const {
  getAttendanceClasses,
  getAttendanceSections,
  getClassStudents,
  markAttendance,
  getAttendanceReport,
  getMyAttendance,
} = require("../controllers/attendanceController");

router.use(protect);

// Teacher, School Admin and Principal
router.get(
  "/classes",
  authorize("teacher", "school_admin", "principal"),
  getAttendanceClasses
);

router.get(
  "/classes/:classId/sections",
  authorize("teacher", "school_admin", "principal"),
  getAttendanceSections
);

router.get(
  "/classes/:classId/sections/:sectionId/students",
  authorize("teacher", "school_admin", "principal"),
  getClassStudents
);

// Only Teacher can mark attendance
router.post(
  "/mark",
  authorize("teacher"),
  markAttendance
);

// Teacher, School Admin and Principal
router.get(
  "/report",
  authorize("teacher", "school_admin", "principal"),
  getAttendanceReport
);

// Student and Parent
router.get(
  "/my",
  authorize("student", "parent"),
  getMyAttendance
);

module.exports = router;