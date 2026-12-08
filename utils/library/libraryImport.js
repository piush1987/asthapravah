
import sanitizeHtml from "sanitize-html";
import {
  ACCESS_MODES,
  validateLibraryBook,
} from "./libraryValidation";

export function cleanText(value, maxLength = 1000) {
  if (typeof value !== "string") return "";

  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function cleanUrl(value) {
  if (typeof value !== "string") return "";

  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      !url.hostname ||
      url.username ||
      url.password
    ) {
      return "";
    }

    return url.href;
  } catch {
    return "";
  }
}

export function cleanAuthors(value) {
  const authors = Array.isArray(value)
    ? value
    : value
      ? [value]
      : [];

  return authors
    .map((item) => cleanText(String(item), 150))
    .filter(Boolean)
    .slice(0, 20);
}

export function cleanSourceRefs(value) {
  if (!Array.isArray(value)) return [];

  return value
    .filter((item) => item && typeof item === "object")
    .slice(0, 30)
    .map((item) => ({
      source: cleanText(item.source || item.provider || "", 100),
      id: cleanText(String(item.id || item.identifier || ""), 200),
      url: cleanUrl(item.url || item.sourceUrl || ""),
    }))
    .filter((item) => item.source || item.id || item.url);
}

function makeCandidateId(source, sourceId, title, language) {
  const raw = [
    source || "unknown",
    sourceId || title || "book",
    language || "unknown",
  ].join("-");

  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140) || `book-${Date.now()}`;
}

export function prepareLibraryImport(source, options = {}) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new Error("Invalid book source.");
  }

  const title = cleanText(source.title || source.name || "", 300);

  if (!title) {
    throw new Error("Book title is required.");
  }

  const sourceName = cleanText(
    source.sourceName || source.provider || source.source || "unknown",
    100
  );

  const sourceId = cleanText(
    String(source.sourceId || source.id || source.identifier || ""),
    200
  );

  const language = cleanText(
    source.language || options.language || "unknown",
    20
  );

  const authors = cleanAuthors(source.authors || source.author);
  const sourceUrl = cleanUrl(source.sourceUrl || source.url || "");
  const externalReadUrl = cleanUrl(source.externalReadUrl || "");

  const record = {
    id: makeCandidateId(sourceName, sourceId, title, language),
    title,
    description: cleanText(source.description || source.summary || "", 3000),
    author: authors.join(", "),
    authors,
    language,
    category: cleanText(source.category || "other", 100),
    categoryId: cleanText(source.categoryId || source.category || "other", 100),
    categories: Array.isArray(source.categories)
      ? source.categories.map((item) => cleanText(item, 100)).filter(Boolean)
      : [],
    publisher: cleanText(source.publisher || "", 200),
    year: cleanText(String(source.year || source.publishedYear || ""), 20),
    isbn: cleanText(source.isbn || "", 30),

    coverUrl: cleanUrl(source.coverUrl || source.coverImage || source.cover || ""),
    sourceName,
    sourceId,
    sourceUrl,
    sourceRefs: cleanSourceRefs(source.sourceRefs || [
      { source: sourceName, id: sourceId, url: sourceUrl },
    ]),

    accessMode: externalReadUrl ? ACCESS_MODES.EXTERNAL_LINK : null,
    externalReadUrl: "",
    externalReadEvidence: null,

    readerContent: null,
    contentCompleteness: "unknown",
    rightsStatus: "unverified",
    rightsProof: null,
    coverRightsProof: null,

    enabled: false,
    status: "pending_review",
    publicationStatus: "unpublished",
    showOnHomepage: false,
    displayOrder: 999999,
    homepageDisplayOrder: 999999,

    downloadEnabled: false,
    downloadAllowed: false,
    downloads: {},

    candidateOnly: true,
    reviewRequired: true,
    discoveredAt: new Date().toISOString(),
    importedAt: new Date().toISOString(),

    metadata: {
      sourceType: cleanText(source.sourceType || "metadata", 50),
      hasFullText: false,
      hasVerifiedPublicReadPage: false,
    },
  };

  return {
    book: record,
    candidateOnly: true,
    publishable: false,
    validation: validateLibraryBook(record),
    reasons: [
      "Metadata alone does not establish complete readable content.",
      "Rights and cover evidence have not been verified.",
      "A metadata URL is not a verified public reading page.",
    ],
  };
}

export function sanitizeImportedHtml(html) {
  return sanitizeHtml(String(html || ""), {
    allowedTags: [
      "p", "br", "div", "span",
      "h1", "h2", "h3", "h4",
      "blockquote", "ul", "ol", "li",
      "b", "strong", "i", "em",
      "u", "sup", "sub", "hr",
      "table", "thead", "tbody", "tr", "th", "td",
    ],
    allowedAttributes: {
      "*": ["class", "lang", "dir"],
    },
    allowedSchemes: ["https"],
    disallowedTagsMode: "discard",
  });
}
