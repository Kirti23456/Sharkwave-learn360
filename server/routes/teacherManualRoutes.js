const express = require("express");
const router = express.Router();

const {
  createTeacherManual,
  getTeacherManuals,
  downloadTeacherManual,
  updateTeacherManual,
  deactivateTeacherManual,
} = require("../controllers/teacherManualController");

const { protect, authorize } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

router.use(protect);

// Teachers and Super Admin: view and download
router.get("/", authorize("teacher", "super_admin"), getTeacherManuals);

router.get(
  "/:id/file",
  authorize("teacher", "super_admin"),
  downloadTeacherManual
);

// Only Super Admin: upload, update and delete
router.post(
  "/",
  authorize("super_admin"),
  upload.single("manualPdf"),
  createTeacherManual
);

router.put(
  "/:id",
  authorize("super_admin"),
  upload.single("manualPdf"),
  updateTeacherManual
);

router.delete(
  "/:id",
  authorize("super_admin"),
  deactivateTeacherManual
);

module.exports = router;