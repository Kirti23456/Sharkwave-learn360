
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, AlertTriangle, RefreshCw, TrendingUp } from "lucide-react";
import api from "../services/api";
import "./Improvement.css";

const MyImprovement = () => {
  const [improvement, setImprovement] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadImprovement = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/marks/my-improvement");

      setImprovement(response.data.improvement || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load improvement details."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadImprovement();
  }, []);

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
          <h1>My Improvement</h1>
          <p>
            Track your subject-wise performance and identify
            subjects where you need additional practice.
          </p>
        </div>

        <section className="improvement-summary">
          <div className="improvement-summary-icon">
            <TrendingUp size={25} />
          </div>
          <div>
            <span>Subjects requiring improvement</span>
            <h2>{loading ? "—" : improvement.length}</h2>
          </div>
        </section>

        {loading ? (
          <div className="improvement-empty">
            Loading your performance...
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
            <TrendingUp size={38} />
            <h3>Great work!</h3>
            <p>
              No subjects are currently below the 30% improvement
              threshold.
            </p>
          </div>
        ) : (
          <section className="improvement-list">
            <div className="improvement-section-heading">
              <div>
                <span className="eyebrow">PERFORMANCE REPORT</span>
                <h2>Subjects to Focus On</h2>
              </div>
              <span className="improvement-count">
                {improvement.length} Subjects
              </span>
            </div>

            <div className="improvement-grid">
              {improvement.map((item, index) => (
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
          </section>
        )}
      </main>
    </div>
  );
};

export default MyImprovement;
