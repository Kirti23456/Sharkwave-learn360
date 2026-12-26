
const mongoose = require("mongoose");

const chapterSchema = new mongoose.Schema(
  {
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Book",
      required: true,
    },
    chapterNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    readingPdfUrl: {
      type: String,
      default: "",
    },
    animatedVideoUrl: {
      type: String,
      default: "",
    },

    // Private Question Bank PDF
    questionBankFileName: {
      type: String,
      default: "",
      select: false,
    },

    // Private Answer Key PDF
    answerKeyFileName: {
      type: String,
      default: "",
      select: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

chapterSchema.index(
  { bookId: 1, chapterNumber: 1 },
  { unique: true }
);

module.exports = mongoose.model("Chapter", chapterSchema);
