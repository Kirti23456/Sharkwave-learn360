
import { useAuth } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";

import {
  BookOpen,
  Users,
  GraduationCap,
  ClipboardCheck,
  FileText,
  LogOut,
  UserRound,
  BarChart3,
  Video,
  ClipboardList,
  Award,
  AlertTriangle,
} from "lucide-react";

const roleDetails = {
  super_admin: {
    title: "Platform Administration",
    description: "Manage schools and learning resources.",
    features: ["School Management", "Digital Resources"],
  },

  school_admin: {
    title: "School Administration",
    description: "Manage your school's users and monitor learning progress.",
    features: [
      "Students & Staff",
      "Classes & Sections",
      "Parents / Guardians",
      "Attendance Reports",
      "Assignment Progress",
      "Digital Resources",
    ],
  },

  principal: {
    title: "Principal Dashboard",
    description: "Monitor attendance and academic progress.",
    features: [
      "Attendance Reports",
      "Assignment Progress",
      "Digital Resources",
    ],
  },

  teacher: {
    title: "Teacher Dashboard",
    description:
      "Manage attendance, marks, assignments, tests and learning resources.",
    features: [
      "Attendance",
      "Attendance Reports",
      "Assignments",
      "Test Generation",
      "Test Evaluation",
      "Marks Management",
      "Weak Students",
      "Digital Resources",
    ],
  },

  student: {
    title: "Student Dashboard",
    description:
      "Access your learning resources and track your academic performance.",
    features: [
      "My Attendance",
      "My Assignments",
      "My Tests",
      "My Marks & Performance",
      "My Improvement",
      "Digital Resources",
    ],
  },

  parent: {
    title: "Parent Dashboard",
    description:
      "Monitor your child's attendance and academic performance.",
    features: [
      "Child Attendance",
      "Child Assignments",
      "Child Marks & Performance",
      "Child Improvement",
    ],
  },
};

const featureIcons = {
  "School Management": GraduationCap,
  "Book Catalogue": BookOpen,
  "Chapter & Video Resources": Video,
  "Teacher Manuals": FileText,
  "Students & Staff": Users,
  "Classes & Sections": BookOpen,
  "Parents / Guardians": UserRound,
  "Attendance Reports": BarChart3,
  "Assignment Progress": ClipboardList,
  "Digital Resources": BookOpen,
  "Test Progress": BarChart3,
  Attendance: ClipboardCheck,
  Assignments: FileText,
  "Test Generation": ClipboardList,
  "Test Evaluation": ClipboardCheck,
  "My Attendance": ClipboardCheck,
  "My Assignments": FileText,
  "My Tests": GraduationCap,
  "My Tests & Results": GraduationCap,
  "Child Attendance": ClipboardCheck,
  "Child Assignments": FileText,
  "Child Test Results": BarChart3,
  "Marks Management": Award,
  "Weak Students": AlertTriangle,
  "My Improvement": AlertTriangle,
  "Child Improvement": AlertTriangle,
  "My Marks & Performance": BarChart3,
  "Child Marks & Performance": BarChart3,
};

const featureRoutes = {
  "School Management": "/school-management",
  "Book Catalogue": "/digital-resources",
  "Chapter & Video Resources": "/digital-resources",
  "Teacher Manuals": "/digital-resources",
  "Students & Staff": "/staff-management",
  "Classes & Sections": "/academic-setup",
  "Parents / Guardians": "/parent-management",
  "Attendance Reports": "/attendance-reports",
  "Assignment Progress": "/assignments",
  "Digital Resources": "/digital-resources",
  "Test Progress": "/test-progress",
  Attendance: "/attendance",
  Assignments: "/assignments",
  "Test Generation": "/test-generation",
  "Test Evaluation": "/test-evaluation",
  "My Attendance": "/my-attendance",
  "My Assignments": "/assignments",
  "My Tests": "/student-tests",
  "My Tests & Results": "/student-tests",
  "Child Attendance": "/child-attendance",
  "Child Assignments": "/assignments",
  "Child Test Results": "/student-tests",
  "Marks Management": "/marks-management",
  "Weak Students": "/marks-management",
  "My Improvement": "/my-improvement",
  "Child Improvement": "/child-improvement",
  "My Marks & Performance": "/my-performance",
  "Child Marks & Performance": "/child-performance",
};

const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const currentRole = String(user.role || "").trim().toLowerCase();
  const details = roleDetails[currentRole];

  if (!details) return null;

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <img src="/sharkwave-logo.png" alt="Sharkwave" />

        <button onClick={handleLogout} className="logout-button">
          <LogOut size={17} />
          Logout
        </button>
      </header>

      <main className="dashboard-main">
        <span className="eyebrow">SHARKWAVE LEARN360</span>

        <h1>Hello, {user.name}! 👋</h1>

        <p className="dashboard-subtitle">
          {details.description}
        </p>

        <div className="role-label">
          {currentRole.replace("_", " ").toUpperCase()}
        </div>

        <h2>{details.title}</h2>

        <div className="dashboard-grid">
          {details.features.map((feature) => {
            const Icon = featureIcons[feature] || Users;

            return (
              <Link
                to={featureRoutes[feature] || "/dashboard"}
                className="dashboard-card"
                key={feature}
              >
                <div className="dashboard-icon">
                  <Icon size={25} />
                </div>

                <h3>{feature}</h3>

                <p>
                  Open and manage your learning workspace.
                </p>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
