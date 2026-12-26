
const mongoose = require("mongoose");

const testSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Book",
      required: true,
    },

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
      index: true,
    },

    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Section",
      default: null,
    },

    grade: {
      type: Number,
      required: true,
    },

    subject: {
      type: String,
      required: true,
      trim: true,
    },

    examName: {
      type: String,
      default: "",
      trim: true,
    },

    instructions: {
      type: String,
      default: "",
    },

    selectionMode: {
      type: String,
      enum: ["manual", "random"],
      required: true,
    },

    selectedQuestions: [
      {
        questionId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Question",
          required: true,
        },
        marks: {
          type: Number,
          required: true,
          min: 0,
        },
        order: {
          type: Number,
          required: true,
        },
      },
    ],

    totalQuestions: {
      type: Number,
      default: 0,
    },

    totalMarks: {
      type: Number,
      required: true,
      min: 1,
    },

    duration: {
      type: Number,
      required: true,
      min: 1,
    },

    testType: {
      type: String,
      enum: ["online", "printable", "both"],
      default: "both",
    },

    status: {
      type: String,
      enum: ["draft", "live", "completed", "archived"],
      default: "draft",
    },

    startDate: {
      type: Date,
      default: null,
    },

    endDate: {
      type: Date,
      default: null,
    },

    // School details printed on the question paper
    schoolName: {
      type: String,
      default: "",
      trim: true,
    },

    schoolAddress: {
      type: String,
      default: "",
      trim: true,
    },

    schoolLogoUrl: {
      type: String,
      default: "",
      trim: true,
    },

    // Official Answer Sheet Publication
    answerSheetPublished: {
      type: Boolean,
      default: false,
      index: true,
    },

    answerSheetPublishedAt: {
      type: Date,
      default: null,
    },

    answerSheetPublishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

testSchema.index({
  schoolId: 1,
  classId: 1,
  sectionId: 1,
  status: 1,
});

module.exports = mongoose.model("Test", testSchema);
