
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Users,
  Save,
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  RefreshCw,
  ClipboardList,
} from "lucide-react";

import api from "../services/api";
import "./StaffManagement.css";
import "./AttendanceManagement.css";
import "./MarksManagement.css";

const MarksManagement = () => {
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [weakStudents, setWeakStudents] = useState([]);

  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");

  const [assessmentId, setAssessmentId] = useState("");
  const [assessmentName, setAssessmentName] = useState("");
  const [assessmentDate, setAssessmentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [maxMarks, setMaxMarks] = useState("100");

  const [marks, setMarks] = useState({});
  const [activeTab, setActiveTab] = useState("entry");
  const [excelFile, setExcelFile] = useState(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const selectedClass = classes.find(
    (item) => item._id === classId
  );

  const filteredSubjects = useMemo(() => {
    if (!selectedClass) return subjects;

    return subjects.filter(
      (subject) =>
        Number(subject.grade) === Number(selectedClass.grade)
    );
  }, [subjects, selectedClass]);

  // Convert saved assessment entries into the input-field format.
  const getMarksMap = (assessment) => {
    const savedMarks = {};

    (assessment?.entries || []).forEach((entry) => {
      const studentId =
        entry.studentId?._id || entry.studentId;

      if (studentId) {
        savedMarks[String(studentId)] = String(
          entry.obtainedMarks
        );
      }
    });

    return savedMarks;
  };

  // Apply a saved assessment to the form.
  const applyAssessment = (assessment) => {
    if (!assessment) return;

    setAssessmentId(assessment._id);
    setAssessmentName(assessment.assessmentName || "");

    setAssessmentDate(
      assessment.assessmentDate
        ? new Date(assessment.assessmentDate)
            .toISOString()
            .slice(0, 10)
        : new Date().toISOString().slice(0, 10)
    );

    setMaxMarks(String(assessment.maxMarks || 100));
    setMarks(getMarksMap(assessment));
  };

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const [classResponse, subjectResponse] = await Promise.all([
          api.get("/attendance/classes"),
          api.get("/academic/subjects"),
        ]);

        setClasses(classResponse.data.classes || []);
        setSubjects(subjectResponse.data.subjects || []);
      } catch (error) {
        alert(
          error.response?.data?.message ||
            "Unable to load classes and subjects."
        );
      }
    };

    loadInitialData();
  }, []);

  useEffect(() => {
    setSectionId("");
    setSections([]);
    setStudents([]);
    setAssessments([]);
    setAssessmentId("");
    setAssessmentName("");
    setMarks({});

    if (!classId) return;

    const loadSections = async () => {
      try {
        const response = await api.get(
          `/attendance/classes/${classId}/sections`
        );

        setSections(response.data.sections || []);
      } catch (error) {
        alert(
          error.response?.data?.message ||
            "Unable to load sections."
        );
      }
    };

    loadSections();
  }, [classId]);

  useEffect(() => {
    setSubjectId("");
    setAssessments([]);
    setAssessmentId("");
    setAssessmentName("");
    setMarks({});

    if (!classId || !sectionId) {
      setStudents([]);
      return;
    }

    const loadStudents = async () => {
      try {
        setLoading(true);

        const response = await api.get(
          `/attendance/classes/${classId}/sections/${sectionId}/students`
        );

        setStudents(response.data.students || []);
      } catch (error) {
        alert(
          error.response?.data?.message ||
            "Unable to load students."
        );
      } finally {
        setLoading(false);
      }
    };

    loadStudents();
  }, [classId, sectionId]);

  useEffect(() => {
    setAssessments([]);
    setAssessmentId("");
    setAssessmentName("");
    setMarks({});

    if (!classId || !sectionId || !subjectId) return;

    const loadAssessments = async () => {
      try {
        const response = await api.get("/marks", {
          params: {
            classId,
            sectionId,
            subjectId,
          },
        });

        setAssessments(response.data.marks || []);
      } catch (error) {
        alert(
          error.response?.data?.message ||
            "Unable to load saved assessments."
        );
      }
    };

    loadAssessments();
  }, [classId, sectionId, subjectId]);

  const loadWeakStudents = async () => {
    try {
      setLoading(true);

      const response = await api.get(
        "/marks/teacher/weak-students",
        {
          params: {
            classId: classId || undefined,
            sectionId: sectionId || undefined,
            subjectId: subjectId || undefined,
          },
        }
      );

      setWeakStudents(response.data.weakStudents || []);
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to load weak students."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "weak") {
      loadWeakStudents();
    }
  }, [activeTab, classId, sectionId, subjectId]);

  const handleAssessmentSelect = (id) => {
    if (!id) {
      setAssessmentId("");
      setAssessmentName("");
      setAssessmentDate(new Date().toISOString().slice(0, 10));
      setMaxMarks("100");
      setMarks({});
      return;
    }

    const assessment = assessments.find(
      (item) => item._id === id
    );

    if (assessment) {
      applyAssessment(assessment);
    }
  };

  const handleMarkChange = (studentId, value) => {
    setMarks((previous) => ({
      ...previous,
      [studentId]: value,
    }));
  };

  const validateForm = () => {
    if (
      !classId ||
      !sectionId ||
      !subjectId ||
      !assessmentName.trim() ||
      !maxMarks
    ) {
      alert("Please complete all assessment details.");
      return false;
    }

    const maximum = Number(maxMarks);

    if (!Number.isFinite(maximum) || maximum <= 0) {
      alert("Maximum marks must be greater than zero.");
      return false;
    }

    if (!students.length) {
      alert("No students found in this section.");
      return false;
    }

    return true;
  };

  const getEntries = () => {
    const entries = [];

    for (const student of students) {
      const value = marks[student._id];

      if (value === "" || value === undefined) {
        alert(`Please enter marks for ${student.name}.`);
        return null;
      }

      const obtainedMarks = Number(value);

      if (
        !Number.isFinite(obtainedMarks) ||
        obtainedMarks < 0 ||
        obtainedMarks > Number(maxMarks)
      ) {
        alert(
          `Marks for ${student.name} must be between 0 and ${maxMarks}.`
        );
        return null;
      }

      entries.push({
        studentId: student._id,
        obtainedMarks,
      });
    }

    return entries;
  };

  // Refresh assessment list and return the updated records.
  const refreshAssessments = async () => {
    const response = await api.get("/marks", {
      params: { classId, sectionId, subjectId },
    });

    const updatedAssessments = response.data.marks || [];

    setAssessments(updatedAssessments);

    return updatedAssessments;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    const entries = getEntries();

    if (!entries) return;

    try {
      setSaving(true);

      const payload = {
        classId,
        sectionId,
        subjectId,
        assessmentName: assessmentName.trim(),
        assessmentDate,
        maxMarks: Number(maxMarks),
        entries,
      };

      const response = assessmentId
        ? await api.put(`/marks/${assessmentId}`, payload)
        : await api.post("/marks", payload);

      const updatedAssessments = await refreshAssessments();

      const savedAssessment =
        updatedAssessments.find(
          (item) =>
            item._id ===
            (response.data.marks?._id || assessmentId)
        ) || response.data.marks;

      if (savedAssessment) {
        applyAssessment(savedAssessment);
      }

      alert(
        response.data.message ||
          "Marks saved successfully."
      );

      if (activeTab === "weak") {
        await loadWeakStudents();
      }
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to save marks."
      );
    } finally {
      setSaving(false);
    }
  };

 
const handleExcelUpload = async () => {
  if (!validateForm()) return;

  if (!excelFile) {
    alert("Please select an Excel file.");
    return;
  }

  const formData = new FormData();

  formData.append("file", excelFile);
  formData.append("classId", classId);
  formData.append("sectionId", sectionId);
  formData.append("subjectId", subjectId);
  formData.append("assessmentName", assessmentName.trim());
  formData.append("assessmentDate", assessmentDate);
  formData.append("maxMarks", maxMarks);

  if (assessmentId) {
    formData.append("assessmentId", assessmentId);
  }

  try {
    setUploading(true);

    const response = await api.post(
      "/marks/upload-excel",
      formData
    );

    const savedAssessment = response.data.marks;

    if (savedAssessment) {
      // Immediately update the marks visible in the table.
      const updatedMarks = {};

      savedAssessment.entries?.forEach((entry) => {
        const studentId =
          entry.studentId?._id || entry.studentId;

        if (studentId) {
          updatedMarks[studentId.toString()] = String(
            entry.obtainedMarks
          );
        }
      });

      setMarks(updatedMarks);
      setAssessmentId(savedAssessment._id);

      setAssessmentName(savedAssessment.assessmentName);
      setMaxMarks(String(savedAssessment.maxMarks));

      if (savedAssessment.assessmentDate) {
        setAssessmentDate(
          new Date(savedAssessment.assessmentDate)
            .toISOString()
            .slice(0, 10)
        );
      }
    }

    await refreshAssessments();

    setExcelFile(null);

    // Clear the file input after successful upload.
    const fileInput = document.querySelector(
      'input[type="file"]'
    );

    if (fileInput) {
      fileInput.value = "";
    }

    alert(
      response.data.message ||
      "Excel marks uploaded and updated successfully."
    );
  } catch (error) {
    console.error(
      "Excel upload error:",
      error.response?.data || error
    );

    alert(
      error.response?.data?.message ||
      "Unable to upload Excel file."
    );
  } finally {
    setUploading(false);
  }
};


  const resetAssessment = () => {
    setAssessmentId("");
    setAssessmentName("");
    setAssessmentDate(new Date().toISOString().slice(0, 10));
    setMaxMarks("100");
    setMarks({});
    setExcelFile(null);
  };

  const enteredCount = students.filter(
    (student) =>
      marks[student._id] !== undefined &&
      marks[student._id] !== ""
  ).length;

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
        <section className="management-intro marks-intro">
          <div>
            <span className="eyebrow">SHARKWAVE LEARN360</span>
            <h1>Marks Management</h1>
            <p>
              Upload assessment marks, track subject performance
              and identify students who need improvement.
            </p>
          </div>
        </section>

        <section className="marks-tabs">
          <button
            type="button"
            className={activeTab === "entry" ? "active" : ""}
            onClick={() => setActiveTab("entry")}
          >
            <ClipboardList size={17} />
            Marks Entry
          </button>

          <button
            type="button"
            className={activeTab === "weak" ? "active" : ""}
            onClick={() => setActiveTab("weak")}
          >
            <AlertTriangle size={17} />
            Weak Students
          </button>
        </section>

        <section className="attendance-filter-card">
          <div className="attendance-filter-heading">
            <BookOpen size={21} />
            <h3>Select Class, Section & Subject</h3>
          </div>

          <div className="attendance-filter-grid">
            <div className="form-group">
              <label>Class *</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                <option value="">Select Class</option>
                {classes.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Section *</label>
              <select
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                disabled={!classId}
              >
                <option value="">Select Section</option>
                {sections.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Subject *</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                disabled={!sectionId}
              >
                <option value="">Select Subject</option>
                {filteredSubjects.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {activeTab === "entry" && (
          <>
            {classId && sectionId && subjectId && (
              <>
                <section className="marks-assessment-card">
                  <div className="marks-section-heading">
                    <div>
                      <span className="eyebrow">ASSESSMENT DETAILS</span>
                      <h3>Assessment Information</h3>
                    </div>

                    <button
                      type="button"
                      className="marks-reset-button"
                      onClick={resetAssessment}
                    >
                      + New Assessment
                    </button>
                  </div>

                  <div className="marks-assessment-grid">
                    <div className="form-group">
                      <label>Existing Assessment</label>
                      <select
                        value={assessmentId}
                        onChange={(e) =>
                          handleAssessmentSelect(e.target.value)
                        }
                      >
                        <option value="">Create New Assessment</option>
                        {assessments.map((item) => (
                          <option key={item._id} value={item._id}>
                            {item.assessmentName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Assessment Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Unit Test 1"
                        value={assessmentName}
                        onChange={(e) =>
                          setAssessmentName(e.target.value)
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>Assessment Date *</label>
                      <input
                        type="date"
                        value={assessmentDate}
                        onChange={(e) =>
                          setAssessmentDate(e.target.value)
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>Maximum Marks *</label>
                      <input
                        type="number"
                        min="1"
                        value={maxMarks}
                        onChange={(e) =>
                          setMaxMarks(e.target.value)
                        }
                      />
                    </div>
                  </div>
                </section>

                <section className="marks-upload-card">
                  <div className="marks-upload-info">
                    <FileSpreadsheet size={25} />
                    <div>
                      <h3>Upload Excel Sheet</h3>
                      <p>
                        Use Admission Number and Obtained Marks
                        columns in your Excel file.
                      </p>
                    </div>
                  </div>

                  <div className="marks-upload-controls">
                    <input
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={(e) =>
                        setExcelFile(e.target.files?.[0] || null)
                      }
                    />

                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleExcelUpload}
                      disabled={uploading || !excelFile}
                    >
                      <Upload size={17} />
                      {uploading ? "Uploading..." : "Upload Excel"}
                    </button>
                  </div>
                </section>

                <section className="records-card marks-records">
                  <div className="records-header">
                    <div>
                      <span className="eyebrow">STUDENT RECORD</span>
                      <h3>Enter Student Marks</h3>
                    </div>

                    <div className="attendance-total-label">
                      <Users size={17} />
                      {students.length} Students
                    </div>
                  </div>

                  {loading ? (
                    <div className="empty-state">
                      Loading students...
                    </div>
                  ) : students.length === 0 ? (
                    <div className="empty-state">
                      No active students found in this section.
                    </div>
                  ) : (
                    <>
                      <div className="marks-progress">
                        {enteredCount} of {students.length} marks entered
                      </div>

                      <div className="marks-table-wrap">
                        <table className="marks-table">
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Student</th>
                              <th>Admission Number</th>
                              <th>Obtained Marks</th>
                              <th>Maximum Marks</th>
                            </tr>
                          </thead>

                          <tbody>
                            {students.map((student, index) => (
                              <tr key={student._id}>
                                <td>{index + 1}</td>
                                <td>
                                  <strong>{student.name}</strong>
                                </td>
                                <td>
                                  {student.admissionNumber || "—"}
                                </td>
                                <td>
                                  <input
                                    type="number"
                                    min="0"
                                    max={maxMarks}
                                    step="any"
                                    placeholder="Enter marks"
                                    value={marks[student._id] ?? ""}
                                    onChange={(e) =>
                                      handleMarkChange(
                                        student._id,
                                        e.target.value
                                      )
                                    }
                                  />
                                </td>
                                <td>{maxMarks || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="attendance-save-area">
                        <span>
                          {assessmentId
                            ? "Updating existing assessment"
                            : "Creating a new assessment"}
                        </span>

                        <button
                          type="button"
                          className="primary-button"
                          onClick={handleSave}
                          disabled={saving || uploading}
                        >
                          <Save size={17} />
                          {saving
                            ? "Saving..."
                            : assessmentId
                            ? "Update Marks"
                            : "Save Marks"}
                        </button>
                      </div>
                    </>
                  )}
                </section>
              </>
            )}

            {(!classId || !sectionId || !subjectId) && (
              <div className="attendance-empty-card">
                <ClipboardList size={42} />
                <h3>Ready to upload marks?</h3>
                <p>
                  Select your assigned class, section and subject
                  to enter student marks.
                </p>
              </div>
            )}
          </>
        )}

        {activeTab === "weak" && (
          <section className="records-card marks-records">
            <div className="records-header">
              <div>
                <span className="eyebrow">PERFORMANCE MONITORING</span>
                <h3>Students Requiring Improvement</h3>
              </div>

              <button
                type="button"
                className="marks-refresh-button"
                onClick={loadWeakStudents}
                disabled={loading}
              >
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>

            <p className="marks-weak-description">
              Students whose subject-wise weighted average is below
              30% across their recorded assessments.
            </p>

            {loading ? (
              <div className="empty-state">
                Loading weak students...
              </div>
            ) : weakStudents.length === 0 ? (
              <div className="empty-state">
                No students currently require improvement in the
                selected filters.
              </div>
            ) : (
              <div className="marks-table-wrap">
                <table className="marks-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Admission Number</th>
                      <th>Class</th>
                      <th>Section</th>
                      <th>Subject</th>
                      <th>Average</th>
                      <th>Assessments</th>
                    </tr>
                  </thead>

                  <tbody>
                    {weakStudents.map((item, index) => (
                      <tr
                        key={`${item.student._id}-${item.subject._id}-${index}`}
                      >
                        <td>
                          <strong>{item.student.name}</strong>
                        </td>
                        <td>
                          {item.student.admissionNumber || "—"}
                        </td>
                        <td>{item.class.name}</td>
                        <td>{item.section.name}</td>
                        <td>{item.subject.name}</td>
                        <td>
                          <span className="marks-low-score">
                            {item.averagePercentage}%
                          </span>
                        </td>
                        <td>{item.assessmentsCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default MarksManagement;
