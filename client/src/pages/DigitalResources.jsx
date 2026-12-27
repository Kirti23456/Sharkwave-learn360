import { useAuth } from "../context/AuthContext";
import { useEffect, useState, useCallback } from "react";
import { Link, Navigate } from "react-router-dom";
import api from "../services/api";
import "./DigitalResources.css";

const emptyBookForm = {
  title: "",
  series: "",
  grade: "1",
  subject: "",
  edition: "",
  description: "",
  schoolIds: [],
  coverImage: null,
  bookPdf: null,
};

const emptyChapterForm = {
  chapterNumber: "",
  title: "",
  description: "",
  readingPdf: null,
  animatedVideo: null,
  questionBankPdf: null,
  answerKeyPdf: null,
};

const emptyManualForm = {
  title: "",
  description: "",
  chapterId: "",
  schoolIds: [],
  manualPdf: null,
};

const noCacheConfig = () => ({
  params: { _t: Date.now() },
  headers: {
    "Cache-Control": "no-cache, no-store, must-revalidate",
    Pragma: "no-cache",
  },
});

const DigitalResources = () => {
  const { user } = useAuth();

  const userRole = String(user?.role || "")
    .trim()
    .toLowerCase();

  const isSuperAdmin = userRole === "super_admin";
  const isTeacher = userRole === "teacher";
  const isParent = userRole === "parent";

  const canViewManuals = isSuperAdmin || isTeacher;

  const [books, setBooks] = useState([]);
  const [schools, setSchools] = useState([]);
  const [selectedBook, setSelectedBook] = useState("");
  const [chapters, setChapters] = useState([]);
  const [manuals, setManuals] = useState([]);

  const [loading, setLoading] = useState(false);
  const [booksLoading, setBooksLoading] = useState(true);
  const [chaptersLoading, setChaptersLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const [bookForm, setBookForm] = useState({
    ...emptyBookForm,
  });

  const [bookEditForm, setBookEditForm] = useState({
    ...emptyBookForm,
  });

  const [editingBook, setEditingBook] = useState(null);

  const [chapterForm, setChapterForm] = useState({
    ...emptyChapterForm,
  });

  const [chapterEditForm, setChapterEditForm] = useState({
    ...emptyChapterForm,
  });

  const [editingChapter, setEditingChapter] = useState(null);

  const [manualForm, setManualForm] = useState({
    ...emptyManualForm,
  });

  const [manualEditForm, setManualEditForm] = useState({
    ...emptyManualForm,
  });

  const [editingManual, setEditingManual] = useState(null);

  // ==========================================
  // COMMON HELPERS
  // ==========================================

  const showMessage = (text, error = false) => {
    setMessage(text);
    setIsError(error);
  };

  const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/api\/?$/, "");

const fileUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("http://localhost:5000")) {
    return url.replace("http://localhost:5000", API_BASE);
  }
  if (url.startsWith("http")) return url;
  return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
};

  const getSchoolIds = (items = []) => {
    if (!Array.isArray(items)) return [];

    return items
      .map((item) => String(item?._id || item))
      .filter(Boolean);
  };

  const handleMultiSelect = (setter, field) => (e) => {
    const values = Array.from(
      e.target.selectedOptions,
      (option) => option.value
    );

    setter((prev) => ({
      ...prev,
      [field]: values,
    }));
  };

  const updateFileOrValue = (setter) => (e) => {
    const { name, value, files } = e.target;

    setter((prev) => ({
      ...prev,
      [name]: files ? files[0] || null : value,
    }));
  };

  const makeFormData = (values, fileFields = []) => {
    const data = new FormData();

    Object.entries(values).forEach(([key, value]) => {
      if (fileFields.includes(key)) {
        if (value) {
          data.append(key, value);
        }
      } else if (value !== null && value !== undefined) {
        data.append(
          key,
          Array.isArray(value) ? JSON.stringify(value) : value
        );
      }
    });

    return data;
  };

  // ==========================================
  // LOAD BOOKS
  // ==========================================

  const loadBooks = useCallback(async () => {
    if (!user || isParent) {
      setBooks([]);
      setBooksLoading(false);
      return;
    }

    setBooksLoading(true);

    try {
      const res = await api.get("/books", noCacheConfig());

      const fetchedBooks = Array.isArray(res.data?.books)
        ? res.data.books
        : [];

      setBooks(fetchedBooks);

      setSelectedBook((previous) => {
        if (
          previous &&
          fetchedBooks.some(
            (book) => String(book._id) === String(previous)
          )
        ) {
          return previous;
        }

        return "";
      });
    } catch (error) {
      console.error("LOAD BOOKS ERROR:", error);

      setBooks([]);

      showMessage(
        error.response?.data?.message ||
          "Books could not be loaded. Please refresh and try again.",
        true
      );
    } finally {
      setBooksLoading(false);
    }
  }, [user, isParent]);

  // ==========================================
  // LOAD SCHOOLS - SUPER ADMIN ONLY
  // ==========================================

  const loadSchools = useCallback(async () => {
    if (!isSuperAdmin || isParent) {
      setSchools([]);
      return;
    }

    try {
      const res = await api.get("/schools", noCacheConfig());

      const fetchedSchools = Array.isArray(res.data?.schools)
        ? res.data.schools
        : [];

      setSchools(
        fetchedSchools.filter(
          (school) => school.status === "active"
        )
      );
    } catch (error) {
      console.error("LOAD SCHOOLS ERROR:", error);

      setSchools([]);

      showMessage(
        error.response?.data?.message ||
          "Schools could not be loaded.",
        true
      );
    }
  }, [isSuperAdmin, isParent]);

  // ==========================================
  // LOAD CHAPTERS
  // ==========================================

  const loadChapters = useCallback(
    async (bookId) => {
      if (!bookId || !user || isParent) {
        setChapters([]);
        setChaptersLoading(false);
        return;
      }

      setChapters([]);
      setChaptersLoading(true);

      try {
        const res = await api.get(
          `/chapters/book/${bookId}`,
          noCacheConfig()
        );

        const fetchedChapters = Array.isArray(
          res.data?.chapters
        )
          ? res.data.chapters
          : [];

        setChapters(fetchedChapters);
      } catch (error) {
        console.error("LOAD CHAPTERS ERROR:", error);

        setChapters([]);

        showMessage(
          error.response?.data?.message ||
            "Chapters could not be loaded.",
          true
        );
      } finally {
        setChaptersLoading(false);
      }
    },
    [user, isParent]
  );

  // ==========================================
  // LOAD TEACHER MANUALS
  // ==========================================

  const loadManuals = useCallback(async () => {
    if (!user || !canViewManuals || isParent) {
      setManuals([]);
      return;
    }

    try {
      const res = await api.get(
        "/teacher-manuals",
        noCacheConfig()
      );

      setManuals(
        Array.isArray(res.data?.manuals)
          ? res.data.manuals
          : []
      );
    } catch (error) {
      console.error("LOAD MANUALS ERROR:", error);

      setManuals([]);

      showMessage(
        error.response?.data?.message ||
          "Manuals could not be loaded.",
        true
      );
    }
  }, [user, canViewManuals, isParent]);

  // ==========================================
  // DERIVED SCHOOL DATA
  // ==========================================

  const selectedBookRecord = books.find(
    (book) => String(book._id) === String(selectedBook)
  );

  const manualEligibleSchoolIds = getSchoolIds(
    selectedBookRecord?.schoolIds || []
  );

  const manualEligibleSchools = schools.filter((school) =>
    manualEligibleSchoolIds.includes(String(school._id))
  );

  const currentEditingManual = manuals.find(
    (item) => String(item._id) === String(editingManual)
  );

  const currentEditingManualBookId =
    currentEditingManual?.bookId?._id ||
    currentEditingManual?.bookId;

  const currentEditingManualBook = books.find(
    (book) =>
      String(book._id) === String(currentEditingManualBookId)
  );

  const editingManualEligibleSchoolIds = getSchoolIds(
    currentEditingManualBook?.schoolIds || []
  );

  const editingManualEligibleSchools = schools.filter((school) =>
    editingManualEligibleSchoolIds.includes(String(school._id))
  );

  // ==========================================
  // INITIAL LOAD
  // ==========================================

  useEffect(() => {
    if (!user || isParent) {
      setBooks([]);
      setChapters([]);
      setManuals([]);
      setSchools([]);
      setSelectedBook("");
      setBooksLoading(false);
      setChaptersLoading(false);
      return;
    }

    loadBooks();

    if (isSuperAdmin) {
      loadSchools();
    } else {
      setSchools([]);
    }
  }, [
    user,
    isParent,
    isSuperAdmin,
    loadBooks,
    loadSchools,
  ]);

  useEffect(() => {
    if (user && canViewManuals && !isParent) {
      loadManuals();
    } else {
      setManuals([]);
    }
  }, [user, canViewManuals, isParent, loadManuals]);

  useEffect(() => {
    if (!user || isParent) {
      setChapters([]);
      return;
    }

    loadChapters(selectedBook);
  }, [user, selectedBook, isParent, loadChapters]);

  // ==========================================
  // BLOCK PARENT ACCESS
  // ==========================================

  if (isParent) {
    return <Navigate to="/dashboard" replace />;
  }

  // ==========================================
  // BOOK UPLOAD
  // ==========================================

  const uploadBook = async (e) => {
    e.preventDefault();

    if (!isSuperAdmin) return;

    if (!bookForm.schoolIds.length) {
      showMessage(
        "Please assign the book to at least one school.",
        true
      );
      return;
    }

    setLoading(true);
    showMessage("");

    try {
      const res = await api.post(
        "/books",
        makeFormData(bookForm, ["coverImage", "bookPdf"])
      );

      showMessage(
        res.data.message || "Book uploaded successfully!"
      );

      setBookForm({ ...emptyBookForm });
      e.target.reset();

      await loadBooks();
    } catch (error) {
      console.error("UPLOAD BOOK ERROR:", error);

      showMessage(
        error.response?.data?.message || "Book upload failed.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // START BOOK EDIT
  // ==========================================

  const startBookEdit = (book) => {
    if (!isSuperAdmin) return;

    setEditingBook(book._id);

    setBookEditForm({
      title: book.title || "",
      series: book.series || "",
      grade: String(book.grade || "1"),
      subject: book.subject || "",
      edition: book.edition || "",
      description: book.description || "",
      schoolIds: getSchoolIds(book.schoolIds || []),
      coverImage: null,
      bookPdf: null,
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // ==========================================
  // CANCEL BOOK EDIT
  // ==========================================

  const cancelBookEdit = () => {
    setEditingBook(null);
    setBookEditForm({ ...emptyBookForm });
  };

  // ==========================================
  // UPDATE BOOK
  // ==========================================

  const updateBook = async (e) => {
    e.preventDefault();

    if (!isSuperAdmin || !editingBook) return;

    if (!bookEditForm.schoolIds.length) {
      showMessage(
        "Please assign the book to at least one school.",
        true
      );
      return;
    }

    setLoading(true);
    showMessage("");

    try {
      const res = await api.put(
        `/books/${editingBook}`,
        makeFormData(bookEditForm, ["coverImage", "bookPdf"])
      );

      showMessage(
        res.data.message || "Book updated successfully!"
      );

      cancelBookEdit();

      await loadBooks();
    } catch (error) {
      console.error("UPDATE BOOK ERROR:", error);

      showMessage(
        error.response?.data?.message || "Book update failed.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // DELETE BOOK
  // ==========================================

  const deleteBook = async (book) => {
    if (!isSuperAdmin) return;

    if (
      !window.confirm(
        `Are you sure you want to remove "${book.title}"?`
      )
    ) {
      return;
    }

    setLoading(true);
    showMessage("");

    try {
      const res = await api.delete(`/books/${book._id}`);

      showMessage(
        res.data.message || "Book removed successfully!"
      );

      if (String(selectedBook) === String(book._id)) {
        setSelectedBook("");
        setChapters([]);
      }

      if (String(editingBook) === String(book._id)) {
        cancelBookEdit();
      }

      await loadBooks();
    } catch (error) {
      console.error("DELETE BOOK ERROR:", error);

      showMessage(
        error.response?.data?.message ||
          "Book could not be deleted.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // CHAPTER UPLOAD
  // ==========================================

  const uploadChapter = async (e) => {
    e.preventDefault();

    if (!isSuperAdmin) return;

    if (!selectedBook) {
      showMessage("Please select a book first.", true);
      return;
    }

    setLoading(true);
    showMessage("");

    try {
      const data = makeFormData(
        {
          bookId: selectedBook,
          ...chapterForm,
        },
        [
          "readingPdf",
          "animatedVideo",
          "questionBankPdf",
          "answerKeyPdf",
        ]
      );

      const res = await api.post("/chapters", data);

      showMessage(
        res.data.message || "Chapter uploaded successfully!"
      );

      setChapterForm({ ...emptyChapterForm });
      e.target.reset();

      await loadChapters(selectedBook);
    } catch (error) {
      console.error("UPLOAD CHAPTER ERROR:", error);

      showMessage(
        error.response?.data?.message || "Chapter upload failed.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // START CHAPTER EDIT
  // ==========================================

  const startChapterEdit = (chapter) => {
    if (!isSuperAdmin) return;

    setEditingChapter(String(chapter._id));

    setChapterEditForm({
      chapterNumber: String(chapter.chapterNumber || ""),
      title: chapter.title || "",
      description: chapter.description || "",
      readingPdf: null,
      animatedVideo: null,
      questionBankPdf: null,
      answerKeyPdf: null,
    });
  };

  // ==========================================
  // CANCEL CHAPTER EDIT
  // ==========================================

  const cancelChapterEdit = () => {
    setEditingChapter(null);
    setChapterEditForm({ ...emptyChapterForm });
  };

  // ==========================================
  // UPDATE CHAPTER
  // ==========================================

  const updateChapter = async (e) => {
    e.preventDefault();

    if (!isSuperAdmin || !editingChapter) return;

    setLoading(true);
    showMessage("");

    try {
      const res = await api.put(
        `/chapters/${editingChapter}`,
        makeFormData(
          chapterEditForm,
          [
            "readingPdf",
            "animatedVideo",
            "questionBankPdf",
            "answerKeyPdf",
          ]
        )
      );

      showMessage(
        res.data.message || "Chapter updated successfully!"
      );

      cancelChapterEdit();

      await loadChapters(selectedBook);
    } catch (error) {
      console.error("UPDATE CHAPTER ERROR:", error);

      showMessage(
        error.response?.data?.message ||
          "Chapter update failed.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // DELETE CHAPTER
  // ==========================================

  const deleteChapter = async (chapter) => {
    if (!isSuperAdmin) return;

    if (
      !window.confirm(
        `Remove Chapter ${chapter.chapterNumber}: ${chapter.title}?`
      )
    ) {
      return;
    }

    setLoading(true);
    showMessage("");

    try {
      const res = await api.delete(`/chapters/${chapter._id}`);

      showMessage(
        res.data.message || "Chapter removed successfully!"
      );

      if (String(editingChapter) === String(chapter._id)) {
        cancelChapterEdit();
      }

      await loadChapters(selectedBook);
    } catch (error) {
      console.error("DELETE CHAPTER ERROR:", error);

      showMessage(
        error.response?.data?.message ||
          "Chapter could not be deleted.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // QUESTION BANK & ANSWER KEY DOWNLOAD
  // ==========================================

  const downloadChapterPdf = async (chapter, fileType) => {
    if (!canViewManuals) {
      showMessage(
        "You are not authorized to download this PDF.",
        true
      );
      return;
    }

    try {
      const endpoint =
        fileType === "questionBank"
          ? `/chapters/${chapter._id}/question-bank`
          : `/chapters/${chapter._id}/answer-key`;

      const response = await api.get(endpoint, {
        responseType: "blob",
        headers: {
          Accept: "application/pdf",
        },
      });

      const blob = response.data;

      if (!blob || blob.size === 0) {
        throw new Error("The server returned an empty PDF.");
      }

      if (blob.type && blob.type.includes("application/json")) {
        const errorText = await blob.text();
        let errorMessage = "PDF download failed.";

        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          // Keep default error message
        }

        throw new Error(errorMessage);
      }

      const pdfBlob = new Blob([blob], {
        type: "application/pdf",
      });

      const objectUrl = window.URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");

      link.href = objectUrl;
      link.download =
        fileType === "questionBank"
          ? `Question-Bank-Chapter-${chapter.chapterNumber}.pdf`
          : `Answer-Key-Chapter-${chapter.chapterNumber}.pdf`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.setTimeout(() => {
        window.URL.revokeObjectURL(objectUrl);
      }, 3000);

      showMessage("PDF download started successfully.");
    } catch (error) {
      console.error("CHAPTER PDF DOWNLOAD ERROR:", error);

      let errorMessage =
        error.message || "PDF download failed. Please try again.";

      if (error.response?.data instanceof Blob) {
        try {
          const text = await error.response.data.text();
          const data = JSON.parse(text);
          errorMessage = data.message || errorMessage;
        } catch {
          // Keep original message
        }
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }

      showMessage(errorMessage, true);
    }
  };

  // ==========================================
  // TEACHER MANUAL UPLOAD
  // ==========================================

  const uploadManual = async (e) => {
    e.preventDefault();

    if (!isSuperAdmin) return;

    if (!selectedBook) {
      showMessage("Please select a book.", true);
      return;
    }

    if (!manualForm.schoolIds.length) {
      showMessage(
        "Please assign the manual to at least one school.",
        true
      );
      return;
    }

    if (!manualForm.title.trim() || !manualForm.manualPdf) {
      showMessage(
        "Manual title and PDF are required.",
        true
      );
      return;
    }

    setLoading(true);
    showMessage("");

    try {
      const data = new FormData();

      data.append("bookId", selectedBook);
      data.append("title", manualForm.title.trim());
      data.append("description", manualForm.description || "");

      data.append(
        "schoolIds",
        JSON.stringify(manualForm.schoolIds)
      );

      data.append("manualPdf", manualForm.manualPdf);

      if (manualForm.chapterId) {
        data.append("chapterId", manualForm.chapterId);
      }

      const res = await api.post("/teacher-manuals", data);

      showMessage(
        res.data.message ||
          "Teacher manual uploaded successfully!"
      );

      setManualForm({ ...emptyManualForm });
      e.target.reset();

      await loadManuals();
    } catch (error) {
      console.error("UPLOAD MANUAL ERROR:", error);

      showMessage(
        error.response?.data?.message ||
          "Manual upload failed.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // START MANUAL EDIT
  // ==========================================

  const startManualEdit = (manual) => {
    if (!isSuperAdmin) return;

    setEditingManual(manual._id);

    setManualEditForm({
      title: manual.title || "",
      description: manual.description || "",
      chapterId: manual.chapterId?._id || manual.chapterId || "",
      schoolIds: getSchoolIds(manual.schoolIds || []),
      manualPdf: null,
    });
  };

  // ==========================================
  // CANCEL MANUAL EDIT
  // ==========================================

  const cancelManualEdit = () => {
    setEditingManual(null);
    setManualEditForm({ ...emptyManualForm });
  };

  // ==========================================
  // UPDATE MANUAL
  // ==========================================

  const updateManual = async (e) => {
    e.preventDefault();

    if (!isSuperAdmin || !editingManual) return;

    if (!manualEditForm.title.trim()) {
      showMessage("Manual title is required.", true);
      return;
    }

    if (!manualEditForm.schoolIds.length) {
      showMessage(
        "Please assign the manual to at least one school.",
        true
      );
      return;
    }

    setLoading(true);
    showMessage("");

    try {
      const data = new FormData();

      data.append("title", manualEditForm.title.trim());

      data.append(
        "description",
        manualEditForm.description || ""
      );

      data.append(
        "schoolIds",
        JSON.stringify(manualEditForm.schoolIds)
      );

      data.append("chapterId", manualEditForm.chapterId || "");

      if (manualEditForm.manualPdf) {
        data.append("manualPdf", manualEditForm.manualPdf);
      }

      const res = await api.put(
        `/teacher-manuals/${editingManual}`,
        data
      );

      showMessage(
        res.data.message ||
          "Teacher manual updated successfully!"
      );

      cancelManualEdit();

      await loadManuals();
    } catch (error) {
      console.error("UPDATE MANUAL ERROR:", error);

      showMessage(
        error.response?.data?.message ||
          "Manual update failed.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // DELETE MANUAL
  // ==========================================

  const deleteManual = async (manual) => {
    if (!isSuperAdmin) return;

    if (
      !window.confirm(
        `Are you sure you want to remove "${manual.title}"?`
      )
    ) {
      return;
    }

    setLoading(true);
    showMessage("");

    try {
      const res = await api.delete(
        `/teacher-manuals/${manual._id}`
      );

      showMessage(
        res.data.message ||
          "Teacher manual removed successfully!"
      );

      if (String(editingManual) === String(manual._id)) {
        cancelManualEdit();
      }

      await loadManuals();
    } catch (error) {
      console.error("DELETE MANUAL ERROR:", error);

      showMessage(
        error.response?.data?.message ||
          "Manual could not be deleted.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // OPEN / DOWNLOAD MANUAL
  // ==========================================

  const fetchManualBlob = async (manual) => {
    const response = await api.get(
      `/teacher-manuals/${manual._id}/file`,
      {
        responseType: "blob",
      }
    );

    return new Blob([response.data], {
      type: "application/pdf",
    });
  };

  const openManual = async (manual) => {
    if (!canViewManuals || isParent) return;

    const tab = window.open("about:blank", "_blank");

    try {
      if (tab) {
        tab.document.write("Loading manual...");
      }

      const blob = await fetchManualBlob(manual);
      const url = window.URL.createObjectURL(blob);

      if (tab) {
        tab.location.href = url;
      } else {
        window.open(url, "_blank");
      }

      setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 60000);
    } catch (error) {
      console.error("OPEN MANUAL ERROR:", error);

      if (tab) {
        tab.close();
      }

      showMessage("Unable to open manual.", true);
    }
  };

  const downloadManual = async (manual) => {
    if (!canViewManuals || isParent) return;

    try {
      const blob = await fetchManualBlob(manual);
      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;

      link.download = `${(
        manual.title || "Teacher-Manual"
      ).replace(/[^\w-]/g, "_")}.pdf`;

      document.body.appendChild(link);

      link.click();
      link.remove();

      setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);
    } catch (error) {
      console.error("DOWNLOAD MANUAL ERROR:", error);

      showMessage(
        "Manual download failed. Please try again.",
        true
      );
    }
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="digital-page">
      {/* DASHBOARD + LOGO */}

      <div className="digital-topbar">
        <Link to="/dashboard" className="back-dashboard-link">
          <span>←</span> Dashboard
        </Link>

        <img
          src="/sharkwave-logo.png"
          alt="Sharkwave Learn360"
          className="digital-logo"
        />
      </div>

      {/* PAGE HEADER */}

      <header className="digital-header">
        <div>
          <span className="digital-brand">
            SHARKWAVE LEARN360
          </span>

          <h1>Digital Resources</h1>

          <p>
            {isSuperAdmin
              ? "Manage books, chapters, videos and teacher manuals."
              : isTeacher
              ? "Explore books, learning videos and teacher manuals."
              : "Explore your available books and learning resources."}
          </p>
        </div>
      </header>

      {/* QUESTION BANK REVIEW & APPROVAL - SUPER ADMIN ONLY */}

      {isSuperAdmin && (
        <div style={{ marginBottom: "20px" }}>
          <Link
            to="/question-review"
            className="chapter-view-btn"
            style={{
              display: "inline-block",
              textDecoration: "none",
            }}
          >
            📋 Question Bank Review & Approval
          </Link>
        </div>
      )}

      {/* MESSAGE */}

      {message && (
        <div
          className={`digital-message ${
            isError ? "error" : "success"
          }`}
        >
          {message}
        </div>
      )}

      {/* EDIT BOOK */}

      {isSuperAdmin && editingBook && (
        <section className="digital-card edit-card">
          <h2>✏️ Update Book</h2>

          <p>
            Update book details or replace its cover image/PDF.
          </p>

          <form onSubmit={updateBook}>
            <label>Book Title *</label>

            <input
              name="title"
              value={bookEditForm.title}
              onChange={updateFileOrValue(setBookEditForm)}
              required
            />

            <label>Book Series</label>

            <input
              name="series"
              value={bookEditForm.series}
              onChange={updateFileOrValue(setBookEditForm)}
            />

            <div className="digital-row">
              <div>
                <label>Grade *</label>

                <select
                  name="grade"
                  value={bookEditForm.grade}
                  onChange={updateFileOrValue(setBookEditForm)}
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      Grade {i + 1}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Subject *</label>

                <input
                  name="subject"
                  value={bookEditForm.subject}
                  onChange={updateFileOrValue(setBookEditForm)}
                  required
                />
              </div>
            </div>

            <label>Edition</label>

            <input
              name="edition"
              value={bookEditForm.edition}
              onChange={updateFileOrValue(setBookEditForm)}
            />

            <label>Description</label>

            <textarea
              name="description"
              value={bookEditForm.description}
              onChange={updateFileOrValue(setBookEditForm)}
            />

            <label>Assign Book to Schools *</label>

            <select
              multiple
              size={Math.min(Math.max(schools.length, 3), 6)}
              value={bookEditForm.schoolIds || []}
              onChange={handleMultiSelect(
                setBookEditForm,
                "schoolIds"
              )}
              required
            >
              {schools.map((school) => (
                <option key={school._id} value={school._id}>
                  {school.name} ({school.code})
                </option>
              ))}
            </select>

            <small>
              Hold Ctrl (Windows) or Command (Mac) to select multiple schools.
            </small>

            <label>Replace Cover Image (optional)</label>

            <input
              type="file"
              name="coverImage"
              accept="image/png,image/jpeg,image/webp"
              onChange={updateFileOrValue(setBookEditForm)}
            />

            <label>Replace Book PDF (optional)</label>

            <input
              type="file"
              name="bookPdf"
              accept="application/pdf"
              onChange={updateFileOrValue(setBookEditForm)}
            />

            <div className="form-actions">
              <button
                className="primary-btn"
                disabled={loading}
              >
                {loading ? "Saving..." : "Save Book Changes"}
              </button>

              <button
                type="button"
                className="cancel-btn"
                onClick={cancelBookEdit}
                disabled={loading}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* SUPER ADMIN MANAGEMENT FORMS */}

      {isSuperAdmin && (
        <div className="digital-grid">
          {/* ADD BOOK */}

          <section className="digital-card">
            <h2>📚 Add New Book</h2>

            <p>Upload a book and its original PDF.</p>

            <form onSubmit={uploadBook}>
              <label>Book Title *</label>

              <input
                name="title"
                value={bookForm.title}
                onChange={updateFileOrValue(setBookForm)}
                required
              />

              <label>Book Series</label>

              <input
                name="series"
                value={bookForm.series}
                onChange={updateFileOrValue(setBookForm)}
              />

              <div className="digital-row">
                <div>
                  <label>Grade *</label>

                  <select
                    name="grade"
                    value={bookForm.grade}
                    onChange={updateFileOrValue(setBookForm)}
                  >
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Grade {i + 1}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label>Subject *</label>

                  <input
                    name="subject"
                    value={bookForm.subject}
                    onChange={updateFileOrValue(setBookForm)}
                    required
                  />
                </div>
              </div>

              <label>Edition</label>

              <input
                name="edition"
                value={bookForm.edition}
                onChange={updateFileOrValue(setBookForm)}
              />

              <label>Description</label>

              <textarea
                name="description"
                value={bookForm.description}
                onChange={updateFileOrValue(setBookForm)}
              />

              <label>Assign Book to Schools *</label>

              <select
                multiple
                size={Math.min(Math.max(schools.length, 3), 6)}
                value={bookForm.schoolIds || []}
                onChange={handleMultiSelect(
                  setBookForm,
                  "schoolIds"
                )}
                required
              >
                {schools.map((school) => (
                  <option key={school._id} value={school._id}>
                    {school.name} ({school.code})
                  </option>
                ))}
              </select>

              <small>
                Hold Ctrl (Windows) or Command (Mac) to select multiple schools.
              </small>

              <label>Cover Image</label>

              <input
                type="file"
                name="coverImage"
                accept="image/png,image/jpeg,image/webp"
                onChange={updateFileOrValue(setBookForm)}
              />

              <label>Original Book PDF</label>

              <input
                type="file"
                name="bookPdf"
                accept="application/pdf"
                onChange={updateFileOrValue(setBookForm)}
              />

              <button
                className="primary-btn"
                disabled={loading}
              >
                {loading ? "Uploading..." : "Upload Book"}
              </button>
            </form>
          </section>

          {/* ADD CHAPTER */}

          <section className="digital-card">
            <h2>🎬 Add Chapter & Video</h2>

            <p>
              Upload chapter-wise PDFs, animated videos and publisher question papers.
            </p>

            <form onSubmit={uploadChapter}>
              <label>Select Book *</label>

              <select
                value={selectedBook}
                onChange={(e) => setSelectedBook(e.target.value)}
                required
              >
                <option value="">Select a book</option>

                {books.map((book) => (
                  <option key={book._id} value={book._id}>
                    {book.title} — Grade {book.grade}
                  </option>
                ))}
              </select>

              <label>Chapter Number *</label>

              <input
                type="number"
                name="chapterNumber"
                min="1"
                value={chapterForm.chapterNumber}
                onChange={updateFileOrValue(setChapterForm)}
                required
              />

              <label>Chapter Title *</label>

              <input
                name="title"
                value={chapterForm.title}
                onChange={updateFileOrValue(setChapterForm)}
                required
              />

              <label>Description</label>

              <textarea
                name="description"
                value={chapterForm.description}
                onChange={updateFileOrValue(setChapterForm)}
              />

              <label>Chapter Reading PDF</label>

              <input
                type="file"
                name="readingPdf"
                accept="application/pdf"
                onChange={updateFileOrValue(setChapterForm)}
              />

              <label>Animated Video</label>

              <input
                type="file"
                name="animatedVideo"
                accept="video/mp4,video/webm"
                onChange={updateFileOrValue(setChapterForm)}
              />

              <div className="chapter-source-upload">
                <h3>📄 Question Paper Source Files</h3>

                <p>
                  Upload the original publisher-provided Question Bank
                  and its separate Answer Key.
                </p>

                <label>Question Bank PDF (optional)</label>

                <input
                  type="file"
                  name="questionBankPdf"
                  accept="application/pdf,.pdf"
                  onChange={updateFileOrValue(setChapterForm)}
                />

                <label>Answer Key PDF (optional)</label>

                <input
                  type="file"
                  name="answerKeyPdf"
                  accept="application/pdf,.pdf"
                  onChange={updateFileOrValue(setChapterForm)}
                />

                <small>
                  These source files are stored privately and are not
                  directly accessible to students.
                </small>
              </div>

              <button
                className="primary-btn"
                disabled={loading || !selectedBook}
              >
                {loading ? "Uploading..." : "Upload Chapter"}
              </button>
            </form>
          </section>

          {/* UPLOAD TEACHER MANUAL */}

          <section className="digital-card">
            <h2>📘 Upload Teacher Manual</h2>

            <p>
              Manuals will be available to Super Admin and Teachers.
            </p>

            <form onSubmit={uploadManual}>
              <label>Select Book *</label>

              <select
                value={selectedBook}
                onChange={(e) => {
                  setSelectedBook(e.target.value);

                  setManualForm((prev) => ({
                    ...prev,
                    chapterId: "",
                    schoolIds: [],
                  }));
                }}
                required
              >
                <option value="">Select a book</option>

                {books.map((book) => (
                  <option key={book._id} value={book._id}>
                    {book.title} — Grade {book.grade}
                  </option>
                ))}
              </select>

              <label>Related Chapter (optional)</label>

              <select
                value={manualForm.chapterId || ""}
                onChange={(e) =>
                  setManualForm((prev) => ({
                    ...prev,
                    chapterId: e.target.value,
                  }))
                }
              >
                <option value="">
                  Whole book / General manual
                </option>

                {chapters.map((chapter) => (
                  <option key={chapter._id} value={chapter._id}>
                    Chapter {chapter.chapterNumber}: {chapter.title}
                  </option>
                ))}
              </select>

              <label>Assign Manual to Schools *</label>

              <select
                multiple
                size={Math.min(
                  Math.max(manualEligibleSchools.length, 3),
                  6
                )}
                value={manualForm.schoolIds || []}
                onChange={handleMultiSelect(
                  setManualForm,
                  "schoolIds"
                )}
                required
                disabled={
                  !selectedBook ||
                  manualEligibleSchools.length === 0
                }
              >
                {manualEligibleSchools.map((school) => (
                  <option key={school._id} value={school._id}>
                    {school.name} ({school.code})
                  </option>
                ))}
              </select>

              <small>
                Only schools assigned to the selected book can receive this manual.
                Hold Ctrl (Windows) or Command (Mac) to select multiple schools.
              </small>

              <label>Manual Title *</label>

              <input
                value={manualForm.title}
                onChange={(e) =>
                  setManualForm((prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                required
                placeholder="Enter manual title"
              />

              <label>Description</label>

              <textarea
                value={manualForm.description}
                onChange={(e) =>
                  setManualForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
              />

              <label>Manual PDF *</label>

              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) =>
                  setManualForm((prev) => ({
                    ...prev,
                    manualPdf: e.target.files?.[0] || null,
                  }))
                }
                required
              />

              <button
                className="primary-btn"
                type="submit"
                disabled={loading || !selectedBook}
              >
                {loading ? "Uploading..." : "Upload Teacher Manual"}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* AVAILABLE BOOKS */}

      <section className="digital-card book-list">
        <h2>📖 Available Books ({books.length})</h2>

        {booksLoading ? (
          <p>Loading available books...</p>
        ) : books.length === 0 ? (
          <p>No books available for your account yet.</p>
        ) : (
          <div className="book-grid">
            {books.map((book) => (
              <article className="book-item" key={book._id}>
                {book.coverImageUrl ? (
                  <img
                    src={fileUrl(book.coverImageUrl)}
                    alt={book.title}
                  />
                ) : (
                  <div className="book-placeholder">
                    📘
                  </div>
                )}

                <div className="book-info">
                  <h3>{book.title}</h3>

                  <p>
                    Grade {book.grade} · {book.subject}
                  </p>

                  <small>
                    {book.series || "General Series"}
                  </small>

                  {book.description && (
                    <p>{book.description}</p>
                  )}

                  {book.bookPdfUrl && (
                    <a
                      href={fileUrl(book.bookPdfUrl)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View Book PDF ↗
                    </a>
                  )}

                  <button
                    type="button"
                    className="chapter-view-btn"
                    onClick={() => setSelectedBook(book._id)}
                  >
                    View Chapters
                  </button>

                  {isSuperAdmin && (
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="edit-btn"
                        onClick={() => startBookEdit(book)}
                      >
                        ✏️ Edit Book
                      </button>

                      <button
                        type="button"
                        className="delete-btn"
                        disabled={loading}
                        onClick={() => deleteBook(book)}
                      >
                        🗑 Remove Book
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* CHAPTERS */}

      {selectedBook && (
        <section className="digital-card book-list">
          <h2>🎬 Chapters ({chapters.length})</h2>

          {chaptersLoading ? (
            <p>Loading chapters...</p>
          ) : chapters.length === 0 ? (
            <p>No chapters available for this book yet.</p>
          ) : (
            chapters.map((chapter) => (
              <div className="chapter-item" key={chapter._id}>
                <div className="chapter-content">
                  <strong>
                    Chapter {chapter.chapterNumber}: {chapter.title}
                  </strong>

                  {chapter.description && (
                    <p>{chapter.description}</p>
                  )}

                  {chapter.readingPdfUrl && (
                    <a
                      href={fileUrl(chapter.readingPdfUrl)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Reading PDF ↗
                    </a>
                  )}

                  {chapter.animatedVideoUrl && (
                    <div className="video-container">
                      <p>Animated Learning Video</p>

                      <video
                        controls
                        preload="metadata"
                        src={fileUrl(chapter.animatedVideoUrl)}
                      />
                    </div>
                  )}

                  {/* QUESTION BANK AND ANSWER KEY DOWNLOAD */}

                  {canViewManuals && (
                    <div className="chapter-source-files">
                      {chapter.hasQuestionBank && (
                        <button
                          type="button"
                          className="download-btn"
                          onClick={() =>
                            downloadChapterPdf(
                              chapter,
                              "questionBank"
                            )
                          }
                        >
                          📄 Download Question Bank
                        </button>
                      )}

                      {chapter.hasAnswerKey && (
                        <button
                          type="button"
                          className="download-btn"
                          onClick={() =>
                            downloadChapterPdf(
                              chapter,
                              "answerKey"
                            )
                          }
                        >
                          🔐 Download Answer Key
                        </button>
                      )}
                    </div>
                  )}

                  {/* SUPER ADMIN CHAPTER ACTIONS */}

                  {isSuperAdmin && (
                    <div className="admin-actions chapter-actions">
                      <button
                        type="button"
                        className="edit-btn"
                        onClick={() => startChapterEdit(chapter)}
                      >
                        ✏️ Edit Chapter / Video
                      </button>

                      <button
                        type="button"
                        className="delete-btn"
                        disabled={loading}
                        onClick={() => deleteChapter(chapter)}
                      >
                        🗑 Remove Chapter
                      </button>
                    </div>
                  )}

                  {/* CHAPTER EDIT FORM */}

                  {isSuperAdmin &&
                    String(editingChapter) === String(chapter._id) && (
                      <form
                        className="chapter-edit-form"
                        onSubmit={updateChapter}
                      >
                        <h3>Update Chapter</h3>

                        <label>Chapter Number *</label>

                        <input
                          type="number"
                          min="1"
                          name="chapterNumber"
                          value={chapterEditForm.chapterNumber}
                          onChange={updateFileOrValue(
                            setChapterEditForm
                          )}
                          required
                        />

                        <label>Chapter Title *</label>

                        <input
                          name="title"
                          value={chapterEditForm.title}
                          onChange={updateFileOrValue(
                            setChapterEditForm
                          )}
                          required
                        />

                        <label>Description</label>

                        <textarea
                          name="description"
                          value={chapterEditForm.description}
                          onChange={updateFileOrValue(
                            setChapterEditForm
                          )}
                        />

                        <label>Replace Reading PDF (optional)</label>

                        <input
                          type="file"
                          name="readingPdf"
                          accept="application/pdf"
                          onChange={updateFileOrValue(
                            setChapterEditForm
                          )}
                        />

                        <label>Replace Animated Video (optional)</label>

                        <input
                          type="file"
                          name="animatedVideo"
                          accept="video/mp4,video/webm"
                          onChange={updateFileOrValue(
                            setChapterEditForm
                          )}
                        />

                        <div className="chapter-source-upload">
                          <h3>📄 Question Paper Source Files</h3>

                          <label>
                            Replace Question Bank PDF (optional)
                          </label>

                          <input
                            type="file"
                            name="questionBankPdf"
                            accept="application/pdf,.pdf"
                            onChange={updateFileOrValue(
                              setChapterEditForm
                            )}
                          />

                          <label>
                            Replace Answer Key PDF (optional)
                          </label>

                          <input
                            type="file"
                            name="answerKeyPdf"
                            accept="application/pdf,.pdf"
                            onChange={updateFileOrValue(
                              setChapterEditForm
                            )}
                          />

                          <small>
                            Leave these fields empty to keep the
                            currently uploaded PDFs.
                          </small>
                        </div>

                        <div className="form-actions">
                          <button
                            type="submit"
                            className="primary-btn"
                            disabled={loading}
                          >
                            {loading
                              ? "Saving..."
                              : "Save Chapter Changes"}
                          </button>

                          <button
                            type="button"
                            className="cancel-btn"
                            onClick={cancelChapterEdit}
                            disabled={loading}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* TEACHER MANUALS - SUPER ADMIN AND TEACHER ONLY */}

      {canViewManuals && !isParent && (
        <section className="digital-card book-list">
          <h2>👩‍🏫 Teacher Manuals ({manuals.length})</h2>

          <p>
            {isSuperAdmin
              ? "Manage manuals here. Teachers can view and download them."
              : "Manuals uploaded by Super Admin for teachers."}
          </p>

          {manuals.length === 0 ? (
            <p>No teacher manuals have been uploaded yet.</p>
          ) : (
            <div className="book-grid">
              {manuals.map((manual) => (
                <article className="book-item" key={manual._id}>
                  <div className="book-placeholder manual-placeholder">
                    📕
                  </div>

                  <div className="book-info">
                    <h3>{manual.title}</h3>

                    <p>
                      {manual.bookId?.title || "Book"}
                    </p>

                    <small>
                      {manual.chapterId
                        ? `Chapter ${manual.chapterId.chapterNumber}: ${manual.chapterId.title}`
                        : "General Teacher Manual"}
                    </small>

                    {manual.description && (
                      <p>{manual.description}</p>
                    )}

                    <button
                      type="button"
                      className="chapter-view-btn"
                      onClick={() => openManual(manual)}
                    >
                      Open Manual ↗
                    </button>

                    <button
                      type="button"
                      className="download-btn"
                      onClick={() => downloadManual(manual)}
                    >
                      Download Manual ↓
                    </button>

                    {isSuperAdmin && (
                      <div className="admin-actions">
                        <button
                          type="button"
                          className="edit-btn"
                          onClick={() => startManualEdit(manual)}
                        >
                          ✏️ Edit Manual
                        </button>

                        <button
                          type="button"
                          className="delete-btn"
                          disabled={loading}
                          onClick={() => deleteManual(manual)}
                        >
                          🗑 Remove Manual
                        </button>
                      </div>
                    )}

                    {/* MANUAL EDIT FORM */}

                    {isSuperAdmin &&
                      String(editingManual) === String(manual._id) && (
                        <form
                          className="manual-edit-form"
                          onSubmit={updateManual}
                        >
                          <h3>Update Teacher Manual</h3>

                          <label>Manual Title *</label>

                          <input
                            value={manualEditForm.title}
                            onChange={(e) =>
                              setManualEditForm((prev) => ({
                                ...prev,
                                title: e.target.value,
                              }))
                            }
                            required
                          />

                          <label>Description</label>

                          <textarea
                            value={manualEditForm.description}
                            onChange={(e) =>
                              setManualEditForm((prev) => ({
                                ...prev,
                                description: e.target.value,
                              }))
                            }
                          />

                          <label>Related Chapter</label>

                          <select
                            value={manualEditForm.chapterId || ""}
                            onChange={(e) =>
                              setManualEditForm((prev) => ({
                                ...prev,
                                chapterId: e.target.value,
                              }))
                            }
                          >
                            <option value="">
                              Whole book / General manual
                            </option>

                            {chapters.map((chapter) => (
                              <option
                                key={chapter._id}
                                value={chapter._id}
                              >
                                Chapter {chapter.chapterNumber}: {chapter.title}
                              </option>
                            ))}
                          </select>

                          <label>Assign Manual to Schools *</label>

                          <select
                            multiple
                            size={Math.min(
                              Math.max(
                                editingManualEligibleSchools.length,
                                3
                              ),
                              6
                            )}
                            value={manualEditForm.schoolIds || []}
                            onChange={handleMultiSelect(
                              setManualEditForm,
                              "schoolIds"
                            )}
                            required
                          >
                            {editingManualEligibleSchools.map(
                              (school) => (
                                <option
                                  key={school._id}
                                  value={school._id}
                                >
                                  {school.name} ({school.code})
                                </option>
                              )
                            )}
                          </select>

                          <small>
                            Only schools assigned to this book can receive this manual.
                          </small>

                          <label>Replace Manual PDF (optional)</label>

                          <input
                            type="file"
                            name="manualPdf"
                            accept="application/pdf,.pdf"
                            onChange={updateFileOrValue(
                              setManualEditForm
                            )}
                          />

                          <div className="form-actions">
                            <button
                              type="submit"
                              className="primary-btn"
                              disabled={loading}
                            >
                              {loading
                                ? "Saving..."
                                : "Save Manual Changes"}
                            </button>

                            <button
                              type="button"
                              className="cancel-btn"
                              onClick={cancelManualEdit}
                              disabled={loading}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default DigitalResources;