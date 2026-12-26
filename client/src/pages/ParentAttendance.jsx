
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CalendarCheck, CheckCircle, XCircle, Clock } from "lucide-react";
import api from "../services/api";
import "./MyAttendance.css";

const ParentAttendance = () => {
  const [data, setData] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchAttendance = async () => {
      try {
        const response = await api.get("/attendance/my");
        setData(response.data);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load attendance");
      } finally {
        setLoading(false);
      }
    };

    fetchAttendance();
  }, []);

  if (loading) return <div className="my-attendance-page">Loading attendance...</div>;
  if (error) return <div className="my-attendance-page">{error}</div>;

  const summaries = data?.summaries || [];
  const currentSummary =
    summaries.find((item) => item.studentId === selectedStudent) ||
    summaries[0];

  const attendance = currentSummary
    ? data.attendance.filter(
        (record) =>
          record.studentId?._id === currentSummary.studentId
      )
    : [];

  return (
    <div className="my-attendance-page">
      <header className="my-attendance-header">
        <Link to="/dashboard"><ArrowLeft size={18} /> Dashboard</Link>
        <img src="/sharkwave-logo.png" alt="Sharkwave" />
      </header>

      <main className="my-attendance-content">
        <span className="eyebrow">SHARKWAVE LEARN360</span>
        <h1>Child Attendance</h1>
        <p>Monitor your child's attendance and academic presence.</p>

        {summaries.length > 0 && (
          <>
            <label className="student-select-label">Select Child</label>
            <select
              className="student-attendance-select"
              value={currentSummary?.studentId || ""}
              onChange={(e) => setSelectedStudent(e.target.value)}
            >
              {summaries.map((item) => (
                <option key={item.studentId} value={item.studentId}>
                  {item.student?.name || "Student"}
                </option>
              ))}
            </select>
          </>
        )}

        {currentSummary ? (
          <>
            <div className="attendance-summary">
              <div className="attendance-summary-card percentage-card">
                <CalendarCheck />
                <span>Attendance Percentage</span>
                <strong>{currentSummary.percentage}%</strong>
              </div>

              <div className="attendance-summary-card">
                <CheckCircle />
                <span>Present</span>
                <strong>{currentSummary.present}</strong>
              </div>

              <div className="attendance-summary-card">
                <XCircle />
                <span>Absent</span>
                <strong>{currentSummary.absent}</strong>
              </div>

              <div className="attendance-summary-card">
                <Clock />
                <span>Late</span>
                <strong>{currentSummary.late}</strong>
              </div>
            </div>

            <section className="attendance-history">
              <h2>Attendance History</h2>

              {attendance.length ? (
                <div className="attendance-table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Class</th>
                        <th>Section</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendance.map((record) => (
                        <tr key={record._id}>
                          <td>{new Date(record.date).toLocaleDateString("en-IN", { timeZone: "UTC" })}</td>
                          <td>{record.classId?.name || "-"}</td>
                          <td>{record.sectionId?.name || "-"}</td>
                          <td>
                            <span className={`attendance-status ${record.status}`}>
                              {record.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="attendance-empty">No attendance records found.</p>
              )}
            </section>
          </>
        ) : (
          <p className="attendance-empty">
            No linked students found. Please contact your school administrator.
          </p>
        )}
      </main>
    </div>
  );
};

export default ParentAttendance;
