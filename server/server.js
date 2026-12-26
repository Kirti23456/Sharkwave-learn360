
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const assignmentRoutes = require("./routes/assignmentRoutes");
const connectDB = require("./config/db");
const submissionRoutes = require("./routes/submissionRoutes");
const path = require("path");

dotenv.config();

const app = express();

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

// Increased request body size limit to 25MB
app.use(express.json({ limit: "25mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "25mb",
  })
);

// Database connection
connectDB();

// Health check route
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
app.use("/api/submissions", require("./routes/submissionRoutes"));

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Sharkwave Learn360 server running on port ${PORT}`);
});
