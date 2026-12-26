
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardCheck,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Search,
} from "lucide-react";

import api from "../services/api";
import "./StaffManagement.css";
import "./AttendanceReports.css";

const getToday = () => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
};

const AttendanceReports = () => {
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [records, setRecords] = useState([]);

  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState(getToday());

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadClasses = async () => {
      try {
        const response = await api.get("/attendance/classes");
        setClasses(response.data.classes || []);
      } catch (error) {
        alert(error.response?.data?.message || "Unable to load classes");
      }
    };

    loadClasses();
  }, []);

  useEffect(() => {
    setSectionId("");
    setSections([]);

    if (!classId) return;

    const loadSections = async () => {
      try {
        const response = await api.get(
          `/attendance/classes/${classId}/sections`
        );
        setSections(response.data.sections || []);
      } catch (error) {
        alert(error.response?.data?.message || "Unable to load sections");
      }
    };

    loadSections();
  }, [classId]);

  const loadReport = async () => {
    try {
      setLoading(true);

      const params = {};

      if (classId) params.classId = classId;
      if (sectionId) params.sectionId = sectionId;
      if (date) params.date = date;

      const response = await api.get("/attendance/report", { params });

      setRecords(response.data.attendance || []);
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to load attendance report"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  const present = records.filter(
    (item) => item.status === "present"
  ).length;

  const absent = records.filter(
    (item) => item.status === "absent"
  ).length;

  const late = records.filter(
    (item) => item.status === "late"
  ).length;

  const percentage =
    records.length > 0
      ? Math.round(((present + late) / records.length) * 100)
      : 0;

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
        <section className="management-intro">
          <span className="eyebrow">SHARKWAVE LEARN360</span>
          <h1>Attendance Reports</h1>
          <p>
            Monitor student attendance and review daily school records.
          </p>
        </section>

        <section className="attendance-report-filter">
          <h3>
            <Search size={20} />
            Filter Attendance
          </h3>

          <div className="attendance-report-fields">
            <div className="form-group">
              <label>Class</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                <option value="">All Classes</option>
                {classes.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Section</label>
              <select
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                disabled={!classId}
              >
                <option value="">All Sections</option>
                {sections.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Date</label>
              <input
                type="date"
                value={date}
                max={getToday()}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="primary-button attendance-filter-button"
              onClick={loadReport}
              disabled={loading}
            >
              {loading ? "Loading..." : "Apply Filters"}
            </button>
          </div>
        </section>

        <section className="attendance-report-stats">
          <div className="attendance-report-stat">
            <CheckCircle color="#168457" size={23} />
            <span>Present</span>
            <strong>{present}</strong>
          </div>

          <div className="attendance-report-stat">
            <XCircle color="#c04444" size={23} />
            <span>Absent</span>
            <strong>{absent}</strong>
          </div>

          <div className="attendance-report-stat">
            <Clock color="#b47b15" size={23} />
            <span>Late</span>
            <strong>{late}</strong>
          </div>

          <div className="attendance-report-stat">
            <Users color="#2388bd" size={23} />
            <span>Total Records</span>
            <strong>{records.length}</strong>
          </div>
        </section>

        <section className="attendance-report-summary">
          <div>
            <h3>Attendance Overview</h3>
            <p>Present and late students as a share of marked records.</p>
          </div>

          <strong>{percentage}%</strong>

          <div className="attendance-progress">
            <div style={{ width: `${percentage}%` }} />
          </div>
        </section>

        <section className="records-card">
          <div className="records-header">
            <div>
              <h3>Student Attendance Records</h3>
              <p>Attendance details for the selected filters</p>
            </div>
            <ClipboardCheck size={25} color="#1684b5" />
          </div>

          {loading ? (
            <div className="empty-state">Loading report...</div>
          ) : records.length === 0 ? (
            <div className="empty-state">
              No attendance records found for the selected filters.
            </div>
          ) : (
            <div className="attendance-report-table-wrap">
              <table className="attendance-report-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Admission No.</th>
                    <th>Class</th>
                    <th>Section</th>
                    <th>Status</th>
                    <th>Marked By</th>
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => (
                    <tr key={record._id}>
                      <td>
                        {record.studentId?.name || "Unknown"}
                      </td>
                      <td>
                        {record.studentId?.admissionNumber || "—"}
                      </td>
                      <td>
                        {record.classId?.name || "—"}
                      </td>
                      <td>
                        {record.sectionId?.name || "—"}
                      </td>
                      <td>
                        <span
                          className={`report-status ${record.status}`}
                        >
                          {record.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        {record.markedBy?.name || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default AttendanceReports;
