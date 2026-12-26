
const express = require("express");
const router = express.Router();

const {
  createClass,
  getClasses,
  createSection,
  getSections,
  createSubject,
  getSubjects,
} = require("../controllers/academicController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

router.use(protect);

// School Admin and Teachers can read academic data
router.get(
  "/classes",
  authorize("school_admin", "teacher"),
  getClasses
);

router.get(
  "/sections",
  authorize("school_admin", "teacher"),
  getSections
);

router.get(
  "/subjects",
  authorize("school_admin", "teacher"),
  getSubjects
);

// Only School Admin can create academic data
router.post("/classes", authorize("school_admin"), createClass);
router.post("/sections", authorize("school_admin"), createSection);
router.post("/subjects", authorize("school_admin"), createSubject);

module.exports = router;
