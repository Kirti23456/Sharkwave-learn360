
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  AlertTriangle,
  RefreshCw,
  Users,
} from "lucide-react";
import api from "../services/api";
import "./Improvement.css";

const ChildImprovement = () => {
  const [improvement, setImprovement] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadImprovement = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/marks/child-improvement");

      setImprovement(response.data.improvement || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load child improvement details."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadImprovement();
  }, []);

  const groupedChildren = improvement.reduce((groups, item) => {
    const studentId = item.student?._id;

    if (!studentId) return groups;

    if (!groups[studentId]) {
      groups[studentId] = {
        student: item.student,
        subjects: [],
      };
    }

    groups[studentId].subjects.push(item);
    return groups;
  }, {});

  const children = Object.values(groupedChildren);

  return (
    <div className="improvement-page">
      <header className="improvement-header">
        <Link to="/dashboard" className="improvement-back">
          <ArrowLeft size={17} />
          Dashboard
        </Link>
        <img src="/sharkwave-logo.png" alt="Sharkwave Learn360" />
      </header>

      <main className="improvement-main">
        <div className="improvement-intro">
          <span className="eyebrow">SHARKWAVE LEARN360</span>
          <h1>Child Improvement</h1>
          <p>
            Monitor your child's subject-wise performance and
            identify areas that need additional attention.
          </p>
        </div>

        <section className="improvement-summary">
          <div className="improvement-summary-icon">
            <Users size={25} />
          </div>
          <div>
            <span>Subjects requiring improvement</span>
            <h2>{loading ? "—" : improvement.length}</h2>
          </div>
        </section>

        {loading ? (
          <div className="improvement-empty">
            Loading child performance...
          </div>
        ) : error ? (
          <div className="improvement-empty improvement-error">
            <p>{error}</p>
            <button onClick={loadImprovement}>
              <RefreshCw size={16} /> Retry
            </button>
          </div>
        ) : improvement.length === 0 ? (
          <div className="improvement-empty improvement-success">
            <Users size={38} />
            <h3>No Improvement Alerts</h3>
            <p>
              Your linked children currently have no subjects
              below the 30% improvement threshold.
            </p>
          </div>
        ) : (
          <section className="improvement-list">
            {children.map((child) => (
              <div
                className="child-improvement-group"
                key={child.student._id}
              >
                <div className="child-improvement-heading">
                  <div className="child-avatar">
                    <Users size={21} />
                  </div>
                  <div>
                    <h2>{child.student.name}</h2>
                    <p>
                      Admission No:{" "}
                      {child.student.admissionNumber || "—"}
                    </p>
                  </div>
                  <span className="improvement-count">
                    {child.subjects.length} Subjects
                  </span>
                </div>

                <div className="improvement-grid">
                  {child.subjects.map((item, index) => (
                    <article
                      className="improvement-card"
                      key={`${item.subject?._id || index}`}
                    >
                      <div className="improvement-card-top">
                        <div className="improvement-subject-icon">
                          <AlertTriangle size={21} />
                        </div>
                        <span className="improvement-status">
                          Needs Attention
                        </span>
                      </div>

                      <h3>{item.subject?.name || "Subject"}</h3>
                      <p>
                        {item.class?.name || "Class"} ·{" "}
                        {item.section?.name || "Section"}
                      </p>

                      <div className="improvement-score">
                        <strong>{item.averagePercentage}%</strong>
                        <span>Average Performance</span>
                      </div>

                      <div className="improvement-progress-track">
                        <div
                          className="improvement-progress-fill"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(0, item.averagePercentage)
                            )}%`,
                          }}
                        />
                      </div>

                      <div className="improvement-card-footer">
                        <span>Assessments recorded</span>
                        <strong>{item.assessmentsCount}</strong>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
};

export default ChildImprovement;
