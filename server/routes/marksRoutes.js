
const express = require("express");
const multer = require("multer");

const router = express.Router();

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const {
  createMarks,
  updateMarks,
  uploadExcelMarks,
  getMarks,
  getWeakStudents,
  getMyImprovement,
  getChildImprovement,
  getMyPerformance,
  getChildPerformance,
} = require("../controllers/marksController");

console.log("MARKS CONTROLLER CHECK:", {
  createMarks: typeof createMarks,
  updateMarks: typeof updateMarks,
  uploadExcelMarks: typeof uploadExcelMarks,
  getMarks: typeof getMarks,
  getWeakStudents: typeof getWeakStudents,
  getMyImprovement: typeof getMyImprovement,
  getChildImprovement: typeof getChildImprovement,
  getMyPerformance: typeof getMyPerformance,
  getChildPerformance: typeof getChildPerformance,
  protect: typeof protect,
  authorize: typeof authorize,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowedExtensions = [".xlsx", ".xls"];

    const extension = require("path")
      .extname(file.originalname)
      .toLowerCase();

    if (!allowedExtensions.includes(extension)) {
      return cb(
        new Error("Only .xlsx and .xls files are allowed.")
      );
    }

    cb(null, true);
  },
});

router.use(protect);

router.get(
  "/",
  authorize("teacher"),
  getMarks
);

// Teacher routes
router.get(
  "/teacher/weak-students",
  authorize("teacher"),
  getWeakStudents
);

router.post(
  "/",
  authorize("teacher"),
  createMarks
);

router.put(
  "/:id",
  authorize("teacher"),
  updateMarks
);

router.post(
  "/upload-excel",
  authorize("teacher"),
  upload.single("file"),
  uploadExcelMarks
);

// Student complete marks performance
router.get(
  "/my-performance",
  authorize("student"),
  getMyPerformance
);

// Parent complete child marks performance
router.get(
  "/child-performance",
  authorize("parent"),
  getChildPerformance
); 

// Student route
router.get(
  "/my-improvement",
  authorize("student"),
  getMyImprovement
);

// Parent route
router.get(
  "/child-improvement",
  authorize("parent"),
  getChildImprovement
);

module.exports = router;
