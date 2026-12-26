
const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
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

    date: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ["present", "absent", "late"],
      required: true,
    },

    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// One attendance record per student per day
attendanceSchema.index(
  {
    schoolId: 1,
    studentId: 1,
    date: 1,
  },
  {
    unique: true,
  }
);

// Useful for class-wise attendance reports
attendanceSchema.index({
  schoolId: 1,
  classId: 1,
  sectionId: 1,
  date: 1,
});

module.exports = mongoose.model("Attendance", attendanceSchema);
