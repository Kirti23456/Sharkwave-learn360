
const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Book",
      required: true,
      index: true,
    },

    chapterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chapter",
      required: true,
      index: true,
    },

    questionNumber: {
      type: String,
      default: "",
    },

    questionText: {
      type: String,
      required: true,
      trim: true,
    },

    questionType: {
      type: String,
      enum: [
        "mcq",
        "fill_blank",
        "true_false",
        "short_answer",
        "long_answer",
        "match",
        "other",
      ],
      required: true,
    },

    options: [
      {
        label: String,
        text: String,
      },
    ],

    correctAnswer: {
      type: String,
      default: "",
    },

    answerExplanation: {
      type: String,
      default: "",
    },

    marks: {
      type: Number,
      default: 1,
      min: 0,
    },

    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard", "unclassified"],
      default: "unclassified",
    },

    source: {
      fileName: {
        type: String,
        default: "",
      },
      pageNumber: {
        type: Number,
        default: null,
      },
      sourceQuestionNumber: {
        type: String,
        default: "",
      },
    },

    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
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

questionSchema.index({
  bookId: 1,
  chapterId: 1,
  questionType: 1,
  verificationStatus: 1,
});

module.exports = mongoose.model("Question", questionSchema);
