
const express = require("express");
const router = express.Router();

const {
  createBook,
  getBooks,
  updateBook,
  deactivateBook,
} = require("../controllers/bookController");

const { protect, authorize } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

router.use(protect);

router.get("/", getBooks);

router.post(
  "/",
  authorize("super_admin"),
  upload.fields([
    { name: "coverImage", maxCount: 1 },
    { name: "bookPdf", maxCount: 1 },
  ]),
  createBook
);

router.put(
  "/:id",
  authorize("super_admin"),
  upload.fields([
    { name: "coverImage", maxCount: 1 },
    { name: "bookPdf", maxCount: 1 },
  ]),
  updateBook
);

router.delete("/:id", authorize("super_admin"), deactivateBook);

module.exports = router;
