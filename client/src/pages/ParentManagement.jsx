
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  UserPlus,
  Search,
  ArrowLeft,
  GraduationCap,
  UserRound,
  X,
  Pencil,
  Trash2,
} from "lucide-react";

import api from "../services/api";
import "./StaffManagement.css";
import "./ParentManagement.css";

const initialForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
  linkedStudents: [],
};

const ParentManagement = () => {
  const [parents, setParents] = useState([]);
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingParent, setEditingParent] = useState(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(initialForm);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      const [parentResponse, studentResponse] = await Promise.all([
        api.get("/management/parents"),
        api.get("/management/students"),
      ]);

      setParents(parentResponse.data.parents || []);
      setStudents(studentResponse.data.students || []);
    } catch (error) {
      console.error(error);

      alert(
        error.response?.data?.message ||
          "Unable to load parent and student data"
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredParents = useMemo(() => {
    const query = search.toLowerCase();

    return parents.filter((parent) => {
      const linkedNames =
        parent.linkedStudents
          ?.map((student) => student.name)
          .join(" ") || "";

      return `${parent.name} ${parent.email} ${
        parent.phone || ""
      } ${linkedNames}`
        .toLowerCase()
        .includes(query);
    });
  }, [parents, search]);

  const resetForm = () => {
    setForm(initialForm);
    setEditingParent(null);
    setShowForm(false);
  };

  const openAddForm = () => {
    setForm(initialForm);
    setEditingParent(null);
    setShowForm(true);
  };

  const openEditForm = (parent) => {
    setEditingParent(parent);

    setForm({
      name: parent.name || "",
      email: parent.email || "",
      password: "",
      phone: parent.phone || "",
      linkedStudents:
        parent.linkedStudents?.map((student) => student._id) || [],
    });

    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const toggleStudent = (studentId) => {
    setForm((previous) => ({
      ...previous,

      linkedStudents: previous.linkedStudents.includes(studentId)
        ? previous.linkedStudents.filter((id) => id !== studentId)
        : [...previous.linkedStudents, studentId],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (form.linkedStudents.length === 0) {
      alert("Please link at least one student with this parent.");
      return;
    }

    if (!editingParent && form.password.length < 8) {
      alert("Password must contain at least 8 characters.");
      return;
    }

    try {
      setSaving(true);

      const payload = { ...form };

      // Password is optional while editing.
      if (editingParent && !payload.password) {
        delete payload.password;
      }

      if (editingParent) {
        await api.patch(
          `/management/parents/${editingParent._id}`,
          payload
        );

        alert("Parent details updated successfully!");
      } else {
        await api.post("/management/parents", payload);

        alert("Parent / Guardian created successfully!");
      }

      resetForm();
      await loadData();
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to save parent details"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (parent) => {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${parent.name}'s account?`
    );

    if (!confirmed) return;

    try {
      await api.delete(`/management/parents/${parent._id}`);

      alert("Parent account deactivated successfully!");

      await loadData();
    } catch (error) {
      alert(
        error.response?.data?.message ||
          "Unable to deactivate parent account"
      );
    }
  };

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
        <section className="management-intro">
          <div>
            <span className="eyebrow">SHARKWAVE LEARN360</span>

            <h1>Parent & Guardian Management</h1>

            <p>
              Create parent accounts and connect them with their
              children in your school.
            </p>
          </div>

          <button
            type="button"
            className="primary-button"
            onClick={openAddForm}
          >
            <UserPlus size={18} />
            Add Parent
          </button>
        </section>

        <div className="management-stats">
          <div className="management-stat">
            <div className="stat-icon">
              <Users size={21} />
            </div>

            <div>
              <strong>{parents.length}</strong>
              <span>Registered Parents</span>
            </div>
          </div>

          <div className="management-stat">
            <div className="stat-icon">
              <GraduationCap size={21} />
            </div>

            <div>
              <strong>{students.length}</strong>
              <span>Available Students</span>
            </div>
          </div>

          <div className="management-stat">
            <div className="stat-icon">
              <UserRound size={21} />
            </div>

            <div>
              <strong>
                {parents.reduce(
                  (total, parent) =>
                    total + (parent.linkedStudents?.length || 0),
                  0
                )}
              </strong>

              <span>Parent-Student Links</span>
            </div>
          </div>
        </div>

        {showForm && (
          <section className="management-form-card">
            <div className="form-card-header">
              <div>
                <span className="eyebrow">
                  {editingParent ? "UPDATE ACCOUNT" : "NEW ACCOUNT"}
                </span>

                <h3>
                  {editingParent
                    ? "Edit Parent / Guardian"
                    : "Add Parent / Guardian"}
                </h3>
              </div>

              <button
                type="button"
                className="close-form"
                onClick={resetForm}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Full Name *</label>

                  <input
                    value={form.name}
                    onChange={(e) =>
                      setForm({ ...form, name: e.target.value })
                    }
                    placeholder="Enter parent's full name"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Email Address *</label>

                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="parent@example.com"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>
                    Password {editingParent ? "(Optional)" : "*"}
                  </label>

                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    placeholder={
                      editingParent
                        ? "Leave blank to keep current password"
                        : "Minimum 8 characters"
                    }
                    minLength={8}
                    required={!editingParent}
                  />
                </div>

                <div className="form-group">
                  <label>Phone Number</label>

                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="Enter phone number"
                  />
                </div>
              </div>

              <div className="selection-section">
                <h4>Link Students *</h4>

                <p className="parent-help-text">
                  Select the children whose information this parent
                  should be able to access.
                </p>

                <div className="parent-student-grid">
                  {students.map((student) => {
                    const className =
                      student.classId?.name || "Class not assigned";

                    const sectionName =
                      student.sectionId?.name || "";

                    return (
                      <label
                        key={student._id}
                        className={`parent-student-option ${
                          form.linkedStudents.includes(student._id)
                            ? "selected"
                            : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={form.linkedStudents.includes(
                            student._id
                          )}
                          onChange={() => toggleStudent(student._id)}
                        />

                        <span className="parent-student-details">
                          <strong>{student.name}</strong>

                          <small>
                            {className}
                            {sectionName ? ` • ${sectionName}` : ""}
                          </small>

                          <small>
                            Admission: {student.admissionNumber || "—"}
                          </small>
                        </span>
                      </label>
                    );
                  })}

                  {students.length === 0 && (
                    <p className="parent-help-text">
                      No students are available. Please create student
                      accounts first.
                    </p>
                  )}
                </div>

                <p className="parent-selected-count">
                  {form.linkedStudents.length} student(s) selected
                </p>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving || students.length === 0}
                >
                  {saving
                    ? "Saving..."
                    : editingParent
                    ? "Update Parent"
                    : "Create Parent Account"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="records-card">
          <div className="records-header">
            <div>
              <span className="eyebrow">RECORDS</span>
              <h3>Parents & Guardians</h3>
            </div>

            <div className="search-box">
              <Search size={18} />

              <input
                placeholder="Search parents or students..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="empty-state">
              Loading parent records...
            </div>
          ) : filteredParents.length === 0 ? (
            <div className="empty-state">
              No parents found. Click "Add Parent" to create an account.
            </div>
          ) : (
            <div className="records-list">
              {filteredParents.map((parent) => (
                <div className="record-row" key={parent._id}>
                  <div className="record-avatar">
                    {parent.name?.charAt(0)?.toUpperCase()}
                  </div>

                  <div className="record-info">
                    <h4>{parent.name}</h4>
                    <p>{parent.email}</p>

                    <div className="record-tags">
                      {parent.phone && (
                        <span>Phone: {parent.phone}</span>
                      )}

                      <span>
                        {parent.linkedStudents?.length || 0} linked
                        student(s)
                      </span>
                    </div>

                    <div className="parent-linked-children">
                      <strong>Linked Children:</strong>

                      {parent.linkedStudents?.length > 0 ? (
                        <div className="parent-child-tags">
                          {parent.linkedStudents.map((student) => (
                            <span key={student._id}>
                              {student.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <small>No linked students</small>
                      )}
                    </div>
                  </div>

                  <div className="parent-record-actions">
                    <button
                      type="button"
                      className="parent-edit-button"
                      onClick={() => openEditForm(parent)}
                      title="Edit parent"
                    >
                      <Pencil size={16} />
                      Edit
                    </button>

                    <button
                      type="button"
                      className="parent-delete-button"
                      onClick={() => handleDelete(parent)}
                      title="Deactivate parent"
                    >
                      <Trash2 size={16} />
                      Delete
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

export default ParentManagement;
