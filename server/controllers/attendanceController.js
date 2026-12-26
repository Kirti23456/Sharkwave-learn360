
const mongoose = require("mongoose");
const Attendance = require("../models/Attendance");
const User = require("../models/User");
const Class = require("../models/Class");
const Section = require("../models/Section");

// Convert YYYY-MM-DD into a consistent UTC date
const normalizeDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
};

// Check whether teacher is assigned to the class
const checkClassAccess = (user, classId) => {
  if (user.role !== "teacher") return true;

  return user.assignedClasses.some(
    (id) => id.toString() === classId.toString()
  );
};

// GET CLASSES AVAILABLE FOR ATTENDANCE
exports.getAttendanceClasses = async (req, res) => {
  try {
    let classes;

    if (req.user.role === "teacher") {
      classes = await Class.find({
        _id: { $in: req.user.assignedClasses || [] },
        schoolId: req.user.schoolId,
      }).sort({ grade: 1 });
    } else {
      classes = await Class.find({
        schoolId: req.user.schoolId,
      }).sort({ grade: 1 });
    }

    res.status(200).json({ success: true, classes });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET SECTIONS OF A CLASS
exports.getAttendanceSections = async (req, res) => {
  try {
    const { classId } = req.params;

    if (!mongoose.isValidObjectId(classId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid class ID",
      });
    }

    const parentClass = await Class.findOne({
      _id: classId,
      schoolId: req.user.schoolId,
    });

    if (!parentClass || !checkClassAccess(req.user, classId)) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to access this class",
      });
    }

    const sections = await Section.find({
      classId,
      schoolId: req.user.schoolId,
    }).sort({ name: 1 });

    res.status(200).json({ success: true, sections });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET STUDENTS OF A CLASS AND SECTION
exports.getClassStudents = async (req, res) => {
  try {
    const { classId, sectionId } = req.params;

    if (
      !mongoose.isValidObjectId(classId) ||
      !mongoose.isValidObjectId(sectionId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid class or section ID",
      });
    }

    const parentClass = await Class.findOne({
      _id: classId,
      schoolId: req.user.schoolId,
    });

    const section = await Section.findOne({
      _id: sectionId,
      classId,
      schoolId: req.user.schoolId,
    });

    if (
      !parentClass ||
      !section ||
      !checkClassAccess(req.user, classId)
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to access this class or section",
      });
    }

    const students = await User.find({
      schoolId: req.user.schoolId,
      role: "student",
      classId,
      sectionId,
      isActive: true,
    })
      .select("name admissionNumber classId sectionId")
      .sort({ name: 1 });

    res.status(200).json({ success: true, students });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// MARK OR UPDATE ATTENDANCE
exports.markAttendance = async (req, res) => {
  try {
    const { classId, sectionId, date, records } = req.body;

    if (
      !mongoose.isValidObjectId(classId) ||
      !mongoose.isValidObjectId(sectionId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid class and section are required",
      });
    }

    const attendanceDate = normalizeDate(date);

    if (!attendanceDate) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format",
      });
    }

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Attendance records are required",
      });
    }

    if (
      records.some(
        (record) =>
          !record.studentId ||
          !["present", "absent", "late"].includes(record.status)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Every student must have a valid attendance status",
      });
    }

    const parentClass = await Class.findOne({
      _id: classId,
      schoolId: req.user.schoolId,
    });

    const section = await Section.findOne({
      _id: sectionId,
      classId,
      schoolId: req.user.schoolId,
    });

    if (
      !parentClass ||
      !section ||
      !checkClassAccess(req.user, classId)
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to mark attendance for this class",
      });
    }

    const studentIds = records.map((record) => String(record.studentId));

    if (
      studentIds.some((id) => !mongoose.isValidObjectId(id)) ||
      new Set(studentIds).size !== studentIds.length
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or duplicate student IDs",
      });
    }

    const students = await User.find({
      _id: { $in: studentIds },
      schoolId: req.user.schoolId,
      role: "student",
      classId,
      sectionId,
      isActive: true,
    }).select("_id");

    if (students.length !== studentIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more students do not belong to this class and section",
      });
    }

    const operations = records.map((record) => ({
      updateOne: {
        filter: {
          schoolId: req.user.schoolId,
          studentId: record.studentId,
          date: attendanceDate,
        },
        update: {
          $set: {
            classId,
            sectionId,
            status: record.status,
            markedBy: req.user._id,
          },
        },
        upsert: true,
      },
    }));

    await Attendance.bulkWrite(operations);

    res.status(200).json({
      success: true,
      message: "Attendance saved successfully",
      totalRecords: records.length,
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message:
        error.code === 11000
          ? "Attendance was updated simultaneously. Please reload and try again."
          : error.message,
    });
  }
};

// GET CLASS ATTENDANCE REPORT
exports.getAttendanceReport = async (req, res) => {
  try {
    const { classId, sectionId, date } = req.query;

    const filter = {
      schoolId: req.user.schoolId,
    };

    if (classId) {
      if (!mongoose.isValidObjectId(classId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid class ID",
        });
      }

      if (!checkClassAccess(req.user, classId)) {
        return res.status(403).json({
          success: false,
          message: "You are not allowed to view this class",
        });
      }

      filter.classId = classId;
    } else if (req.user.role === "teacher") {
      filter.classId = { $in: req.user.assignedClasses || [] };
    }

    if (sectionId) {
      if (!mongoose.isValidObjectId(sectionId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid section ID",
        });
      }
      filter.sectionId = sectionId;
    }

    if (date) {
      const attendanceDate = normalizeDate(date);

      if (!attendanceDate) {
        return res.status(400).json({
          success: false,
          message: "Date must be in YYYY-MM-DD format",
        });
      }

      filter.date = attendanceDate;
    }

    const attendance = await Attendance.find(filter)
      .populate("studentId", "name admissionNumber")
      .populate("classId", "name grade")
      .populate("sectionId", "name")
      .populate("markedBy", "name")
      .sort({ date: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      totalRecords: attendance.length,
      attendance,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET MY OR MY CHILD'S ATTENDANCE

// GET MY OR MY CHILD'S ATTENDANCE
exports.getMyAttendance = async (req, res) => {
  try {
    let studentIds = [];

    if (req.user.role === "student") {
      studentIds = [req.user._id];
    } else if (req.user.role === "parent") {
      const requestedStudentId = req.query.studentId;

      if (
        requestedStudentId &&
        !mongoose.isValidObjectId(requestedStudentId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid student ID",
        });
      }

      if (requestedStudentId) {
        const isLinked = (req.user.linkedStudents || []).some(
          (id) => id.toString() === requestedStudentId
        );

        if (!isLinked) {
          return res.status(403).json({
            success: false,
            message: "You are not allowed to view this student's attendance",
          });
        }

        studentIds = [requestedStudentId];
      } else {
        studentIds = req.user.linkedStudents || [];
      }
    } else {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    // Validate date range
    const filter = {
      schoolId: req.user.schoolId,
      studentId: { $in: studentIds },
    };

    if (req.query.from || req.query.to) {
      const from = req.query.from
        ? normalizeDate(req.query.from)
        : null;

      const to = req.query.to
        ? normalizeDate(req.query.to)
        : null;

      if (
        (req.query.from && !from) ||
        (req.query.to && !to) ||
        (from && to && from > to)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid attendance date range",
        });
      }

      filter.date = {};

      if (from) filter.date.$gte = from;

      if (to) {
        const endDate = new Date(to);
        endDate.setUTCDate(endDate.getUTCDate() + 1);
        filter.date.$lt = endDate;
      }
    }

    // Fetch attendance
    const attendance = await Attendance.find(filter)
      .populate("studentId", "name admissionNumber")
      .populate("classId", "name grade")
      .populate("sectionId", "name")
      .sort({ date: -1 });

    // Calculate individual student summaries
    const summaries = studentIds.map((studentId) => {
      const studentRecords = attendance.filter(
        (record) =>
          record.studentId &&
          record.studentId._id.toString() === studentId.toString()
      );

      const present = studentRecords.filter(
        (record) => record.status === "present"
      ).length;

      const absent = studentRecords.filter(
        (record) => record.status === "absent"
      ).length;

      const late = studentRecords.filter(
        (record) => record.status === "late"
      ).length;

      const total = studentRecords.length;

      const percentage = total
        ? Number((((present + late) / total) * 100).toFixed(2))
        : 0;

      return {
        studentId,
        student: studentRecords[0]?.studentId || null,
        total,
        present,
        absent,
        late,
        percentage,
      };
    });

    res.status(200).json({
      success: true,
      totalRecords: attendance.length,
      attendance,
      summaries,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};