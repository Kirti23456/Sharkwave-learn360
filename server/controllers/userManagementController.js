
const User = require("../models/User");
const Class = require("../models/Class");
const Section = require("../models/Section");
const Subject = require("../models/Subject");

// Create Teacher
exports.createTeacher = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      staffId,
      assignedClasses = [],
      assignedSubjects = [],
    } = req.body;

    const schoolId = req.user.schoolId;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters",
      });
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase(),
    });

    if (existingUser) {
      return res.status(409).json({
        message: "This email is already registered",
      });
    }

    const validClasses = await Class.countDocuments({
      _id: { $in: assignedClasses },
      schoolId,
    });

    const validSubjects = await Subject.countDocuments({
      _id: { $in: assignedSubjects },
      schoolId,
    });

    if (
      validClasses !== new Set(assignedClasses.map(String)).size ||
      validSubjects !== new Set(assignedSubjects.map(String)).size
    ) {
      return res.status(400).json({
        message: "Invalid class or subject selection",
      });
    }

    const teacher = await User.create({
      name,
      email,
      password,
      phone,
      staffId,
      role: "teacher",
      schoolId,
      assignedClasses,
      assignedSubjects,
    });

    res.status(201).json({
      message: "Teacher created successfully",
      teacher,
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      message:
        error.code === 11000
          ? "Email or Staff ID already exists"
          : error.message,
    });
  }
};

// Get all Teachers of logged-in school
exports.getTeachers = async (req, res) => {
  try {
    const teachers = await User.find({
  schoolId: req.user.schoolId,
  role: "teacher",
  isActive: true,
})
      .select("-password")
      .populate("assignedClasses", "name grade")
      .populate("assignedSubjects", "name code")
      .sort({ createdAt: -1 });

    res.status(200).json({ teachers });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Create Student
exports.createStudent = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      admissionNumber,
      classId,
      sectionId,
      dateOfBirth,
      gender,
    } = req.body;

    const schoolId = req.user.schoolId;

    if (
      !name ||
      !email ||
      !password ||
      !admissionNumber ||
      !classId ||
      !sectionId
    ) {
      return res.status(400).json({
        message:
          "Name, email, password, admission number, class and section are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters",
      });
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase(),
    });

    if (existingUser) {
      return res.status(409).json({
        message: "This email is already registered",
      });
    }

    const selectedClass = await Class.findOne({
      _id: classId,
      schoolId,
    });

    if (!selectedClass) {
      return res.status(400).json({
        message: "Invalid class selected",
      });
    }

    const selectedSection = await Section.findOne({
      _id: sectionId,
      classId,
      schoolId,
    });

    if (!selectedSection) {
      return res.status(400).json({
        message: "Selected section does not belong to this class",
      });
    }

    const student = await User.create({
      name,
      email,
      password,
      phone,
      admissionNumber,
      classId,
      sectionId,
      dateOfBirth: dateOfBirth || undefined,
      gender: gender || undefined,
      role: "student",
      schoolId,
    });

    res.status(201).json({
      message: "Student created successfully",
      student,
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      message:
        error.code === 11000
          ? "Email or admission number already exists"
          : error.message,
    });
  }
};

// Get all Students of logged-in school
exports.getStudents = async (req, res) => {
  try {
    const students = await User.find({
  schoolId: req.user.schoolId,
  role: "student",
  isActive: true,
})
      .select("-password")
      .populate("classId", "name grade academicYear")
      .populate("sectionId", "name")
      .sort({ createdAt: -1 });

    res.status(200).json({ students });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update Teacher
exports.updateTeacher = async (req, res) => {
  try {
    const teacher = await User.findOne({
      _id: req.params.id,
      schoolId: req.user.schoolId,
      role: "teacher",
      isActive: true,
    });

    if (!teacher) {
      return res.status(404).json({ message: "Teacher not found" });
    }

    const {
      name,
      email,
      password,
      phone,
      staffId,
      assignedClasses,
      assignedSubjects,
    } = req.body;

    if (email) {
      const existing = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: teacher._id },
      });

      if (existing) {
        return res.status(409).json({ message: "Email already registered" });
      }
      teacher.email = email;
    }

    if (assignedClasses !== undefined) {
      if (!Array.isArray(assignedClasses)) {
        return res.status(400).json({ message: "Invalid classes" });
      }

      const count = await Class.countDocuments({
        _id: { $in: assignedClasses },
        schoolId: req.user.schoolId,
      });

      if (count !== new Set(assignedClasses.map(String)).size) {
        return res.status(400).json({ message: "Invalid class selection" });
      }

      teacher.assignedClasses = assignedClasses;
    }

    if (assignedSubjects !== undefined) {
      if (!Array.isArray(assignedSubjects)) {
        return res.status(400).json({ message: "Invalid subjects" });
      }

      const count = await Subject.countDocuments({
        _id: { $in: assignedSubjects },
        schoolId: req.user.schoolId,
      });

      if (count !== new Set(assignedSubjects.map(String)).size) {
        return res.status(400).json({ message: "Invalid subject selection" });
      }

      teacher.assignedSubjects = assignedSubjects;
    }

    if (name !== undefined) teacher.name = name;
    if (phone !== undefined) teacher.phone = phone;
    if (staffId !== undefined) teacher.staffId = staffId;
    if (password) {
      if (password.length < 8) {
        return res.status(400).json({ message: "Password must contain at least 8 characters" });
      }
      teacher.password = password;
    }

    await teacher.save();

    res.json({ message: "Teacher updated successfully" });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      message: error.code === 11000 ? "Email or Staff ID already exists" : error.message,
    });
  }
};

// Update Student
exports.updateStudent = async (req, res) => {
  try {
    const student = await User.findOne({
      _id: req.params.id,
      schoolId: req.user.schoolId,
      role: "student",
      isActive: true,
    });

    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    const {
      name,
      email,
      password,
      phone,
      admissionNumber,
      classId,
      sectionId,
      dateOfBirth,
      gender,
    } = req.body;

    if (email) {
      const existing = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: student._id },
      });

      if (existing) {
        return res.status(409).json({ message: "Email already registered" });
      }

      student.email = email;
    }

    const nextClassId = classId || student.classId;
    const nextSectionId = sectionId || student.sectionId;

    if (classId || sectionId) {
      const selectedClass = await Class.findOne({
        _id: nextClassId,
        schoolId: req.user.schoolId,
      });

      if (!selectedClass) {
        return res.status(400).json({ message: "Invalid class selected" });
      }

      const selectedSection = await Section.findOne({
        _id: nextSectionId,
        classId: nextClassId,
        schoolId: req.user.schoolId,
      });

      if (!selectedSection) {
        return res.status(400).json({
          message: "Selected section does not belong to this class",
        });
      }
    }

    if (name !== undefined) student.name = name;
    if (phone !== undefined) student.phone = phone;
    if (admissionNumber !== undefined) student.admissionNumber = admissionNumber;
    if (classId) student.classId = classId;
    if (sectionId) student.sectionId = sectionId;
    if (dateOfBirth !== undefined) student.dateOfBirth = dateOfBirth || undefined;
    if (gender !== undefined) student.gender = gender || undefined;

    if (password) {
      if (password.length < 8) {
        return res.status(400).json({ message: "Password must contain at least 8 characters" });
      }
      student.password = password;
    }

    await student.save();

    res.json({ message: "Student updated successfully" });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      message: error.code === 11000
        ? "Email or admission number already exists"
        : error.message,
    });
  }
};

// Soft Delete Teacher
exports.deleteTeacher = async (req, res) => {
  try {
    const teacher = await User.findOneAndUpdate(
      {
        _id: req.params.id,
        schoolId: req.user.schoolId,
        role: "teacher",
        isActive: true,
      },
      { isActive: false },
      { new: true }
    );

    if (!teacher) {
      return res.status(404).json({ message: "Teacher not found" });
    }

    res.json({ message: "Teacher deactivated successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Soft Delete Student
exports.deleteStudent = async (req, res) => {
  try {
    const student = await User.findOneAndUpdate(
      {
        _id: req.params.id,
        schoolId: req.user.schoolId,
        role: "student",
        isActive: true,
      },
      { isActive: false },
      { new: true }
    );

    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    res.json({ message: "Student deactivated successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Create Parent
exports.createParent = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      linkedStudents = [],
    } = req.body;

    const schoolId = req.user.schoolId;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters",
      });
    }

    if (!Array.isArray(linkedStudents) || linkedStudents.length === 0) {
      return res.status(400).json({
        message: "Please link at least one student",
      });
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (existingUser) {
      return res.status(409).json({
        message: "This email is already registered",
      });
    }

    const uniqueStudentIds = [...new Set(linkedStudents.map(String))];

    const students = await User.find({
      _id: { $in: uniqueStudentIds },
      schoolId,
      role: "student",
      isActive: true,
    }).select("_id");

    if (students.length !== uniqueStudentIds.length) {
      return res.status(400).json({
        message: "One or more selected students are invalid",
      });
    }

    const parent = await User.create({
      name,
      email: email.toLowerCase().trim(),
      password,
      phone,
      role: "parent",
      schoolId,
      linkedStudents: uniqueStudentIds,
    });

    res.status(201).json({
      success: true,
      message: "Parent created successfully",
      parent: {
        id: parent._id,
        name: parent.name,
        email: parent.email,
        phone: parent.phone,
        linkedStudents: parent.linkedStudents,
      },
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      message:
        error.code === 11000
          ? "Email already exists"
          : error.message,
    });
  }
};

// Get all Parents of logged-in school
exports.getParents = async (req, res) => {
  try {
    const parents = await User.find({
      schoolId: req.user.schoolId,
      role: "parent",
      isActive: true,
    })
      .select("-password")
      .populate(
        "linkedStudents",
        "name admissionNumber classId sectionId"
      )
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      parents,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};


// Update Parent
exports.updateParent = async (req, res) => {
  try {
    const parent = await User.findOne({
      _id: req.params.id,
      schoolId: req.user.schoolId,
      role: "parent",
      isActive: true,
    });

    if (!parent) {
      return res.status(404).json({
        message: "Parent not found",
      });
    }

    const {
      name,
      email,
      password,
      phone,
      linkedStudents,
    } = req.body;

    // Validate basic details
    if (name !== undefined && !name.trim()) {
      return res.status(400).json({
        message: "Parent name cannot be empty",
      });
    }

    if (email !== undefined) {
      if (!email.trim()) {
        return res.status(400).json({
          message: "Email cannot be empty",
        });
      }

      const normalizedEmail = email.toLowerCase().trim();

      const existingUser = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: parent._id },
      });

      if (existingUser) {
        return res.status(409).json({
          message: "This email is already registered",
        });
      }

      parent.email = normalizedEmail;
    }

    if (password) {
      if (password.length < 8) {
        return res.status(400).json({
          message: "Password must contain at least 8 characters",
        });
      }

      parent.password = password;
    }

    // Validate linked students
    if (linkedStudents !== undefined) {
      if (
        !Array.isArray(linkedStudents) ||
        linkedStudents.length === 0
      ) {
        return res.status(400).json({
          message: "Please link at least one student",
        });
      }

      const uniqueStudentIds = [
        ...new Set(linkedStudents.map(String)),
      ];

      const students = await User.find({
        _id: { $in: uniqueStudentIds },
        schoolId: req.user.schoolId,
        role: "student",
        isActive: true,
      }).select("_id");

      if (students.length !== uniqueStudentIds.length) {
        return res.status(400).json({
          message: "One or more selected students are invalid",
        });
      }

      parent.linkedStudents = uniqueStudentIds;
    }

    if (name !== undefined) {
      parent.name = name.trim();
    }

    if (phone !== undefined) {
      parent.phone = phone;
    }

    await parent.save();

    res.status(200).json({
      success: true,
      message: "Parent updated successfully",
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      message:
        error.code === 11000
          ? "Email already exists"
          : error.message,
    });
  }
};


// Soft Delete Parent
exports.deleteParent = async (req, res) => {
  try {
    const parent = await User.findOneAndUpdate(
      {
        _id: req.params.id,
        schoolId: req.user.schoolId,
        role: "parent",
        isActive: true,
      },
      {
        isActive: false,
      },
      {
        new: true,
      }
    );

    if (!parent) {
      return res.status(404).json({
        message: "Parent not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Parent account deactivated successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};
