
const mongoose = require("mongoose");

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    series: {
      type: String,
      trim: true,
      default: "",
    },

    grade: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },

    subject: {
      type: String,
      required: true,
      trim: true,
    },

    edition: {
      type: String,
      trim: true,
      default: "",
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    coverImageUrl: {
      type: String,
      default: "",
    },

    bookPdfUrl: {
      type: String,
      default: "",
    },

    // Schools that are allowed to access this book
    schoolIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "School",
      },
    ],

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

bookSchema.index({ grade: 1, subject: 1, title: 1 });

bookSchema.index({
  schoolIds: 1,
  grade: 1,
  isActive: 1,
});

module.exports = mongoose.model("Book", bookSchema);