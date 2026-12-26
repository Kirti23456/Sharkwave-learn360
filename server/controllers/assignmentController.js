
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
const User = require("../models/User");
const Assignment = require("../models/Assignment");
const Class = require("../models/Class");
const Section = require("../models/Section");
const Subject = require("../models/Subject");

const getId = (value) => {
  if (!value) return "";
  return String(value._id || value);
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const deleteAssignmentFile = async (filename) => {
  if (!filename) return;

  const safeName = path.basename(filename);
  const filePath = path.resolve(
    __dirname,
    "..",
    "private_uploads",
    "assignments",
    safeName
  );

  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Assignment file cleanup error:", error.message);
    }
  }
};

const teacherHasAccess = (user, classId, subjectId) => {
  const assignedClasses = user.assignedClasses || [];
  const assignedSubjects = user.assignedSubjects || [];

  const classAllowed = assignedClasses.some(
    (item) => getId(item) === getId(classId)
  );

  const subjectAllowed = assignedSubjects.some(
    (item) => getId(item) === getId(subjectId)
  );

  return classAllowed && subjectAllowed;
};

const validateAcademicSelection = async (
  schoolId,
  classId,
  sectionId,
  subjectId
) => {
  const [classData, sectionData, subjectData] = await Promise.all([
    Class.findOne({ _id: classId, schoolId }),
    Section.findOne({ _id: sectionId, schoolId }),
    Subject.findOne({ _id: subjectId, schoolId }),
  ]);

  if (!classData || !sectionData || !subjectData) {
    return {
      valid: false,
      message: "Invalid class, section or subject selection.",
    };
  }

  if (getId(sectionData.classId) !== getId(classData._id)) {
    return {
      valid: false,
      message: "Selected section does not belong to this class.",
    };
  }

  if (
    String(subjectData.grade).trim().toLowerCase() !==
    String(classData.grade).trim().toLowerCase()
  ) {
    return {
      valid: false,
      message: "Selected subject does not belong to this class grade.",
    };
  }

  return { valid: true };
};

// CREATE ASSIGNMENT
exports.createAssignment = async (req, res) => {
  try {
    const {
      classId,
      sectionId,
      subjectId,
      title,
      description,
      instructions,
      dueDate,
      maxMarks,
    } = req.body;

    const schoolId = req.user.schoolId;

    if (!schoolId) {
      if (req.file) await deleteAssignmentFile(req.file.filename);
      return res.status(400).json({
        message: "School information is missing.",
      });
    }

    if (
      !classId ||
      !sectionId ||
      !subjectId ||
      !title ||
      !description ||
      !dueDate
    ) {
      if (req.file) await deleteAssignmentFile(req.file.filename);
      return res.status(400).json({
        message: "Please provide all required assignment details.",
      });
    }

    if (![classId, sectionId, subjectId].every(isValidId)) {
      if (req.file) await deleteAssignmentFile(req.file.filename);
      return res.status(400).json({
        message: "Invalid class, section or subject ID.",
      });
    }

    const parsedDueDate = new Date(dueDate);

    if (Number.isNaN(parsedDueDate.getTime())) {
      if (req.file) await deleteAssignmentFile(req.file.filename);
      return res.status(400).json({
        message: "Invalid due date.",
      });
    }

    const marks = maxMarks === undefined ? 100 : Number(maxMarks);

    if (!Number.isFinite(marks) || marks < 1) {
      if (req.file) await deleteAssignmentFile(req.file.filename);
      return res.status(400).json({
        message: "Maximum marks must be at least 1.",
      });
    }

    const selection = await validateAcademicSelection(
      schoolId,
      classId,
      sectionId,
      subjectId
    );

    if (!selection.valid) {
      if (req.file) await deleteAssignmentFile(req.file.filename);
      return res.status(400).json({
        message: selection.message,
      });
    }

    if (
      req.user.role === "teacher" &&
      !teacherHasAccess(req.user, classId, subjectId)
    ) {
      if (req.file) await deleteAssignmentFile(req.file.filename);
      return res.status(403).json({
        message: "You are not assigned to this class or subject.",
      });
    }

    const assignment = await Assignment.create({
      schoolId,
      createdBy: req.user._id,
      classId,
      sectionId,
      subjectId,
      title: title.trim(),
      description: description.trim(),
      instructions: instructions || "",
      dueDate: parsedDueDate,
      maxMarks: marks,
      attachmentUrl: req.file ? req.file.filename : "",
    });

    return res.status(201).json({
      message: "Assignment created successfully.",
      assignment,
    });
  } catch (error) {
    if (req.file) await deleteAssignmentFile(req.file.filename);

    console.error("Create assignment error:", error);

    return res.status(500).json({
      message: "Unable to create assignment.",
    });
  }
};

// GET ASSIGNMENTS
exports.getAssignments = async (req, res) => {
  try {
    const { role, schoolId } = req.user;

    if (!schoolId) {
      return res.status(400).json({
        message: "School information is missing.",
      });
    }

    const filter = {
      schoolId,
      isActive: true,
    };

    if (role === "teacher") {
      filter.createdBy = req.user._id;
    }

    if (role === "student") {
      if (!req.user.classId || !req.user.sectionId) {
        return res.json({ assignments: [] });
      }

      filter.classId = req.user.classId;
      filter.sectionId = req.user.sectionId;
    }

   if (role === "parent") {
  const linkedIds = (req.user.linkedStudents || []).map(
    (child) => child._id || child
  );

  const children = await User.find({
    _id: { $in: linkedIds },
    schoolId,
    role: "student",
    isActive: true,
  }).select("classId sectionId");

  if (!children.length) {
    return res.json({ assignments: [] });
  }

  filter.$or = children
    .filter((child) => child.classId && child.sectionId)
    .map((child) => ({
      classId: child.classId,
      sectionId: child.sectionId,
    }));

  if (!filter.$or.length) {
    return res.json({ assignments: [] });
  }
}
    const assignments = await Assignment.find(filter)
      .populate("classId", "name grade")
      .populate("sectionId", "name")
      .populate("subjectId", "name code")
      .populate("createdBy", "name role")
      .sort({ dueDate: 1, createdAt: -1 });

    return res.json({ assignments });
  } catch (error) {
    console.error("Get assignments error:", error);

    return res.status(500).json({
      message: "Unable to fetch assignments.",
    });
  }
};

// GET SINGLE ASSIGNMENT
exports.getAssignmentById = async (req, res) => {
  try {
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      schoolId: req.user.schoolId,
      isActive: true,
    })
      .populate("classId", "name grade")
      .populate("sectionId", "name")
      .populate("subjectId", "name code")
      .populate("createdBy", "name role");

    if (!assignment) {
      return res.status(404).json({
        message: "Assignment not found.",
      });
    }

    const role = req.user.role;

    if (role === "student") {
      if (
        getId(req.user.classId) !== getId(assignment.classId) ||
        getId(req.user.sectionId) !== getId(assignment.sectionId)
      ) {
        return res.status(403).json({
          message: "You cannot access this assignment.",
        });
      }
    }

    if (role === "parent") {
      const linkedStudents = req.user.linkedStudents || [];

      const hasAccess = linkedStudents.some(
        (child) =>
          getId(child.classId) === getId(assignment.classId) &&
          getId(child.sectionId) === getId(assignment.sectionId)
      );

      if (!hasAccess) {
        return res.status(403).json({
          message: "You cannot access this assignment.",
        });
      }
    }

    if (
      role === "teacher" &&
      getId(assignment.createdBy) !== getId(req.user._id)
    ) {
      return res.status(403).json({
        message: "You cannot access this assignment.",
      });
    }

    return res.json({ assignment });
  } catch (error) {
    console.error("Get assignment error:", error);

    return res.status(500).json({
      message: "Unable to fetch assignment.",
    });
  }
};

// UPDATE ASSIGNMENT
exports.updateAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      schoolId: req.user.schoolId,
      isActive: true,
    });

    if (!assignment) {
      if (req.file) await deleteAssignmentFile(req.file.filename);

      return res.status(404).json({
        message: "Assignment not found.",
      });
    }

    if (
      req.user.role === "teacher" &&
      getId(assignment.createdBy) !== getId(req.user._id)
    ) {
      if (req.file) await deleteAssignmentFile(req.file.filename);

      return res.status(403).json({
        message: "You can only update assignments created by you.",
      });
    }

    const classId = req.body.classId || assignment.classId;
    const sectionId = req.body.sectionId || assignment.sectionId;
    const subjectId = req.body.subjectId || assignment.subjectId;

    const selection = await validateAcademicSelection(
      req.user.schoolId,
      classId,
      sectionId,
      subjectId
    );

    if (!selection.valid) {
      if (req.file) await deleteAssignmentFile(req.file.filename);

      return res.status(400).json({
        message: selection.message,
      });
    }

    if (
      req.user.role === "teacher" &&
      !teacherHasAccess(req.user, classId, subjectId)
    ) {
      if (req.file) await deleteAssignmentFile(req.file.filename);

      return res.status(403).json({
        message: "You are not assigned to this class or subject.",
      });
    }

    if (req.body.dueDate) {
      const parsedDueDate = new Date(req.body.dueDate);

      if (Number.isNaN(parsedDueDate.getTime())) {
        if (req.file) await deleteAssignmentFile(req.file.filename);

        return res.status(400).json({
          message: "Invalid due date.",
        });
      }

      assignment.dueDate = parsedDueDate;
    }

    if (req.body.maxMarks !== undefined) {
      const marks = Number(req.body.maxMarks);

      if (!Number.isFinite(marks) || marks < 1) {
        if (req.file) await deleteAssignmentFile(req.file.filename);

        return res.status(400).json({
          message: "Maximum marks must be at least 1.",
        });
      }

      assignment.maxMarks = marks;
    }

    assignment.classId = classId;
    assignment.sectionId = sectionId;
    assignment.subjectId = subjectId;

    if (req.body.title !== undefined) {
      assignment.title = req.body.title.trim();
    }

    if (req.body.description !== undefined) {
      assignment.description = req.body.description.trim();
    }

    if (req.body.instructions !== undefined) {
      assignment.instructions = req.body.instructions;
    }

    if (req.file) {
      const oldFile = assignment.attachmentUrl;
      assignment.attachmentUrl = req.file.filename;

      await deleteAssignmentFile(oldFile);
    }

    await assignment.save();

    return res.json({
      message: "Assignment updated successfully.",
      assignment,
    });
  } catch (error) {
    if (req.file) await deleteAssignmentFile(req.file.filename);

    console.error("Update assignment error:", error);

    return res.status(500).json({
      message: "Unable to update assignment.",
    });
  }
};

// DEACTIVATE ASSIGNMENT
exports.deactivateAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      schoolId: req.user.schoolId,
      isActive: true,
    });

    if (!assignment) {
      return res.status(404).json({
        message: "Assignment not found.",
      });
    }

    if (
      req.user.role === "teacher" &&
      getId(assignment.createdBy) !== getId(req.user._id)
    ) {
      return res.status(403).json({
        message: "You can only delete assignments created by you.",
      });
    }

    assignment.isActive = false;
    await assignment.save();

    return res.json({
      message: "Assignment deactivated successfully.",
    });
  } catch (error) {
    console.error("Deactivate assignment error:", error);

    return res.status(500).json({
      message: "Unable to deactivate assignment.",
    });
  }
};