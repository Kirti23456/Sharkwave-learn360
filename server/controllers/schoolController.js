
const School = require("../models/School");
const User = require("../models/User");

// Create school and its first School Admin
const createSchool = async (req, res) => {
  try {
    const {
      name,
      code,
      email,
      phone,
      address,
      academicYear,
      adminName,
      adminEmail,
      adminPassword,
    } = req.body;

    if (
      !name || !code || !adminName ||
      !adminEmail || !adminPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields",
      });
    }

    if (adminPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Admin password must be at least 8 characters",
      });
    }

    const normalizedCode = code.trim().toUpperCase();
    const normalizedEmail = adminEmail.trim().toLowerCase();

    const existingSchool = await School.findOne({
      code: normalizedCode,
    });

    if (existingSchool) {
      return res.status(409).json({
        success: false,
        message: "School code already exists",
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Admin email is already registered",
      });
    }

    const school = await School.create({
      name: name.trim(),
      code: normalizedCode,
      email,
      phone,
      address,
      academicYear,
    });

    try {
      const admin = await User.create({
        name: adminName.trim(),
        email: normalizedEmail,
        password: adminPassword,
        role: "school_admin",
        schoolId: school._id,
      });

      return res.status(201).json({
        success: true,
        message: "School and School Admin created successfully",
        school,
        admin: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
        },
      });
    } catch (error) {
      await School.findByIdAndDelete(school._id);
      throw error;
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get all schools
const getSchools = async (req, res) => {
  try {
    const schools = await School.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: schools.length,
      schools,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Update school status
const updateSchoolStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid school status",
      });
    }

    const school = await School.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!school) {
      return res.status(404).json({
        success: false,
        message: "School not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "School status updated",
      school,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createSchool,
  getSchools,
  updateSchoolStatus,
};
