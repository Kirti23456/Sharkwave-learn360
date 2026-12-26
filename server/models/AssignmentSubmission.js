
const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
  {
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assignment",
      required: true,
    },
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    submissionText: {
      type: String,
      default: "",
      trim: true,
    },
    submissionFileUrl: {
      type: String,
      default: "",
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ["submitted", "late", "graded"],
      default: "submitted",
    },

    // No default: old submissions can be classified using submittedAt.
    submissionTiming: {
      type: String,
      enum: ["on_time", "late"],
    },

    marksObtained: {
      type: Number,
      min: 0,
      default: null,
    },
    feedback: {
      type: String,
      default: "",
    },
    gradedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    gradedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

submissionSchema.index(
  { assignmentId: 1, studentId: 1 },
  { unique: true }
);

submissionSchema.index({
  schoolId: 1,
  assignmentId: 1,
  submissionTiming: 1,
});

module.exports = mongoose.model(
  "AssignmentSubmission",
  submissionSchema
);
