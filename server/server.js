
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const path = require("path");

const assignmentRoutes = require("./routes/assignmentRoutes");
const submissionRoutes = require("./routes/submissionRoutes");
const connectDB = require("./config/db");

dotenv.config();

const app = express();

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

app.use(express.json({ limit: "25mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "25mb",
  })
);

// Routes
app.use("/api/health", require("./routes/healthRoutes"));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/schools", require("./routes/schoolRoutes"));
app.use("/api/academic", require("./routes/academicRoutes"));

app.use(
  "/api/management",
  require("./routes/userManagementRoutes")
);

app.use(
  "/api/attendance",
  require("./routes/attendanceRoutes")
);

app.use("/api/books", require("./routes/bookRoutes"));
app.use("/api/chapters", require("./routes/chapterRoutes"));

app.use(
  "/api/teacher-manuals",
  require("./routes/teacherManualRoutes")
);

app.use("/api/assignments", assignmentRoutes);
app.use("/api/marks", require("./routes/marksRoutes"));
app.use("/api/questions", require("./routes/questionRoutes"));
app.use("/api/tests", require("./routes/testRoutes"));

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/submissions", submissionRoutes);

// Start server only after database connection
const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, "0.0.0.0", () => {
      console.log(
        `Sharkwave Learn360 server running on port ${PORT}`
      );
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
