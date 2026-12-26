
import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import "./QuestionReview.css";

const QuestionReview = () => {
  const [books, setBooks] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [candidates, setCandidates] = useState([]);

  const [bookId, setBookId] = useState("");
  const [chapterId, setChapterId] = useState("");

  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);

  const [selectedIds, setSelectedIds] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const showMessage = (text, isError = false) => {
    setMessage(text);
    setError(isError);
  };

  const loadBooks = useCallback(async () => {
    try {
      const res = await api.get("/books");
      setBooks(res.data?.books || []);
    } catch (err) {
      showMessage(
        err.response?.data?.message || "Books could not be loaded.",
        true
      );
    }
  }, []);

  const loadChapters = useCallback(async () => {
    if (!bookId) {
      setChapters([]);
      setChapterId("");
      return;
    }

    try {
      const res = await api.get(`/chapters/book/${bookId}`);
      setChapters(res.data?.chapters || []);
    } catch (err) {
      setChapters([]);
      showMessage(
        err.response?.data?.message || "Chapters could not be loaded.",
        true
      );
    }
  }, [bookId]);

  const loadQuestions = useCallback(async () => {
    if (!chapterId) {
      setQuestions([]);
      return;
    }

    setLoading(true);

    try {
      const res = await api.get(
        `/questions/chapters/${chapterId}`
      );

      setQuestions(res.data?.questions || []);
      setSelectedIds([]);
    } catch (err) {
      setQuestions([]);
      showMessage(
        err.response?.data?.message || "Questions could not be loaded.",
        true
      );
    } finally {
      setLoading(false);
    }
  }, [chapterId]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  useEffect(() => {
    loadChapters();
  }, [loadChapters]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const extractQuestions = async () => {
    if (!chapterId) {
      showMessage("Please select a chapter first.", true);
      return;
    }

    setExtracting(true);
    setCandidates([]);
    showMessage("");

    try {
      const res = await api.post(
        `/questions/chapters/${chapterId}/extract`
      );

      const extracted = res.data?.candidates || [];

      setCandidates(extracted);

      showMessage(
        extracted.length
          ? `${extracted.length} question candidates extracted. Review them before saving.`
          : "No question candidates were detected in this PDF.",
        !extracted.length
      );
    } catch (err) {
      showMessage(
        err.response?.data?.message || "Question extraction failed.",
        true
      );
    } finally {
      setExtracting(false);
    }
  };

  const saveCandidates = async () => {
    if (!chapterId || candidates.length === 0) {
      showMessage("No extracted questions available to save.", true);
      return;
    }

    setSaving(true);
    showMessage("");

    try {
      const questionsToSave = candidates
        .filter((item) => item.questionText?.trim())
        .map((item, index) => ({
          questionNumber: item.questionNumber || index + 1,
          sourceQuestionNumber:
            item.sourceQuestionNumber || item.questionNumber || index + 1,
          questionText: item.questionText.trim(),
          questionType: item.questionType || "other",
          options: Array.isArray(item.options) ? item.options : [],
          marks: Number(item.marks) > 0 ? Number(item.marks) : 1,
          difficulty: item.difficulty || "unclassified",
          pageNumber: item.pageNumber || null,
        }));

      const res = await api.post(
        `/questions/chapters/${chapterId}`,
        { questions: questionsToSave }
      );

      showMessage(
        `${res.data.totalSaved} questions saved as Pending. ${res.data.totalSkipped} duplicates skipped.`
      );

      setCandidates([]);
      await loadQuestions();
    } catch (err) {
      showMessage(
        err.response?.data?.message || "Questions could not be saved.",
        true
      );
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (questionId, verificationStatus) => {
    try {
      await api.patch(
        `/questions/${questionId}/review`,
        { verificationStatus }
      );

      showMessage(`Question ${verificationStatus} successfully.`);
      await loadQuestions();
    } catch (err) {
      showMessage(
        err.response?.data?.message || "Review status could not be updated.",
        true
      );
    }
  };

  const approveSelected = async () => {
    if (!selectedIds.length) {
      showMessage("Please select at least one question.", true);
      return;
    }

    setLoading(true);

    try {
      await Promise.all(
        selectedIds.map((id) =>
          api.patch(`/questions/${id}/review`, {
            verificationStatus: "approved",
          })
        )
      );

      showMessage(`${selectedIds.length} questions approved successfully.`);
      setSelectedIds([]);
      await loadQuestions();
    } catch (err) {
      showMessage(
        err.response?.data?.message ||
          "Some questions could not be approved. Refresh and check their status.",
        true
      );

      await loadQuestions();
    } finally {
      setLoading(false);
    }
  };

  const toggleQuestion = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
    );
  };

  const counts = {
    total: questions.length,
    pending: questions.filter(
      (q) => q.verificationStatus === "pending"
    ).length,
    approved: questions.filter(
      (q) => q.verificationStatus === "approved"
    ).length,
    rejected: questions.filter(
      (q) => q.verificationStatus === "rejected"
    ).length,
  };

  return (
    <div className="question-review-page">
      <div className="qr-topbar">
        <Link to="/dashboard">← Dashboard</Link>
        <img src="/sharkwave-logo.png" alt="Sharkwave Learn360" />
      </div>

      <header className="qr-header">
        <span>SHARKWAVE LEARN360</span>
        <h1>Question Bank Review</h1>
        <p>
          Extract original publisher questions, review them and approve
          verified questions for Test Generation.
        </p>
      </header>

      {message && (
        <div className={`qr-message ${error ? "error" : "success"}`}>
          {message}
        </div>
      )}

      <section className="qr-card qr-selection">
        <h2>Select Book and Chapter</h2>

        <div className="qr-select-grid">
          <div>
            <label>Book</label>
            <select
              value={bookId}
              onChange={(e) => {
                setBookId(e.target.value);
                setChapterId("");
                setQuestions([]);
                setCandidates([]);
              }}
            >
              <option value="">Select Book</option>
              {books.map((book) => (
                <option key={book._id} value={book._id}>
                  {book.title} — Grade {book.grade}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label>Chapter</label>
            <select
              value={chapterId}
              onChange={(e) => {
                setChapterId(e.target.value);
                setCandidates([]);
              }}
              disabled={!bookId}
            >
              <option value="">Select Chapter</option>
              {chapters.map((chapter) => (
                <option key={chapter._id} value={chapter._id}>
                  Chapter {chapter.chapterNumber}: {chapter.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          className="qr-primary-btn"
          onClick={extractQuestions}
          disabled={!chapterId || extracting}
        >
          {extracting ? "Extracting..." : "Extract Questions from PDF"}
        </button>
      </section>

      {candidates.length > 0 && (
        <section className="qr-card">
          <div className="qr-section-heading">
            <div>
              <h2>Extracted Candidates</h2>
              <p>
                Verify these against the original publisher PDF before saving.
              </p>
            </div>
            <span>{candidates.length} candidates</span>
          </div>

          <div className="qr-question-list">
            {candidates.map((item, index) => (
              <article className="qr-question" key={index}>
                <strong>
                  Question {item.questionNumber || index + 1}
                </strong>
                <p>{item.questionText}</p>
                <small>
                  Type: {item.questionType || "other"} · Page:{" "}
                  {item.pageNumber || "Not detected"}
                </small>
              </article>
            ))}
          </div>

          <button
            className="qr-primary-btn"
            onClick={saveCandidates}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Extracted Questions as Pending"}
          </button>
        </section>
      )}

      {chapterId && (
        <section className="qr-card">
          <div className="qr-section-heading">
            <div>
              <h2>Question Review</h2>
              <p>Review saved questions and approve verified questions.</p>
            </div>
            <button
              className="qr-refresh-btn"
              onClick={loadQuestions}
              disabled={loading}
            >
              Refresh
            </button>
          </div>

          <div className="qr-stats">
            <div><strong>{counts.total}</strong><span>Total</span></div>
            <div><strong>{counts.pending}</strong><span>Pending</span></div>
            <div><strong>{counts.approved}</strong><span>Approved</span></div>
            <div><strong>{counts.rejected}</strong><span>Rejected</span></div>
          </div>

          {selectedIds.length > 0 && (
            <button
              className="qr-primary-btn"
              onClick={approveSelected}
              disabled={loading}
            >
              Approve Selected ({selectedIds.length})
            </button>
          )}

          {loading ? (
            <p>Loading questions...</p>
          ) : questions.length === 0 ? (
            <div className="qr-empty">
              No saved questions found for this chapter.
              Upload and extract the Question Bank PDF first.
            </div>
          ) : (
            <div className="qr-question-list">
              {questions.map((question, index) => (
                <article className="qr-question" key={question._id}>
                  <div className="qr-question-top">
                    <label className="qr-select-question">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(question._id)}
                        onChange={() => toggleQuestion(question._id)}
                        disabled={
                          question.verificationStatus === "approved"
                        }
                      />
                      Question {question.questionNumber || index + 1}
                    </label>

                    <span
                      className={`qr-status ${question.verificationStatus}`}
                    >
                      {question.verificationStatus}
                    </span>
                  </div>

                  <p>{question.questionText}</p>

                  {question.options?.length > 0 && (
                    <ul>
                      {question.options.map((option, i) => (
                        <li key={i}>
                          {typeof option === "string"
                            ? option
                            : option.text || JSON.stringify(option)}
                        </li>
                      ))}
                    </ul>
                  )}

                  <small>
                    Type: {question.questionType} · Marks: {question.marks}
                    {question.source?.pageNumber
                      ? ` · PDF Page: ${question.source.pageNumber}`
                      : ""}
                  </small>

                  {question.verificationStatus !== "approved" && (
                    <button
                      className="qr-approve-btn"
                      onClick={() =>
                        updateStatus(question._id, "approved")
                      }
                    >
                      Approve
                    </button>
                  )}

                  {question.verificationStatus !== "rejected" && (
                    <button
                      className="qr-reject-btn"
                      onClick={() =>
                        updateStatus(question._id, "rejected")
                      }
                    >
                      Reject
                    </button>
                  )}

                  {question.verificationStatus !== "pending" && (
                    <button
                      className="qr-pending-btn"
                      onClick={() =>
                        updateStatus(question._id, "pending")
                      }
                    >
                      Move to Pending
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default QuestionReview;
