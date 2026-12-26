
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CalendarCheck,
  Users,
  Save,
  ClipboardCheck,
} from "lucide-react";

import api from "../services/api";
import "./StaffManagement.css";
import "./AttendanceManagement.css";

const getToday = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const AttendanceManagement = () => {
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});

  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState(getToday());

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadClasses = async () => {
      try {
        const response = await api.get("/attendance/classes");
        setClasses(response.data.classes || []);
      } catch (error) {
        alert(
          error.response?.data?.message ||
            "Unable to load assigned classes"
        );
      }
    };

    loadClasses();
  }, []);

  // Load sections when class changes
  useEffect(() => {
    setSectionId("");
    setSections([]);
    setStudents([]);
    setAttendance({});

    if (!classId) return;

    const loadSections = async () => {
      try {
        const response = await api.get(
          `/attendance/classes/${classId}/sections`
        );

        setSections(response.data.sections || []);
      } catch (error) {
        alert(
          error.response?.data?.message ||
            "Unable to load sections"
        );
      }
    };

    loadSections();
  }, [classId]);

  // Load students and previously saved attendance
  useEffect(() => {
    if (!classId || !sectionId || !date) return;

    const loadStudentsAndAttendance = async () => {
      try {
        setLoading(true);

        const [studentResponse, attendanceResponse] =
          await Promise.all([
            api.get(
              `/attendance/classes/${classId}/sections/${sectionId}/students`
            ),

            api.get("/attendance/report", {
              params: {
                classId,
                sectionId,
                date,
              },
            }),
          ]);

        const studentList = studentResponse.data.students || [];
        const savedRecords =
          attendanceResponse.data.attendance || [];

        const savedMap = {};

        savedRecords.forEach((record) => {
          const studentId =
            record.studentId?._id || record.studentId;

          savedMap[studentId] = record.status;
        });

        const initialAttendance = {};

        studentList.forEach((student) => {
          initialAttendance[student._id] =
            savedMap[student._id] || "";
        });

        setStudents(studentList);
        setAttendance(initialAttendance);
      } catch (error) {
        alert(
          error.response?.data?.message ||
            "Unable to load attendance data"
        );
      } finally {
        setLoading(false);
      }
    };

    loadStudentsAndAttendance();
  }, [classId, sectionId, date]);

  const markStatus = (studentId, status) => {
    setAttendance((previous) => ({
      ...previous,
      [studentId]: status,
    }));
  };

  const presentCount = students.filter(
    (student) => attendance[student._id] === "present"
  ).length;

  const absentCount = students.filter(
    (student) => attendance[student._id] === "absent"
  ).length;

  const lateCount = students.filter(
    (student) => attendance[student._id] === "late"
  ).length;

  const handleSave = async () => {
    if (!classId || !sectionId || !date) {
      alert("Please select class, section and date.");
      return;
    }

    const incomplete = students.filter(
      (student) => !attendance[student._id]
    );

    if (incomplete.length > 0) {
      alert(
        `Please mark attendance for all students. ${incomplete.length} student(s) are pending.`
      );
      return;
    }

    try {
      setSaving(true);

      const records = students.map((student) => ({
        studentId: student._id,
        status: attendance[student._id],
      }));

      const response = await api.post("/attendance/mark", {
        classId,
        sectionId,
        date,
        records,
      });

      alert(
        response.data.message || "Attendance saved successfully!"
      );
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to save attendance"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="management-page">
      <header className="management-header">
        <Link to="/dashboard" className="back-button">
          <ArrowLeft size={17} />
          Dashboard
        </Link>

        <img
          src="/sharkwave-logo.png"
          alt="Sharkwave Learn360"
          className="management-logo"
        />
      </header>

      <main className="management-main">
        <section className="management-intro attendance-intro">
          <div>
            <span className="eyebrow">SHARKWAVE LEARN360</span>
            <h1>Attendance Management</h1>
            <p>
              Mark and manage daily student attendance for your
              assigned classes.
            </p>
          </div>
        </section>

        <section className="attendance-filter-card">
          <div className="attendance-filter-heading">
            <CalendarCheck size={21} />
            <h3>Select Class & Date</h3>
          </div>

          <div className="attendance-filter-grid">
            <div className="form-group">
              <label>Class *</label>

              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                <option value="">Select Class</option>

                {classes.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Section *</label>

              <select
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                disabled={!classId}
              >
                <option value="">Select Section</option>

                {sections.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Attendance Date *</label>

              <input
                type="date"
                value={date}
                max={getToday()}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>
        </section>

        {classId && sectionId && (
          <>
            <section className="attendance-stats">
              <div className="attendance-stat present-stat">
                <span>Present</span>
                <strong>{presentCount}</strong>
              </div>

              <div className="attendance-stat absent-stat">
                <span>Absent</span>
                <strong>{absentCount}</strong>
              </div>

              <div className="attendance-stat late-stat">
                <span>Late</span>
                <strong>{lateCount}</strong>
              </div>

              <div className="attendance-stat total-stat">
                <span>Total Students</span>
                <strong>{students.length}</strong>
              </div>
            </section>

            <section className="records-card attendance-records">
              <div className="records-header">
                <div>
                  <span className="eyebrow">DAILY RECORD</span>
                  <h3>Student Attendance</h3>
                </div>

                <div className="attendance-total-label">
                  <Users size={17} />
                  {students.length} Students
                </div>
              </div>

              {loading ? (
                <div className="empty-state">
                  Loading students and attendance...
                </div>
              ) : students.length === 0 ? (
                <div className="empty-state">
                  No active students found in this section.
                </div>
              ) : (
                <>
                  <div className="attendance-student-list">
                    {students.map((student, index) => (
                      <div
                        className="attendance-student-row"
                        key={student._id}
                      >
                        <div className="attendance-student-info">
                          <div className="attendance-number">
                            {index + 1}
                          </div>

                          <div>
                            <strong>{student.name}</strong>
                            <small>
                              Admission No:{" "}
                              {student.admissionNumber || "—"}
                            </small>
                          </div>
                        </div>

                        <div className="attendance-status-options">
                          {["present", "absent", "late"].map(
                            (status) => (
                              <button
                                type="button"
                                key={status}
                                className={`attendance-status-btn ${status} ${
                                  attendance[student._id] === status
                                    ? "active"
                                    : ""
                                }`}
                                onClick={() =>
                                  markStatus(student._id, status)
                                }
                              >
                                {status.charAt(0).toUpperCase() +
                                  status.slice(1)}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="attendance-save-area">
                    <span>
                      {students.filter(
                        (student) => attendance[student._id]
                      ).length}{" "}
                      of {students.length} marked
                    </span>

                    <button
                      type="button"
                      className="primary-button"
                      onClick={handleSave}
                      disabled={saving || loading || students.length === 0}
                    >
                      <Save size={17} />
                      {saving ? "Saving..." : "Save Attendance"}
                    </button>
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {!classId && (
          <div className="attendance-empty-card">
            <ClipboardCheck size={42} />
            <h3>Ready to mark attendance?</h3>
            <p>
              Select your assigned class, section and date to view
              the student list.
            </p>
          </div>
        )}
      </main>
    </div>
  );
};

export default AttendanceManagement;
