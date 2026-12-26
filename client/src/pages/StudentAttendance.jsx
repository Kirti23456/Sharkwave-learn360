
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CalendarCheck, CheckCircle, XCircle, Clock } from "lucide-react";
import api from "../services/api";
import "./MyAttendance.css";

const StudentAttendance = () => {
  const [data, setData] = useState(null);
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

  const summary = data?.summaries?.[0] || {
    total: 0, present: 0, absent: 0, late: 0, percentage: 0,
  };

  return (
    <div className="my-attendance-page">
      <header className="my-attendance-header">
        <Link to="/dashboard"><ArrowLeft size={18} /> Dashboard</Link>
        <img src="/sharkwave-logo.png" alt="Sharkwave" />
      </header>

      <main className="my-attendance-content">
        <span className="eyebrow">SHARKWAVE LEARN360</span>
        <h1>My Attendance</h1>
        <p>Track your attendance and daily academic presence.</p>

        <div className="attendance-summary">
          <div className="attendance-summary-card percentage-card">
            <CalendarCheck />
            <span>Attendance Percentage</span>
            <strong>{summary.percentage}%</strong>
          </div>

          <div className="attendance-summary-card">
            <CheckCircle />
            <span>Present</span>
            <strong>{summary.present}</strong>
          </div>

          <div className="attendance-summary-card">
            <XCircle />
            <span>Absent</span>
            <strong>{summary.absent}</strong>
          </div>

          <div className="attendance-summary-card">
            <Clock />
            <span>Late</span>
            <strong>{summary.late}</strong>
          </div>
        </div>

        <section className="attendance-history">
          <h2>Attendance History</h2>

          {data?.attendance?.length ? (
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
                  {data.attendance.map((record) => (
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
            <p className="attendance-empty">No attendance records found yet.</p>
          )}
        </section>
      </main>
    </div>
  );
};

export default StudentAttendance;
