
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  RefreshCw,
  CalendarDays,
  Award,
  Users,
} from "lucide-react";

import api from "../services/api";
import "./StaffManagement.css";
import "./AttendanceManagement.css";
import "./MarksPerformance.css";

const percentage = (obtained, maximum) => {
  if (!maximum) return "0.00";

  return (
    (Number(obtained || 0) / Number(maximum)) *
    100
  ).toFixed(2);
};

const ChildPerformance = () => {
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPerformance = async (childId = "") => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/marks/child-performance", {
        params: childId ? { childId } : {},
      });

      const result = Array.isArray(response.data.children)
        ? response.data.children
        : [];

      setChildren(result);

      if (childId) {
        setSelectedChildId(childId);
      } else if (result.length) {
        const first = result[0].student || result[0].child || result[0];

        setSelectedChildId(
          first?._id || result[0].studentId || ""
        );
      } else {
        setSelectedChildId("");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load child performance."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPerformance();
  }, []);

  const selectedRecord = children.find((item) => {
    const student = item.student || item.child || item;

    return (
      String(student?._id || item.studentId) ===
      String(selectedChildId)
    );
  });

  const selectedStudent = selectedRecord
    ? selectedRecord.student ||
      selectedRecord.child ||
      selectedRecord
    : null;

  const performance =
    selectedRecord?.performance ||
    selectedRecord?.marksPerformance ||
    selectedRecord;

  // Assessment-wise records
  const assessments = Array.isArray(performance?.allAssessments) &&
    performance.allAssessments.length > 0
      ? performance.allAssessments
      : Array.isArray(performance?.assessments)
        ? performance.assessments
        : Array.isArray(selectedRecord?.allAssessments)
          ? selectedRecord.allAssessments
          : Array.isArray(selectedRecord?.assessments)
            ? selectedRecord.assessments
            : [];

  // Subject-wise records
  const subjects = Array.isArray(performance?.subjects)
    ? performance.subjects
    : Array.isArray(selectedRecord?.subjects)
      ? selectedRecord.subjects
      : [];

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
        <section className="management-intro performance-intro">
          <div>
            <span className="eyebrow">SHARKWAVE LEARN360</span>
            <h1>Child Marks &amp; Performance</h1>
            <p>
              View your child's marks assessment by assessment
              and monitor academic progress.
            </p>
          </div>

          <button
            type="button"
            className="performance-refresh"
            onClick={() => loadPerformance(selectedChildId)}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </section>

        {loading ? (
          <div className="attendance-empty-card">
            Loading child performance...
          </div>
        ) : error ? (
          <div className="performance-error">
            {error}
            <button
              type="button"
              onClick={() => loadPerformance(selectedChildId)}
            >
              Try Again
            </button>
          </div>
        ) : children.length === 0 ? (
          <div className="performance-empty">
            <Users size={42} />
            <h3>No linked students found</h3>
            <p>
              No student account is currently linked to your parent account.
            </p>
          </div>
        ) : (
          <>
            {/* CHILD SELECTOR */}
            <section className="performance-child-selector">
              <label htmlFor="performance-child">
                Select Child
              </label>

              <select
                id="performance-child"
                value={selectedChildId}
                onChange={(e) => {
                  setSelectedChildId(e.target.value);
                  loadPerformance(e.target.value);
                }}
              >
                {children.map((item, index) => {
                  const student = item.student || item.child || item;
                  const id = student?._id || item.studentId;

                  return (
                    <option key={id || index} value={id}>
                      {student?.name || "Student"}
                    </option>
                  );
                })}
              </select>
            </section>

            {selectedRecord && (
              <>
                {/* CHILD INFORMATION */}
                <div className="performance-child-heading">
                  <div className="performance-child-avatar">
                    <Users size={23} />
                  </div>

                  <div>
                    <h2>{selectedStudent?.name || "Student"}</h2>
                    <p>
                      Admission Number:{" "}
                      {selectedStudent?.admissionNumber || "—"}
                    </p>
                  </div>
                </div>

                {/* ASSESSMENT-WISE MARKS */}
                <section className="performance-section">
                  <div className="performance-heading">
                    <div>
                      <span className="eyebrow">
                        CHILD'S MARKS RECORD
                      </span>
                      <h2>Assessment-wise Marks</h2>
                      <p>
                        Individual marks obtained in every assessment.
                      </p>
                    </div>

                    <span className="performance-count">
                      <ClipboardList size={16} />
                      {assessments.length} Assessments
                    </span>
                  </div>

                  {assessments.length === 0 ? (
                    <div className="performance-empty">
                      <BookOpen size={42} />
                      <h3>No marks uploaded yet</h3>
                      <p>
                        Your child's assessment marks will appear
                        here once the teacher uploads them.
                      </p>
                    </div>
                  ) : (
                    <div className="assessment-result-grid">
                      {assessments.map((item, index) => {
                        const obtained = Number(
                          item.obtainedMarks || 0
                        );

                        const maximum = Number(
                          item.maxMarks || 0
                        );

                        const score = percentage(obtained, maximum);
                        const isLow = Number(score) < 30;

                        return (
                          <article
                            className="assessment-result-card"
                            key={
                              item._id ||
                              `${item.assessmentName}-${index}`
                            }
                          >
                            <div className="assessment-result-top">
                              <div className="assessment-result-icon">
                                <Award size={21} />
                              </div>

                              <span
                                className={
                                  isLow
                                    ? "assessment-result-badge low"
                                    : "assessment-result-badge"
                                }
                              >
                                {score}%
                              </span>
                            </div>

                            <h3>
                              {item.assessmentName || "Assessment"}
                            </h3>

                            <p className="assessment-result-subject">
                              <BookOpen size={15} />
                              {item.subject?.name ||
                                item.subjectId?.name ||
                                item.subjectName ||
                                "Subject"}
                            </p>

                            <div className="assessment-result-marks">
                              <strong>{obtained}</strong>
                              <span>/ {maximum} Marks</span>
                            </div>

                            <div className="performance-progress-track">
                              <div
                                className="performance-progress-fill"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.max(0, Number(score))
                                  )}%`,
                                }}
                              />
                            </div>

                            <div className="assessment-result-footer">
                              <span>
                                <CalendarDays size={14} />
                                {item.assessmentDate
                                  ? new Date(
                                      item.assessmentDate
                                    ).toLocaleDateString("en-IN")
                                  : "Date unavailable"}
                              </span>

                              <span>
                                {isLow
                                  ? "Needs Improvement"
                                  : "Assessment Result"}
                              </span>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* SUBJECT-WISE SUMMARY */}
                {subjects.length > 0 && (
                  <section className="performance-section">
                    <div className="performance-heading">
                      <div>
                        <span className="eyebrow">
                          SUBJECT SUMMARY
                        </span>
                        <h2>Subject-wise Average</h2>
                        <p>
                          Your child's combined performance across
                          recorded assessments.
                        </p>
                      </div>
                    </div>

                    <div className="performance-subject-grid">
                      {subjects.map((subject, index) => {
                        const average = Number(
                          subject.averagePercentage || 0
                        );

                        return (
                          <div
                            className="performance-subject-card"
                            key={
                              subject.subjectId?._id ||
                              subject.subject?._id ||
                              subject.subjectId ||
                              index
                            }
                          >
                            <div className="performance-subject-top">
                              <div className="performance-subject-icon">
                                <BookOpen size={20} />
                              </div>

                              <span
                                className={
                                  average < 30
                                    ? "performance-status low"
                                    : "performance-status"
                                }
                              >
                                {average < 30
                                  ? "Needs Improvement"
                                  : "Performance"}
                              </span>
                            </div>

                            <h3>
                              {subject.subjectId?.name ||
                                subject.subject?.name ||
                                subject.subjectName ||
                                "Subject"}
                            </h3>

                            <div className="performance-subject-score">
                              {average.toFixed(2)}%
                            </div>

                            <div className="performance-progress-track">
                              <div
                                className="performance-progress-fill"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.max(0, average)
                                  )}%`,
                                }}
                              />
                            </div>

                            <div className="performance-subject-meta">
                              <span>
                                Marks: {subject.totalObtained ?? 0}/
                                {subject.totalMaximum ?? 0}
                                {" | "}
                                {subject.assessmentsCount ?? 0} Assessments
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default ChildPerformance;
