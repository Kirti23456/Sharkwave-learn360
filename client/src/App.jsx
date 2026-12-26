import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Assignments from "./pages/Assignments";
import SchoolManagement from "./pages/SchoolManagement";
import ProtectedRoute from "./routes/ProtectedRoute";
import AcademicSetup from "./pages/AcademicSetup";
import StaffManagement from "./pages/StaffManagement";
import ParentManagement from "./pages/ParentManagement";
import QuestionReview from "./pages/QuestionReview";
import AttendanceManagement from "./pages/AttendanceManagement";
import AttendanceReports from "./pages/AttendanceReports";
import StudentAttendance from "./pages/StudentAttendance";
import ParentAttendance from "./pages/ParentAttendance";
import TestGeneration from "./pages/TestGeneration";
import DigitalResources from "./pages/DigitalResources";
import MarksManagement from "./pages/MarksManagement";
import MyImprovement from "./pages/MyImprovement";
import ChildImprovement from "./pages/ChildImprovement";
import MyPerformance from "./pages/MyPerformance";
import ChildPerformance from "./pages/ChildPerformance";

// New Test Pages
import StudentTests from "./pages/StudentTests";
import TeacherTestEvaluation from "./pages/TeacherTestEvaluation";

import "./index.css";

const HomeRedirect = () => {
  const { user } = useAuth();

  return <Navigate to={user ? "/dashboard" : "/login"} replace />;
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          <Route path="/login" element={<Login />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/staff-management"
            element={
              <ProtectedRoute>
                <StaffManagement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/school-management"
            element={
              <ProtectedRoute>
                <SchoolManagement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/digital-resources"
            element={
              <ProtectedRoute>
                <DigitalResources />
              </ProtectedRoute>
            }
          />

          <Route
            path="/assignments"
            element={
              <ProtectedRoute>
                <Assignments />
              </ProtectedRoute>
            }
          />

          <Route
            path="/attendance"
            element={
              <ProtectedRoute>
                <AttendanceManagement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/academic-setup"
            element={
              <ProtectedRoute>
                <AcademicSetup />
              </ProtectedRoute>
            }
          />

          <Route
            path="/question-review"
            element={
              <ProtectedRoute>
                <QuestionReview />
              </ProtectedRoute>
            }
          />

          <Route
            path="/parent-management"
            element={
              <ProtectedRoute>
                <ParentManagement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/test-generation"
            element={
              <ProtectedRoute>
                <TestGeneration />
              </ProtectedRoute>
            }
          />

          {/* Student Live Tests */}
          <Route
            path="/student-tests"
            element={
              <ProtectedRoute>
                <StudentTests />
              </ProtectedRoute>
            }
          />

          {/* Teacher Test Evaluation */}
          <Route
            path="/test-evaluation"
            element={
              <ProtectedRoute>
                <TeacherTestEvaluation />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-attendance"
            element={
              <ProtectedRoute>
                <StudentAttendance />
              </ProtectedRoute>
            }
          />

          <Route
            path="/child-attendance"
            element={
              <ProtectedRoute>
                <ParentAttendance />
              </ProtectedRoute>
            }
          />

          <Route
            path="/attendance-reports"
            element={
              <ProtectedRoute>
                <AttendanceReports />
              </ProtectedRoute>
            }
          />

          <Route
            path="/marks-management"
            element={
              <ProtectedRoute>
                <MarksManagement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-improvement"
            element={
              <ProtectedRoute>
                <MyImprovement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/child-improvement"
            element={
              <ProtectedRoute>
                <ChildImprovement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-performance"
            element={
              <ProtectedRoute>
                <MyPerformance />
              </ProtectedRoute>
            }
          />

          <Route
            path="/child-performance"
            element={
              <ProtectedRoute>
                <ChildPerformance />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;