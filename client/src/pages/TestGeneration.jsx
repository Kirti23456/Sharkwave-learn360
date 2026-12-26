import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  ClipboardList,
  RefreshCw,
  Eye,
  Send,
  Plus,
  CheckCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Printer,
  Shuffle,
  ListChecks,
  FileText,
  X,
  Trash2,
  Pencil,
  Undo2,
} from "lucide-react";
import api from "../services/api";
import "./TestGeneration.css";

const initialForm = {
  title: "",
  examName: "",
  schoolName: "",
  schoolAddress: "",
  schoolLogoUrl: "",
  schoolLogoName: "",
  instructions: "",
  classId: "",
  sectionId: "",
  bookId: "",
  chapterIds: [],
  selectionMode: "manual",
  testType: "both",
  duration: 60,
  startDate: "",
  endDate: "",
};

const questionTypes = [
  { value: "mcq", label: "Multiple Choice", short: "MCQ" },
  { value: "fill_blank", label: "Fill in the Blanks", short: "Fill Blanks" },
  { value: "true_false", label: "True / False", short: "True / False" },
  { value: "short_answer", label: "Short Answer", short: "Short Answer" },
  { value: "long_answer", label: "Long Answer", short: "Long Answer" },
  { value: "match", label: "Match the Following", short: "Match" },
  { value: "other", label: "Other", short: "Other" },
];

const emptyCounts = {
  mcq: 0,
  fill_blank: 0,
  true_false: 0,
  short_answer: 0,
  long_answer: 0,
  match: 0,
  other: 0,
};

const getMcqOptions = () => [
  { label: "A", text: "" },
  { label: "B", text: "" },
  { label: "C", text: "" },
  { label: "D", text: "" },
];

const getMatchOptions = () => [
  { label: "", text: "" },
  { label: "", text: "" },
];

const initialManualQuestion = {
  chapterId: "",
  questionText: "",
  questionType: "mcq",
  options: getMcqOptions(),
  correctAnswer: "",
  answerExplanation: "",
  marks: 1,
  difficulty: "medium",
};

const getId = (value) => String(value?._id || value || "");

const getQuestionTypeLabel = (type) =>
  questionTypes.find((item) => item.value === type)?.label || type;

const formatDateTimeLocal = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
};

const normalizePreviewQuestions = (items = []) => {
  return items
    .map((item, index) => {
      const populatedQuestion =
        item.questionId && typeof item.questionId === "object"
          ? item.questionId
          : item.question && typeof item.question === "object"
          ? item.question
          : {};

      const questionId =
        getId(item.questionId) ||
        getId(populatedQuestion._id) ||
        getId(item._id);

      if (!questionId) return null;

      return {
        ...populatedQuestion,
        ...item,
        _id: questionId,
        questionId,
        questionText:
          item.questionText || populatedQuestion.questionText || "",
        questionType:
          item.questionType || populatedQuestion.questionType || "other",
        options: item.options || populatedQuestion.options || [],
        difficulty:
          item.difficulty || populatedQuestion.difficulty || "unclassified",
        chapterId:
          item.chapterId || populatedQuestion.chapterId || null,
        marks: Number(item.marks ?? populatedQuestion.marks ?? 1),
        order: Number(item.order ?? index + 1),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.order - b.order);
};

const TestGeneration = () => {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initialForm);

  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [books, setBooks] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [tests, setTests] = useState([]);

  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);
  const [questionCounts, setQuestionCounts] = useState({ ...emptyCounts });
  const [randomSelectionApplied, setRandomSelectionApplied] = useState(false);

  const [marksByType, setMarksByType] = useState({});
  const [marksByQuestionId, setMarksByQuestionId] = useState({});
  const [defaultMarks, setDefaultMarks] = useState(1);

  const [preview, setPreview] = useState(null);
  const [createdTest, setCreatedTest] = useState(null);

  const [editingTestId, setEditingTestId] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Answer Key states
  const [answerKeyPreview, setAnswerKeyPreview] = useState(null);
  const [loadingAnswerKey, setLoadingAnswerKey] = useState(false);

  const [showManualQuestion, setShowManualQuestion] = useState(false);
  const [manualQuestion, setManualQuestion] = useState(
    initialManualQuestion
  );
  const [savingManualQuestion, setSavingManualQuestion] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const update = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // School logo upload from computer.
  const handleSchoolLogoChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Please upload a PNG, JPG or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("School logo size must be less than 2 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onloadend = () => {
      if (typeof reader.result !== "string") {
        setError("Unable to read the selected logo.");
        return;
      }

      setForm((previous) => ({
        ...previous,
        schoolLogoUrl: reader.result,
        schoolLogoName: file.name,
      }));

      setError("");
      setMessage("School logo uploaded successfully.");
    };

    reader.onerror = () => {
      setError("Unable to read the selected logo.");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const removeSchoolLogo = () => {
    setForm((previous) => ({
      ...previous,
      schoolLogoUrl: "",
      schoolLogoName: "",
    }));

    setMessage("School logo removed.");
  };

  const selectedClass = useMemo(
    () => classes.find((item) => getId(item) === form.classId),
    [classes, form.classId]
  );

  const selectedBook = useMemo(
    () => books.find((item) => getId(item) === form.bookId),
    [books, form.bookId]
  );

  const selectedChapters = useMemo(
    () =>
      chapters.filter((chapter) =>
        form.chapterIds.includes(getId(chapter))
      ),
    [chapters, form.chapterIds]
  );

  // Preserve the exact selection order, including random selection order.
  const selectedQuestions = useMemo(() => {
    const questionMap = new Map(
      questions.map((question) => [getId(question), question])
    );

    return selectedQuestionIds
      .map((id) => questionMap.get(String(id)))
      .filter(Boolean);
  }, [questions, selectedQuestionIds]);

  const totalQuestions = selectedQuestions.length;

  const totalMarks = selectedQuestions.reduce((total, question) => {
    const questionMarks =
      marksByType[question.questionType] ??
      marksByQuestionId[getId(question)] ??
      question.marks ??
      defaultMarks;

    return total + Number(questionMarks || 0);
  }, 0);

  const questionTypeCounts = useMemo(() => {
    return questions.reduce((result, question) => {
      const type = question.questionType;
      result[type] = (result[type] || 0) + 1;
      return result;
    }, {});
  }, [questions]);

  const selectedTypeCounts = useMemo(() => {
    return selectedQuestions.reduce((result, question) => {
      const type = question.questionType;
      result[type] = (result[type] || 0) + 1;
      return result;
    }, {});
  }, [selectedQuestions]);

  const displayedQuestions = useMemo(() => {
    if (form.selectionMode === "random" && randomSelectionApplied) {
      return selectedQuestions;
    }

    return questions;
  }, [
    form.selectionMode,
    randomSelectionApplied,
    selectedQuestions,
    questions,
  ]);

  const loadInitialData = async () => {
    setLoading(true);
    setError("");

    try {
      const [setupResponse, testResponse] = await Promise.all([
        api.get("/tests/setup"),
        api.get("/tests"),
      ]);

      const setup = setupResponse.data || {};

      setClasses(setup.classes || []);
      setBooks(setup.books || []);
      setTests(testResponse.data.tests || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load test generation data."
      );
    } finally {
      setLoading(false);
    }
  };

  const refreshTests = async () => {
    try {
      const response = await api.get("/tests");
      setTests(response.data.tests || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to refresh tests."
      );
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (!form.classId) {
      setSections([]);
      return;
    }

    const loadSections = async () => {
      try {
        const response = await api.get(
          `/tests/classes/${form.classId}/sections`
        );

        setSections(response.data.sections || []);
      } catch (err) {
        setSections([]);
        setError(
          err.response?.data?.message || "Unable to load sections."
        );
      }
    };

    loadSections();
  }, [form.classId]);

  // Load chapters when book changes.
  // Do not clear saved selections here: editTest loads the saved paper
  // and also loads its chapters asynchronously.
  useEffect(() => {
    if (!form.bookId) {
      setChapters([]);
      return;
    }

    let cancelled = false;

    const loadChapters = async () => {
      try {
        const response = await api.get(
          `/chapters/book/${form.bookId}`
        );

        if (!cancelled) {
          setChapters(response.data.chapters || []);
        }
      } catch (err) {
        if (!cancelled) {
          setChapters([]);
          setError(
            err.response?.data?.message || "Unable to load chapters."
          );
        }
      }
    };

    loadChapters();

    return () => {
      cancelled = true;
    };
  }, [form.bookId]);

  const filteredBooks = useMemo(() => {
    if (!selectedClass) return [];

    return books.filter(
      (book) =>
        Number(book.grade) === Number(selectedClass.grade)
    );
  }, [books, selectedClass]);

  const toggleChapter = (chapterId) => {
    setForm((previous) => {
      const exists = previous.chapterIds.includes(chapterId);

      return {
        ...previous,
        chapterIds: exists
          ? previous.chapterIds.filter((id) => id !== chapterId)
          : [...previous.chapterIds, chapterId],
      };
    });

    setQuestions([]);
    setSelectedQuestionIds([]);
    setQuestionCounts({ ...emptyCounts });
    setRandomSelectionApplied(false);
    setMarksByQuestionId({});
  };

  const loadQuestions = async () => {
    if (!form.bookId || form.chapterIds.length === 0) {
      setError("Please select a book and at least one chapter.");
      return;
    }

    setLoadingQuestions(true);
    setError("");
    setMessage("");

    try {
      const responses = await Promise.all(
        form.chapterIds.map((chapterId) =>
          api.get("/tests/paper-questions", {
            params: {
              bookId: form.bookId,
              chapterId,
            },
          })
        )
      );

      const combined = responses.flatMap(
        (response) => response.data.questions || []
      );

      const uniqueQuestions = Array.from(
        new Map(
          combined
            .filter((question) => getId(question))
            .map((question) => [getId(question), question])
        ).values()
      );

      setQuestions(uniqueQuestions);

      // A normal reload should not silently change the paper.
      setSelectedQuestionIds((previous) =>
        previous.filter((id) =>
          uniqueQuestions.some((question) => getId(question) === String(id))
        )
      );

      setQuestionCounts({ ...emptyCounts });
      setRandomSelectionApplied(false);

      if (!uniqueQuestions.length) {
        setMessage(
          "No approved questions found. You can create your own questions."
        );
      } else {
        setMessage(
          `${uniqueQuestions.length} approved questions loaded successfully.`
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load approved questions."
      );
    } finally {
      setLoadingQuestions(false);
    }
  };

  // Manual question form helpers.
  const updateManualField = (field, value) => {
    setManualQuestion((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const changeManualQuestionType = (type) => {
    let options = [];

    if (type === "mcq") {
      options = getMcqOptions();
    } else if (type === "match") {
      options = getMatchOptions();
    }

    setManualQuestion((previous) => ({
      ...previous,
      questionType: type,
      correctAnswer: "",
      options,
    }));
  };

  const updateManualOption = (index, value) => {
    setManualQuestion((previous) => ({
      ...previous,
      options: previous.options.map((option, optionIndex) =>
        optionIndex === index
          ? { ...option, text: value }
          : option
      ),
    }));
  };

  const updateMatchLabel = (index, value) => {
    setManualQuestion((previous) => ({
      ...previous,
      options: previous.options.map((option, optionIndex) =>
        optionIndex === index
          ? { ...option, label: value }
          : option
      ),
    }));
  };

  const addManualOption = () => {
    setManualQuestion((previous) => {
      const nextLabel = String.fromCharCode(
        65 + previous.options.length
      );

      return {
        ...previous,
        options: [
          ...previous.options,
          {
            label:
              previous.questionType === "match" ? "" : nextLabel,
            text: "",
          },
        ],
      };
    });
  };

  const removeManualOption = (index) => {
    setManualQuestion((previous) => {
      let options = previous.options.filter(
        (_, optionIndex) => optionIndex !== index
      );

      if (previous.questionType === "mcq") {
        options = options.map((option, optionIndex) => ({
          ...option,
          label: String.fromCharCode(65 + optionIndex),
        }));
      }

      return {
        ...previous,
        options,
        correctAnswer: "",
      };
    });
  };

  const openManualQuestionForm = () => {
    if (!form.bookId || !form.chapterIds.length) {
      setError("Select a book and at least one chapter first.");
      return;
    }

    setError("");
    setMessage("");

    setManualQuestion({
      ...initialManualQuestion,
      options: getMcqOptions(),
      chapterId: form.chapterIds[0],
    });

    setShowManualQuestion(true);
  };

  const saveManualQuestion = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!form.classId) {
      setError("Please select a class first.");
      return;
    }

    if (!form.bookId) {
      setError("Please select a book first.");
      return;
    }

    if (!form.chapterIds.includes(manualQuestion.chapterId)) {
      setError("Please select a valid chapter from the selected chapters.");
      return;
    }

    if (!manualQuestion.questionText.trim()) {
      setError("Please enter the question.");
      return;
    }

    if (Number(manualQuestion.marks) <= 0) {
      setError("Marks must be greater than zero.");
      return;
    }

    let options = [];
    let correctAnswer = manualQuestion.correctAnswer.trim();

    if (manualQuestion.questionType === "mcq") {
      options = manualQuestion.options
        .filter((option) => option.text.trim())
        .map((option) => ({
          label: option.label,
          text: option.text.trim(),
        }));

      if (options.length < 2) {
        setError("MCQ must have at least two complete options.");
        return;
      }

      const validLabels = options.map((option) => option.label);

      if (!correctAnswer || !validLabels.includes(correctAnswer)) {
        setError("Please select a valid correct MCQ option.");
        return;
      }
    }

    if (manualQuestion.questionType === "true_false") {
      if (!["True", "False"].includes(correctAnswer)) {
        setError("Please select True or False as the correct answer.");
        return;
      }
    }

    if (manualQuestion.questionType === "match") {
      options = manualQuestion.options
        .filter(
          (option) => option.label.trim() && option.text.trim()
        )
        .map((option) => ({
          label: option.label.trim(),
          text: option.text.trim(),
        }));

      if (options.length < 2) {
        setError("Please add at least two complete matching pairs.");
        return;
      }
    }

    if (manualQuestion.questionType === "fill_blank" && !correctAnswer) {
      setError("Please enter the expected answer for Fill in the Blanks.");
      return;
    }

    const payload = {
      classId: form.classId,
      bookId: form.bookId,
      chapterId: manualQuestion.chapterId,
      questionText: manualQuestion.questionText.trim(),
      questionType: manualQuestion.questionType,
      options,
      correctAnswer,
      answerExplanation: manualQuestion.answerExplanation.trim(),
      marks: Number(manualQuestion.marks),
      difficulty: manualQuestion.difficulty,
    };

    setSavingManualQuestion(true);

    try {
      const response = await api.post(
        "/tests/manual-questions",
        payload
      );

      const savedQuestion = response.data.question;

      if (!savedQuestion?._id) {
        throw new Error("Question was saved but no question ID was returned.");
      }

      setQuestions((previous) => {
        const exists = previous.some(
          (item) => getId(item) === getId(savedQuestion)
        );

        return exists ? previous : [...previous, savedQuestion];
      });

      if (form.selectionMode === "manual") {
        setSelectedQuestionIds((previous) => [
          ...new Set([...previous, getId(savedQuestion)]),
        ]);
      }

      setShowManualQuestion(false);
      setManualQuestion({
        ...initialManualQuestion,
        options: getMcqOptions(),
      });

      setMessage(
        form.selectionMode === "manual"
          ? "Your question has been saved and added to the selected paper questions."
          : "Your question has been saved to the question bank. Select a new random quantity to include it in the paper."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to save your manual question."
      );
    } finally {
      setSavingManualQuestion(false);
    }
  };

  const toggleQuestion = (questionId) => {
    if (form.selectionMode === "random") return;

    setSelectedQuestionIds((previous) =>
      previous.includes(questionId)
        ? previous.filter((id) => id !== questionId)
        : [...previous, questionId]
    );
  };

  const selectAllQuestions = () => {
    if (form.selectionMode !== "manual") return;
    setSelectedQuestionIds(questions.map(getId));
  };

  const clearSelectedQuestions = () => {
    if (form.selectionMode !== "manual") return;
    setSelectedQuestionIds([]);
  };

  const updateQuestionCount = (type, value) => {
    const count = Math.max(0, Math.floor(Number(value) || 0));
    const available = questionTypeCounts[type] || 0;

    setQuestionCounts((previous) => ({
      ...previous,
      [type]: Math.min(count, available),
    }));

    setRandomSelectionApplied(false);
  };

  // Random selection: choose exactly the requested quantity per type.
  const applyRandomSelection = () => {
    setError("");
    setMessage("");

    if (!questions.length) {
      setError("Please load questions first.");
      return;
    }

    const selected = [];

    for (const type of questionTypes) {
      const requested = Math.max(
        0,
        Math.floor(Number(questionCounts[type.value]) || 0)
      );

      const available = questions.filter(
        (question) =>
          question.questionType === type.value && getId(question)
      );

      if (requested > available.length) {
        setError(
          `${type.label}: You requested ${requested}, but only ${available.length} questions are available.`
        );
        return;
      }

      const shuffled = [...available];

      for (let i = shuffled.length - 1; i > 0; i--) {
        const randomIndex = Math.floor(Math.random() * (i + 1));

        [shuffled[i], shuffled[randomIndex]] = [
          shuffled[randomIndex],
          shuffled[i],
        ];
      }

      selected.push(
        ...shuffled.slice(0, requested).map((question) => getId(question))
      );
    }

    const uniqueSelected = [...new Set(selected)];

    if (!uniqueSelected.length) {
      setSelectedQuestionIds([]);
      setRandomSelectionApplied(false);
      setError("Please enter at least one question quantity.");
      return;
    }

    setSelectedQuestionIds(uniqueSelected);
    setRandomSelectionApplied(true);

    setMessage(
      `${uniqueSelected.length} questions selected randomly. Only these questions will be included in your paper.`
    );
  };

  const updateMarks = (type, value) => {
    setMarksByType((previous) => ({
      ...previous,
      [type]: Math.max(0, Number(value) || 0),
    }));
  };

  const validateStep = (currentStep) => {
    setError("");

    if (currentStep === 1) {
      if (
        !form.title.trim() ||
        !form.classId ||
        !form.sectionId ||
        !form.bookId
      ) {
        setError(
          "Please enter the test title and select class, section and book."
        );
        return false;
      }
    }

    if (currentStep === 2) {
      if (!form.chapterIds.length) {
        setError("Please select at least one chapter.");
        return false;
      }

      if (!questions.length) {
        setError(
          "Load questions or create your own questions before continuing."
        );
        return false;
      }

      if (form.selectionMode === "random" && !randomSelectionApplied) {
        setError(
          "Please generate random selection again after setting the question quantities."
        );
        return false;
      }

      if (!selectedQuestionIds.length) {
        setError("Please select questions for your paper.");
        return false;
      }

      const availableIds = new Set(questions.map(getId));
      const invalidIds = selectedQuestionIds.filter(
        (id) => !availableIds.has(String(id))
      );

      if (invalidIds.length) {
        setError(
          "Some selected questions are no longer available. Please reload questions."
        );
        return false;
      }
    }

    if (currentStep === 3) {
      if (!totalQuestions || totalMarks <= 0) {
        setError("Please configure valid questions and marks.");
        return false;
      }
    }

    if (currentStep === 4) {
      if (!form.schoolName.trim()) {
        setError("Please enter your school name.");
        return false;
      }

      if (!form.examName.trim()) {
        setError("Please enter the examination name.");
        return false;
      }
    }

    return true;
  };

  const nextStep = () => {
    if (!validateStep(step)) return;
    setStep((previous) => Math.min(5, previous + 1));
  };

  const previousStep = () => {
    setError("");
    setStep((previous) => Math.max(1, previous - 1));
  };

  const getQuestionMarks = (question) =>
    Number(
      marksByType[question.questionType] ??
        marksByQuestionId[getId(question)] ??
        question.marks ??
        defaultMarks
    );

  const buildTestPayload = () => {
    const selected = selectedQuestions.map((question, index) => ({
      questionId: getId(question),
      marks: getQuestionMarks(question),
      order: index + 1,
    }));

    const calculatedTotalMarks = selected.reduce(
      (sum, item) => sum + Number(item.marks || 0),
      0
    );

    return {
      title: form.title.trim(),
      bookId: form.bookId,
      classId: form.classId,
      sectionId: form.sectionId,
      grade: Number(selectedClass?.grade),
      subject: selectedBook?.subject || "",
      examName: form.examName.trim() || form.title.trim(),
      schoolName: form.schoolName.trim(),
      schoolAddress: form.schoolAddress.trim(),
      schoolLogoUrl: form.schoolLogoUrl,
      instructions: form.instructions,
      selectionMode: form.selectionMode,
      selectedQuestions: selected,
      totalQuestions: selected.length,
      totalMarks: calculatedTotalMarks,
      duration: Number(form.duration),
      testType: form.testType,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
    };
  };

  const createDraft = async () => {
    if (!validateStep(5)) return;

    if (!form.schoolName.trim()) {
      setError("Please enter your school name.");
      setStep(4);
      return;
    }

    if (!form.examName.trim()) {
      setError("Please enter your examination name.");
      setStep(4);
      return;
    }

    if (!form.duration || Number(form.duration) <= 0) {
      setError("Please enter a valid examination duration.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const payload = buildTestPayload();

      if (!payload.selectedQuestions.length) {
        throw new Error("No questions are selected for this paper.");
      }

      const response = editingTestId
        ? await api.patch(`/tests/${editingTestId}`, payload)
        : await api.post("/tests", payload);

      const savedTest = response.data.test;

      if (!savedTest?._id) {
        throw new Error(
          "The server response did not contain the saved test ID."
        );
      }

      const localTest = {
        ...savedTest,
        title: savedTest.title || form.title,
        examName: form.examName,
        schoolName: form.schoolName,
        schoolAddress: form.schoolAddress,
        schoolLogoUrl: form.schoolLogoUrl,
        className: selectedClass?.name || "",
        sectionName:
          sections.find(
            (item) => getId(item) === form.sectionId
          )?.name || "",
        subject: selectedBook?.subject || savedTest.subject || "",
        classId: savedTest.classId || selectedClass,
        sectionId: savedTest.sectionId || sections.find(
          (item) => getId(item) === form.sectionId
        ),
        totalQuestions: payload.selectedQuestions.length,
        totalMarks: payload.totalMarks,
        duration: Number(form.duration),
        instructions: form.instructions,
        questions: selectedQuestions.map((question, index) => ({
          ...question,
          marks: getQuestionMarks(question),
          order: index + 1,
        })),
      };

      setCreatedTest(localTest);
      setEditingTestId(null);
      setPreview(null);

      setMessage(
        response.data.message ||
          (editingTestId
            ? "Question paper updated successfully."
            : "Question paper saved successfully as Draft.")
      );

      await refreshTests();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Unable to save question paper."
      );
    } finally {
      setLoading(false);
    }
  };

  const publishTest = async (testId) => {
    if (
      !window.confirm(
        "Publish this test? Students will be able to access it."
      )
    ) {
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.patch(
        `/tests/${testId}/publish`
      );

      setMessage(
        response.data.message || "Test published successfully."
      );

      setCreatedTest(null);
      setEditingTestId(null);
      await refreshTests();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to publish test."
      );
    } finally {
      setLoading(false);
    }
  };

  // Load complete saved paper preview from backend.
  const openPreview = async (test) => {
    if (!test?._id) return;

    setLoadingPreview(true);
    setError("");

    try {
      const response = await api.get(
        `/tests/${test._id}/preview`
      );

      const savedTest = response.data.test || {};
      const previewQuestions = normalizePreviewQuestions(
        response.data.questions || savedTest.questions || []
      );

      setPreview({
        ...savedTest,
        ...test,
        ...savedTest,
        _id: savedTest._id || test._id,
        questions: previewQuestions,
        duration:
          savedTest.duration ||
          savedTest.durationMinutes ||
          test.duration ||
          test.durationMinutes,
        totalQuestions:
          savedTest.totalQuestions || previewQuestions.length,
        totalMarks:
          savedTest.totalMarks ??
          test.totalMarks ??
          previewQuestions.reduce(
            (sum, question) => sum + Number(question.marks || 0),
            0
          ),
      });
    } catch (err) {
      // Locally created paper can still be previewed if the API fails.
      if (createdTest?._id === test._id) {
        setPreview(createdTest);
      } else {
        setError(
          err.response?.data?.message ||
            "Unable to load saved question paper preview."
        );
      }
    } finally {
      setLoadingPreview(false);
    }
  };

  // Load a saved draft into the five-step editor.
  const editTest = async (test) => {
    if (!test?._id) return;

    if (test.status !== "draft") {
      setError("Only Draft question papers can be edited.");
      return;
    }

    setLoadingPreview(true);
    setError("");
    setMessage("");

    try {
      const previewResponse = await api.get(
        `/tests/${test._id}/preview`
      );

      const savedTest = previewResponse.data.test || {};
      const savedQuestions = normalizePreviewQuestions(
        previewResponse.data.questions || savedTest.questions || []
      );

      if (!savedQuestions.length) {
        throw new Error(
          "No saved questions were returned for this paper."
        );
      }

      const bookId = getId(savedTest.bookId || test.bookId);
      const classId = getId(savedTest.classId || test.classId);
      const sectionId = getId(savedTest.sectionId || test.sectionId);

      if (!bookId || !classId) {
        throw new Error(
          "The saved test is missing its class or book information."
        );
      }

      const chapterIds = [
        ...new Set(
          savedQuestions
            .map((question) => getId(question.chapterId))
            .filter(Boolean)
        ),
      ];

      // Fetch the saved test's chapters and sections.
      const [chapterResponse, sectionResponse] = await Promise.all([
        api.get(`/chapters/book/${bookId}`),
        api.get(`/tests/classes/${classId}/sections`),
      ]);

      const savedChapters = chapterResponse.data.chapters || [];
      const savedSections = sectionResponse.data.sections || [];

      // Fetch current question-bank data for the saved chapters.
      const bankResponses = chapterIds.length
        ? await Promise.all(
            chapterIds.map((chapterId) =>
              api.get("/tests/paper-questions", {
                params: { bookId, chapterId },
              })
            )
          )
        : [];

      const bankQuestions = bankResponses.flatMap(
        (item) => item.data.questions || []
      );

      // Keep saved questions even if they are not returned by the bank endpoint.
      const questionMap = new Map();

      bankQuestions.forEach((question) => {
        questionMap.set(getId(question), question);
      });

      savedQuestions.forEach((question) => {
        const existing = questionMap.get(getId(question));

        questionMap.set(getId(question), {
          ...existing,
          ...question,
          _id: getId(question),
          marks: question.marks,
        });
      });

      const combinedQuestions = Array.from(questionMap.values());

      const savedMarks = {};

      savedQuestions.forEach((question) => {
        savedMarks[getId(question)] = Number(question.marks || 1);
      });

      const typeMarks = {};

      savedQuestions.forEach((question) => {
        if (typeMarks[question.questionType] === undefined) {
          typeMarks[question.questionType] = Number(
            question.marks || 1
          );
        }
      });

      const savedClass =
        typeof savedTest.classId === "object"
          ? savedTest.classId
          : classes.find((item) => getId(item) === classId);

      const savedBook =
        typeof savedTest.bookId === "object"
          ? savedTest.bookId
          : books.find((item) => getId(item) === bookId);

      const savedSection =
        typeof savedTest.sectionId === "object"
          ? savedTest.sectionId
          : savedSections.find((item) => getId(item) === sectionId);

      setClasses((previous) => {
        if (!savedClass?._id) return previous;

        return previous.some((item) => getId(item) === getId(savedClass))
          ? previous
          : [...previous, savedClass];
      });

      setBooks((previous) => {
        if (!savedBook?._id) return previous;

        return previous.some((item) => getId(item) === getId(savedBook))
          ? previous
          : [...previous, savedBook];
      });

      setSections(savedSections);
      setChapters(savedChapters);
      setQuestions(combinedQuestions);

      setForm({
        ...initialForm,
        title: savedTest.title || test.title || "",
        examName: savedTest.examName || savedTest.title || test.title || "",
        schoolName: savedTest.schoolName || "",
        schoolAddress: savedTest.schoolAddress || "",
        schoolLogoUrl: savedTest.schoolLogoUrl || "",
        schoolLogoName: "",
        instructions: savedTest.instructions || "",
        classId,
        sectionId,
        bookId,
        chapterIds,
        selectionMode:
          savedTest.selectionMode === "random" ? "random" : "manual",
        testType: savedTest.testType || "both",
        duration: Number(
          savedTest.duration || savedTest.durationMinutes || 60
        ),
        startDate: formatDateTimeLocal(savedTest.startDate),
        endDate: formatDateTimeLocal(savedTest.endDate),
      });

      setSelectedQuestionIds(
        savedQuestions.map((question) => getId(question))
      );

      setMarksByQuestionId(savedMarks);
      setMarksByType(typeMarks);
      setDefaultMarks(1);

      // The saved selection is already final, including random selections.
      setRandomSelectionApplied(
        savedTest.selectionMode === "random"
      );

      const savedCounts = { ...emptyCounts };

      savedQuestions.forEach((question) => {
        savedCounts[question.questionType] =
          (savedCounts[question.questionType] || 0) + 1;
      });

      setQuestionCounts(savedCounts);

      setEditingTestId(test._id);
      setCreatedTest(null);
      setPreview(null);
      setShowManualQuestion(false);
      setStep(1);

      setMessage(
        "Draft loaded successfully. Make your changes and save the updated paper."
      );

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load draft for editing."
      );
    } finally {
      setLoadingPreview(false);
    }
  };

  const unpublishTest = async (testId) => {
    if (
      !window.confirm(
        "Unpublish this test? It will return to Draft status and students will no longer be able to access it. This is allowed only if no student has started an attempt."
      )
    ) {
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.patch(
        `/tests/${testId}/unpublish`
      );

      setMessage(
        response.data.message ||
          "Test has been moved back to Draft."
      );

      if (createdTest?._id === testId) {
        setCreatedTest(null);
      }

      await refreshTests();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to unpublish this test."
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // ANSWER KEY FUNCTIONS
  // ==========================================

  // Load answer key preview from backend.
  const openAnswerKeyPreview = async (test) => {
    if (!test?._id) return;

    setLoadingAnswerKey(true);
    setError("");
    setMessage("");
    setAnswerKeyPreview(null);

    try {
      const response = await api.get(
        `/tests/${test._id}/answer-sheet/preview`
      );

      const savedTest = response.data.test || test;

      const answerQuestions = response.data.questions || [];

      setAnswerKeyPreview({
        ...savedTest,
        _id: savedTest._id || test._id,
        title: savedTest.title || test.title,
        totalMarks: savedTest.totalMarks ?? test.totalMarks ?? 0,
        questions: answerQuestions,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load answer key preview."
      );
    } finally {
      setLoadingAnswerKey(false);
    }
  };

  // Download teacher answer key PDF.
  const downloadAnswerKeyPdf = async (test) => {
    if (!test?._id) return;

    setLoadingAnswerKey(true);
    setError("");
    setMessage("");

    try {
      const response = await api.get(
        `/tests/${test._id}/answer-sheet/pdf`,
        {
          responseType: "blob",
        }
      );

      const blob = new Blob(
        [response.data],
        { type: "application/pdf" }
      );

      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      const safeFileName = (test.title || "Test")
        .replace(/[^a-z0-9-_]/gi, "-");

      link.href = downloadUrl;
      link.download = `${safeFileName}-Answer-Key.pdf`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.URL.revokeObjectURL(downloadUrl);

      setMessage("Answer Key PDF downloaded successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to download answer key PDF."
      );
    } finally {
      setLoadingAnswerKey(false);
    }
  };

  // Publish answer key for eligible students.
  const publishAnswerKey = async (test) => {
    if (!test?._id) return;

    if (!["live", "completed"].includes(test.status)) {
      setError(
        "Answer Key can only be published after the test is Live or Completed."
      );
      return;
    }

    if (
      !window.confirm(
        "Publish this Answer Key? Students who have submitted and completed evaluation will be able to access it."
      )
    ) {
      return;
    }

    setLoadingAnswerKey(true);
    setError("");
    setMessage("");

    try {
      const response = await api.patch(
        `/tests/${test._id}/publish-answer-sheet`
      );

      setMessage(
        response.data.message ||
          "Answer Key published successfully."
      );

      await refreshTests();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to publish answer key."
      );
    } finally {
      setLoadingAnswerKey(false);
    }
  };

  // Unpublish answer key without changing the question paper status.
  const unpublishAnswerKey = async (test) => {
    if (!test?._id) return;

    if (
      !window.confirm(
        "Unpublish this Answer Key? Students will no longer be able to access it."
      )
    ) {
      return;
    }

    setLoadingAnswerKey(true);
    setError("");
    setMessage("");

    try {
      const response = await api.patch(
        `/tests/${test._id}/unpublish-answer-sheet`
      );

      setMessage(
        response.data.message ||
          "Answer Key unpublished successfully."
      );

      await refreshTests();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to unpublish answer key."
      );
    } finally {
      setLoadingAnswerKey(false);
    }
  };

  const cancelEditing = () => {
    if (
      !window.confirm(
        "Cancel editing? Your unsaved changes will be discarded."
      )
    ) {
      return;
    }

    resetGenerator();
    setMessage("Editing cancelled.");
  };

  const printPreview = () => {
    window.print();
  };

  // Export the currently displayed paper as a Microsoft Word-compatible DOC.
  const downloadWord = () => {
    const paperElement =
      document.querySelector(".preview-modal .printable-paper") ||
      document.querySelector(".generator-content .printable-paper");

    if (!paperElement) {
      setError("Question paper preview is not available for Word export.");
      return;
    }

    let pageStyles = "";

    Array.from(document.styleSheets).forEach((styleSheet) => {
      try {
        pageStyles += Array.from(styleSheet.cssRules)
          .map((rule) => rule.cssText)
          .join("\n");
      } catch (error) {
        // Ignore stylesheets that the browser does not allow us to read.
      }
    });

    const paperHtml = paperElement.outerHTML;
    const documentTitle = preview?.title || form.title || "Question Paper";

    const wordDocument = `
      <!DOCTYPE html>
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:w="urn:schemas-microsoft-com:office:word"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <meta name="ProgId" content="Word.Document">
        <meta name="Generator" content="Sharkwave Learn360">
        <title>${documentTitle}</title>

        <!--[if gte mso 9]>
        <xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
            <w:DoNotOptimizeForBrowser/>
          </w:WordDocument>
        </xml>
        <![endif]-->

        <style>
          ${pageStyles}

          @page {
            size: 21cm 29.7cm;
            margin: 1.5cm;
          }

          body {
            font-family: Arial, sans-serif;
            color: #183153;
            background: #ffffff;
          }

          .printable-paper {
            width: 100%;
            max-width: 100%;
            margin: 0 auto;
            padding: 0;
            background: #ffffff;
            color: #183153;
            box-shadow: none;
          }

          .school-paper-header {
            text-align: center;
          }

          .school-paper-logo {
            max-width: 100px;
            max-height: 100px;
            object-fit: contain;
          }

          .print-question {
            page-break-inside: avoid;
          }

          .print-question-section {
            page-break-inside: auto;
          }

          .print-answer-lines {
            min-height: 35px;
          }

          .paper-signatures {
            margin-top: 30px;
          }

          img {
            max-width: 100%;
          }
        </style>
      </head>

      <body>
        ${paperHtml}
      </body>
      </html>
    `;

    const blob = new Blob(
      ["\ufeff", wordDocument],
      { type: "application/msword;charset=utf-8" }
    );

    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    const safeFileName = documentTitle
      .replace(/[<>:"/\\|?*]+/g, "")
      .trim()
      .replace(/\s+/g, "-");

    link.href = downloadUrl;
    link.download = `${safeFileName || "Question-Paper"}.doc`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(downloadUrl);
    setMessage("Word document downloaded successfully.");
  };

  const resetGenerator = () => {
    setForm(initialForm);
    setStep(1);
    setSections([]);
    setChapters([]);
    setQuestions([]);
    setSelectedQuestionIds([]);
    setQuestionCounts({ ...emptyCounts });
    setRandomSelectionApplied(false);
    setMarksByType({});
    setMarksByQuestionId({});
    setDefaultMarks(1);
    setCreatedTest(null);
    setEditingTestId(null);
    setPreview(null);
    setShowManualQuestion(false);
    setManualQuestion({
      ...initialManualQuestion,
      options: getMcqOptions(),
    });
    setError("");
    setMessage("");
  };

  const renderQuestionOptions = (question) => {
    if (!question.options?.length) return null;

    if (question.questionType === "match") {
      return (
        <div className="match-options">
          {question.options.map((option, index) => (
            <div key={index}>
              <strong>{option.label}.</strong>{" "}
              {option.text}
            </div>
          ))}
        </div>
      );
    }

    if (question.questionType === "mcq") {
      return (
        <ol type="A">
          {question.options.map((option, index) => (
            <li key={index}>
              {typeof option === "object"
                ? option.text || option.value
                : option}
            </li>
          ))}
        </ol>
      );
    }

    return (
      <div className="match-options">
        {question.options.map((option, index) => (
          <div key={index}>
            {typeof option === "object"
              ? option.text || option.value
              : option}
          </div>
        ))}
      </div>
    );
  };

  const renderPrintablePaper = ({
    schoolName,
    schoolAddress,
    schoolLogoUrl,
    examName,
    title,
    className,
    sectionName,
    subject,
    duration,
    maxMarks,
    instructions,
    questionsList = [],
  }) => {
    const groupedQuestions = questionTypes
      .map((type) => ({
        ...type,
        questions: questionsList.filter(
          (question) => question.questionType === type.value
        ),
      }))
      .filter((section) => section.questions.length > 0);

    let questionNumber = 0;

    return (
      <div className="printable-paper">
        <div className="school-paper-header">
          {schoolLogoUrl && (
            <img
              src={schoolLogoUrl}
              alt="School Logo"
              className="school-paper-logo"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          )}

          <div className="school-paper-heading">
            <h1>{schoolName || "School Name"}</h1>

            {schoolAddress && (
              <p className="school-paper-address">
                {schoolAddress}
              </p>
            )}

            <h2>{examName || "Examination"}</h2>
            <h3>{title || "Question Paper"}</h3>
          </div>
        </div>

        <div className="paper-meta-grid">
          <div>
            <strong>Class:</strong> {className || "________"}
          </div>
          <div>
            <strong>Section:</strong> {sectionName || "________"}
          </div>
          <div>
            <strong>Subject:</strong> {subject || "________"}
          </div>
          <div>
            <strong>Date:</strong> ______________
          </div>
          <div>
            <strong>Time:</strong> {duration || "—"} Minutes
          </div>
          <div>
            <strong>Maximum Marks:</strong> {maxMarks ?? "—"}
          </div>
        </div>

        <div className="student-details">
          <div>Name: __________________________________</div>
          <div>Roll No.: _______________________________</div>
        </div>

        {instructions && (
          <div className="print-instructions">
            <strong>General Instructions:</strong>
            <p>{instructions}</p>
          </div>
        )}

        {groupedQuestions.map((section, sectionIndex) => {
          const sectionMarks = section.questions.reduce(
            (sum, question) =>
              sum + Number(question.marks || 1),
            0
          );

          return (
            <div
              className="print-question-section"
              key={section.value}
            >
              <div className="print-section-heading">
                <strong>
                  Section {String.fromCharCode(65 + sectionIndex)} —{" "}
                  {section.label}
                </strong>

                <span>{sectionMarks} Marks</span>
              </div>

              {section.questions.map((question) => {
                questionNumber += 1;

                return (
                  <div
                    className="print-question"
                    key={getId(question) || questionNumber}
                  >
                    <div className="print-question-title">
                      <span>
                        <strong>Q{questionNumber}.</strong>{" "}
                        {question.questionText}
                      </span>

                      <strong className="print-question-marks">
                        [{question.marks || 1} Marks]
                      </strong>
                    </div>

                    {renderQuestionOptions(question)}

                    {question.questionType === "match" ? (
                      <div className="match-answer-lines">
                        <div>
                          Matching Answers: __________________________
                        </div>
                      </div>
                    ) : question.questionType === "mcq" ||
                      question.questionType === "true_false" ? (
                      <div className="print-answer-lines short-lines" />
                    ) : (
                      <div
                        className={`print-answer-lines ${
                          question.questionType === "long_answer"
                            ? "long-lines"
                            : question.questionType === "short_answer"
                            ? "short-lines"
                            : ""
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}

        <div className="paper-signatures">
          <span>Teacher's Signature</span>
          <span>Invigilator's Signature</span>
        </div>

        <div className="print-paper-footer">
          <span>{subject || "Examination"}</span>
          <span>End of Question Paper</span>
        </div>
      </div>
    );
  };

  const renderStepHeader = () => (
    <div className="generator-steps">
      {[
        "Basic Details",
        "Select Questions",
        "Marks & Time",
        "Exam Details",
        "Preview",
      ].map((label, index) => {
        const number = index + 1;

        return (
          <div
            key={label}
            className={`generator-step ${
              step === number ? "active" : ""
            } ${step > number ? "completed" : ""}`}
          >
            <span className="step-number">
              {step > number ? <CheckCircle size={17} /> : number}
            </span>
            <span>{label}</span>
          </div>
        );
      })}
    </div>
  );

  const previewClassName =
    typeof preview?.classId === "object"
      ? preview.classId?.name
      : preview?.className ||
        classes.find((item) => getId(item) === getId(preview?.classId))
          ?.name;

  const previewSectionName =
    typeof preview?.sectionId === "object"
      ? preview.sectionId?.name
      : preview?.sectionName ||
        sections.find(
          (item) => getId(item) === getId(preview?.sectionId)
        )?.name;

  const previewSubject =
    preview?.subject ||
    (typeof preview?.bookId === "object"
      ? preview.bookId?.subject
      : books.find(
          (item) => getId(item) === getId(preview?.bookId)
        )?.subject);

  return (
    <div className="test-page">
      <header className="test-header">
        <div>
          <span className="test-eyebrow">
            SHARKWAVE LEARN360
          </span>
          <h1>Question Paper Generator</h1>
          <p>
            Create publisher-style question papers using verified
            Question Bank content and your own questions.
          </p>
        </div>

        <div className="table-actions">
          <button
            className="secondary-btn"
            onClick={refreshTests}
            disabled={loading || loadingPreview || loadingAnswerKey}
          >
            <RefreshCw size={16} /> Refresh
          </button>

          {editingTestId && (
            <button
              className="secondary-btn"
              onClick={cancelEditing}
              disabled={loading}
            >
              <Undo2 size={16} /> Cancel Editing
            </button>
          )}
        </div>
      </header>

      {error && (
        <div className="test-alert error-alert">
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {message && (
        <div className="test-alert success-alert">
          <CheckCircle size={18} /> {message}
        </div>
      )}

      <section className="test-panel generator-panel">
        <div className="panel-heading">
          <div className="panel-icon">
            <ClipboardList />
          </div>
          <div>
            <h2>
              {editingTestId
                ? "Edit Draft Question Paper"
                : "Create New Question Paper"}
            </h2>
            <p>
              {editingTestId
                ? "Update the saved draft using the five steps below."
                : "Follow the five steps to prepare your examination paper."}
            </p>
          </div>
        </div>

        {renderStepHeader()}

        {step === 1 && (
          <div className="generator-content">
            <h3>Step 1 — Basic Details</h3>
            <p className="muted-text">
              Select the class, subject book and examination details.
            </p>

            <div className="test-form-grid">
              <label>
                Paper Title *
                <input
                  value={form.title}
                  onChange={(e) => update("title", e.target.value)}
                  placeholder="e.g. Mathematics Unit Test"
                />
              </label>

              <label>
                Examination Name
                <input
                  value={form.examName}
                  onChange={(e) => update("examName", e.target.value)}
                  placeholder="e.g. First Term Examination"
                />
              </label>

              <label>
                Class *
                <select
                  value={form.classId}
                  onChange={(e) => {
                    const classId = e.target.value;

                    setForm((previous) => ({
                      ...initialForm,
                      title: previous.title,
                      examName: previous.examName,
                      instructions: previous.instructions,
                      schoolName: previous.schoolName,
                      schoolAddress: previous.schoolAddress,
                      schoolLogoUrl: previous.schoolLogoUrl,
                      schoolLogoName: previous.schoolLogoName,
                      classId,
                    }));

                    setSections([]);
                    setChapters([]);
                    setQuestions([]);
                    setSelectedQuestionIds([]);
                    setQuestionCounts({ ...emptyCounts });
                    setRandomSelectionApplied(false);
                    setMarksByQuestionId({});
                    setShowManualQuestion(false);
                  }}
                >
                  <option value="">Select Class</option>
                  {classes.map((item) => (
                    <option key={getId(item)} value={getId(item)}>
                      {item.name} (Grade {item.grade})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Section *
                <select
                  value={form.sectionId}
                  onChange={(e) =>
                    update("sectionId", e.target.value)
                  }
                  disabled={!form.classId}
                >
                  <option value="">Select Section</option>
                  {sections.map((item) => (
                    <option key={getId(item)} value={getId(item)}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Book / Series *
                <select
                  value={form.bookId}
                  onChange={(e) => {
                    const bookId = e.target.value;

                    update("bookId", bookId);
                    update("chapterIds", []);

                    setChapters([]);
                    setQuestions([]);
                    setSelectedQuestionIds([]);
                    setQuestionCounts({ ...emptyCounts });
                    setRandomSelectionApplied(false);
                    setMarksByQuestionId({});
                  }}
                  disabled={!form.classId}
                >
                  <option value="">Select Book</option>
                  {filteredBooks.map((item) => (
                    <option key={getId(item)} value={getId(item)}>
                      {item.title}
                      {item.series ? ` - ${item.series}` : ""}
                      {item.subject ? ` (${item.subject})` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Subject
                <input
                  value={selectedBook?.subject || ""}
                  readOnly
                  placeholder="Automatically filled from book"
                />
              </label>

              <label>
                Paper Mode
                <select
                  value={form.testType}
                  onChange={(e) =>
                    update("testType", e.target.value)
                  }
                >
                  <option value="both">Online + Printable</option>
                  <option value="online">Online Test</option>
                  <option value="printable">Printable Paper</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="generator-content">
            <h3>Step 2 — Section Questions</h3>
            <p className="muted-text">
              Choose chapters and select publisher questions or create your
              own questions. Both can be included in the same paper.
            </p>

            <div className="selection-block">
              <h4>Select Chapters</h4>

              {!form.bookId ? (
                <p className="muted-text">
                  Select a book in Step 1 first.
                </p>
              ) : chapters.length === 0 ? (
                <p className="muted-text">
                  No chapters available for this book.
                </p>
              ) : (
                <div className="choice-grid">
                  {chapters.map((chapter) => (
                    <label className="choice-item" key={getId(chapter)}>
                      <input
                        type="checkbox"
                        checked={form.chapterIds.includes(getId(chapter))}
                        onChange={() => toggleChapter(getId(chapter))}
                      />
                      <span>
                        Chapter {chapter.chapterNumber}: {chapter.title}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              <button
                className="primary-btn"
                onClick={loadQuestions}
                disabled={loadingQuestions || !form.chapterIds.length}
              >
                <BookOpen size={17} />
                {loadingQuestions
                  ? "Loading..."
                  : "Load Approved Questions"}
              </button>
            </div>

            {form.chapterIds.length > 0 && (
              <div className="selection-block manual-question-entry">
                <div className="question-heading">
                  <div>
                    <h4>Create Your Own Questions</h4>
                    <p className="muted-text">
                      Add original questions without changing publisher
                      Question Bank content.
                    </p>
                  </div>

                  <button
                    className="primary-btn"
                    onClick={openManualQuestionForm}
                  >
                    <Plus size={17} /> Add My Own Question
                  </button>
                </div>
              </div>
            )}

            {questions.length > 0 && (
              <>
                <div className="selection-block">
                  <h4>Question Selection Mode</h4>

                  <div className="mode-cards">
                    <button
                      type="button"
                      className={`mode-card ${
                        form.selectionMode === "manual" ? "selected" : ""
                      }`}
                      onClick={() => {
                        update("selectionMode", "manual");
                        setRandomSelectionApplied(false);
                      }}
                    >
                      <ListChecks size={24} />
                      <strong>Manual Selection</strong>
                      <span>
                        Select individual questions from the bank.
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`mode-card ${
                        form.selectionMode === "random" ? "selected" : ""
                      }`}
                      onClick={() => {
                        update("selectionMode", "random");
                        setSelectedQuestionIds([]);
                        setQuestionCounts({ ...emptyCounts });
                        setRandomSelectionApplied(false);
                        setError("");
                        setMessage(
                          "Enter the required quantity for each question type."
                        );
                      }}
                    >
                      <Shuffle size={24} />
                      <strong>Random Selection</strong>
                      <span>
                        Automatically choose questions by type.
                      </span>
                    </button>
                  </div>
                </div>

                {form.selectionMode === "random" && (
                  <div className="selection-block">
                    <h4>Question Quantity</h4>

                    <div className="test-form-grid">
                      {questionTypes.map((type) => (
                        <label key={type.value}>
                          {type.label}
                          <div className="quantity-control">
                            <input
                              type="number"
                              min="0"
                              max={questionTypeCounts[type.value] || 0}
                              step="1"
                              value={questionCounts[type.value] || 0}
                              onChange={(e) =>
                                updateQuestionCount(
                                  type.value,
                                  e.target.value
                                )
                              }
                            />
                            <small>
                              Available: {questionTypeCounts[type.value] || 0}
                            </small>
                          </div>
                        </label>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="primary-btn"
                      onClick={applyRandomSelection}
                      disabled={!questions.length}
                    >
                      <Shuffle size={17} /> Select Random Questions
                    </button>

                    {randomSelectionApplied && (
                      <p className="muted-text">
                        Random selection applied: {selectedQuestionIds.length}{" "}
                        questions selected.
                      </p>
                    )}
                  </div>
                )}

                <div className="selection-block question-bank">
                  <div className="question-heading">
                    <div>
                      <h4>
                        {form.selectionMode === "random" &&
                        randomSelectionApplied
                          ? "Randomly Selected Questions"
                          : "Available Questions"}
                      </h4>

                      <p className="muted-text">
                        {form.selectionMode === "random" &&
                        randomSelectionApplied
                          ? `${selectedQuestions.length} selected from ${questions.length} available questions`
                          : `${selectedQuestionIds.length} selected out of ${questions.length}`}
                      </p>
                    </div>

                    {form.selectionMode === "manual" && (
                      <div className="table-actions">
                        <button
                          className="secondary-btn"
                          onClick={selectAllQuestions}
                        >
                          Select All
                        </button>
                        <button
                          className="secondary-btn"
                          onClick={clearSelectedQuestions}
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>

                  {displayedQuestions.map((question, index) => (
                    <label
                      className="question-item"
                      key={getId(question)}
                    >
                      <input
                        type="checkbox"
                        checked={selectedQuestionIds.includes(getId(question))}
                        disabled={form.selectionMode === "random"}
                        onChange={() => toggleQuestion(getId(question))}
                      />

                      <div>
                        <strong>
                          Q{index + 1}. {question.questionText}
                        </strong>

                        <div className="question-meta">
                          {getQuestionTypeLabel(question.questionType)} ·{" "}
                          {question.difficulty || "Unclassified"} ·{" "}
                          {question.marks || 1} marks
                        </div>

                        {renderQuestionOptions(question)}
                      </div>
                    </label>
                  ))}

                  {displayedQuestions.length === 0 && (
                    <p className="muted-text">
                      No questions are currently selected.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="generator-content">
            <h3>Step 3 — Marks & Duration</h3>
            <p className="muted-text">
              Configure marks for each question type and set the examination
              duration.
            </p>

            <div className="selection-block">
              <h4>Marks Per Question Type</h4>

              <div className="test-form-grid">
                {questionTypes
                  .filter(
                    (type) => (selectedTypeCounts[type.value] || 0) > 0
                  )
                  .map((type) => (
                    <label key={type.value}>
                      {type.label}
                      <input
                        type="number"
                        min="0.5"
                        step="0.5"
                        value={
                          marksByType[type.value] ??
                          selectedQuestions.find(
                            (question) =>
                              question.questionType === type.value
                          )?.marks ??
                          defaultMarks
                        }
                        onChange={(e) =>
                          updateMarks(type.value, e.target.value)
                        }
                      />
                      <small>
                        {selectedTypeCounts[type.value]} questions selected
                      </small>
                    </label>
                  ))}
              </div>
            </div>

            <div className="test-form-grid">
              <label>
                Default Marks Per Question
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={defaultMarks}
                  onChange={(e) =>
                    setDefaultMarks(Math.max(0, Number(e.target.value)))
                  }
                />
              </label>

              <label>
                Examination Duration (Minutes) *
                <input
                  type="number"
                  min="1"
                  value={form.duration}
                  onChange={(e) =>
                    update("duration", Number(e.target.value))
                  }
                />
              </label>
            </div>

            <div className="marks-summary">
              <div>
                <span>Total Questions</span>
                <strong>{totalQuestions}</strong>
              </div>
              <div>
                <span>Total Marks</span>
                <strong>{totalMarks}</strong>
              </div>
              <div>
                <span>Duration</span>
                <strong>{form.duration} min</strong>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="generator-content">
            <h3>Step 4 — Examination Details</h3>
            <p className="muted-text">
              Add your school branding and examination details. These
              details will appear on the printable question paper.
            </p>

            <div className="test-form-grid">
              <label>
                School Name *
                <input
                  value={form.schoolName}
                  onChange={(e) => update("schoolName", e.target.value)}
                  placeholder="Enter your school name"
                  required
                />
              </label>

              <label>
                School Address
                <input
                  value={form.schoolAddress}
                  onChange={(e) => update("schoolAddress", e.target.value)}
                  placeholder="Enter school address"
                />
              </label>

              <div className="school-logo-upload">
                <label htmlFor="schoolLogo">
                  School Logo
                  <input
                    id="schoolLogo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSchoolLogoChange}
                  />
                  <small>
                    PNG, JPG or WEBP · Maximum 2 MB
                  </small>
                </label>

                {form.schoolLogoUrl && (
                  <div className="school-logo-preview">
                    <img
                      src={form.schoolLogoUrl}
                      alt="School Logo Preview"
                    />

                    <div>
                      <strong>
                        {form.schoolLogoName || "School Logo"}
                      </strong>

                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={removeSchoolLogo}
                      >
                        <Trash2 size={15} /> Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <label>
                Examination Name *
                <input
                  value={form.examName}
                  onChange={(e) => update("examName", e.target.value)}
                  placeholder="e.g. Annual Examination"
                  required
                />
              </label>

              <label>
                Paper Title *
                <input
                  value={form.title}
                  onChange={(e) => update("title", e.target.value)}
                />
              </label>

              <label>
                Start Date (Optional)
                <input
                  type="datetime-local"
                  value={form.startDate}
                  onChange={(e) => update("startDate", e.target.value)}
                />
              </label>

              <label>
                End Date (Optional)
                <input
                  type="datetime-local"
                  value={form.endDate}
                  onChange={(e) => update("endDate", e.target.value)}
                />
              </label>
            </div>

            <label className="full-field">
              Student Instructions
              <textarea
                rows="4"
                value={form.instructions}
                onChange={(e) => update("instructions", e.target.value)}
                placeholder="Enter examination instructions..."
              />
            </label>

            <div className="paper-info-card">
              <FileText size={22} />
              <div>
                <strong>Paper Configuration</strong>
                <p>
                  {selectedClass?.name} · {selectedBook?.subject} ·{" "}
                  {selectedBook?.title}
                </p>
                <p>
                  {totalQuestions} questions · {totalMarks} marks ·{" "}
                  {form.duration} minutes
                </p>
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="generator-content">
            <h3>Step 5 — Paper Preview</h3>
            <p className="muted-text">
              Review your examination paper in its printable A4 format
              before saving it as a draft.
            </p>

            {renderPrintablePaper({
              schoolName: form.schoolName,
              schoolAddress: form.schoolAddress,
              schoolLogoUrl: form.schoolLogoUrl,
              examName: form.examName,
              title: form.title,
              className: selectedClass?.name,
              sectionName: sections.find(
                (item) => getId(item) === form.sectionId
              )?.name,
              subject: selectedBook?.subject,
              duration: form.duration,
              maxMarks: totalMarks,
              instructions: form.instructions,
              questionsList: selectedQuestions.map((question) => ({
                ...question,
                marks: getQuestionMarks(question),
              })),
            })}

            <div className="marks-summary">
              <div>
                <span>Questions</span>
                <strong>{totalQuestions}</strong>
              </div>
              <div>
                <span>Maximum Marks</span>
                <strong>{totalMarks}</strong>
              </div>
              <div>
                <span>Duration</span>
                <strong>{form.duration} min</strong>
              </div>
            </div>

            <div className="draft-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={printPreview}
              >
                <Printer size={17} /> Download PDF
              </button>

              <button
                type="button"
                className="primary-btn"
                onClick={downloadWord}
              >
                <FileText size={17} /> Download Word
              </button>
            </div>
          </div>
        )}

        <div className="generator-navigation">
          {step > 1 ? (
            <button
              className="secondary-btn"
              onClick={previousStep}
              disabled={loading}
            >
              <ChevronLeft size={17} /> Previous
            </button>
          ) : (
            <span />
          )}

          {step < 5 ? (
            <button
              className="primary-btn"
              onClick={nextStep}
              disabled={loading || loadingPreview}
            >
              Continue <ChevronRight size={17} />
            </button>
          ) : (
            <button
              className="primary-btn"
              onClick={createDraft}
              disabled={loading || !totalQuestions}
            >
              {editingTestId ? <CheckCircle size={17} /> : <Plus size={17} />}
              {loading
                ? "Saving..."
                : editingTestId
                ? "Update Draft"
                : "Save Question Paper as Draft"}
            </button>
          )}
        </div>
      </section>

      {createdTest && (
        <section className="test-panel draft-panel">
          <div className="panel-heading">
            <div className="panel-icon">
              <CheckCircle />
            </div>
            <div>
              <h2>Draft Saved Successfully</h2>
              <p>{createdTest.title}</p>
            </div>
          </div>

          <div className="marks-summary">
            <div>
              <span>Questions</span>
              <strong>{createdTest.totalQuestions}</strong>
            </div>
            <div>
              <span>Total Marks</span>
              <strong>{createdTest.totalMarks}</strong>
            </div>
            <div>
              <span>Duration</span>
              <strong>{createdTest.duration} min</strong>
            </div>
          </div>

          <div className="draft-actions">
            <button
              className="secondary-btn"
              onClick={() => setPreview(createdTest)}
            >
              <Eye size={16} /> Preview
            </button>

            <button
              className="primary-btn"
              onClick={() => publishTest(createdTest._id)}
              disabled={loading}
            >
              <Send size={16} /> Publish / Go Live
            </button>
          </div>
        </section>
      )}

      <section className="test-panel">
        <div className="panel-heading">
          <div className="panel-icon">
            <BookOpen />
          </div>
          <div>
            <h2>My Tests</h2>
            <p>Manage your draft and published examinations.</p>
          </div>
        </div>

        {tests.length === 0 ? (
          <p className="muted-text">No tests available yet.</p>
        ) : (
          <div className="test-table-wrap">
            <table className="test-table">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Questions</th>
                  <th>Marks</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {tests.map((test) => (
                  <tr key={getId(test)}>
                    <td>{test.title}</td>
                    <td>{test.classId?.name || "—"}</td>
                    <td>{test.subject || "—"}</td>
                    <td>{test.totalQuestions || 0}</td>
                    <td>{test.totalMarks || 0}</td>
                    <td>
                      <span className={`status-pill ${test.status}`}>
                        {test.status}
                      </span>

                      {test.answerSheetPublished && (
                        <span className="status-pill live">
                          Answer Key Published
                        </span>
                      )}
                    </td>

                    <td>
                      <div className="table-actions">
                        <button
                          title="Preview Question Paper"
                          onClick={() => openPreview(test)}
                          disabled={loadingPreview}
                        >
                          <Eye size={16} />
                        </button>

                        {test.status === "draft" && (
                          <>
                            <button
                              title="Edit Draft"
                              onClick={() => editTest(test)}
                              disabled={loading || loadingPreview}
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              title="Publish Test"
                              onClick={() => publishTest(test._id)}
                              disabled={loading}
                            >
                              <Send size={16} />
                            </button>
                          </>
                        )}

                        {test.status === "live" && (
                          <button
                            title="Unpublish Test"
                            onClick={() => unpublishTest(test._id)}
                            disabled={loading}
                          >
                            <Undo2 size={16} />
                          </button>
                        )}

                        {/* ANSWER KEY ACTIONS */}

                        <button
                          title="Preview Answer Key"
                          onClick={() => openAnswerKeyPreview(test)}
                          disabled={loadingAnswerKey}
                        >
                          <Eye size={16} />
                          <span>Answer Key</span>
                        </button>

                        <button
                          title="Download Answer Key PDF"
                          onClick={() => downloadAnswerKeyPdf(test)}
                          disabled={loadingAnswerKey}
                        >
                          <FileText size={16} />
                        </button>

                        {test.answerSheetPublished ? (
                          <button
                            title="Unpublish Answer Key"
                            onClick={() => unpublishAnswerKey(test)}
                            disabled={loadingAnswerKey}
                          >
                            <Undo2 size={16} />
                            <span>Unpublish Key</span>
                          </button>
                        ) : (
                          ["live", "completed"].includes(test.status) && (
                            <button
                              title="Publish Answer Key"
                              onClick={() => publishAnswerKey(test)}
                              disabled={loadingAnswerKey}
                            >
                              <Send size={16} />
                              <span>Publish Key</span>
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Manual Question Modal */}
      {showManualQuestion && (
        <div className="preview-overlay manual-question-overlay">
          <div className="preview-modal manual-question-modal">
            <div className="preview-top">
              <div>
                <span className="test-eyebrow">
                  TEACHER QUESTION CREATOR
                </span>
                <h2>Add Your Own Question</h2>
                <p>
                  This question will be saved separately from publisher
                  questions.
                </p>
              </div>

              <button
                className="secondary-btn"
                onClick={() => setShowManualQuestion(false)}
                disabled={savingManualQuestion}
              >
                <X size={17} /> Close
              </button>
            </div>

            <form onSubmit={saveManualQuestion}>
              <div className="test-form-grid">
                <label>
                  Select Chapter *
                  <select
                    value={manualQuestion.chapterId}
                    onChange={(e) =>
                      updateManualField("chapterId", e.target.value)
                    }
                    required
                  >
                    <option value="">Select Chapter</option>
                    {selectedChapters.map((chapter) => (
                      <option
                        key={getId(chapter)}
                        value={getId(chapter)}
                      >
                        Chapter {chapter.chapterNumber}: {chapter.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Question Type *
                  <select
                    value={manualQuestion.questionType}
                    onChange={(e) =>
                      changeManualQuestionType(e.target.value)
                    }
                  >
                    {questionTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Marks *
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={manualQuestion.marks}
                    onChange={(e) =>
                      updateManualField("marks", e.target.value)
                    }
                    required
                  />
                </label>

                <label>
                  Difficulty *
                  <select
                    value={manualQuestion.difficulty}
                    onChange={(e) =>
                      updateManualField("difficulty", e.target.value)
                    }
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                    <option value="unclassified">Unclassified</option>
                  </select>
                </label>
              </div>

              <label className="manual-full-field">
                Question *
                <textarea
                  rows="4"
                  value={manualQuestion.questionText}
                  onChange={(e) =>
                    updateManualField("questionText", e.target.value)
                  }
                  placeholder="Write your question here..."
                  required
                />
              </label>

              {manualQuestion.questionType === "mcq" && (
                <div className="manual-options-section">
                  <div className="question-heading">
                    <div>
                      <h4>MCQ Options</h4>
                      <p className="muted-text">
                        Add at least two options and select the correct one.
                      </p>
                    </div>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={addManualOption}
                    >
                      <Plus size={16} /> Add Option
                    </button>
                  </div>

                  {manualQuestion.options.map((option, index) => (
                    <div className="manual-option-row" key={index}>
                      <strong>{option.label}</strong>
                      <input
                        value={option.text}
                        onChange={(e) =>
                          updateManualOption(index, e.target.value)
                        }
                        placeholder={`Enter option ${option.label}`}
                      />
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => removeManualOption(index)}
                        disabled={manualQuestion.options.length <= 2}
                        title="Remove option"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}

                  <label className="manual-full-field">
                    Correct Answer *
                    <select
                      value={manualQuestion.correctAnswer}
                      onChange={(e) =>
                        updateManualField("correctAnswer", e.target.value)
                      }
                      required
                    >
                      <option value="">Select Correct Option</option>
                      {manualQuestion.options
                        .filter((option) => option.text.trim())
                        .map((option) => (
                          <option key={option.label} value={option.label}>
                            {option.label}. {option.text}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              )}

              {manualQuestion.questionType === "true_false" && (
                <label className="manual-full-field">
                  Correct Answer *
                  <select
                    value={manualQuestion.correctAnswer}
                    onChange={(e) =>
                      updateManualField("correctAnswer", e.target.value)
                    }
                    required
                  >
                    <option value="">Select Answer</option>
                    <option value="True">True</option>
                    <option value="False">False</option>
                  </select>
                </label>
              )}

              {manualQuestion.questionType === "match" && (
                <div className="manual-options-section">
                  <h4>Matching Pairs</h4>
                  <p className="muted-text">
                    Enter each pair as a left-side item and its matching
                    right-side item.
                  </p>

                  {manualQuestion.options.map((option, index) => (
                    <div className="manual-option-row" key={index}>
                      <input
                        value={option.label}
                        onChange={(e) =>
                          updateMatchLabel(index, e.target.value)
                        }
                        placeholder="Left item"
                      />
                      <input
                        value={option.text}
                        onChange={(e) =>
                          updateManualOption(index, e.target.value)
                        }
                        placeholder="Matching right item"
                      />
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => removeManualOption(index)}
                        disabled={manualQuestion.options.length <= 2}
                        title="Remove pair"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={addManualOption}
                  >
                    <Plus size={16} /> Add Matching Pair
                  </button>
                </div>
              )}

              {[
                "fill_blank",
                "short_answer",
                "long_answer",
                "other",
              ].includes(manualQuestion.questionType) && (
                <label className="manual-full-field">
                  {manualQuestion.questionType === "fill_blank"
                    ? "Expected Answer *"
                    : "Expected Answer / Answer Key"}
                  <textarea
                    rows="3"
                    value={manualQuestion.correctAnswer}
                    onChange={(e) =>
                      updateManualField("correctAnswer", e.target.value)
                    }
                    placeholder="Enter expected answer or answer key..."
                    required={manualQuestion.questionType === "fill_blank"}
                  />
                </label>
              )}

              <label className="manual-full-field">
                Answer Explanation (Optional)
                <textarea
                  rows="2"
                  value={manualQuestion.answerExplanation}
                  onChange={(e) =>
                    updateManualField("answerExplanation", e.target.value)
                  }
                  placeholder="Add an explanation for the correct answer..."
                />
              </label>

              <div className="draft-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setShowManualQuestion(false)}
                  disabled={savingManualQuestion}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={savingManualQuestion}
                >
                  <Plus size={17} />
                  {savingManualQuestion
                    ? "Saving..."
                    : "Save & Add to Paper"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Saved / Current Paper Preview */}
      {preview && (
        <div className="preview-overlay">
          <div className="preview-modal">
            <div className="preview-top">
              <div>
                <span className="test-eyebrow">
                  QUESTION PAPER PREVIEW
                </span>
                <h2>{preview.title}</h2>
                <p>
                  {preview.duration || preview.durationMinutes} minutes ·{" "}
                  {preview.totalMarks} marks
                </p>
              </div>

              <button
                className="secondary-btn"
                onClick={() => setPreview(null)}
              >
                <X size={16} /> Close
              </button>
            </div>

            <div className="print-content">
              {renderPrintablePaper({
                schoolName: preview.schoolName || "",
                schoolAddress: preview.schoolAddress || "",
                schoolLogoUrl: preview.schoolLogoUrl || "",
                examName: preview.examName || preview.title,
                title: preview.title,
                className: previewClassName,
                sectionName: previewSectionName,
                subject: previewSubject,
                duration: preview.duration || preview.durationMinutes,
                maxMarks: preview.totalMarks,
                instructions: preview.instructions,
                questionsList: preview.questions || [],
              })}
            </div>

            <div className="preview-footer">
              <button
                type="button"
                className="secondary-btn"
                onClick={printPreview}
              >
                <Printer size={17} /> Download PDF
              </button>

              <button
                type="button"
                className="primary-btn"
                onClick={downloadWord}
              >
                <FileText size={17} /> Download Word
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ANSWER KEY PREVIEW MODAL */}
      {answerKeyPreview && (
        <div className="preview-overlay">
          <div className="preview-modal answer-key-modal">
            <div className="preview-top">
              <div>
                <span className="test-eyebrow">
                  TEACHER ANSWER KEY
                </span>

                <h2>{answerKeyPreview.title}</h2>

                <p>
                  {answerKeyPreview.questions?.length || 0} Questions
                  {" · "}
                  {answerKeyPreview.totalMarks || 0} Marks
                </p>
              </div>

              <button
                className="secondary-btn"
                onClick={() => setAnswerKeyPreview(null)}
              >
                <X size={16} /> Close
              </button>
            </div>

            <div className="print-content answer-key-content">
              {answerKeyPreview.questions?.length ? (
                answerKeyPreview.questions.map((question, index) => (
                  <div
                    className="print-question"
                    key={question._id || question.questionId || index}
                  >
                    <div className="print-question-title">
                      <span>
                        <strong>Q{index + 1}.</strong>{" "}
                        {question.questionText || "Question text unavailable"}
                      </span>

                      <strong>
                        [{question.marks || 1} Marks]
                      </strong>
                    </div>

                    {question.options?.length > 0 && (
                      <div className="match-options">
                        {question.options.map((option, optionIndex) => (
                          <div key={optionIndex}>
                            {typeof option === "object"
                              ? `${option.label ? `${option.label}. ` : ""}${option.text || option.value || ""}`
                              : option}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="answer-key-answer">
                      <strong>Correct Answer:</strong>

                      <p>
                        {question.correctAnswer !== undefined &&
                        question.correctAnswer !== null &&
                        String(question.correctAnswer).trim() !== ""
                          ? typeof question.correctAnswer === "object"
                            ? JSON.stringify(question.correctAnswer)
                            : question.correctAnswer
                          : "Not provided"}
                      </p>
                    </div>

                    {question.answerExplanation && (
                      <div className="answer-key-explanation">
                        <strong>Explanation:</strong>
                        <p>{question.answerExplanation}</p>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <p className="muted-text">
                  No answer key questions were returned.
                </p>
              )}
            </div>

            <div className="preview-footer">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setAnswerKeyPreview(null)}
              >
                Close
              </button>

              <button
                type="button"
                className="primary-btn"
                onClick={() => downloadAnswerKeyPdf(answerKeyPreview)}
                disabled={loadingAnswerKey}
              >
                <FileText size={17} />
                {loadingAnswerKey
                  ? "Downloading..."
                  : "Download Answer Key PDF"}
              </button>
            </div>
          </div>
        </div>
      )}

      {loadingPreview && (
        <div className="test-alert success-alert">
          <RefreshCw size={17} /> Loading saved question paper...
        </div>
      )}

      {loadingAnswerKey && (
        <div className="test-alert success-alert">
          <RefreshCw size={17} /> Processing Answer Key...
        </div>
      )}
    </div>
  );
};

export default TestGeneration;