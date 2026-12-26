
import { useEffect, useState } from "react";
import {
  ClipboardCheck,
  Users,
  CheckCircle,
  FileText,
  Send,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import api from "../services/api";

const TeacherTestEvaluation = () => {
  const [tests, setTests] = useState([]);
  const [selectedTest, setSelectedTest] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [marks, setMarks] = useState({});
  const [feedback, setFeedback] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const getData = (response) => response?.data?.data ?? response?.data;

  const loadTests = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/tests");
      const data = getData(response);

      setTests(Array.isArray(data) ? data : data?.tests || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load tests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTests();
  }, []);

  const loadAttempts = async (test) => {
    try {
      setError("");
      setSuccess("");
      setSelectedTest(test);
      setSelectedAttempt(null);
      setAttempts([]);

      const response = await api.get(`/tests/${test._id}/attempts`);
      const data = getData(response);

      setAttempts(Array.isArray(data) ? data : data?.attempts || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load submissions.");
    }
  };

  const openAttempt = (attempt) => {
    setSelectedAttempt(attempt);

    const initialMarks = {};
    const initialFeedback = {};

    (attempt.answers || []).forEach((answer) => {
      initialMarks[answer.questionId?._id || answer.questionId] =
        answer.marksAwarded ?? 0;

      initialFeedback[answer.questionId?._id || answer.questionId] =
        answer.teacherFeedback || "";
    });

    setMarks(initialMarks);
    setFeedback(initialFeedback);
  };

  const saveEvaluation = async () => {
    if (!selectedAttempt) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        answers: (selectedAttempt.answers || []).map((answer) => {
          const questionId =
            answer.questionId?._id || answer.questionId;

          return {
            questionId,
            marksAwarded: Number(marks[questionId] || 0),
            teacherFeedback: feedback[questionId] || "",
          };
        }),
      };

      await api.patch(
        `/tests/attempts/${selectedAttempt._id}/evaluate`,
        payload
      );

      setSuccess("Evaluation saved successfully.");

      await loadAttempts(selectedTest);
      setSelectedAttempt(null);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save evaluation."
      );
    } finally {
      setSaving(false);
    }
  };

  const publishAnswerSheet = async () => {
    if (!selectedTest) return;

    if (
      !window.confirm(
        "Publish the official answer sheet? Students will be able to download it."
      )
    ) {
      return;
    }

    try {
      setPublishing(true);
      setError("");
      setSuccess("");

      await api.patch(
        `/tests/${selectedTest._id}/publish-answer-sheet`
      );

      setSelectedTest((previous) => ({
        ...previous,
        answerSheetPublished: true,
      }));

      setTests((previous) =>
        previous.map((test) =>
          test._id === selectedTest._id
            ? { ...test, answerSheetPublished: true }
            : test
        )
      );

      setSuccess("Answer sheet published successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to publish answer sheet."
      );
    } finally {
      setPublishing(false);
    }
  };

  const questionText = (answer) => {
    const question = answer.questionId;
    return typeof question === "object"
      ? question.questionText || "Question details unavailable"
      : "Question details unavailable";
  };

  const styles = {
    page: {
      maxWidth: "1200px",
      margin: "0 auto",
      padding: "28px",
      color: "#172554",
    },
    card: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: "14px",
      padding: "22px",
      marginBottom: "16px",
      boxShadow: "0 3px 12px rgba(15, 23, 42, 0.04)",
    },
    button: {
      background: "#1746a2",
      color: "#fff",
      border: "none",
      borderRadius: "8px",
      padding: "11px 16px",
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      cursor: "pointer",
      fontWeight: 600,
    },
    secondary: {
      background: "#eaf4ff",
      color: "#1746a2",
      border: "1px solid #bfdbfe",
      borderRadius: "8px",
      padding: "10px 14px",
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      cursor: "pointer",
      fontWeight: 600,
    },
    input: {
      width: "100%",
      padding: "10px",
      border: "1px solid #cbd5e1",
      borderRadius: "8px",
      boxSizing: "border-box",
    },
  };

  return (
    <div style={styles.page}>
      <h1>Test Evaluation</h1>
      <p style={{ color: "#64748b", marginBottom: "24px" }}>
        Review student submissions, evaluate answers and publish answer sheets.
      </p>

      {error && <p style={{ color: "#dc2626" }}>{error}</p>}
      {success && <p style={{ color: "#15803d" }}>{success}</p>}

      {selectedAttempt ? (
        <>
          <button
            style={styles.secondary}
            onClick={() => setSelectedAttempt(null)}
          >
            <ArrowLeft size={16} /> Back to Submissions
          </button>

          <div style={styles.card}>
            <h2>
              {selectedAttempt.studentId?.name || "Student Submission"}
            </h2>

            <p>
              Status: <strong>{selectedAttempt.status}</strong>
            </p>

            {(selectedAttempt.answers || []).map((answer, index) => {
              const questionId =
                answer.questionId?._id || answer.questionId;

              return (
                <div
                  key={questionId}
                  style={{
                    borderTop: "1px solid #e2e8f0",
                    padding: "20px 0",
                  }}
                >
                  <h3>
                    Q{index + 1}. {questionText(answer)}
                  </h3>

                  <p style={{ color: "#64748b" }}>
                    Student's Answer
                  </p>

                  <div
                    style={{
                      padding: "12px",
                      background: "#f8fafc",
                      borderRadius: "8px",
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {answer.answer || "Not answered"}
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(120px, 180px) 1fr",
                      gap: "14px",
                      marginTop: "16px",
                    }}
                  >
                    <label>
                      Marks Awarded
                      <input
                        type="number"
                        min="0"
                        value={marks[questionId] ?? 0}
                        onChange={(event) =>
                          setMarks((previous) => ({
                            ...previous,
                            [questionId]: event.target.value,
                          }))
                        }
                        style={styles.input}
                      />
                    </label>

                    <label>
                      Teacher Feedback
                      <input
                        value={feedback[questionId] || ""}
                        onChange={(event) =>
                          setFeedback((previous) => ({
                            ...previous,
                            [questionId]: event.target.value,
                          }))
                        }
                        placeholder="Enter feedback..."
                        style={styles.input}
                      />
                    </label>
                  </div>
                </div>
              );
            })}

            <button
              style={styles.button}
              onClick={saveEvaluation}
              disabled={saving}
            >
              <Send size={16} />
              {saving ? "Saving..." : "Save Evaluation"}
            </button>
          </div>
        </>
      ) : selectedTest ? (
        <>
          <button
            style={styles.secondary}
            onClick={() => {
              setSelectedTest(null);
              setAttempts([]);
            }}
          >
            <ArrowLeft size={16} /> Back to Tests
          </button>

          <div style={styles.card}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "14px",
              }}
            >
              <div>
                <h2>{selectedTest.title}</h2>
                <p style={{ color: "#64748b" }}>
                  <Users size={16} /> {attempts.length} Submissions
                </p>
              </div>

              <button
                style={styles.button}
                onClick={publishAnswerSheet}
                disabled={
                  publishing || selectedTest.answerSheetPublished
                }
              >
                <FileText size={17} />
                {selectedTest.answerSheetPublished
                  ? "Answer Sheet Published"
                  : publishing
                    ? "Publishing..."
                    : "Publish Answer Sheet"}
              </button>
            </div>

            {selectedTest.answerSheetPublished && (
              <p style={{ color: "#15803d" }}>
                <CheckCircle size={16} /> Official answer sheet is published.
              </p>
            )}
          </div>

          {attempts.length === 0 ? (
            <div style={styles.card}>
              No student submissions found.
            </div>
          ) : (
            attempts.map((attempt) => (
              <div
                style={styles.card}
                key={attempt._id}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <div>
                    <h3>
                      {attempt.studentId?.name || "Student"}
                    </h3>
                    <p style={{ color: "#64748b" }}>
                      {attempt.studentId?.admissionNumber || ""}
                    </p>
                    <p>
                      Status: <strong>{attempt.status}</strong>
                    </p>
                    {attempt.status === "evaluated" && (
                      <p>
                        Marks: {attempt.obtainedMarks} / {attempt.totalMarks}
                      </p>
                    )}
                  </div>

                  <button
                    style={styles.secondary}
                    onClick={() => openAttempt(attempt)}
                    disabled={attempt.status === "in_progress"}
                  >
                    <ClipboardCheck size={16} />
                    {attempt.status === "evaluated"
                      ? "View Evaluation"
                      : "Evaluate"}
                  </button>
                </div>
              </div>
            ))
          )}
        </>
      ) : loading ? (
        <p>Loading tests...</p>
      ) : tests.length === 0 ? (
        <div style={styles.card}>No tests found.</div>
      ) : (
        tests.map((test) => (
          <div style={styles.card} key={test._id}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div>
                <h3>{test.title}</h3>
                <p style={{ color: "#64748b" }}>
                  {test.subject} · {test.totalMarks} Marks ·{" "}
                  {test.status}
                </p>
              </div>

              <button
                style={styles.button}
                onClick={() => loadAttempts(test)}
              >
                <Users size={16} />
                View Submissions
              </button>
            </div>
          </div>
        ))
      )}

      <button
        style={{ ...styles.secondary, marginTop: "12px" }}
        onClick={loadTests}
      >
        <RefreshCw size={16} /> Refresh Tests
      </button>
    </div>
  );
};

export default TeacherTestEvaluation;
