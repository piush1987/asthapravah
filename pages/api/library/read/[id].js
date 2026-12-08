
import sanitizeHtml from "sanitize-html";

import {
  getStoredLibraryBook,
} from "../../../../utils/library/libraryStore";

import {
  canReadInternalBook,
} from "../../../../utils/library/libraryValidation";

function cleanText(value, maxLength = 500) {
  if (typeof value !== "string") return "";

  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function sanitizeChapterHtml(html) {
  return sanitizeHtml(String(html || ""), {
    allowedTags: [
      "p", "br", "div", "span",
      "h1", "h2", "h3", "h4", "h5",
      "blockquote", "ul", "ol", "li",
      "b", "strong", "i", "em",
      "u", "sup", "sub", "hr",
      "table", "thead", "tbody",
      "tr", "th", "td",
    ],
    allowedAttributes: {
      "*": ["class", "lang", "dir"],
      a: ["href", "title"],
    },
    allowedSchemes: ["https"],
    disallowedTagsMode: "discard",
  });
}

function prepareChapters(readerContent) {
  if (
    !readerContent ||
    readerContent.schema !== "chapters-v1" ||
    readerContent.completeness !== "complete" ||
    !Array.isArray(readerContent.chapters)
  ) {
    return [];
  }

  return readerContent.chapters
    .map((chapter, index) => ({
      id: cleanText(chapter.id || `chapter-${index + 1}`, 150),
      title: cleanText(chapter.title || `Chapter ${index + 1}`, 250),
      contentHtml: sanitizeChapterHtml(chapter.contentHtml),
      order: Number.isFinite(Number(chapter.order))
        ? Number(chapter.order)
        : index + 1,
    }))
    .filter((chapter) => (
      chapter.id &&
      chapter.title &&
      chapter.contentHtml
    ))
    .sort((a, b) => a.order - b.order);
}

export default async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed.",
    });
  }

  const id = String(req.query.id || "").trim();

  if (!/^[a-zA-Z0-9_-]{1,150}$/.test(id)) {
    return res.status(400).json({
      success: false,
      error: "Invalid book identifier.",
    });
  }

  try {
    const book = await getStoredLibraryBook(id);

    if (!book || !canReadInternalBook(book)) {
      return res.status(404).json({
        success: false,
        error: "This book is not available in the Internal Reader.",
      });
    }

    const chapters = prepareChapters(book.readerContent);

    if (chapters.length === 0) {
      return res.status(404).json({
        success: false,
        error: "Complete reader content is unavailable.",
      });
    }

    const expectedCount = Number(
      book.readerContent.expectedChapterCount ?? chapters.length
    );

    const importedCount = Number(
      book.readerContent.importedChapterCount ?? chapters.length
    );

    if (
      expectedCount !== importedCount ||
      expectedCount !== chapters.length
    ) {
      return res.status(409).json({
        success: false,
        error: "The book content is incomplete.",
      });
    }

    return res.status(200).json({
      success: true,
      book: {
        id: book.id,
        slug: cleanText(book.slug || "", 180),
        title: cleanText(book.title || "", 300),
        author: cleanText(book.author || "", 500),
        language: cleanText(book.language || "", 20),
        coverUrl: cleanText(book.coverUrl || "", 1000),
        publisher: cleanText(book.publisher || "", 200),
        year: cleanText(String(book.year || ""), 20),
        contentCompleteness: "complete",
      },
      reader: {
        schema: "chapters-v1",
        completeness: "complete",
        chapterCount: chapters.length,
        chapters,
      },
    });
  } catch (error) {
    console.error("[Library Read API]", error);

    return res.status(500).json({
      success: false,
      error: "Unable to load this book.",
    });
  }
}
