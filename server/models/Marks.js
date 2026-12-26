
const mongoose = require("mongoose");

const marksEntrySchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    obtainedMarks: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const marksSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      required: true,
      index: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },
    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Section",
      required: true,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: true,
    },
    assessmentName: {
      type: String,
      required: true,
      trim: true,
    },
    assessmentDate: {
      type: Date,
      default: Date.now,
    },
    maxMarks: {
      type: Number,
      required: true,
      min: 1,
    },
    entries: {
      type: [marksEntrySchema],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Same assessment cannot be created twice for the same class/section/subject.
marksSchema.index(
  {
    schoolId: 1,
    classId: 1,
    sectionId: 1,
    subjectId: 1,
    assessmentName: 1,
  },
  { unique: true }
);

module.exports = mongoose.model("Marks", marksSchema);
