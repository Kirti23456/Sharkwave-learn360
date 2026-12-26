
const mongoose = require("mongoose");

const subjectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    grade: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      required: true,
    },
  },
  { timestamps: true }
);

subjectSchema.index(
  { schoolId: 1, code: 1, grade: 1 },
  { unique: true }
);

module.exports = mongoose.model("Subject", subjectSchema);