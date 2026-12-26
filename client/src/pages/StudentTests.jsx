
import { useEffect, useState } from "react";
import {
  BookOpen,
  Clock,
  Download,
  Play,
  Send,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";
import api from "../services/api";

const StudentTests = () => {
  const [tests, setTests] = useState([]);
  const [selectedTest, setSelectedTest] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [attemptId, setAttemptId] = useState(null);
  const [answers, setAnswers] = useState({});

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingAnswerKey, setDownloadingAnswerKey] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const getData = (response) =>
    response?.data?.data ?? response?.data;

  const loadTests = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/tests");
      const data = getData(response);

      setTests(
        Array.isArray(data)
          ? data
          : data?.tests || []
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load tests."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTests();
  }, []);

  const getQuestion = (item) => {
    const question = item.questionId || item;

    return {
      ...question,
      marks: item.marks ?? question.marks ?? 1,
      order: item.order,
    };
  };

  const startTest = async (test) => {
    try {
      setStarting(true);
      setError("");
      setSuccess("");

      const response = await api.get(
        `/tests/${test._id}/student`
      );

      const data = getData(response);
      const testData = data?.test || data;

      const questionList =
        testData?.selectedQuestions ||
        data?.questions ||
        [];

      const normalizedQuestions =
        questionList.map(getQuestion);

      if (!normalizedQuestions.length) {
        setError(
          "No questions are available in this test."
        );
        return;
      }

      const startResponse = await api.post(
        `/tests/${test._id}/start`
      );

      const startData = getData(startResponse);
      const attempt = startData?.attempt || startData;

      if (!attempt?._id) {
        setError(
          "Test started, but attempt details were not returned."
        );
        return;
      }

      setSelectedTest(testData);
      setQuestions(normalizedQuestions);
      setAttemptId(attempt._id);
      setAnswers({});
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to start test. You may have already attempted it."
      );
    } finally {
      setStarting(false);
    }
  };

  const updateAnswer = (questionId, value) => {
    setAnswers((previous) => ({
      ...previous,
      [questionId]: value,
    }));
  };

  const exitTest = () => {
    setSelectedTest(null);
    setQuestions([]);
    setAttemptId(null);
    setAnswers({});
  };

  const submitTest = async () => {
    if (!attemptId) return;

    const unanswered = questions.filter(
      (question) =>
        !String(answers[question._id] || "").trim()
    );

    if (
      unanswered.length > 0 &&
      !window.confirm(
        `${unanswered.length} question(s) are unanswered. Submit anyway?`
      )
    ) {
      return;
    }

    if (
      !window.confirm(
        "Are you sure you want to submit this test?"
      )
    ) {
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const payload = {
        answers: questions.map((question) => ({
          questionId: question._id,
          answer: answers[question._id] || "",
        })),
      };

      await api.post(
        `/tests/attempts/${attemptId}/submit`,
        payload
      );

      setSuccess(
        "Your test has been submitted successfully."
      );

      exitTest();
      await loadTests();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to submit your test."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const downloadAnswerSheet = async (testId, title) => {
    try {
      setDownloadingAnswerKey(testId);
      setError("");
      setSuccess("");

      const response = await api.get(
        `/tests/${testId}/answer-sheet`,
        {
          responseType: "blob",
        }
      );

      const blob = new Blob([response.data], {
        type: "application/pdf",
      });

      // Handle backend JSON errors returned as blobs.
      if (
        blob.type.includes("application/json") ||
        blob.size < 100
      ) {
        const errorText = await blob.text();

        try {
          const errorData = JSON.parse(errorText);

          throw new Error(
            errorData.message ||
              "Answer Key is not available yet."
          );
        } catch (parseError) {
          if (parseError instanceof SyntaxError) {
            throw new Error(
              "Answer Key is not available yet."
            );
          }

          throw parseError;
        }
      }

      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      const safeTitle = (title || "Test")
        .replace(/[^a-z0-9-_]/gi, "-")
        .slice(0, 60);

      anchor.href = url;
      anchor.download = `${safeTitle}-Answer-Key.pdf`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.URL.revokeObjectURL(url);

      setSuccess(
        "Answer Key downloaded successfully."
      );
    } catch (err) {
      let message =
        err.message ||
        "Answer Key is not available yet.";

      if (err.response?.data instanceof Blob) {
        try {
          const errorText =
            await err.response.data.text();

          const errorData = JSON.parse(errorText);

          message =
            errorData.message || message;
        } catch {
          // Retain existing error message.
        }
      }

      setError(message);
    } finally {
      setDownloadingAnswerKey(null);
    }
  };

  const styles = {
    page: {
      padding: "28px",
      maxWidth: "1200px",
      margin: "0 auto",
      color: "#172554",
    },

    card: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: "14px",
      padding: "22px",
      marginBottom: "16px",
      boxShadow:
        "0 3px 12px rgba(15, 23, 42, 0.04)",
    },

    button: {
      background: "#1746a2",
      color: "#fff",
      border: "none",
      padding: "11px 17px",
      borderRadius: "8px",
      cursor: "pointer",
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      fontWeight: 600,
    },

    secondary: {
      background: "#eaf4ff",
      color: "#1746a2",
      border: "1px solid #bfdbfe",
      padding: "10px 14px",
      borderRadius: "8px",
      cursor: "pointer",
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      fontWeight: 600,
    },

    disabled: {
      opacity: 0.6,
      cursor: "not-allowed",
    },
  };

  // ==========================================
  // TEST ATTEMPT SCREEN
  // ==========================================

  if (selectedTest) {
    return (
      <div style={styles.page}>
        <button
          style={styles.secondary}
          onClick={exitTest}
        >
          <ArrowLeft size={17} />
          Back to Tests
        </button>

        <div style={{ margin: "22px 0" }}>
          <h1>{selectedTest.title}</h1>

          <p>
            {selectedTest.subject} ·{" "}
            {selectedTest.totalMarks} Marks ·{" "}
            {selectedTest.duration} Minutes
          </p>
        </div>

        {error && (
          <p style={{ color: "#dc2626" }}>
            <AlertCircle
              size={16}
              style={{ verticalAlign: "middle" }}
            />{" "}
            {error}
          </p>
        )}

        {questions.map((question, index) => (
          <div
            style={styles.card}
            key={question._id}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <h3>
                Q{index + 1}. {question.questionText}
              </h3>

              <strong>
                {question.marks} Marks
              </strong>
            </div>

            {question.questionType === "mcq" &&
            question.options?.length ? (
              <div
                style={{
                  display: "grid",
                  gap: "12px",
                  marginTop: "18px",
                }}
              >
                {question.options.map(
                  (option, optionIndex) => {
                    const value =
                      typeof option === "string"
                        ? option
                        : option.text ||
                          option.value ||
                          "";

                    return (
                      <label
                        key={optionIndex}
                        style={{
                          display: "flex",
                          gap: "10px",
                          padding: "12px",
                          background:
                            answers[question._id] ===
                            value
                              ? "#eff6ff"
                              : "#f8fafc",
                          borderRadius: "8px",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="radio"
                          name={question._id}
                          value={value}
                          checked={
                            answers[question._id] ===
                            value
                          }
                          onChange={() =>
                            updateAnswer(
                              question._id,
                              value
                            )
                          }
                        />

                        {value}
                      </label>
                    );
                  }
                )}
              </div>
            ) : (
              <textarea
                value={
                  answers[question._id] || ""
                }
                onChange={(event) =>
                  updateAnswer(
                    question._id,
                    event.target.value
                  )
                }
                placeholder="Write your answer here..."
                rows={4}
                style={{
                  width: "100%",
                  padding: "12px",
                  marginTop: "14px",
                  border: "1px solid #cbd5e1",
                  borderRadius: "8px",
                  resize: "vertical",
                  boxSizing: "border-box",
                }}
              />
            )}
          </div>
        ))}

        <button
          style={{
            ...styles.button,
            ...(submitting ? styles.disabled : {}),
          }}
          disabled={submitting}
          onClick={submitTest}
        >
          <Send size={17} />

          {submitting
            ? "Submitting..."
            : "Submit Test"}
        </button>
      </div>
    );
  }

  // ==========================================
  // STUDENT TEST LIST
  // ==========================================

  return (
    <div style={styles.page}>
      <h1>My Tests</h1>

      <p
        style={{
          color: "#64748b",
          marginBottom: "24px",
        }}
      >
        Attempt your live tests and access published answer keys.
      </p>

      {error && (
        <p style={{ color: "#dc2626" }}>
          <AlertCircle
            size={16}
            style={{ verticalAlign: "middle" }}
          />{" "}
          {error}
        </p>
      )}

      {success && (
        <p style={{ color: "#15803d" }}>
          <CheckCircle
            size={16}
            style={{ verticalAlign: "middle" }}
          />{" "}
          {success}
        </p>
      )}

      {loading ? (
        <p>Loading tests...</p>
      ) : tests.length === 0 ? (
        <div style={styles.card}>
          <BookOpen
            size={32}
            color="#64748b"
          />

          <h3>No tests available</h3>

          <p>
            Your teacher has not published any tests
            or answer keys for you yet.
          </p>
        </div>
      ) : (
        tests.map((test) => {
          const submitted = [
            "submitted",
            "evaluated",
          ].includes(test.attemptStatus);

          const canDownloadAnswerKey =
            test.canDownloadAnswerKey === true ||
            (
              test.answerSheetPublished === true &&
              submitted
            );

          const canStart =
            test.status === "live" &&
            !test.attemptStatus;

          return (
            <div
              style={styles.card}
              key={test._id}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "15px",
                }}
              >
                <div>
                  <h3 style={{ marginTop: 0 }}>
                    {test.title}
                  </h3>

                  <p style={{ color: "#64748b" }}>
                    {test.subject || "Subject"} ·{" "}
                    {test.totalMarks || 0} Marks
                  </p>

                  <p style={{ color: "#64748b" }}>
                    <Clock
                      size={15}
                      style={{
                        verticalAlign: "middle",
                      }}
                    />{" "}
                    {test.duration || 0} Minutes
                  </p>

                  {test.status === "draft" &&
                    canDownloadAnswerKey && (
                      <p
                        style={{
                          color: "#64748b",
                          fontSize: "13px",
                        }}
                      >
                        Question paper is no longer live.
                      </p>
                    )}
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  {canStart && (
                    <button
                      style={{
                        ...styles.button,
                        ...(starting
                          ? styles.disabled
                          : {}),
                      }}
                      disabled={starting}
                      onClick={() => startTest(test)}
                    >
                      <Play size={16} />

                      {starting
                        ? "Starting..."
                        : "Start Test"}
                    </button>
                  )}

                  {submitted && (
                    <span
                      style={{
                        color: "#15803d",
                        fontWeight: 600,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <CheckCircle size={16} />

                      {test.attemptStatus === "evaluated"
                        ? "Evaluated"
                        : "Test Submitted"}
                    </span>
                  )}

                  {test.attemptStatus ===
                    "in_progress" && (
                    <span
                      style={{
                        color: "#b45309",
                        fontWeight: 600,
                      }}
                    >
                      Test In Progress
                    </span>
                  )}

                  {canDownloadAnswerKey && (
                    <button
                      style={{
                        ...styles.secondary,
                        ...(downloadingAnswerKey ===
                        test._id
                          ? styles.disabled
                          : {}),
                      }}
                      disabled={
                        downloadingAnswerKey ===
                        test._id
                      }
                      onClick={() =>
                        downloadAnswerSheet(
                          test._id,
                          test.title
                        )
                      }
                    >
                      <Download size={16} />

                      {downloadingAnswerKey ===
                      test._id
                        ? "Downloading..."
                        : "Download Answer Key"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

export default StudentTests;
