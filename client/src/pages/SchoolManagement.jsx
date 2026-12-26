
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, Plus, School, Search,
  CheckCircle, XCircle, X,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";

const initialForm = {
  name: "",
  code: "",
  email: "",
  phone: "",
  address: "",
  academicYear: "2026-2027",
  adminName: "",
  adminEmail: "",
  adminPassword: "",
};

const SchoolManagement = () => {
  const [schools, setSchools] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const fetchSchools = async () => {
    try {
      setLoading(true);
      const response = await api.get("/schools");
      setSchools(response.data.schools);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to load schools"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchools();
  }, []);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);

      const response = await api.post("/schools", form);

      toast.success(response.data.message);
      setForm(initialForm);
      setShowForm(false);
      fetchSchools();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "School creation failed"
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (school) => {
    const nextStatus =
      school.status === "active" ? "inactive" : "active";

    try {
      await api.patch(`/schools/${school._id}/status`, {
        status: nextStatus,
      });

      toast.success(`School ${nextStatus}`);
      fetchSchools();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Status update failed"
      );
    }
  };

  const filteredSchools = schools.filter((school) =>
    `${school.name} ${school.code}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="school-page">
      <header className="school-topbar">
        <Link to="/dashboard" className="back-link">
          <ArrowLeft size={18} /> Dashboard
        </Link>

        <img src="/sharkwave-logo.png" alt="Sharkwave" />
      </header>

      <main className="school-content">
        <div className="school-heading">
          <div>
            <span className="eyebrow">PLATFORM ADMINISTRATION</span>
            <h1>School Management</h1>
            <p>Manage school workspaces across Learn360.</p>
          </div>

          <button
            className="primary-action"
            onClick={() => setShowForm(!showForm)}
          >
            {showForm ? <X size={18} /> : <Plus size={18} />}
            {showForm ? "Close" : "Add New School"}
          </button>
        </div>

        <div className="school-stats">
          <div className="school-stat">
            <School size={23} />
            <span>Total Schools</span>
            <strong>{schools.length}</strong>
          </div>

          <div className="school-stat">
            <CheckCircle size={23} />
            <span>Active Schools</span>
            <strong>
              {schools.filter((s) => s.status === "active").length}
            </strong>
          </div>

          <div className="school-stat">
            <XCircle size={23} />
            <span>Inactive Schools</span>
            <strong>
              {schools.filter((s) => s.status === "inactive").length}
            </strong>
          </div>
        </div>

        {showForm && (
          <form className="school-form" onSubmit={handleSubmit}>
            <h2>Create School Workspace</h2>
            <p>Create the school and its first administrator account.</p>

            <h3>School Information</h3>

            <div className="school-form-grid">
              <input name="name" placeholder="School name *" value={form.name} onChange={handleChange} required />
              <input name="code" placeholder="Unique school code *" value={form.code} onChange={handleChange} required />
              <input name="email" type="email" placeholder="School email" value={form.email} onChange={handleChange} />
              <input name="phone" placeholder="Phone number" value={form.phone} onChange={handleChange} />
              <input name="academicYear" placeholder="Academic year" value={form.academicYear} onChange={handleChange} />
              <input name="address" placeholder="School address" value={form.address} onChange={handleChange} />
            </div>

            <h3>School Admin Account</h3>

            <div className="school-form-grid">
              <input name="adminName" placeholder="Admin full name *" value={form.adminName} onChange={handleChange} required />
              <input name="adminEmail" type="email" placeholder="Admin email *" value={form.adminEmail} onChange={handleChange} required />
              <input name="adminPassword" type="password" placeholder="Temporary password (min 8 characters) *" value={form.adminPassword} onChange={handleChange} minLength={8} required />
            </div>

            <div className="school-form-actions">
              <button
                type="button"
                className="secondary-action"
                onClick={() => {
                  setShowForm(false);
                  setForm(initialForm);
                }}
              >
                Cancel
              </button>

              <button className="primary-action" disabled={saving}>
                {saving ? "Creating..." : "Create School"}
              </button>
            </div>
          </form>
        )}

        <div className="school-list-heading">
          <h2>Registered Schools</h2>

          <div className="school-search">
            <Search size={18} />
            <input
              placeholder="Search schools..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <p className="school-empty">Loading schools...</p>
        ) : filteredSchools.length === 0 ? (
          <div className="school-empty">
            <School size={38} />
            <h3>No schools found</h3>
            <p>Create your first school workspace to get started.</p>
          </div>
        ) : (
          <div className="school-table-wrap">
            <table className="school-table">
              <thead>
                <tr>
                  <th>School</th>
                  <th>Code</th>
                  <th>Academic Year</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredSchools.map((school) => (
                  <tr key={school._id}>
                    <td>
                      <strong>{school.name}</strong>
                      <small>{school.email || "No email added"}</small>
                    </td>
                    <td>{school.code}</td>
                    <td>{school.academicYear}</td>
                    <td>
                      <span className={`school-status ${school.status}`}>
                        {school.status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="status-action"
                        onClick={() => toggleStatus(school)}
                      >
                        {school.status === "active" ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
};

export default SchoolManagement;
