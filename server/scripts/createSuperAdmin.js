
const dotenv = require("dotenv");
dotenv.config();

const mongoose = require("mongoose");
const User = require("../models/User");

const createSuperAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const email = "admin@sharkwave.com";

    const existingAdmin = await User.findOne({ email });

    if (existingAdmin) {
      console.log("Super Admin already exists");
      return;
    }

    await User.create({
      name: "Sharkwave Super Admin",
      email,
      password: "ChangeMe@12345",
      role: "super_admin",
    });

    console.log("Super Admin created successfully");
  } catch (error) {
    console.error(error.message);
  } finally {
    await mongoose.disconnect();
  }
};

createSuperAdmin();
