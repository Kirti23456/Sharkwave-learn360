
const fs = require("fs");
const { PDFParse } = require("pdf-parse");

function normalizeDigits(text) {
  const hindiDigits = "०१२३४५६७८९";
  return String(text).replace(/[०-९]/g, (digit) =>
    String(hindiDigits.indexOf(digit))
  );
}

function detectQuestionType(text) {
  const value = text.toLowerCase();

  if (
    /\b(true|false)\b/i.test(value) ||
    /चूक|बरोबर|सत्य|असत्य/.test(text)
  ) {
    return "true_false";
  }

  if (
    /\b(fill in the blanks?|complete the sentences?)\b/i.test(value) ||
    /रिकाम्या जागा|खालील जागा|योग्य शब्द भरा/.test(text) ||
    /_{2,}|\.{3,}/.test(text)
  ) {
    return "fill_blank";
  }

  if (
    /\([अआइईउऊएऐओऔक-ह]\)/.test(text) ||
    /\b(?:a|b|c|d)\s*[\).]/i.test(text) ||
    /\b(choose the correct|multiple choice|select the correct)\b/i.test(value) ||
    /योग्य पर्याय|योग्य उत्तर निवडा/.test(text)
  ) {
    return "mcq";
  }

  if (
    /\b(explain|describe|write in detail|give reasons)\b/i.test(value) ||
    /स्पष्ट करा|सविस्तर लिहा|कारणे द्या/.test(text)
  ) {
    return "long_answer";
  }

  if (
    /\b(answer the following|write short answers|answer briefly)\b/i.test(value) ||
    /थोडक्यात उत्तरे|उत्तरे लिहा|एका वाक्यात उत्तरे/.test(text)
  ) {
    return "short_answer";
  }

  return "other";
}

// Supports:
// 1. Question
// 1) Question
// Q1. Question
// Q.1 Question
// Question 1. Question
// १. Question
// १) Question
// प्रश्न १. Question
function isQuestionStart(line) {
  const value = line.trim();

  return /^(?:(?:Q(?:uestion)?\.?\s*)|(?:प्रश्न\s*))?[०-९\d]{1,3}\s*[\.\):\-]\s*\S/i.test(
    value
  ) ||
    /^(?:Q\.?\s*[०-९\d]{1,3}\s+|Question\s+[०-९\d]{1,3}\s+)/i.test(
      value
    ) ||
    /^प्रश्न\s*[०-९\d]{1,3}\s+\S/.test(value);
}

function extractQuestionBlocks(text) {
  // Normalize PDF text
  let normalizedText = String(text)
    .replace(/\r/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();

  // Separate inline numbered questions where possible.
  normalizedText = normalizedText.replace(
    /([^\n])\s+(?=(?:(?:Q(?:uestion)?\.?\s*)|(?:प्रश्न\s*))?[०-९\d]{1,3}\s*[\.\):\-]\s+\S)/gi,
    "$1\n"
  );

  const lines = normalizedText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const questions = [];
  let currentQuestion = "";

  for (const line of lines) {
    if (isQuestionStart(line)) {
      if (currentQuestion.trim()) {
        questions.push(currentQuestion.trim());
      }

      currentQuestion = line;
    } else if (currentQuestion) {
      // Preserve options and continuation lines.
      currentQuestion += "\n" + line;
    }
  }

  if (currentQuestion.trim()) {
    questions.push(currentQuestion.trim());
  }

  return questions;
}

async function extractQuestionsFromPdf(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error("PDF file not found.");
  }

  const buffer = fs.readFileSync(filePath);

  let parser;

  try {
    parser = new PDFParse({ data: buffer });

    const result = await parser.getText();
    const extractedText = (result.text || "").trim();

    if (!extractedText) {
      throw new Error(
        "PDF text could not be extracted. This PDF may be scanned and require OCR."
      );
    }

    const questionBlocks = extractQuestionBlocks(extractedText);

    const candidates = questionBlocks.map((questionText, index) => {
      const firstLine = questionText.split("\n")[0];

      const numberMatch = firstLine.match(
        /(?:Q(?:uestion)?\.?\s*|प्रश्न\s*)?([०-९\d]{1,3})\s*[\.\):\-]/
      );

      return {
        questionNumber: numberMatch
          ? normalizeDigits(numberMatch[1])
          : String(index + 1),
        questionText,
        questionType: detectQuestionType(questionText),
      };
    });

    const totalPages =
      result.pages?.length ||
      result.total ||
      0;

    console.log("QUESTION PDF EXTRACTION:", {
      filePath,
      totalPages,
      extractedCharacters: extractedText.length,
      totalCandidates: candidates.length,
      textPreview: extractedText.slice(0, 1500),
    });

    return {
      totalPages,
      totalCandidates: candidates.length,
      extractedText,
      candidates,
    };
  } finally {
    if (parser) {
      await parser.destroy();
    }
  }
}

module.exports = {
  extractQuestionsFromPdf,
};
