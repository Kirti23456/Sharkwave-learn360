
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  GraduationCap,
  UserPlus,
  Search,
  Pencil,
  UserX,
  ArrowLeft,
  BookOpen,
} from "lucide-react";
import api from "../services/api";
import "./StaffManagement.css";

const StaffManagement = () => {
  const [activeTab, setActiveTab] = useState("teachers");
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [loading, setLoading] = useState(false);

  const [teacherForm, setTeacherForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    staffId: "",
    assignedClasses: [],
    assignedSubjects: [],
  });

  const [studentForm, setStudentForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    admissionNumber: "",
    classId: "",
    sectionId: "",
    dateOfBirth: "",
    gender: "",
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      const [
        teachersResponse,
        studentsResponse,
        classesResponse,
        sectionsResponse,
        subjectsResponse,
      ] = await Promise.all([
        api.get("/management/teachers"),
        api.get("/management/students"),
        api.get("/academic/classes"),
        api.get("/academic/sections"),
        api.get("/academic/subjects"),
      ]);

      setTeachers(teachersResponse.data.teachers || []);
      setStudents(studentsResponse.data.students || []);
      setClasses(classesResponse.data.classes || []);
      setSections(sectionsResponse.data.sections || []);
      setSubjects(subjectsResponse.data.subjects || []);
    } catch (error) {
      console.error(error);
      alert(
        error.response?.data?.message ||
        "Unable to load staff and student data"
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredTeachers = useMemo(() => {
    return teachers.filter((teacher) => {
      const text = `${teacher.name} ${teacher.email} ${
        teacher.staffId || ""
      }`.toLowerCase();

      return text.includes(search.toLowerCase());
    });
  }, [teachers, search]);

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const text = `${student.name} ${student.email} ${
        student.admissionNumber || ""
      }`.toLowerCase();

      return text.includes(search.toLowerCase());
    });
  }, [students, search]);

  const getSectionsForClass = (classId) => {
    return sections.filter(
      (section) =>
        String(section.classId?._id || section.classId) ===
        String(classId)
    );
  };

  const resetForms = () => {
    setTeacherForm({
      name: "",
      email: "",
      password: "",
      phone: "",
      staffId: "",
      assignedClasses: [],
      assignedSubjects: [],
    });

    setStudentForm({
      name: "",
      email: "",
      password: "",
      phone: "",
      admissionNumber: "",
      classId: "",
      sectionId: "",
      dateOfBirth: "",
      gender: "",
    });

    setEditingUser(null);
    setShowForm(false);
  };

  const openAddForm = () => {
    setEditingUser(null);
    setSearch("");

    if (activeTab === "teachers") {
      setTeacherForm({
        name: "",
        email: "",
        password: "",
        phone: "",
        staffId: "",
        assignedClasses: [],
        assignedSubjects: [],
      });
    } else {
      setStudentForm({
        name: "",
        email: "",
        password: "",
        phone: "",
        admissionNumber: "",
        classId: "",
        sectionId: "",
        dateOfBirth: "",
        gender: "",
      });
    }

    setShowForm(true);
  };

  const editTeacher = (teacher) => {
    setEditingUser(teacher);

    setTeacherForm({
      name: teacher.name || "",
      email: teacher.email || "",
      password: "",
      phone: teacher.phone || "",
      staffId: teacher.staffId || "",
      assignedClasses:
        teacher.assignedClasses?.map((item) => item._id) || [],
      assignedSubjects:
        teacher.assignedSubjects?.map((item) => item._id) || [],
    });

    setShowForm(true);
  };

  const editStudent = (student) => {
    setEditingUser(student);

    setStudentForm({
      name: student.name || "",
      email: student.email || "",
      password: "",
      phone: student.phone || "",
      admissionNumber: student.admissionNumber || "",
      classId: student.classId?._id || student.classId || "",
      sectionId: student.sectionId?._id || student.sectionId || "",
      dateOfBirth: student.dateOfBirth
        ? student.dateOfBirth.substring(0, 10)
        : "",
      gender: student.gender || "",
    });

    setShowForm(true);
  };

  const handleTeacherSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingUser) {
        await api.put(
          `/management/teachers/${editingUser._id}`,
          teacherForm
        );
        alert("Teacher updated successfully");
      } else {
        await api.post("/management/teachers", teacherForm);
        alert("Teacher created successfully");
      }

      resetForms();
      await loadData();
    } catch (error) {
      alert(error.response?.data?.message || "Unable to save teacher");
    }
  };

  const handleStudentSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingUser) {
        await api.put(
          `/management/students/${editingUser._id}`,
          studentForm
        );
        alert("Student updated successfully");
      } else {
        await api.post("/management/students", studentForm);
        alert("Student created successfully");
      }

      resetForms();
      await loadData();
    } catch (error) {
      alert(error.response?.data?.message || "Unable to save student");
    }
  };

  const deactivateTeacher = async (id) => {
    if (
      !window.confirm("Are you sure you want to deactivate this teacher?")
    ) return;

    try {
      await api.delete(`/management/teachers/${id}`);
      alert("Teacher deactivated successfully");
      await loadData();
    } catch (error) {
      alert(error.response?.data?.message || "Unable to deactivate teacher");
    }
  };

  const deactivateStudent = async (id) => {
    if (
      !window.confirm("Are you sure you want to deactivate this student?")
    ) return;

    try {
      await api.delete(`/management/students/${id}`);
      alert("Student deactivated successfully");
      await loadData();
    } catch (error) {
      alert(error.response?.data?.message || "Unable to deactivate student");
    }
  };

  const toggleArrayValue = (field, value) => {
    setTeacherForm((prev) => {
      const exists = prev[field].includes(value);

      return {
        ...prev,
        [field]: exists
          ? prev[field].filter((item) => item !== value)
          : [...prev[field], value],
      };
    });
  };

  return (
    <div className="management-page">

      {/* Header - consistent with Academic Setup */}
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

        {/* Page introduction */}
        <section className="management-intro">
          <div>
            <span className="eyebrow">SHARKWAVE LEARN360</span>
            <h1>Staff & Student Management</h1>
            <p>
              Manage your school's teachers and students from one place.
            </p>
          </div>

          <button
            type="button"
            className="primary-button"
            onClick={openAddForm}
          >
            <UserPlus size={18} />
            Add {activeTab === "teachers" ? "Teacher" : "Student"}
          </button>
        </section>

        {/* Statistics */}
        <div className="management-stats">
          <div className="management-stat">
            <div className="stat-icon">
              <Users size={21} />
            </div>
            <div>
              <strong>{teachers.length}</strong>
              <span>Active Teachers</span>
            </div>
          </div>

          <div className="management-stat">
            <div className="stat-icon">
              <GraduationCap size={21} />
            </div>
            <div>
              <strong>{students.length}</strong>
              <span>Active Students</span>
            </div>
          </div>

          <div className="management-stat">
            <div className="stat-icon">
              <BookOpen size={21} />
            </div>
            <div>
              <strong>{classes.length}</strong>
              <span>Classes</span>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="management-tabs">
          <button
            type="button"
            className={activeTab === "teachers" ? "active" : ""}
            onClick={() => {
              setActiveTab("teachers");
              setSearch("");
              setShowForm(false);
            }}
          >
            <Users size={18} />
            Teachers
          </button>

          <button
            type="button"
            className={activeTab === "students" ? "active" : ""}
            onClick={() => {
              setActiveTab("students");
              setSearch("");
              setShowForm(false);
            }}
          >
            <GraduationCap size={18} />
            Students
          </button>
        </div>

        {/* Add/Edit Form */}
        {showForm && (
          <section className="management-form-card">
            <div className="form-card-header">
              <div>
                <span className="eyebrow">
                  {editingUser ? "EDIT RECORD" : "NEW RECORD"}
                </span>
                <h3>
                  {editingUser
                    ? `Edit ${activeTab === "teachers" ? "Teacher" : "Student"}`
                    : `Add ${activeTab === "teachers" ? "Teacher" : "Student"}`}
                </h3>
              </div>

              <button
                type="button"
                className="close-form"
                onClick={resetForms}
              >
                ×
              </button>
            </div>

            {activeTab === "teachers" ? (
              <form onSubmit={handleTeacherSubmit}>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Full Name *</label>
                    <input
                      value={teacherForm.name}
                      onChange={(e) =>
                        setTeacherForm({ ...teacherForm, name: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Staff ID</label>
                    <input
                      value={teacherForm.staffId}
                      onChange={(e) =>
                        setTeacherForm({ ...teacherForm, staffId: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Email *</label>
                    <input
                      type="email"
                      value={teacherForm.email}
                      onChange={(e) =>
                        setTeacherForm({ ...teacherForm, email: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Password {editingUser ? "(leave blank to keep)" : "*"}
                    </label>
                    <input
                      type="password"
                      value={teacherForm.password}
                      onChange={(e) =>
                        setTeacherForm({ ...teacherForm, password: e.target.value })
                      }
                      required={!editingUser}
                      minLength={8}
                    />
                  </div>

                  <div className="form-group">
                    <label>Phone</label>
                    <input
                      value={teacherForm.phone}
                      onChange={(e) =>
                        setTeacherForm({ ...teacherForm, phone: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="selection-section">
                  <h4>Assign Classes</h4>
                  <div className="checkbox-grid">
                    {classes.map((item) => (
                      <label key={item._id} className="checkbox-item">
                        <input
                          type="checkbox"
                          checked={teacherForm.assignedClasses.includes(item._id)}
                          onChange={() =>
                            toggleArrayValue("assignedClasses", item._id)
                          }
                        />
                        <span>{item.name} — Grade {item.grade}</span>
                      </label>
                    ))}
                    {classes.length === 0 && <p>No classes available.</p>}
                  </div>
                </div>

                <div className="selection-section">
                  <h4>Assign Subjects</h4>
                  <div className="checkbox-grid">
                    {subjects.map((item) => (
                      <label key={item._id} className="checkbox-item">
                        <input
                          type="checkbox"
                          checked={teacherForm.assignedSubjects.includes(item._id)}
                          onChange={() =>
                            toggleArrayValue("assignedSubjects", item._id)
                          }
                        />
                        <span>
                          {item.name}{item.code ? ` (${item.code})` : ""}
                        </span>
                      </label>
                    ))}
                    {subjects.length === 0 && <p>No subjects available.</p>}
                  </div>
                </div>

                <div className="form-actions">
                  <button type="button" className="secondary-button" onClick={resetForms}>
                    Cancel
                  </button>
                  <button type="submit" className="primary-button">
                    {editingUser ? "Update Teacher" : "Create Teacher"}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleStudentSubmit}>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Full Name *</label>
                    <input
                      value={studentForm.name}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, name: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Admission Number *</label>
                    <input
                      value={studentForm.admissionNumber}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          admissionNumber: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Email *</label>
                    <input
                      type="email"
                      value={studentForm.email}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, email: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Password {editingUser ? "(leave blank to keep)" : "*"}
                    </label>
                    <input
                      type="password"
                      value={studentForm.password}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, password: e.target.value })
                      }
                      required={!editingUser}
                      minLength={8}
                    />
                  </div>

                  <div className="form-group">
                    <label>Phone</label>
                    <input
                      value={studentForm.phone}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, phone: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Date of Birth</label>
                    <input
                      type="date"
                      value={studentForm.dateOfBirth}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          dateOfBirth: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Gender</label>
                    <select
                      value={studentForm.gender}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, gender: e.target.value })
                      }
                    >
                      <option value="">Select gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Class *</label>
                    <select
                      value={studentForm.classId}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          classId: e.target.value,
                          sectionId: "",
                        })
                      }
                      required
                    >
                      <option value="">Select class</option>
                      {classes.map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.name} — Grade {item.grade}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Section *</label>
                    <select
                      value={studentForm.sectionId}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, sectionId: e.target.value })
                      }
                      required
                      disabled={!studentForm.classId}
                    >
                      <option value="">Select section</option>
                      {getSectionsForClass(studentForm.classId).map((section) => (
                        <option key={section._id} value={section._id}>
                          {section.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-actions">
                  <button type="button" className="secondary-button" onClick={resetForms}>
                    Cancel
                  </button>
                  <button type="submit" className="primary-button">
                    {editingUser ? "Update Student" : "Create Student"}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* Records */}
        <section className="records-card">
          <div className="records-header">
            <div>
              <span className="eyebrow">RECORDS</span>
              <h3>{activeTab === "teachers" ? "Teachers" : "Students"}</h3>
            </div>

            <div className="search-box">
              <Search size={18} />
              <input
                placeholder={`Search ${activeTab === "teachers" ? "teachers" : "students"}...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="empty-state">Loading records...</div>
          ) : activeTab === "teachers" ? (
            filteredTeachers.length === 0 ? (
              <div className="empty-state">
                No teachers found. Click "Add Teacher" to create one.
              </div>
            ) : (
              <div className="records-list">
                {filteredTeachers.map((teacher) => (
                  <div className="record-row" key={teacher._id}>
                    <div className="record-avatar">
                      {teacher.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div className="record-info">
                      <h4>{teacher.name}</h4>
                      <p>{teacher.email}</p>
                      <div className="record-tags">
                        {teacher.staffId && <span>Staff ID: {teacher.staffId}</span>}
                        <span>Classes: {teacher.assignedClasses?.length || 0}</span>
                        <span>Subjects: {teacher.assignedSubjects?.length || 0}</span>
                      </div>
                    </div>
                    <div className="record-actions">
                      <button type="button" title="Edit" onClick={() => editTeacher(teacher)}>
                        <Pencil size={17} />
                      </button>
                      <button type="button" title="Deactivate" onClick={() => deactivateTeacher(teacher._id)}>
                        <UserX size={17} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : filteredStudents.length === 0 ? (
            <div className="empty-state">
              No students found. Click "Add Student" to create one.
            </div>
          ) : (
            <div className="records-list">
              {filteredStudents.map((student) => (
                <div className="record-row" key={student._id}>
                  <div className="record-avatar">
                    {student.name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div className="record-info">
                    <h4>{student.name}</h4>
                    <p>{student.email}</p>
                    <div className="record-tags">
                      <span>Admission: {student.admissionNumber}</span>
                      <span>{student.classId?.name || "Class not assigned"}</span>
                      <span>Section: {student.sectionId?.name || "—"}</span>
                    </div>
                  </div>
                  <div className="record-actions">
                    <button type="button" title="Edit" onClick={() => editStudent(student)}>
                      <Pencil size={17} />
                    </button>
                    <button type="button" title="Deactivate" onClick={() => deactivateStudent(student._id)}>
                      <UserX size={17} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default StaffManagement;
