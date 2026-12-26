
const dotenv = require("dotenv");
dotenv.config();

const mongoose = require("mongoose");
const User = require("../models/User");

const updateSuperAdmin = async () => {
  try {
    const { MONGO_URI, SUPER_ADMIN_NEW_EMAIL, SUPER_ADMIN_NEW_PASSWORD } =
      process.env;

    if (!SUPER_ADMIN_NEW_EMAIL || !SUPER_ADMIN_NEW_PASSWORD) {
      throw new Error("New admin credentials are missing in .env");
    }

    if (SUPER_ADMIN_NEW_PASSWORD.length < 12) {
      throw new Error("Password must contain at least 12 characters");
    }

    await mongoose.connect(MONGO_URI);

    const admin = await User.findOne({ role: "super_admin" });

    if (!admin) {
      throw new Error("Existing Super Admin not found");
    }

    const emailExists = await User.findOne({
      email: SUPER_ADMIN_NEW_EMAIL.toLowerCase().trim(),
      _id: { $ne: admin._id },
    });

    if (emailExists) {
      throw new Error("This email is already used by another account");
    }

    admin.email = SUPER_ADMIN_NEW_EMAIL.toLowerCase().trim();
    admin.password = SUPER_ADMIN_NEW_PASSWORD;

    await admin.save();

    console.log("Super Admin credentials updated successfully!");
    console.log("New email:", admin.email);
  } catch (error) {
    console.error("Update failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

updateSuperAdmin();
