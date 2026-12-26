
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Server root directory
const serverRoot = path.resolve(__dirname, "..");

// Public upload directories
const publicUploadDir = path.join(serverRoot, "uploads");
const booksDir = path.join(publicUploadDir, "books");
const chaptersDir = path.join(publicUploadDir, "chapters");

// Private upload directories
const privateUploadDir = path.join(serverRoot, "private_uploads");

const privateManualDir = path.join(
  privateUploadDir,
  "manuals"
);

const assignmentsDir = path.join(
  privateUploadDir,
  "assignments"
);

const questionBankDir = path.join(
  privateUploadDir,
  "question_banks"
);

const answerKeyDir = path.join(
  privateUploadDir,
  "answer_keys"
);

// Create all required directories automatically
const directories = [
  publicUploadDir,
  booksDir,
  chaptersDir,
  privateUploadDir,
  privateManualDir,
  assignmentsDir,
  questionBankDir,
  answerKeyDir,
];

directories.forEach((directory) => {
  if (!fs.existsSync(directory)) {
    fs.mkdirSync(directory, { recursive: true });
  }
});

// Select upload directory according to file field name
const getUploadDirectory = (fieldName) => {
  switch (fieldName) {
    case "coverImage":
    case "bookPdf":
      return booksDir;

    case "manualPdf":
      return privateManualDir;

    case "readingPdf":
    case "animatedVideo":
      return chaptersDir;

    case "assignmentFile":
    case "submissionFile":
      return assignmentsDir;

    case "questionBankPdf":
      return questionBankDir;

    case "answerKeyPdf":
      return answerKeyDir;

    default:
      return chaptersDir;
  }
};

// Multer disk storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDirectory = getUploadDirectory(file.fieldname);
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const uniqueName =
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      extension;

    cb(null, uniqueName);
  },
});

// Allowed file types
const allowedTypes = {
  coverImage: [
    "image/jpeg",
    "image/png",
    "image/webp",
  ],

  bookPdf: [
    "application/pdf",
  ],

  manualPdf: [
    "application/pdf",
  ],

  readingPdf: [
    "application/pdf",
  ],

  animatedVideo: [
    "video/mp4",
    "video/webm",
  ],

  assignmentFile: [
    "application/pdf",
    "image/jpeg",
    "image/png",
  ],

  submissionFile: [
    "application/pdf",
    "image/jpeg",
    "image/png",
  ],

  questionBankPdf: [
    "application/pdf",
  ],

  answerKeyPdf: [
    "application/pdf",
  ],
};

// File validation
const fileFilter = (req, file, cb) => {
  const allowed = allowedTypes[file.fieldname];

  if (!allowed) {
    return cb(
      new Error("Unsupported file upload field: " + file.fieldname),
      false
    );
  }

  if (!allowed.includes(file.mimetype)) {
    return cb(
      new Error("Invalid file type for " + file.fieldname),
      false
    );
  }

  cb(null, true);
};

// Multer upload middleware
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 1024 * 1024 * 1024, // 1 GB
  },
});

module.exports = upload;
