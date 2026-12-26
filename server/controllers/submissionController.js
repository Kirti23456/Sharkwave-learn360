
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const Assignment = require("../models/Assignment");
const AssignmentSubmission = require("../models/AssignmentSubmission");
const User = require("../models/User");

const getId = (value) => {
  if (!value) return "";
  return String(value._id || value);
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const getPrivateFilePath = (filename) => {
  if (!filename || filename !== path.basename(filename)) {
    return null;
  }

  const directory = path.resolve(
    __dirname,
    "..",
    "private_uploads",
    "assignments"
  );

  const filePath = path.resolve(directory, filename);

  if (!filePath.startsWith(directory + path.sep)) {
    return null;
  }

  return filePath;
};

const deletePrivateFile = async (filename) => {
  const filePath = getPrivateFilePath(filename);

  if (!filePath) return;

  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Submission file cleanup error:", error.message);
    }
  }
};

const sendPrivateFile = async (res, filename) => {
  const filePath = getPrivateFilePath(filename);

  if (!filePath) {
    return res.status(404).json({
      message: "File not found.",
    });
  }

  try {
    await fs.promises.access(filePath, fs.constants.R_OK);

    return res.download(filePath, (error) => {
      if (error && !res.headersSent) {
        res.status(500).json({
          message: "Unable to download file.",
        });
      }
    });
  } catch (error) {
    return res.status(404).json({
      message: "File not found.",
    });
  }
};

const parentHasChild = (parent, studentId) => {
  return (parent.linkedStudents || []).some(
    (child) => getId(child) === getId(studentId)
  );
};

// Always calculate timing using the CURRENT assignment due date.
const getSubmissionTiming = (submittedAt, dueDate) => {
  return new Date(submittedAt) > new Date(dueDate)
    ? "late"
    : "on_time";
};

// Format submissions for student and parent views.
const formatSubmission = (submission) => {
  const data = submission.toObject
    ? submission.toObject()
    : { ...submission };

  if (data.assignmentId && data.submittedAt) {
    const dueDate = data.assignmentId.dueDate;

    if (dueDate) {
      data.submissionTiming = getSubmissionTiming(
        data.submittedAt,
        dueDate
      );

      data.studentSubmissionStatus = data.submissionTiming;
    }
  }

  return data;
};

const canAccessAssignment = (user, assignment) => {
  const role = user.role;

  if (getId(user.schoolId) !== getId(assignment.schoolId)) {
    return false;
  }

  if (role === "school_admin" || role === "principal") {
    return true;
  }

  if (role === "teacher") {
    return getId(assignment.createdBy) === getId(user._id);
  }

  if (role === "student") {
    return (
      getId(user.classId) === getId(assignment.classId) &&
      getId(user.sectionId) === getId(assignment.sectionId)
    );
  }

  if (role === "parent") {
    return (user.linkedStudents || []).some(
      (child) =>
        getId(child.classId) === getId(assignment.classId) &&
        getId(child.sectionId) === getId(assignment.sectionId)
    );
  }

  return false;
};

// STUDENT SUBMITS ASSIGNMENT
exports.submitAssignment = async (req, res) => {
  try {
    const assignmentId = req.params.id;

    if (!isValidId(assignmentId)) {
      if (req.file) {
        await deletePrivateFile(req.file.filename);
      }

      return res.status(400).json({
        message: "Invalid assignment ID.",
      });
    }

    const assignment = await Assignment.findOne({
      _id: assignmentId,
      schoolId: req.user.schoolId,
      isActive: true,
    });

    if (!assignment) {
      if (req.file) {
        await deletePrivateFile(req.file.filename);
      }

      return res.status(404).json({
        message: "Assignment not found.",
      });
    }

    if (
      getId(req.user.classId) !== getId(assignment.classId) ||
      getId(req.user.sectionId) !== getId(assignment.sectionId)
    ) {
      if (req.file) {
        await deletePrivateFile(req.file.filename);
      }

      return res.status(403).json({
        message: "This assignment is not assigned to your class.",
      });
    }

    const submissionText = (req.body.submissionText || "").trim();

    if (!submissionText && !req.file) {
      return res.status(400).json({
        message: "Please enter an answer or attach a file.",
      });
    }

    const existingSubmission = await AssignmentSubmission.findOne({
      assignmentId,
      studentId: req.user._id,
      schoolId: req.user.schoolId,
    });

    if (existingSubmission?.status === "graded") {
      if (req.file) {
        await deletePrivateFile(req.file.filename);
      }

      return res.status(400).json({
        message: "This assignment has already been graded.",
      });
    }

    const now = new Date();

    const submissionTiming = getSubmissionTiming(
      now,
      assignment.dueDate
    );

    const status =
      submissionTiming === "late" ? "late" : "submitted";

    let submission;

    if (existingSubmission) {
      const oldFile = existingSubmission.submissionFileUrl;

      existingSubmission.submissionText = submissionText;
      existingSubmission.status = status;
      existingSubmission.submissionTiming = submissionTiming;
      existingSubmission.submittedAt = now;

      if (req.file) {
        existingSubmission.submissionFileUrl = req.file.filename;
      }

      submission = await existingSubmission.save();

      if (req.file && oldFile) {
        await deletePrivateFile(oldFile);
      }
    } else {
      submission = await AssignmentSubmission.create({
        assignmentId,
        schoolId: req.user.schoolId,
        studentId: req.user._id,
        submissionText,
        submissionFileUrl: req.file ? req.file.filename : "",
        submittedAt: now,
        status,
        submissionTiming,
      });
    }

    return res.status(201).json({
      message: "Assignment submitted successfully.",
      submission: {
        ...submission.toObject(),
        submissionTiming,
        studentSubmissionStatus: submissionTiming,
      },
    });
  } catch (error) {
    if (req.file) {
      await deletePrivateFile(req.file.filename);
    }

    console.error("Submit assignment error:", error);

    return res.status(500).json({
      message: "Unable to submit assignment.",
    });
  }
};

// STUDENT: VIEW OWN SUBMISSIONS
exports.getMySubmissions = async (req, res) => {
  try {
    const rawSubmissions = await AssignmentSubmission.find({
      studentId: req.user._id,
      schoolId: req.user.schoolId,
    })
      .populate({
        path: "assignmentId",
        select: "title description dueDate maxMarks subjectId classId sectionId",
        populate: [
          { path: "subjectId", select: "name code" },
          { path: "classId", select: "name grade" },
          { path: "sectionId", select: "name" },
        ],
      })
      .sort({ submittedAt: -1 });

    const submissions = rawSubmissions.map(formatSubmission);

    return res.json({ submissions });
  } catch (error) {
    console.error("Get my submissions error:", error);

    return res.status(500).json({
      message: "Unable to fetch your submissions.",
    });
  }
};

// PARENT: VIEW CHILD SUBMISSIONS
exports.getChildSubmissions = async (req, res) => {
  try {
    const { studentId } = req.params;

    if (!isValidId(studentId)) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    if (!parentHasChild(req.user, studentId)) {
      return res.status(403).json({
        message: "You do not have access to this student.",
      });
    }

    const child = await User.findOne({
      _id: studentId,
      schoolId: req.user.schoolId,
      role: "student",
      isActive: true,
    });

    if (!child) {
      return res.status(404).json({
        message: "Student not found.",
      });
    }

    const rawSubmissions = await AssignmentSubmission.find({
      studentId,
      schoolId: req.user.schoolId,
    })
      .populate({
        path: "assignmentId",
        select: "title description dueDate maxMarks subjectId",
        populate: {
          path: "subjectId",
          select: "name code",
        },
      })
      .sort({ submittedAt: -1 });

    const submissions = rawSubmissions.map(formatSubmission);

    return res.json({
      child: {
        _id: child._id,
        name: child.name,
        classId: child.classId,
        sectionId: child.sectionId,
      },
      submissions,
    });
  } catch (error) {
    console.error("Get child submissions error:", error);

    return res.status(500).json({
      message: "Unable to fetch child submissions.",
    });
  }
};

// TEACHER / ADMIN: VIEW ALL STUDENTS AND THEIR SUBMISSION STATUS
exports.getAssignmentSubmissions = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid assignment ID.",
      });
    }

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
        message: "You can only view submissions for your assignments.",
      });
    }

    const students = await User.find({
      schoolId: assignment.schoolId,
      role: "student",
      classId: assignment.classId,
      sectionId: assignment.sectionId,
      isActive: true,
    })
      .select("name email admissionNumber classId sectionId")
      .sort({ name: 1 });

    const existingSubmissions = await AssignmentSubmission.find({
      assignmentId: assignment._id,
      schoolId: req.user.schoolId,
    }).populate(
      "studentId",
      "name email admissionNumber classId sectionId"
    );

    const submissionMap = new Map();

    existingSubmissions.forEach((submission) => {
      if (submission.studentId) {
        submissionMap.set(
          getId(submission.studentId),
          submission
        );
      }
    });

    const now = new Date();
    const dueDate = new Date(assignment.dueDate);

    const submissions = students.map((student) => {
      const submission = submissionMap.get(getId(student));

      if (!submission) {
        return {
          _id: null,
          studentId: student,
          isSubmitted: false,
          submittedAt: null,
          submissionText: "",
          submissionFileUrl: "",
          status: "not_submitted",
          submissionTiming: null,
          marksObtained: null,
          feedback: "",
          gradedAt: null,
          studentSubmissionStatus:
            now > dueDate ? "overdue" : "pending",
        };
      }

      // IMPORTANT:
      // Always compare original submittedAt with CURRENT dueDate.
      // Do not use the old stored submissionTiming here.
      const currentTiming = getSubmissionTiming(
        submission.submittedAt,
        dueDate
      );

      return {
        ...submission.toObject(),
        isSubmitted: true,
        submissionTiming: currentTiming,
        studentSubmissionStatus: currentTiming,
      };
    });

    const summary = {
      totalStudents: students.length,

      submitted: submissions.filter(
        (item) => item.isSubmitted
      ).length,

      onTime: submissions.filter(
        (item) =>
          item.isSubmitted &&
          item.submissionTiming === "on_time"
      ).length,

      late: submissions.filter(
        (item) =>
          item.isSubmitted &&
          item.submissionTiming === "late"
      ).length,

      pending: submissions.filter(
        (item) =>
          !item.isSubmitted &&
          item.studentSubmissionStatus === "pending"
      ).length,

      overdue: submissions.filter(
        (item) =>
          !item.isSubmitted &&
          item.studentSubmissionStatus === "overdue"
      ).length,
    };

    return res.json({
      assignment,
      summary,
      submissions,
    });
  } catch (error) {
    console.error("Get assignment submissions error:", error);

    return res.status(500).json({
      message: "Unable to fetch assignment submissions.",
    });
  }
};

// TEACHER / ADMIN: GRADE SUBMISSION
exports.gradeSubmission = async (req, res) => {
  try {
    const { marksObtained, feedback } = req.body;

    const submission = await AssignmentSubmission.findOne({
      _id: req.params.submissionId,
      schoolId: req.user.schoolId,
    });

    if (!submission) {
      return res.status(404).json({
        message: "Submission not found.",
      });
    }

    const assignment = await Assignment.findOne({
      _id: submission.assignmentId,
      schoolId: req.user.schoolId,
    });

    if (!assignment) {
      return res.status(404).json({
        message: "Related assignment not found.",
      });
    }

    if (
      req.user.role === "teacher" &&
      getId(assignment.createdBy) !== getId(req.user._id)
    ) {
      return res.status(403).json({
        message: "You cannot grade this assignment.",
      });
    }

    if (
      marksObtained === undefined ||
      marksObtained === null ||
      marksObtained === ""
    ) {
      return res.status(400).json({
        message: "Please enter marks obtained.",
      });
    }

    const marks = Number(marksObtained);

    if (
      !Number.isFinite(marks) ||
      marks < 0 ||
      marks > assignment.maxMarks
    ) {
      return res.status(400).json({
        message: `Marks must be between 0 and ${assignment.maxMarks}.`,
      });
    }

    submission.marksObtained = marks;
    submission.feedback = feedback || "";

    // Grading status is separate from timing.
    submission.status = "graded";
    submission.gradedBy = req.user._id;
    submission.gradedAt = new Date();

    await submission.save();

    const currentTiming = getSubmissionTiming(
      submission.submittedAt,
      assignment.dueDate
    );

    return res.json({
      message: "Submission graded successfully.",
      submission: {
        ...submission.toObject(),
        submissionTiming: currentTiming,
        studentSubmissionStatus: currentTiming,
      },
    });
  } catch (error) {
    console.error("Grade submission error:", error);

    return res.status(500).json({
      message: "Unable to grade submission.",
    });
  }
};

// DOWNLOAD ASSIGNMENT ATTACHMENT
exports.downloadAssignmentFile = async (req, res) => {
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

    if (!canAccessAssignment(req.user, assignment)) {
      return res.status(403).json({
        message: "You cannot access this assignment file.",
      });
    }

    if (!assignment.attachmentUrl) {
      return res.status(404).json({
        message: "No attachment available.",
      });
    }

    return sendPrivateFile(res, assignment.attachmentUrl);
  } catch (error) {
    console.error("Download assignment file error:", error);

    return res.status(500).json({
      message: "Unable to download assignment file.",
    });
  }
};

// DOWNLOAD STUDENT SUBMISSION FILE
exports.downloadSubmissionFile = async (req, res) => {
  try {
    const submission = await AssignmentSubmission.findOne({
      _id: req.params.id,
      schoolId: req.user.schoolId,
    });

    if (!submission) {
      return res.status(404).json({
        message: "Submission not found.",
      });
    }

    const assignment = await Assignment.findOne({
      _id: submission.assignmentId,
      schoolId: req.user.schoolId,
    });

    if (!assignment) {
      return res.status(404).json({
        message: "Related assignment not found.",
      });
    }

    const role = req.user.role;

    if (role === "student") {
      if (getId(submission.studentId) !== getId(req.user._id)) {
        return res.status(403).json({
          message: "You cannot access this submission file.",
        });
      }
    } else if (role === "parent") {
      if (!parentHasChild(req.user, submission.studentId)) {
        return res.status(403).json({
          message: "You cannot access this submission file.",
        });
      }
    } else if (role === "teacher") {
      if (getId(assignment.createdBy) !== getId(req.user._id)) {
        return res.status(403).json({
          message: "You cannot access this submission file.",
        });
      }
    } else if (
      role !== "school_admin" &&
      role !== "principal"
    ) {
      return res.status(403).json({
        message: "You cannot access this submission file.",
      });
    }

    if (!submission.submissionFileUrl) {
      return res.status(404).json({
        message: "No submission file available.",
      });
    }

    return sendPrivateFile(res, submission.submissionFileUrl);
  } catch (error) {
    console.error("Download submission file error:", error);

    return res.status(500).json({
      message: "Unable to download submission file.",
    });
  }
};

// PARENT: GET LINKED CHILDREN
exports.getLinkedChildren = async (req, res) => {
  try {
    const linkedIds = (req.user.linkedStudents || []).map(
      (child) => child._id || child
    );

    const children = await User.find({
      _id: { $in: linkedIds },
      schoolId: req.user.schoolId,
      role: "student",
      isActive: true,
    }).select("name classId sectionId admissionNumber");

    return res.json({ children });
  } catch (error) {
    console.error("Get linked children error:", error);

    return res.status(500).json({
      message: "Unable to fetch linked children.",
    });
  }
};