
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  School,
  Layers,
  BookOpen,
  Plus,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";

export default function AcademicSetup() {
  const [activeTab, setActiveTab] = useState("classes");
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [classForm, setClassForm] = useState({
    name: "",
    grade: "",
    academicYear: "2026-2027",
  });

  const [sectionForm, setSectionForm] = useState({
    name: "",
    classId: "",
  });

  const [subjectForm, setSubjectForm] = useState({
    name: "",
    code: "",
    grade: "",
  });

  const loadData = async () => {
    try {
      const [classRes, sectionRes, subjectRes] =
        await Promise.all([
          api.get("/academic/classes"),
          api.get("/academic/sections"),
          api.get("/academic/subjects"),
        ]);

      setClasses(classRes.data.classes || []);
      setSections(sectionRes.data.sections || []);
      setSubjects(subjectRes.data.subjects || []);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Unable to load academic data"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const addClass = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      await api.post("/academic/classes", classForm);

      toast.success("Class added successfully!");

      setClassForm({
        name: "",
        grade: "",
        academicYear: "2026-2027",
      });

      await loadData();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to add class"
      );
    } finally {
      setSaving(false);
    }
  };

  const addSection = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      await api.post("/academic/sections", sectionForm);

      toast.success("Section added successfully!");

      setSectionForm({
        name: "",
        classId: "",
      });

      await loadData();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to add section"
      );
    } finally {
      setSaving(false);
    }
  };

  const addSubject = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      await api.post("/academic/subjects", subjectForm);

      toast.success("Subject added successfully!");

      setSubjectForm({
        name: "",
        code: "",
        grade: "",
      });

      await loadData();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to add subject"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="academic-page">
      <header className="academic-header">
        <Link to="/dashboard" className="academic-back">
          <ArrowLeft size={18} />
          Dashboard
        </Link>

        <img
          src="/sharkwave-logo.png"
          alt="Sharkwave Publications"
        />
      </header>

      <main className="academic-container">
        <p className="academic-eyebrow">
          SHARKWAVE LEARN360
        </p>

        <h1>Academic Setup</h1>

        <p className="academic-description">
          Manage your school's classes, sections and subjects
          from one place.
        </p>

        <div className="academic-stats">
          <div className="academic-stat">
            <School />
            <span>Total Classes</span>
            <strong>{classes.length}</strong>
          </div>

          <div className="academic-stat">
            <Layers />
            <span>Total Sections</span>
            <strong>{sections.length}</strong>
          </div>

          <div className="academic-stat">
            <BookOpen />
            <span>Total Subjects</span>
            <strong>{subjects.length}</strong>
          </div>
        </div>

   
<div className="academic-tabs">
  <button
    type="button"
    className={activeTab === "classes" ? "active" : ""}
    onClick={() => setActiveTab("classes")}
  >
    Classes
  </button>

  <button
    type="button"
    className={activeTab === "sections" ? "active" : ""}
    onClick={() => setActiveTab("sections")}
  >
    Sections
  </button>

  <button
    type="button"
    className={activeTab === "subjects" ? "active" : ""}
    onClick={() => setActiveTab("subjects")}
  >
    Subjects
  </button>
</div>

        {loading ? (
          <div className="academic-panel">
            Loading academic data...
          </div>
        ) : (
          <>
            {activeTab === "classes" && (
              <section className="academic-panel">
                <h2>
                  <Plus size={20} /> Add New Class
                </h2>

                <form onSubmit={addClass} className="academic-form">
                  <input
                    placeholder="Class name (e.g. Class 1)"
                    value={classForm.name}
                    onChange={(e) =>
                      setClassForm({
                        ...classForm,
                        name: e.target.value,
                      })
                    }
                    required
                  />

                  <input
                    type="number"
                    min="1"
                    max="12"
                    placeholder="Grade (1-12)"
                    value={classForm.grade}
                    onChange={(e) =>
                      setClassForm({
                        ...classForm,
                        grade: e.target.value,
                      })
                    }
                    required
                  />

                  <input
                    placeholder="Academic year"
                    value={classForm.academicYear}
                    onChange={(e) =>
                      setClassForm({
                        ...classForm,
                        academicYear: e.target.value,
                      })
                    }
                    required
                  />

                  <button disabled={saving}>
                    {saving ? "Saving..." : "Save Class"}
                  </button>
                </form>

                <h2>Existing Classes</h2>

                <div className="academic-list">
                  {classes.map((item) => (
                    <div className="academic-item" key={item._id}>
                      <strong>{item.name}</strong>
                      <span>
                        Grade {item.grade} · {item.academicYear}
                      </span>
                    </div>
                  ))}

                  {classes.length === 0 && (
                    <p>No classes added yet.</p>
                  )}
                </div>
              </section>
            )}

            {activeTab === "sections" && (
              <section className="academic-panel">
                <h2>
                  <Plus size={20} /> Add New Section
                </h2>

                <form onSubmit={addSection} className="academic-form">
                  <select
                    value={sectionForm.classId}
                    onChange={(e) =>
                      setSectionForm({
                        ...sectionForm,
                        classId: e.target.value,
                      })
                    }
                    required
                  >
                    <option value="">Select Class</option>

                    {classes.map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.name}
                      </option>
                    ))}
                  </select>

                  <input
                    placeholder="Section name (e.g. A)"
                    value={sectionForm.name}
                    onChange={(e) =>
                      setSectionForm({
                        ...sectionForm,
                        name: e.target.value,
                      })
                    }
                    required
                  />

                  <button disabled={saving}>
                    {saving ? "Saving..." : "Save Section"}
                  </button>
                </form>

                <h2>Existing Sections</h2>

                <div className="academic-list">
                  {sections.map((item) => (
                    <div className="academic-item" key={item._id}>
                      <strong>Section {item.name}</strong>
                      <span>{item.classId?.name || "Class"}</span>
                    </div>
                  ))}

                  {sections.length === 0 && (
                    <p>No sections added yet.</p>
                  )}
                </div>
              </section>
            )}

            {activeTab === "subjects" && (
              <section className="academic-panel">
                <h2>
                  <Plus size={20} /> Add New Subject
                </h2>

                <form onSubmit={addSubject} className="academic-form">
                  <input
                    placeholder="Subject name (e.g. Mathematics)"
                    value={subjectForm.name}
                    onChange={(e) =>
                      setSubjectForm({
                        ...subjectForm,
                        name: e.target.value,
                      })
                    }
                    required
                  />

                  <input
                    placeholder="Subject code (e.g. MATH01)"
                    value={subjectForm.code}
                    onChange={(e) =>
                      setSubjectForm({
                        ...subjectForm,
                        code: e.target.value,
                      })
                    }
                    required
                  />

                  <input
                    type="number"
                    min="1"
                    max="12"
                    placeholder="Grade (1-12)"
                    value={subjectForm.grade}
                    onChange={(e) =>
                      setSubjectForm({
                        ...subjectForm,
                        grade: e.target.value,
                      })
                    }
                    required
                  />

                  <button disabled={saving}>
                    {saving ? "Saving..." : "Save Subject"}
                  </button>
                </form>

                <h2>Existing Subjects</h2>

                <div className="academic-list">
                  {subjects.map((item) => (
                    <div className="academic-item" key={item._id}>
                      <strong>{item.name}</strong>
                      <span>
                        {item.code} · Grade {item.grade}
                      </span>
                    </div>
                  ))}

                  {subjects.length === 0 && (
                    <p>No subjects added yet.</p>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}