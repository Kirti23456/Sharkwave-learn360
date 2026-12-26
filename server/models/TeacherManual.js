
const mongoose = require("mongoose");

const teacherManualSchema = new mongoose.Schema(
  {
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Book",
      required: true,
    },

    chapterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chapter",
      default: null,
    },

    // Schools allowed to access this manual
    schoolIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "School",
        required: true,
      },
    ],

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    manualPdfUrl: {
      type: String,
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

teacherManualSchema.index({ bookId: 1, chapterId: 1 });
teacherManualSchema.index({ schoolIds: 1, isActive: 1 });

module.exports = mongoose.model("TeacherManual", teacherManualSchema);