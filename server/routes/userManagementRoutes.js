
const express = require("express");
const router = express.Router();

const {
  createTeacher,
  getTeachers,
  updateTeacher,
  deleteTeacher,
  createStudent,
  getStudents,
  updateStudent,
  deleteStudent,
  createParent,
  getParents,
  updateParent,
  deleteParent,
} = require("../controllers/userManagementController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

router.use(protect, authorize("school_admin"));

router.get("/teachers", getTeachers);
router.post("/teachers", createTeacher);
router.put("/teachers/:id", updateTeacher);
router.delete("/teachers/:id", deleteTeacher);

router.get("/students", getStudents);
router.post("/students", createStudent);
router.put("/students/:id", updateStudent);
router.delete("/students/:id", deleteStudent);


router.get("/parents", getParents);
router.post("/parents", createParent);
router.patch("/parents/:id", updateParent);
router.delete("/parents/:id", deleteParent);

module.exports = router;
