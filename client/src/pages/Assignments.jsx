
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const styles = {
  page: {
    padding: "28px",
    background: "#f4f8ff",
    minHeight: "100vh",
    color: "#17345c",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "15px",
    marginBottom: "25px",
  },
  heading: {
    fontSize: "27px",
    fontWeight: "750",
    margin: "0 0 6px",
    color: "#12376b",
  },
  subtitle: {
    color: "#71839c",
    margin: 0,
    fontSize: "14px",
  },
  card: {
    background: "#fff",
    borderRadius: "16px",
    padding: "22px",
    boxShadow: "0 5px 20px rgba(28, 74, 130, 0.06)",
    marginBottom: "22px",
    border: "1px solid #e5edf8",
  },
  cardTitle: {
    fontSize: "18px",
    fontWeight: "700",
    color: "#173b70",
    marginBottom: "18px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "16px",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },
  label: {
    fontSize: "13px",
    fontWeight: "650",
    color: "#425c7e",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    border: "1px solid #d8e4f2",
    borderRadius: "9px",
    outline: "none",
    fontSize: "14px",
    color: "#234",
    background: "#fff",
  },
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #d8e4f2",
    borderRadius: "9px",
    minHeight: "95px",
    resize: "vertical",
    fontSize: "14px",
    fontFamily: "inherit",
  },
  button: {
    background: "#1769d2",
    color: "#fff",
    border: "none",
    padding: "11px 18px",
    borderRadius: "9px",
    cursor: "pointer",
    fontWeight: "650",
    fontSize: "13px",
  },
  secondaryButton: {
    background: "#e9f3ff",
    color: "#1769d2",
    border: "1px solid #cfe3fb",
    padding: "9px 13px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "650",
    fontSize: "12px",
  },
  dangerButton: {
    background: "#fff0f0",
    color: "#c03939",
    border: "1px solid #f5d0d0",
    padding: "9px 13px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "650",
    fontSize: "12px",
  },
  assignmentGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: "18px",
  },
  assignmentCard: {
    background: "#fff",
    border: "1px solid #e1ebf8",
    borderRadius: "14px",
    padding: "19px",
    boxShadow: "0 4px 15px rgba(30, 70, 120, 0.04)",
  },
  badge: {
    display: "inline-block",
    padding: "5px 10px",
    borderRadius: "20px",
    fontSize: "11px",
    fontWeight: "700",
    background: "#e7f3ff",
    color: "#1769d2",
  },
  message: {
    padding: "12px 15px",
    borderRadius: "9px",
    marginBottom: "18px",
    fontSize: "14px",
  },
  tableWrap: {
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "850px",
  },
  th: {
    padding: "12px",
    textAlign: "left",
    background: "#f1f6fd",
    color: "#426080",
    fontSize: "12px",
    whiteSpace: "nowrap",
  },
  td: {
    padding: "13px 12px",
    borderBottom: "1px solid #edf1f7",
    fontSize: "13px",
    color: "#405674",
    verticalAlign: "top",
  },
};

const getId = (value) => {
  if (!value) return "";
  return String(value._id || value);
};

const formatDate = (date) => {
  if (!date) return "Not available";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (date) => {
  if (!date) return "Not submitted";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getError = (error) =>
  error.response?.data?.message || "Something went wrong. Please try again.";

const getStatusStyle = (status) => {
  const stylesByStatus = {
    on_time: {
      background: "#e8f8ef",
      color: "#187747",
    },
    late: {
      background: "#fff0e5",
      color: "#c56a16",
    },
    pending: {
      background: "#eaf3ff",
      color: "#1769d2",
    },
    overdue: {
      background: "#fff0f0",
      color: "#bd3535",
    },
    graded: {
      background: "#eeeaff",
      color: "#6546b5",
    },
  };

  return {
    ...styles.badge,
    ...(stylesByStatus[status] || stylesByStatus.pending),
  };
};

const getSubmissionTiming = (submission, assignment) => {
  if (submission.submissionTiming) {
    return submission.submissionTiming;
  }

  if (submission.submittedAt && assignment?.dueDate) {
    return new Date(submission.submittedAt) >
      new Date(assignment.dueDate)
      ? "late"
      : "on_time";
  }

  return submission.status === "late" ? "late" : "on_time";
};

const getSubmissionStatusLabel = (submission, assignment) => {
  const timing = getSubmissionTiming(submission, assignment);

  if (submission.status === "graded") {
    return timing === "late" ? "Late · Graded" : "On Time · Graded";
  }

  return timing === "late" ? "Late" : "On Time";
};

const downloadPrivateFile = async (url, filename) => {
  const response = await api.get(url, {
    responseType: "blob",
  });

  const fileUrl = window.URL.createObjectURL(response.data);
  const link = document.createElement("a");

  link.href = fileUrl;
  link.download = filename || "assignment-file";

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(fileUrl);
};

const Assignments = () => {
  const { user } = useAuth();

  const role = user?.role;

  const canCreate = [
    "teacher",
    "school_admin",
    "principal",
  ].includes(role);

  const isStudent = role === "student";
  const isParent = role === "parent";

  const canReview = [
    "teacher",
    "school_admin",
    "principal",
  ].includes(role);

  const [assignments, setAssignments] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [submissions, setSubmissions] = useState([]);
  const [submissionSummary, setSubmissionSummary] = useState({
    totalStudents: 0,
    submitted: 0,
    onTime: 0,
    late: 0,
    pending: 0,
    overdue: 0,
  });

  const [selectedAssignment, setSelectedAssignment] = useState(null);

  const [mySubmissions, setMySubmissions] = useState([]);
  const [children, setChildren] = useState([]);
  const [selectedChild, setSelectedChild] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingAssignmentId, setEditingAssignmentId] = useState(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    instructions: "",
    classId: "",
    sectionId: "",
    subjectId: "",
    dueDate: "",
    maxMarks: 100,
    assignmentFile: null,
  });

  const [answer, setAnswer] = useState({
    submissionText: "",
    submissionFile: null,
  });

  const [grading, setGrading] = useState({});

  const notify = (text, type = "success") => {
    setMessage(text);
    setMessageType(type);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const resetSubmissionReview = () => {
    setSelectedAssignment(null);
    setSubmissions([]);
    setSubmissionSummary({
      totalStudents: 0,
      submitted: 0,
      onTime: 0,
      late: 0,
      pending: 0,
      overdue: 0,
    });
  };

  const loadAssignments = async () => {
    try {
      const response = await api.get("/assignments");
      setAssignments(response.data.assignments || []);
    } catch (error) {
      notify(getError(error), "error");
    }
  };

  const loadAcademicData = async () => {
    try {
      const [classRes, sectionRes, subjectRes] = await Promise.all([
        api.get("/academic/classes"),
        api.get("/academic/sections"),
        api.get("/academic/subjects"),
      ]);

      setClasses(classRes.data.classes || []);
      setSections(sectionRes.data.sections || []);
      setSubjects(subjectRes.data.subjects || []);
    } catch (error) {
      notify(
        "Unable to load classes, sections or subjects: " + getError(error),
        "error"
      );
    }
  };

  const loadMySubmissions = async () => {
    try {
      const response = await api.get("/submissions/my");
      setMySubmissions(response.data.submissions || []);
    } catch (error) {
      notify(getError(error), "error");
    }
  };

  const viewChildSubmissions = async (studentId) => {
    if (!studentId) {
      setMySubmissions([]);
      return;
    }

    try {
      const response = await api.get(
        `/submissions/child/${studentId}`
      );

      setMySubmissions(response.data.submissions || []);
    } catch (error) {
      notify(getError(error), "error");
    }
  };

  const loadChildren = async () => {
    try {
      const response = await api.get("/submissions/children");

      const linked = response.data.children || [];

      setChildren(linked);

      if (linked.length > 0) {
        setSelectedChild(linked[0]._id);
        await viewChildSubmissions(linked[0]._id);
      }
    } catch (error) {
      notify(getError(error), "error");
    }
  };

  useEffect(() => {
    const initialize = async () => {
      setLoading(true);

      await loadAssignments();

      if (canCreate) {
        await loadAcademicData();
      }

      if (isStudent) {
        await loadMySubmissions();
      }

      if (isParent) {
        await loadChildren();
      }

      setLoading(false);
    };

    initialize();
  }, []);

  const filteredSections = sections.filter(
    (section) => getId(section.classId) === form.classId
  );

  const filteredSubjects = subjects.filter(
    (subject) =>
      !form.classId ||
      String(subject.grade).trim().toLowerCase() ===
        String(
          classes.find((item) => getId(item) === form.classId)?.grade
        ).trim().toLowerCase()
  );

  const handleFormChange = (event) => {
    const { name, value, files } = event.target;

    if (name === "assignmentFile") {
      setForm((previous) => ({
        ...previous,
        assignmentFile: files?.[0] || null,
      }));
      return;
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "classId" ? { sectionId: "" } : {}),
    }));
  };

  const createAssignment = async (event) => {
    event.preventDefault();

    if (!form.title.trim() || !form.description.trim()) {
      return notify(
        "Please enter assignment title and description.",
        "error"
      );
    }

    if (
      !form.classId ||
      !form.sectionId ||
      !form.subjectId ||
      !form.dueDate
    ) {
      return notify("Please complete all required fields.", "error");
    }

    if (!editingAssignmentId && new Date(form.dueDate) < new Date()) {
      return notify("Please select a future due date.", "error");
    }

    const data = new FormData();

    Object.entries(form).forEach(([key, value]) => {
      if (key === "assignmentFile") {
        if (value) data.append("assignmentFile", value);
      } else {
        data.append(key, value);
      }
    });

    try {
      setSaving(true);

      if (editingAssignmentId) {
        await api.put(`/assignments/${editingAssignmentId}`, data);
        notify("Assignment updated successfully!");
      } else {
        await api.post("/assignments", data);
        notify("Assignment created successfully!");
      }

      setForm({
        title: "",
        description: "",
        instructions: "",
        classId: "",
        sectionId: "",
        subjectId: "",
        dueDate: "",
        maxMarks: 100,
        assignmentFile: null,
      });

      setShowCreateForm(false);
      setEditingAssignmentId(null);

      await loadAssignments();
    } catch (error) {
      notify(getError(error), "error");
    } finally {
      setSaving(false);
    }
  };

  const editAssignment = (assignment) => {
    const dueDate = assignment.dueDate
      ? new Date(assignment.dueDate)
      : null;

    const localDueDate =
      dueDate && !Number.isNaN(dueDate.getTime())
        ? new Date(
            dueDate.getTime() - dueDate.getTimezoneOffset() * 60000
          )
            .toISOString()
            .slice(0, 16)
        : "";

    setForm({
      title: assignment.title || "",
      description: assignment.description || "",
      instructions: assignment.instructions || "",
      classId: getId(assignment.classId),
      sectionId: getId(assignment.sectionId),
      subjectId: getId(assignment.subjectId),
      dueDate: localDueDate,
      maxMarks: assignment.maxMarks ?? 100,
      assignmentFile: null,
    });

    setEditingAssignmentId(assignment._id);
    resetSubmissionReview();
    setShowCreateForm(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetAssignmentForm = () => {
    setForm({
      title: "",
      description: "",
      instructions: "",
      classId: "",
      sectionId: "",
      subjectId: "",
      dueDate: "",
      maxMarks: 100,
      assignmentFile: null,
    });

    setEditingAssignmentId(null);
    setShowCreateForm(false);
  };

  const deleteAssignment = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to deactivate this assignment?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/assignments/${id}`);
      notify("Assignment removed successfully.");
      await loadAssignments();
    } catch (error) {
      notify(getError(error), "error");
    }
  };

  const submitAnswer = async (assignmentId) => {
    if (
      !answer.submissionText.trim() &&
      !answer.submissionFile
    ) {
      return notify(
        "Please write an answer or attach a file.",
        "error"
      );
    }

    const data = new FormData();

    data.append("submissionText", answer.submissionText);

    if (answer.submissionFile) {
      data.append("submissionFile", answer.submissionFile);
    }

    try {
      setSaving(true);

      await api.post(
        `/submissions/${assignmentId}/submit`,
        data
      );

      notify("Your assignment has been submitted!");

      setAnswer({
        submissionText: "",
        submissionFile: null,
      });

      setSelectedAssignment(null);

      await Promise.all([
        loadMySubmissions(),
        loadAssignments(),
      ]);
    } catch (error) {
      notify(getError(error), "error");
    } finally {
      setSaving(false);
    }
  };

  const viewSubmissions = async (assignment) => {
    try {
      setSelectedAssignment(assignment);
      setSubmissions([]);

      setSubmissionSummary({
        totalStudents: 0,
        submitted: 0,
        onTime: 0,
        late: 0,
        pending: 0,
        overdue: 0,
      });

      const response = await api.get(
        `/submissions/${assignment._id}`
      );

      setSubmissions(response.data.submissions || []);

      setSubmissionSummary(
        response.data.summary || {
          totalStudents: 0,
          submitted: 0,
          onTime: 0,
          late: 0,
          pending: 0,
          overdue: 0,
        }
      );
    } catch (error) {
      setSelectedAssignment(null);
      notify(getError(error), "error");
    }
  };

  const gradeSubmission = async (submissionId) => {
    const data = grading[submissionId];

    if (
      !data ||
      data.marksObtained === "" ||
      data.marksObtained === undefined
    ) {
      return notify("Please enter marks before grading.", "error");
    }

    if (
      Number(data.marksObtained) < 0 ||
      Number(data.marksObtained) > Number(selectedAssignment.maxMarks)
    ) {
      return notify(
        `Marks must be between 0 and ${selectedAssignment.maxMarks}.`,
        "error"
      );
    }

    try {
      setSaving(true);

      await api.patch(
        `/submissions/${submissionId}/grade`,
        {
          marksObtained: data.marksObtained,
          feedback: data.feedback || "",
        }
      );

      notify("Submission graded successfully.");

      await viewSubmissions(selectedAssignment);
    } catch (error) {
      notify(getError(error), "error");
    } finally {
      setSaving(false);
    }
  };

  const updateGradeField = (id, field, value) => {
    setGrading((previous) => ({
      ...previous,
      [id]: {
        ...(previous[id] || {}),
        [field]: value,
      },
    }));
  };

  const handleChildChange = async (event) => {
    const studentId = event.target.value;

    setSelectedChild(studentId);
    await viewChildSubmissions(studentId);
  };

  const downloadAssignment = async (id) => {
    try {
      await downloadPrivateFile(
        `/submissions/files/assignment/${id}`,
        "assignment-attachment"
      );
    } catch (error) {
      notify(getError(error), "error");
    }
  };

  const downloadSubmission = async (id) => {
    try {
      await downloadPrivateFile(
        `/submissions/files/submission/${id}`,
        "student-submission"
      );
    } catch (error) {
      notify(getError(error), "error");
    }
  };

  const getSubmissionForAssignment = (assignmentId) =>
    mySubmissions.find(
      (item) => getId(item.assignmentId) === getId(assignmentId)
    );

  if (loading) {
    return (
      <div style={styles.page}>
        <p>Loading assignments...</p>
      </div>
    );
  }

  return (
    <div style={{ ...styles.page, paddingTop: 0 }}>
      {/* TOP NAVBAR */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          minHeight: "82px",
          padding: "12px clamp(20px, 6.5%, 100px)",
          margin: "0 -28px 42px",
          background: "#ffffff",
          borderBottom: "1px solid #e8eef7",
          boxSizing: "border-box",
        }}
      >
        <Link
          to="/dashboard"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "12px",
            color: "#173b70",
            textDecoration: "none",
            fontSize: "15px",
            fontWeight: 600,
          }}
        >
          <span style={{ fontSize: "22px", lineHeight: 1 }}>←</span>
          Dashboard
        </Link>

        <img
          src="/sharkwave-logo.png"
          alt="Sharkwave Learn360"
          style={{
            width: "70px",
            height: "52px",
            objectFit: "contain",
          }}
        />
      </div>

      <div style={{ maxWidth: "1450px", margin: "0 auto" }}>
        {/* PAGE HEADER */}
        <div style={styles.header}>
          <div>
            <div
              style={{
                color: "#159bb8",
                fontSize: "12px",
                fontWeight: 800,
                letterSpacing: "2px",
                marginBottom: "14px",
              }}
            >
              SHARKWAVE LEARN360
            </div>

            <h1 style={styles.heading}>Assignments</h1>

            <p style={styles.subtitle}>
              Manage assignments, submissions and academic progress.
            </p>
          </div>

          {canCreate && (
            <button
              style={styles.button}
              onClick={() => {
                if (showCreateForm) {
                  resetAssignmentForm();
                } else {
                  setEditingAssignmentId(null);

                  setForm({
                    title: "",
                    description: "",
                    instructions: "",
                    classId: "",
                    sectionId: "",
                    subjectId: "",
                    dueDate: "",
                    maxMarks: 100,
                    assignmentFile: null,
                  });

                  setShowCreateForm(true);
                }

                resetSubmissionReview();
              }}
            >
              {showCreateForm ? "Close Form" : "+ Create Assignment"}
            </button>
          )}
        </div>

        {/* NOTIFICATION */}
        {message && (
          <div
            style={{
              ...styles.message,
              background:
                messageType === "error" ? "#fff0f0" : "#e8f8ef",
              color:
                messageType === "error" ? "#bd3535" : "#187747",
            }}
          >
            {message}

            <button
              onClick={() => setMessage("")}
              style={{
                float: "right",
                border: "none",
                background: "transparent",
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* CREATE / UPDATE ASSIGNMENT */}
        {canCreate && showCreateForm && (
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>
              {editingAssignmentId
                ? "Update Assignment"
                : "Create New Assignment"}
            </h2>

            <form onSubmit={createAssignment}>
              <div style={styles.grid}>
                <div style={styles.field}>
                  <label style={styles.label}>
                    Assignment Title *
                  </label>

                  <input
                    style={styles.input}
                    name="title"
                    value={form.title}
                    onChange={handleFormChange}
                    placeholder="Enter assignment title"
                    maxLength={150}
                    required
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Class *</label>

                  <select
                    style={styles.input}
                    name="classId"
                    value={form.classId}
                    onChange={handleFormChange}
                    required
                  >
                    <option value="">Select Class</option>

                    {classes.map((item) => (
                      <option
                        key={getId(item)}
                        value={getId(item)}
                      >
                        {item.name || item.grade}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Section *</label>

                  <select
                    style={styles.input}
                    name="sectionId"
                    value={form.sectionId}
                    onChange={handleFormChange}
                    required
                    disabled={!form.classId}
                  >
                    <option value="">Select Section</option>

                    {filteredSections.map((item) => (
                      <option
                        key={getId(item)}
                        value={getId(item)}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Subject *</label>

                  <select
                    style={styles.input}
                    name="subjectId"
                    value={form.subjectId}
                    onChange={handleFormChange}
                    required
                  >
                    <option value="">Select Subject</option>

                    {filteredSubjects.map((item) => (
                      <option
                        key={getId(item)}
                        value={getId(item)}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Due Date *</label>

                  <input
                    style={styles.input}
                    type="datetime-local"
                    name="dueDate"
                    value={form.dueDate}
                    onChange={handleFormChange}
                    min={new Date().toISOString().slice(0, 16)}
                    required
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Maximum Marks *
                  </label>

                  <input
                    style={styles.input}
                    type="number"
                    name="maxMarks"
                    min="1"
                    value={form.maxMarks}
                    onChange={handleFormChange}
                    required
                  />
                </div>
              </div>

              <div style={{ ...styles.field, marginTop: "17px" }}>
                <label style={styles.label}>Description *</label>

                <textarea
                  style={styles.textarea}
                  name="description"
                  value={form.description}
                  onChange={handleFormChange}
                  placeholder="Explain the assignment..."
                  required
                />
              </div>

              <div style={{ ...styles.field, marginTop: "17px" }}>
                <label style={styles.label}>Instructions</label>

                <textarea
                  style={styles.textarea}
                  name="instructions"
                  value={form.instructions}
                  onChange={handleFormChange}
                  placeholder="Additional instructions (optional)"
                />
              </div>

              <div style={{ ...styles.field, marginTop: "17px" }}>
                <label style={styles.label}>
                  Attachment (PDF / JPG / PNG)
                </label>

                <input
                  style={styles.input}
                  type="file"
                  name="assignmentFile"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFormChange}
                />

                {form.assignmentFile && (
                  <small>{form.assignmentFile.name}</small>
                )}
              </div>

              <button
                type="submit"
                style={{ ...styles.button, marginTop: "20px" }}
                disabled={saving}
              >
                {saving
                  ? editingAssignmentId
                    ? "Updating..."
                    : "Creating..."
                  : editingAssignmentId
                    ? "Save Changes"
                    : "Publish Assignment"}
              </button>
            </form>
          </div>
        )}

        {/* TEACHER / ADMIN SUBMISSION REVIEW */}
        {selectedAssignment && canReview && (
          <div style={styles.card}>
            <div style={styles.header}>
              <div>
                <h2 style={styles.cardTitle}>
                  Submissions: {selectedAssignment.title}
                </h2>

                <p style={styles.subtitle}>
                  Maximum Marks: {selectedAssignment.maxMarks}
                </p>
              </div>

              <button
                style={styles.secondaryButton}
                onClick={resetSubmissionReview}
              >
                Close
              </button>
            </div>

            {/* SUBMISSION SUMMARY */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(135px, 1fr))",
                gap: "12px",
                marginBottom: "22px",
              }}
            >
              {[
                {
                  label: "Total Students",
                  value: submissionSummary.totalStudents,
                  color: "#1769d2",
                  background: "#edf5ff",
                },
                {
                  label: "Submitted",
                  value: submissionSummary.submitted,
                  color: "#187747",
                  background: "#e8f8ef",
                },
                {
                  label: "On Time",
                  value: submissionSummary.onTime,
                  color: "#187747",
                  background: "#e8f8ef",
                },
                {
                  label: "Late",
                  value: submissionSummary.late,
                  color: "#c56a16",
                  background: "#fff0e5",
                },
                {
                  label: "Pending",
                  value: submissionSummary.pending,
                  color: "#1769d2",
                  background: "#eaf3ff",
                },
                {
                  label: "Overdue",
                  value: submissionSummary.overdue,
                  color: "#bd3535",
                  background: "#fff0f0",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    padding: "15px",
                    borderRadius: "11px",
                    background: item.background,
                    border: "1px solid #edf1f7",
                  }}
                >
                  <div
                    style={{
                      color: item.color,
                      fontSize: "23px",
                      fontWeight: 800,
                    }}
                  >
                    {item.value ?? 0}
                  </div>

                  <div
                    style={{
                      color: "#60748f",
                      fontSize: "12px",
                      fontWeight: 650,
                      marginTop: "4px",
                    }}
                  >
                    {item.label}
                  </div>
                </div>
              ))}
            </div>

            {submissions.length === 0 ? (
              <p>
                No students found for this assignment's class and section.
              </p>
            ) : (
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Student</th>
                      <th style={styles.th}>Submitted On</th>
                      <th style={styles.th}>Answer / File</th>
                      <th style={styles.th}>Submission Status</th>
                      <th style={styles.th}>Marks</th>
                      <th style={styles.th}>Feedback</th>
                      <th style={styles.th}>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {submissions.map((submission) => {
                      const isSubmitted =
                        submission.isSubmitted !== false &&
                        Boolean(submission._id);

                      const timing = isSubmitted
                        ? getSubmissionTiming(
                            submission,
                            selectedAssignment
                          )
                        : submission.studentSubmissionStatus ||
                          (submission.status === "overdue"
                            ? "overdue"
                            : "pending");

                      const isGraded =
                        isSubmitted && submission.status === "graded";

                      const statusLabel = isSubmitted
                        ? getSubmissionStatusLabel(
                            submission,
                            selectedAssignment
                          )
                        : timing === "overdue"
                          ? "Overdue"
                          : "Pending";

                      return (
                        <tr
                          key={
                            getId(submission.studentId) ||
                            submission._id
                          }
                        >
                          <td style={styles.td}>
                            <strong>
                              {submission.studentId?.name ||
                                submission.studentName ||
                                "Student"}
                            </strong>

                            {submission.studentId?.email && (
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#8493a8",
                                  marginTop: "4px",
                                }}
                              >
                                {submission.studentId.email}
                              </div>
                            )}
                          </td>

                          <td style={styles.td}>
                            {isSubmitted
                              ? formatDateTime(submission.submittedAt)
                              : "-"}
                          </td>

                          <td style={styles.td}>
                            {isSubmitted ? (
                              <div style={{ maxWidth: "180px" }}>
                                {submission.submissionText ||
                                  "No written answer"}

                                {submission.submissionFileUrl && (
                                  <div style={{ marginTop: "7px" }}>
                                    <button
                                      style={styles.secondaryButton}
                                      onClick={() =>
                                        downloadSubmission(
                                          submission._id
                                        )
                                      }
                                    >
                                      Download File
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span style={{ color: "#9aa8ba" }}>
                                Not submitted
                              </span>
                            )}
                          </td>

                          <td style={styles.td}>
                            <span
                              style={getStatusStyle(
                                timing === "on_time" ||
                                  timing === "late"
                                  ? timing
                                  : timing
                              )}
                            >
                              {statusLabel}
                            </span>
                          </td>

                          <td style={styles.td}>
                            {isGraded
                              ? `${submission.marksObtained}/${selectedAssignment.maxMarks}`
                              : isSubmitted
                                ? "Not graded"
                                : "-"}
                          </td>

                          <td style={styles.td}>
                            {isSubmitted
                              ? submission.feedback || "-"
                              : "-"}
                          </td>

                          <td style={styles.td}>
                            {isSubmitted && !isGraded && (
                              <div style={{ minWidth: "160px" }}>
                                <input
                                  style={{
                                    ...styles.input,
                                    marginBottom: "7px",
                                  }}
                                  type="number"
                                  min="0"
                                  max={selectedAssignment.maxMarks}
                                  placeholder="Marks"
                                  value={
                                    grading[submission._id]
                                      ?.marksObtained ?? ""
                                  }
                                  onChange={(event) =>
                                    updateGradeField(
                                      submission._id,
                                      "marksObtained",
                                      event.target.value
                                    )
                                  }
                                />

                                <textarea
                                  style={{
                                    ...styles.textarea,
                                    minHeight: "55px",
                                    marginBottom: "7px",
                                  }}
                                  placeholder="Feedback"
                                  value={
                                    grading[submission._id]?.feedback ||
                                    ""
                                  }
                                  onChange={(event) =>
                                    updateGradeField(
                                      submission._id,
                                      "feedback",
                                      event.target.value
                                    )
                                  }
                                />

                                <button
                                  style={styles.button}
                                  onClick={() =>
                                    gradeSubmission(submission._id)
                                  }
                                  disabled={saving}
                                >
                                  Save Grade
                                </button>
                              </div>
                            )}

                            {isGraded && (
                              <span
                                style={{
                                  color: "#187747",
                                  fontSize: "12px",
                                  fontWeight: 700,
                                }}
                              >
                                Graded
                              </span>
                            )}

                            {!isSubmitted && (
                              <span
                                style={{
                                  color: "#9aa8ba",
                                  fontSize: "12px",
                                }}
                              >
                                No action
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* PARENT CHILD SELECTOR */}
        {isParent && (
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>
              Child's Assignment Progress
            </h2>

            {children.length === 0 ? (
              <p>No linked students found in your account.</p>
            ) : (
              <div style={styles.field}>
                <label style={styles.label}>Select Child</label>

                <select
                  style={styles.input}
                  value={selectedChild}
                  onChange={handleChildChange}
                >
                  <option value="">Select Student</option>

                  {children.map((child) => (
                    <option key={child._id} value={child._id}>
                      {child.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* ASSIGNMENT LIST */}
        {!selectedAssignment && (
          <>
            <div style={styles.header}>
              <div>
                <h2
                  style={{
                    ...styles.cardTitle,
                    marginBottom: 0,
                  }}
                >
                  {isStudent
                    ? "My Assignments"
                    : isParent
                      ? "Child's Assignments"
                      : "All Assignments"}
                </h2>
              </div>

              <span style={styles.badge}>
                {assignments.length} Assignments
              </span>
            </div>

            {assignments.length === 0 ? (
              <div style={styles.card}>
                <p>No assignments available right now.</p>
              </div>
            ) : (
              <div style={styles.assignmentGrid}>
                {assignments.map((assignment) => {
                  const submission = getSubmissionForAssignment(
                    assignment._id
                  );

                  const isOverdue =
                    new Date(assignment.dueDate) < new Date();

                  return (
                    <div
                      key={assignment._id}
                      style={styles.assignmentCard}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "10px",
                          alignItems: "flex-start",
                        }}
                      >
                        <span style={styles.badge}>
                          {assignment.subjectId?.name || "Subject"}
                        </span>

                        {canReview && (
                          <div
                            style={{
                              display: "flex",
                              gap: "7px",
                              flexWrap: "wrap",
                              justifyContent: "flex-end",
                            }}
                          >
                            <button
                              style={styles.secondaryButton}
                              onClick={() =>
                                editAssignment(assignment)
                              }
                            >
                              Update
                            </button>

                            <button
                              style={styles.dangerButton}
                              onClick={() =>
                                deleteAssignment(assignment._id)
                              }
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>

                      <h3
                        style={{
                          color: "#173b70",
                          margin: "16px 0 8px",
                          fontSize: "17px",
                        }}
                      >
                        {assignment.title}
                      </h3>

                      <p
                        style={{
                          color: "#72839a",
                          fontSize: "13px",
                          lineHeight: 1.6,
                        }}
                      >
                        {assignment.description}
                      </p>

                      <div
                        style={{
                          fontSize: "12px",
                          color: "#60748f",
                          lineHeight: 2,
                          marginTop: "12px",
                        }}
                      >
                        <div>
                          <strong>Class:</strong>{" "}
                          {assignment.classId?.name || "-"}
                        </div>

                        <div>
                          <strong>Section:</strong>{" "}
                          {assignment.sectionId?.name || "-"}
                        </div>

                        <div>
                          <strong>Due Date:</strong>{" "}
                          {formatDate(assignment.dueDate)}
                        </div>

                        <div>
                          <strong>Maximum Marks:</strong>{" "}
                          {assignment.maxMarks}
                        </div>
                      </div>

                      {assignment.instructions && (
                        <p
                          style={{
                            background: "#f2f8ff",
                            padding: "10px",
                            borderRadius: "8px",
                            fontSize: "12px",
                            color: "#526d8d",
                            marginTop: "12px",
                          }}
                        >
                          <strong>Instructions:</strong>{" "}
                          {assignment.instructions}
                        </p>
                      )}

                      {assignment.attachmentUrl && (
                        <button
                          style={{
                            ...styles.secondaryButton,
                            marginTop: "12px",
                          }}
                          onClick={() =>
                            downloadAssignment(assignment._id)
                          }
                        >
                          Download Attachment
                        </button>
                      )}

                      {/* STUDENT ASSIGNMENT STATUS */}
                      {isStudent && (
                        <div style={{ marginTop: "16px" }}>
                          {submission ? (
                            <div>
                              <span
                                style={getStatusStyle(
                                  getSubmissionTiming(
                                    submission,
                                    assignment
                                  )
                                )}
                              >
                                {getSubmissionStatusLabel(
                                  submission,
                                  assignment
                                )}
                              </span>

                              <p style={{ fontSize: "13px" }}>
                                {submission.status === "graded"
                                  ? `Marks: ${submission.marksObtained}/${assignment.maxMarks}`
                                  : "Your submission has been received."}
                              </p>

                              {submission.feedback && (
                                <p style={{ fontSize: "13px" }}>
                                  <strong>Teacher Feedback:</strong>{" "}
                                  {submission.feedback}
                                </p>
                              )}

                              {submission.status !== "graded" && (
                                <button
                                  style={styles.button}
                                  onClick={() =>
                                    setSelectedAssignment(assignment)
                                  }
                                >
                                  Update Submission
                                </button>
                              )}
                            </div>
                          ) : (
                            <>
                              <button
                                style={styles.button}
                                onClick={() =>
                                  setSelectedAssignment(assignment)
                                }
                              >
                                Submit Assignment
                              </button>

                              {isOverdue && (
                                <p
                                  style={{
                                    color: "#c03939",
                                    fontSize: "12px",
                                  }}
                                >
                                  This assignment is overdue. Late
                                  submission may still be accepted.
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      )}

                      {/* TEACHER / ADMIN REVIEW BUTTON */}
                      {canReview && (
                        <button
                          style={{
                            ...styles.button,
                            marginTop: "16px",
                          }}
                          onClick={() =>
                            viewSubmissions(assignment)
                          }
                        >
                          View Submissions
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* STUDENT SUBMISSION FORM */}
        {selectedAssignment && isStudent && (
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>
              Submit: {selectedAssignment.title}
            </h2>

            <p style={styles.subtitle}>
              Due Date: {formatDate(selectedAssignment.dueDate)}
            </p>

            <div style={{ ...styles.field, marginTop: "20px" }}>
              <label style={styles.label}>Your Answer</label>

              <textarea
                style={styles.textarea}
                placeholder="Write your answer here..."
                value={answer.submissionText}
                onChange={(event) =>
                  setAnswer((previous) => ({
                    ...previous,
                    submissionText: event.target.value,
                  }))
                }
              />
            </div>

            <div style={{ ...styles.field, marginTop: "18px" }}>
              <label style={styles.label}>
                Upload Answer (PDF / JPG / PNG)
              </label>

              <input
                style={styles.input}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(event) =>
                  setAnswer((previous) => ({
                    ...previous,
                    submissionFile: event.target.files?.[0] || null,
                  }))
                }
              />

              {answer.submissionFile && (
                <small>{answer.submissionFile.name}</small>
              )}
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                marginTop: "20px",
                flexWrap: "wrap",
              }}
            >
              <button
                style={styles.button}
                onClick={() =>
                  submitAnswer(selectedAssignment._id)
                }
                disabled={saving}
              >
                {saving ? "Submitting..." : "Submit Answer"}
              </button>

              <button
                style={styles.secondaryButton}
                onClick={() => setSelectedAssignment(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* STUDENT / PARENT SUBMISSION HISTORY */}
        {(isStudent || isParent) && (
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>
              {isStudent
                ? "My Submission History"
                : "Child's Submission History"}
            </h2>

            {mySubmissions.length === 0 ? (
              <p>No submission history available.</p>
            ) : (
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Assignment</th>
                      <th style={styles.th}>Subject</th>
                      <th style={styles.th}>Submitted On</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Marks</th>
                      <th style={styles.th}>Feedback</th>
                      <th style={styles.th}>File</th>
                    </tr>
                  </thead>

                  <tbody>
                    {mySubmissions.map((item) => (
                      <tr key={item._id}>
                        <td style={styles.td}>
                          {item.assignmentId?.title || "Assignment"}
                        </td>

                        <td style={styles.td}>
                          {item.assignmentId?.subjectId?.name || "-"}
                        </td>

                        <td style={styles.td}>
                          {formatDateTime(item.submittedAt)}
                        </td>

                        <td style={styles.td}>
                          <span
                            style={getStatusStyle(
                              getSubmissionTiming(
                                item,
                                item.assignmentId
                              )
                            )}
                          >
                            {getSubmissionStatusLabel(
                              item,
                              item.assignmentId
                            )}
                          </span>
                        </td>

                        <td style={styles.td}>
                          {item.status === "graded"
                            ? `${item.marksObtained}/${item.assignmentId?.maxMarks ?? "-"}`
                            : "Pending"}
                        </td>

                        <td style={styles.td}>
                          {item.feedback || "-"}
                        </td>

                        <td style={styles.td}>
                          {item.submissionFileUrl ? (
                            <button
                              style={styles.secondaryButton}
                              onClick={() =>
                                downloadSubmission(item._id)
                              }
                            >
                              Download
                            </button>
                          ) : (
                            "-"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Assignments;
