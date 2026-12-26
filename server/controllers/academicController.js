
const Class = require("../models/Class");
const Section = require("../models/Section");
const Subject = require("../models/Subject");

// CREATE CLASS
const createClass = async (req, res) => {
  try {
    const { name, grade, academicYear } = req.body;

    if (!name || !grade || !academicYear) {
      return res.status(400).json({
        success: false,
        message: "Name, grade and academic year are required",
      });
    }

    const gradeNumber = Number(grade);

    if (!Number.isInteger(gradeNumber) || gradeNumber < 1 || gradeNumber > 12) {
      return res.status(400).json({
        success: false,
        message: "Grade must be between 1 and 12",
      });
    }

    if (!req.user.schoolId) {
      return res.status(403).json({
        success: false,
        message: "School workspace not assigned to this account",
      });
    }

    const newClass = await Class.create({
      name: name.trim(),
      grade: gradeNumber,
      academicYear: academicYear.trim(),
      schoolId: req.user.schoolId,
    });

    return res.status(201).json({
      success: true,
      message: "Class created successfully",
      class: newClass,
    });
  } catch (error) {
    return res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message:
        error.code === 11000
          ? "This class already exists for this academic year"
          : error.message,
    });
  }
};

// GET ALL CLASSES OF LOGGED-IN SCHOOL
const getClasses = async (req, res) => {
  try {
    const classes = await Class.find({
      schoolId: req.user.schoolId,
    }).sort({ grade: 1 });

    res.status(200).json({
      success: true,
      classes,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// CREATE SECTION
const createSection = async (req, res) => {
  try {
    const { name, classId } = req.body;

    if (!name || !classId) {
      return res.status(400).json({
        success: false,
        message: "Section name and class are required",
      });
    }

    const parentClass = await Class.findOne({
      _id: classId,
      schoolId: req.user.schoolId,
    });

    if (!parentClass) {
      return res.status(404).json({
        success: false,
        message: "Class not found in your school",
      });
    }

    const section = await Section.create({
      name: name.trim().toUpperCase(),
      classId,
      schoolId: req.user.schoolId,
    });

    res.status(201).json({
      success: true,
      message: "Section created successfully",
      section,
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message:
        error.code === 11000
          ? "This section already exists in this class"
          : error.message,
    });
  }
};

// GET SECTIONS
const getSections = async (req, res) => {
  try {
    const sections = await Section.find({
      schoolId: req.user.schoolId,
    })
      .populate("classId", "name grade academicYear")
      .sort({ name: 1 });

    res.status(200).json({
      success: true,
      sections,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// CREATE SUBJECT
const createSubject = async (req, res) => {
  try {
    const { name, code, grade } = req.body;

    if (!name || !code || !grade) {
      return res.status(400).json({
        success: false,
        message: "Subject name, code and grade are required",
      });
    }

    const gradeNumber = Number(grade);

    if (!Number.isInteger(gradeNumber) || gradeNumber < 1 || gradeNumber > 12) {
      return res.status(400).json({
        success: false,
        message: "Grade must be between 1 and 12",
      });
    }

    const subject = await Subject.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      grade: gradeNumber,
      schoolId: req.user.schoolId,
    });

    res.status(201).json({
      success: true,
      message: "Subject created successfully",
      subject,
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message:
        error.code === 11000
          ? "This subject code already exists for this grade"
          : error.message,
    });
  }
};

// GET SUBJECTS
const getSubjects = async (req, res) => {
  try {
    const subjects = await Subject.find({
      schoolId: req.user.schoolId,
    }).sort({ grade: 1, name: 1 });

    res.status(200).json({
      success: true,
      subjects,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createClass,
  getClasses,
  createSection,
  getSections,
  createSubject,
  getSubjects,
};