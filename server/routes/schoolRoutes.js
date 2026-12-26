
const express = require("express");
const router = express.Router();

const {
  createSchool,
  getSchools,
  updateSchoolStatus,
} = require("../controllers/schoolController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

// Only Super Admin can manage school workspaces
router.use(protect, authorize("super_admin"));

router.post("/", createSchool);
router.get("/", getSchools);
router.patch("/:id/status", updateSchoolStatus);

module.exports = router;
