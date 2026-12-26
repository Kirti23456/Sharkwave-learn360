
const mongoose = require("mongoose");
const XLSX = require("xlsx");

const Marks = require("../models/Marks");
const User = require("../models/User");
const Class = require("../models/Class");
const Section = require("../models/Section");
const Subject = require("../models/Subject");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const hasAssigned = (list, id) =>
  (list || []).some((item) => item.toString() === id.toString());

const checkTeacherAccess = (teacher, classId, subjectId) => {
  if (
    !hasAssigned(teacher.assignedClasses, classId) ||
    !hasAssigned(teacher.assignedSubjects, subjectId)
  ) {
    return false;
  }

  return true;
};

const validateAcademicSelection = async (
  schoolId,
  classId,
  sectionId,
  subjectId
) => {
  const [classDoc, sectionDoc, subjectDoc] = await Promise.all([
    Class.findOne({ _id: classId, schoolId }),
    Section.findOne({ _id: sectionId, schoolId, classId }),
    Subject.findOne({ _id: subjectId, schoolId }),
  ]);

  if (!classDoc || !sectionDoc || !subjectDoc) {
    return {
      valid: false,
      message: "Invalid class, section or subject selection.",
    };
  }

  if (classDoc.grade !== subjectDoc.grade) {
    return {
      valid: false,
      message: "Selected subject does not belong to this class grade.",
    };
  }

  return {
    valid: true,
    classDoc,
    sectionDoc,
    subjectDoc,
  };
};

const validateEntries = async (
  schoolId,
  classId,
  sectionId,
  maxMarks,
  entries
) => {
  if (!Array.isArray(entries) || entries.length === 0) {
    return {
      valid: false,
      message: "Please provide marks for at least one student.",
    };
  }

  const seen = new Set();

  for (const entry of entries) {
    if (!entry.studentId || !isValidId(entry.studentId)) {
      return {
        valid: false,
        message: "Invalid student ID found.",
      };
    }

    const studentId = entry.studentId.toString();

    if (seen.has(studentId)) {
      return {
        valid: false,
        message: "Duplicate student entries are not allowed.",
      };
    }

    seen.add(studentId);

    const obtainedMarks = Number(entry.obtainedMarks);

    if (
      !Number.isFinite(obtainedMarks) ||
      obtainedMarks < 0 ||
      obtainedMarks > maxMarks
    ) {
      return {
        valid: false,
        message: "Obtained marks must be between 0 and maximum marks.",
      };
    }
  }

  const studentIds = [...seen];

  const validStudents = await User.find({
    _id: { $in: studentIds },
    schoolId,
    role: "student",
    classId,
    sectionId,
    isActive: true,
  }).select("_id");

  if (validStudents.length !== studentIds.length) {
    return {
      valid: false,
      message:
        "Some students do not belong to the selected class and section.",
    };
  }

  return { valid: true };
};

// ==========================================
// SAVE MARKS
// ==========================================

const saveMarks = async (req, res, existingId = null) => {
  try {
    const {
      classId,
      sectionId,
      subjectId,
      assessmentName,
      assessmentDate,
      maxMarks,
      entries,
    } = req.body;

    if (
      !classId ||
      !sectionId ||
      !subjectId ||
      !assessmentName ||
      !maxMarks ||
      !Array.isArray(entries)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required assessment details.",
      });
    }

    if (
      !isValidId(classId) ||
      !isValidId(sectionId) ||
      !isValidId(subjectId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid academic selection.",
      });
    }

    const maximum = Number(maxMarks);

    if (!Number.isFinite(maximum) || maximum <= 0) {
      return res.status(400).json({
        success: false,
        message: "Maximum marks must be greater than zero.",
      });
    }

    const teacher = req.user;

    if (!checkTeacherAccess(teacher, classId, subjectId)) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this class or subject.",
      });
    }

    const selection = await validateAcademicSelection(
      teacher.schoolId,
      classId,
      sectionId,
      subjectId
    );

    if (!selection.valid) {
      return res.status(400).json({
        success: false,
        message: selection.message,
      });
    }

    const validation = await validateEntries(
      teacher.schoolId,
      classId,
      sectionId,
      maximum,
      entries
    );

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const normalizedEntries = entries.map((entry) => ({
      studentId: entry.studentId,
      obtainedMarks: Number(entry.obtainedMarks),
    }));

    const identity = {
      schoolId: teacher.schoolId,
      classId,
      sectionId,
      subjectId,
      assessmentName: assessmentName.trim(),
    };

    let marks;

    if (existingId) {
      if (!isValidId(existingId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid assessment ID.",
        });
      }

      marks = await Marks.findOne({
        _id: existingId,
        schoolId: teacher.schoolId,
        isActive: true,
      });

      if (!marks) {
        return res.status(404).json({
          success: false,
          message: "Assessment not found.",
        });
      }

      if (
        !checkTeacherAccess(
          teacher,
          marks.classId,
          marks.subjectId
        )
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot update this assessment.",
        });
      }

      Object.assign(marks, identity);
      marks.maxMarks = maximum;
      marks.entries = normalizedEntries;

      marks.assessmentDate = assessmentDate
        ? new Date(assessmentDate)
        : marks.assessmentDate;

      marks.updatedBy = teacher._id;

      await marks.save();
    } else {
      marks = await Marks.findOneAndUpdate(
        identity,
        {
          $set: {
            maxMarks: maximum,
            entries: normalizedEntries,
            assessmentDate: assessmentDate
              ? new Date(assessmentDate)
              : new Date(),
            updatedBy: teacher._id,
            isActive: true,
          },
          $setOnInsert: {
            createdBy: teacher._id,
          },
        },
        {
          returnDocument: "after",
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );
    }

    return res.status(existingId ? 200 : 201).json({
      success: true,
      message: existingId
        ? "Assessment marks updated successfully."
        : "Assessment marks saved successfully.",
      marks,
    });
  } catch (error) {
    console.error("Save marks error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save marks.",
    });
  }
};

// Manual marks entry
exports.createMarks = async (req, res) => {
  return saveMarks(req, res, req.body.assessmentId || null);
};

// Update existing assessment
exports.updateMarks = async (req, res) => {
  return saveMarks(req, res, req.params.id);
};

// ==========================================
// EXCEL UPLOAD
// ==========================================


exports.uploadExcelMarks = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an Excel file.",
      });
    }

    const {
      classId,
      sectionId,
      subjectId,
      assessmentName,
      assessmentDate,
      maxMarks,
      assessmentId,
    } = req.body;

    if (
      !classId ||
      !sectionId ||
      !subjectId ||
      !assessmentName ||
      !maxMarks
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all assessment details before uploading.",
      });
    }

    const maximum = Number(maxMarks);

    if (!Number.isFinite(maximum) || maximum <= 0) {
      return res.status(400).json({
        success: false,
        message: "Maximum marks must be greater than zero.",
      });
    }

    if (
      !isValidId(classId) ||
      !isValidId(sectionId) ||
      !isValidId(subjectId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid class, section or subject.",
      });
    }

    const teacher = req.user;

    if (!checkTeacherAccess(teacher, classId, subjectId)) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this class or subject.",
      });
    }

    const selection = await validateAcademicSelection(
      teacher.schoolId,
      classId,
      sectionId,
      subjectId
    );

    if (!selection.valid) {
      return res.status(400).json({
        success: false,
        message: selection.message,
      });
    }

    // Fetch only students from the selected class and section.
    const students = await User.find({
      schoolId: teacher.schoolId,
      classId,
      sectionId,
      role: "student",
      isActive: true,
    }).select("_id name admissionNumber email");

    if (!students.length) {
      return res.status(400).json({
        success: false,
        message: "No active students found in this class and section.",
      });
    }

    const normalizeValue = (value) =>
      String(value ?? "")
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "");

    const admissionMap = new Map();
    const emailMap = new Map();

    students.forEach((student) => {
      if (student.admissionNumber) {
        admissionMap.set(
          normalizeValue(student.admissionNumber),
          student
        );
      }

      if (student.email) {
        emailMap.set(
          normalizeValue(student.email),
          student
        );
      }
    });

    const workbook = XLSX.read(req.file.buffer, {
      type: "buffer",
      cellDates: true,
    });

    const firstSheetName = workbook.SheetNames[0];

    if (!firstSheetName) {
      return res.status(400).json({
        success: false,
        message: "Excel workbook does not contain a sheet.",
      });
    }

    const firstSheet = workbook.Sheets[firstSheetName];

    const rows = XLSX.utils.sheet_to_json(firstSheet, {
      defval: "",
      raw: false,
    });

    // Ignore completely blank rows.
    const validRows = rows.filter((row) =>
      Object.values(row).some(
        (value) => String(value ?? "").trim() !== ""
      )
    );

    if (!validRows.length) {
      return res.status(400).json({
        success: false,
        message: "No student records found in Excel.",
      });
    }

    const entries = [];
    const processedStudents = new Set();

    for (let index = 0; index < validRows.length; index++) {
      const row = validRows[index];
      const normalized = {};

      Object.keys(row).forEach((key) => {
        normalized[
          key.toLowerCase().replace(/[^a-z0-9]/g, "")
        ] = row[key];
      });

      const admissionNumber =
        normalized.admissionnumber ||
        normalized.admissionno ||
        normalized.rollnumber ||
        normalized.rollno;

      const email = normalized.email;

      const obtainedValue =
        normalized.obtainedmarks ??
        normalized.marksobtained ??
        normalized.marks;

      if (!admissionNumber && !email) {
        return res.status(400).json({
          success: false,
          message: `Student identifier missing in Excel row ${index + 2}.`,
        });
      }

      if (
        obtainedValue === "" ||
        obtainedValue === undefined ||
        obtainedValue === null
      ) {
        return res.status(400).json({
          success: false,
          message: `Obtained Marks missing in Excel row ${index + 2}.`,
        });
      }

      let student = null;

      if (admissionNumber) {
        student = admissionMap.get(
          normalizeValue(admissionNumber)
        );
      }

      if (!student && email) {
        student = emailMap.get(normalizeValue(email));
      }

      if (!student) {
        return res.status(400).json({
          success: false,
          message: `Student not found in selected class for ${admissionNumber || email}.`,
        });
      }

      const studentId = student._id.toString();

      if (processedStudents.has(studentId)) {
        return res.status(400).json({
          success: false,
          message: `Duplicate entry found for ${student.name} in Excel.`,
        });
      }

      processedStudents.add(studentId);

      const obtainedMarks = Number(
        String(obtainedValue).trim()
      );

      if (
        !Number.isFinite(obtainedMarks) ||
        obtainedMarks < 0 ||
        obtainedMarks > maximum
      ) {
        return res.status(400).json({
          success: false,
          message: `Invalid marks for ${student.name}. Marks must be between 0 and ${maximum}.`,
        });
      }

      entries.push({
        studentId,
        obtainedMarks,
      });
    }

    // Use the existing assessment ID when updating.
    req.body.entries = entries;

    return saveMarks(
      req,
      res,
      assessmentId || null
    );
  } catch (error) {
    console.error("Excel marks upload error:", error);

    return res.status(500).json({
      success: false,
      message:
        error.message || "Unable to upload Excel marks.",
    });
  }
};


// ==========================================
// SHARED IMPROVEMENT CALCULATION
// ==========================================

const calculateImprovement = async (schoolId, studentIds = null) => {
  const filter = {
    schoolId,
    isActive: true,
  };

  if (studentIds) {
    filter["entries.studentId"] = { $in: studentIds };
  }

  const assessments = await Marks.find(filter)
    .populate("subjectId", "name code")
    .populate("classId", "name grade")
    .populate("sectionId", "name")
    .populate(
      "entries.studentId",
      "name admissionNumber classId sectionId"
    );

  const resultMap = new Map();

  for (const assessment of assessments) {
    if (!assessment.subjectId) continue;

    for (const entry of assessment.entries) {
      if (!entry.studentId) continue;

      const studentId = entry.studentId._id.toString();

      if (
        studentIds &&
        !studentIds.some((id) => id.toString() === studentId)
      ) {
        continue;
      }

      const key = `${studentId}_${assessment.subjectId._id}`;

      if (!resultMap.has(key)) {
        resultMap.set(key, {
          student: entry.studentId,
          subject: assessment.subjectId,
          class: assessment.classId,
          section: assessment.sectionId,
          totalObtained: 0,
          totalMaximum: 0,
          assessmentsCount: 0,
        });
      }

      const item = resultMap.get(key);

      item.totalObtained += entry.obtainedMarks;
      item.totalMaximum += assessment.maxMarks;
      item.assessmentsCount += 1;
    }
  }

  return [...resultMap.values()].map((item) => ({
    ...item,
    averagePercentage:
      item.totalMaximum > 0
        ? Number(
            (
              (item.totalObtained / item.totalMaximum) *
              100
            ).toFixed(2)
          )
        : 0,
  }));
};

// ==========================================
// TEACHER: WEAK STUDENTS
// ==========================================

exports.getWeakStudents = async (req, res) => {
  try {
    const teacher = req.user;

    const assessments = await Marks.find({
      schoolId: teacher.schoolId,
      isActive: true,
    })
      .populate("subjectId", "name code")
      .populate("classId", "name grade")
      .populate("sectionId", "name")
      .populate("entries.studentId", "name admissionNumber");

    const assignedClasses = (teacher.assignedClasses || []).map(String);
    const assignedSubjects = (teacher.assignedSubjects || []).map(String);

    const totals = new Map();

    for (const assessment of assessments) {
      if (!assessment.classId || !assessment.subjectId) continue;

      if (
        !assignedClasses.includes(assessment.classId._id.toString()) ||
        !assignedSubjects.includes(assessment.subjectId._id.toString())
      ) {
        continue;
      }

      if (
        req.query.classId &&
        assessment.classId._id.toString() !== req.query.classId
      ) {
        continue;
      }

      if (
        req.query.sectionId &&
        assessment.sectionId?._id.toString() !== req.query.sectionId
      ) {
        continue;
      }

      if (
        req.query.subjectId &&
        assessment.subjectId._id.toString() !== req.query.subjectId
      ) {
        continue;
      }

      for (const entry of assessment.entries) {
        if (!entry.studentId) continue;

        const key = `${entry.studentId._id}_${assessment.subjectId._id}`;

        if (!totals.has(key)) {
          totals.set(key, {
            student: entry.studentId,
            subject: assessment.subjectId,
            class: assessment.classId,
            section: assessment.sectionId,
            totalObtained: 0,
            totalMaximum: 0,
            assessmentsCount: 0,
          });
        }

        const item = totals.get(key);

        item.totalObtained += entry.obtainedMarks;
        item.totalMaximum += assessment.maxMarks;
        item.assessmentsCount += 1;
      }
    }

    const weakStudents = [...totals.values()]
      .map((item) => ({
        ...item,
        averagePercentage:
          item.totalMaximum > 0
            ? Number(
                (
                  (item.totalObtained / item.totalMaximum) *
                  100
                ).toFixed(2)
              )
            : 0,
      }))
      .filter((item) => item.averagePercentage < 30);

    return res.json({
      success: true,
      count: weakStudents.length,
      weakStudents,
    });
  } catch (error) {
    console.error("Weak students error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch weak students.",
    });
  }
};

// ==========================================
// STUDENT: MY IMPROVEMENT
// ==========================================

exports.getMyImprovement = async (req, res) => {
  try {
    const data = await calculateImprovement(req.user.schoolId, [
      req.user._id,
    ]);

    const improvement = data.filter(
      (item) => item.averagePercentage < 30
    );

    return res.json({
      success: true,
      count: improvement.length,
      improvement,
    });
  } catch (error) {
    console.error("My improvement error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch improvement details.",
    });
  }
};

// ==========================================
// PARENT: CHILD IMPROVEMENT
// ==========================================

exports.getChildImprovement = async (req, res) => {
  try {
    const children = req.user.linkedStudents || [];

    if (!children.length) {
      return res.json({
        success: true,
        improvement: [],
      });
    }

    const requestedChildId = req.query.childId;

    let childIds = children;

    if (requestedChildId) {
      if (
        !isValidId(requestedChildId) ||
        !children.some((id) => id.toString() === requestedChildId)
      ) {
        return res.status(403).json({
          success: false,
          message: "You do not have access to this student.",
        });
      }

      childIds = [requestedChildId];
    }

    const validChildren = await User.find({
      _id: { $in: childIds },
      schoolId: req.user.schoolId,
      role: "student",
      isActive: true,
    }).select("_id");

    const data = await calculateImprovement(
      req.user.schoolId,
      validChildren.map((child) => child._id)
    );

    const improvement = data.filter(
      (item) => item.averagePercentage < 30
    );

    return res.json({
      success: true,
      count: improvement.length,
      improvement,
    });
  } catch (error) {
    console.error("Child improvement error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch child improvement details.",
    });
  }
};

// ==========================================
// TEACHER: GET SAVED ASSESSMENTS
// ==========================================

exports.getMarks = async (req, res) => {
  try {
    const teacher = req.user;

    const { classId, sectionId, subjectId } = req.query;

    if (!classId || !sectionId || !subjectId) {
      return res.status(400).json({
        success: false,
        message: "Please select class, section and subject.",
      });
    }

    if (
      !isValidId(classId) ||
      !isValidId(sectionId) ||
      !isValidId(subjectId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid academic selection.",
      });
    }

    if (!checkTeacherAccess(teacher, classId, subjectId)) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this class or subject.",
      });
    }

    const selection = await validateAcademicSelection(
      teacher.schoolId,
      classId,
      sectionId,
      subjectId
    );

    if (!selection.valid) {
      return res.status(400).json({
        success: false,
        message: selection.message,
      });
    }

    const marks = await Marks.find({
      schoolId: teacher.schoolId,
      classId,
      sectionId,
      subjectId,
      isActive: true,
    })
      .populate("entries.studentId", "name admissionNumber")
      .sort({ assessmentDate: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: marks.length,
      marks,
    });
  } catch (error) {
    console.error("Get marks error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load saved assessments.",
    });
  }
};

// ==========================================
// COMPLETE PERFORMANCE CALCULATION
// ==========================================

const calculateStudentPerformance = async (schoolId, studentId) => {
  const assessments = await Marks.find({
    schoolId,
    isActive: true,
    "entries.studentId": studentId,
  })
    .populate("subjectId", "name code")
    .populate("classId", "name grade")
    .populate("sectionId", "name")
    .sort({ assessmentDate: -1, createdAt: -1 });

  const subjectMap = new Map();
  const allAssessments = [];

  let overallObtained = 0;
  let overallMaximum = 0;

  for (const assessment of assessments) {
    const entry = assessment.entries.find(
      (item) =>
        item.studentId &&
        item.studentId.toString() === studentId.toString()
    );

    if (!entry || !assessment.subjectId) continue;

    const subjectId = assessment.subjectId._id.toString();

    if (!subjectMap.has(subjectId)) {
      subjectMap.set(subjectId, {
        subject: assessment.subjectId,
        class: assessment.classId,
        section: assessment.sectionId,
        totalObtained: 0,
        totalMaximum: 0,
        assessmentsCount: 0,
        assessments: [],
      });
    }

    const subjectData = subjectMap.get(subjectId);

    const percentage =
      assessment.maxMarks > 0
        ? Number(
            (
              (entry.obtainedMarks / assessment.maxMarks) *
              100
            ).toFixed(2)
          )
        : 0;

    subjectData.totalObtained += entry.obtainedMarks;
    subjectData.totalMaximum += assessment.maxMarks;
    subjectData.assessmentsCount += 1;

    subjectData.assessments.push({
      assessmentId: assessment._id,
      assessmentName: assessment.assessmentName,
      assessmentDate: assessment.assessmentDate,
      obtainedMarks: entry.obtainedMarks,
      maxMarks: assessment.maxMarks,
      percentage,
    });

    overallObtained += entry.obtainedMarks;
    overallMaximum += assessment.maxMarks;

    allAssessments.push({
      assessmentId: assessment._id,
      assessmentName: assessment.assessmentName,
      assessmentDate: assessment.assessmentDate,
      subject: assessment.subjectId,
      class: assessment.classId,
      section: assessment.sectionId,
      obtainedMarks: entry.obtainedMarks,
      maxMarks: assessment.maxMarks,
      percentage,
    });
  }

  const subjects = [...subjectMap.values()].map((item) => ({
    ...item,
    averagePercentage:
      item.totalMaximum > 0
        ? Number(
            (
              (item.totalObtained / item.totalMaximum) *
              100
            ).toFixed(2)
          )
        : 0,
  }));

  return {
    overallObtained,
    overallMaximum,
    overallPercentage:
      overallMaximum > 0
        ? Number(
            (
              (overallObtained / overallMaximum) *
              100
            ).toFixed(2)
          )
        : 0,
    totalAssessments: allAssessments.length,
    subjects,
    assessments: allAssessments,
  };
};

// ==========================================
// STUDENT: COMPLETE MARKS PERFORMANCE
// ==========================================

exports.getMyPerformance = async (req, res) => {
  try {
    const performance = await calculateStudentPerformance(
      req.user.schoolId,
      req.user._id
    );

    return res.status(200).json({
      success: true,
      performance,
    });
  } catch (error) {
    console.error("My performance error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch your marks performance.",
    });
  }
};

// ==========================================
// PARENT: COMPLETE CHILD PERFORMANCE
// ==========================================

exports.getChildPerformance = async (req, res) => {
  try {
    const linkedStudents = req.user.linkedStudents || [];

    if (!linkedStudents.length) {
      return res.status(200).json({
        success: true,
        count: 0,
        children: [],
      });
    }

    const requestedChildId = req.query.childId;

    let childIds = linkedStudents;

    if (requestedChildId) {
      if (
        !isValidId(requestedChildId) ||
        !linkedStudents.some(
          (id) => id.toString() === requestedChildId
        )
      ) {
        return res.status(403).json({
          success: false,
          message: "You do not have access to this student.",
        });
      }

      childIds = [requestedChildId];
    }

    const children = await User.find({
      _id: { $in: childIds },
      schoolId: req.user.schoolId,
      role: "student",
      isActive: true,
    }).select("name admissionNumber");

    const performanceData = await Promise.all(
      children.map(async (child) => {
        const performance = await calculateStudentPerformance(
          req.user.schoolId,
          child._id
        );

        return {
          student: child,
          ...performance,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: performanceData.length,
      children: performanceData,
    });
  } catch (error) {
    console.error("Child performance error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch child marks performance.",
    });
  }
};
