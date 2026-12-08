
const VALID_STATUSES = [
  "draft",
  "pending_review",
  "published",
  "unpublished",
  "rejected",
];

const VALID_RIGHTS = [
  "public_domain_verified",
  "open_license_verified",
  "restricted",
  "unknown",
  "unverified",
];

const ACCESS_MODES = {
  INTERNAL_READER: "internal_reader",
  EXTERNAL_LINK: "external_link",
};

const MIN_BOOK_PAGES = 50;
const MIN_BOOK_TEXT_LENGTH = 25000;
const MIN_CHAPTER_TEXT_LENGTH = 80;
const MAX_CHAPTERS = 150;

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;

  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function isValidDate(value) {
  return Boolean(value) && !Number.isNaN(Date.parse(value));
}

function getAccessMode(book) {
  if (!isObject(book)) return null;

  const mode = book.accessMode;

  return Object.values(ACCESS_MODES).includes(mode) ? mode : null;
}

function getChapterText(chapter) {
  if (!isObject(chapter)) return "";

  return String(
    chapter.contentText ||
    chapter.content ||
    chapter.contentHtml ||
    ""
  )
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasVerifiedPageCount(book) {
  if (!isObject(book)) return false;

  const pageCount = Number(
    book.pageCount ?? book.totalPages
  );

  const proof = book.pageCountEvidence;

  if (
    !Number.isInteger(pageCount) ||
    pageCount < MIN_BOOK_PAGES ||
    !isObject(proof)
  ) {
    return false;
  }

  return (
    proof.verified === true &&
    Number(proof.pageCount) === pageCount &&
    isValidDate(proof.checkedAt) &&
    isHttpsUrl(proof.evidenceUrl)
  );
}

function hasVerifiedExternalCover(book) {
  if (!isObject(book)) return false;

  const coverUrl =
    book.coverUrl ||
    book.coverImage ||
    book.cover;

  const proof = book.coverEvidence;

  if (!isObject(proof)) return false;

  return (
    isHttpsUrl(coverUrl) &&
    proof.verified === true &&
    proof.displayAllowed === true &&
    isValidDate(proof.checkedAt) &&
    isHttpsUrl(proof.evidenceUrl)
  );
}

function hasReaderContent(book) {
  if (!isObject(book)) return false;

  const reader = book.readerContent;

  if (
    !isObject(reader) ||
    reader.schema !== "chapters-v1" ||
    reader.completeness !== "complete" ||
    book.contentCompleteness !== "complete"
  ) {
    return false;
  }

  const chapters = reader.chapters;

  if (
    !Array.isArray(chapters) ||
    chapters.length === 0 ||
    chapters.length > MAX_CHAPTERS
  ) {
    return false;
  }

  const validChapters = chapters.every((chapter) => {
    if (!isObject(chapter)) return false;

    const hasIdentity =
      typeof chapter.id === "string" &&
      chapter.id.trim().length > 0 &&
      typeof chapter.title === "string" &&
      chapter.title.trim().length > 0;

    const text = getChapterText(chapter);

    return (
      hasIdentity &&
      typeof chapter.contentHtml === "string" &&
      chapter.contentHtml.trim().length > 0 &&
      text.length >= MIN_CHAPTER_TEXT_LENGTH
    );
  });

  if (!validChapters) return false;

  const totalLength = chapters.reduce(
    (total, chapter) => total + getChapterText(chapter).length,
    0
  );

  if (totalLength < MIN_BOOK_TEXT_LENGTH) return false;

  const expectedCount = Number(
    reader.expectedChapterCount ??
    book.expectedChapterCount ??
    chapters.length
  );

  const importedCount = Number(
    reader.importedChapterCount ??
    book.importedChapterCount ??
    chapters.length
  );

  if (
    !Number.isInteger(expectedCount) ||
    !Number.isInteger(importedCount) ||
    expectedCount !== importedCount ||
    expectedCount !== chapters.length
  ) {
    return false;
  }

  return true;
}

function hasVerifiedRights(book) {
  if (!isObject(book)) return false;

  const proof = book.rightsProof;

  if (!isObject(proof)) return false;

  if (
    proof.automatedCheck !== true ||
    proof.evidenceChecked !== true ||
    proof.editionVerified !== true ||
    proof.hostingAllowed !== true ||
    proof.readingAllowed !== true ||
    !isValidDate(proof.checkedAt) ||
    !isValidDate(proof.verifiedAt) ||
    !isHttpsUrl(proof.evidenceUrl)
  ) {
    return false;
  }

  const edition = proof.edition || book.edition;

  if (
    !isObject(edition) ||
    !String(edition.title || book.title || "").trim() ||
    !String(edition.author || book.author || "").trim() ||
    !String(edition.publisher || book.publisher || "").trim() ||
    !String(edition.year || book.year || "").trim()
  ) {
    return false;
  }

  if (book.rightsStatus === "public_domain_verified") {
    return [
      "copyright_expired",
      "explicit_public_domain",
    ].includes(proof.basis);
  }

  if (book.rightsStatus === "open_license_verified") {
    return (
      typeof proof.licenseName === "string" &&
      proof.licenseName.trim().length > 0 &&
      isHttpsUrl(proof.licenseUrl) &&
      proof.termsAccepted === true
    );
  }

  return false;
}

function hasVerifiedCoverRights(book) {
  if (!isObject(book)) return false;

  const coverUrl =
    book.coverUrl ||
    book.coverImage ||
    book.cover;

  const proof = book.coverRightsProof;

  if (!isObject(proof)) return false;

  return (
    isHttpsUrl(coverUrl) &&
    proof.verified === true &&
    proof.displayAllowed === true &&
    proof.hostingAllowed === true &&
    proof.evidenceChecked === true &&
    isValidDate(proof.checkedAt) &&
    isHttpsUrl(proof.evidenceUrl)
  );
}

function isPublished(book) {
  return (
    isObject(book) &&
    book.enabled === true &&
    book.status === "published" &&
    book.publicationStatus === "published"
  );
}

function canReadInternalBook(book) {
  if (!isPublished(book)) return false;

  if (getAccessMode(book) !== ACCESS_MODES.INTERNAL_READER) {
    return false;
  }

  return (
    hasVerifiedPageCount(book) &&
    hasVerifiedRights(book) &&
    hasVerifiedCoverRights(book) &&
    hasReaderContent(book)
  );
}

function hasVerifiedExternalRead(book) {
  if (!isObject(book)) return false;

  const evidence = book.externalReadEvidence;
  const readUrl = book.externalReadUrl;

  if (
    !isObject(evidence) ||
    !isHttpsUrl(readUrl) ||
    evidence.verified !== true ||
    evidence.publiclyAccessible !== true ||
    evidence.completeBookAvailable !== true ||
    !isValidDate(evidence.checkedAt)
  ) {
    return false;
  }

  if (
    !hasVerifiedPageCount(book) ||
    !hasVerifiedExternalCover(book)
  ) {
    return false;
  }

  const forbiddenFlags = [
    "permissionRequired",
    "loginRequired",
    "paywall",
    "previewOnly",
    "metadataOnly",
    "restricted",
    "incomplete",
  ];

  if (forbiddenFlags.some((key) => evidence[key] === true)) {
    return false;
  }

  return true;
}

function canReadExternalBook(book) {
  if (!isPublished(book)) return false;

  if (getAccessMode(book) !== ACCESS_MODES.EXTERNAL_LINK) {
    return false;
  }

  return hasVerifiedExternalRead(book);
}

function canReadLibraryBook(book) {
  const mode = getAccessMode(book);

  if (mode === ACCESS_MODES.INTERNAL_READER) {
    return canReadInternalBook(book);
  }

  if (mode === ACCESS_MODES.EXTERNAL_LINK) {
    return canReadExternalBook(book);
  }

  return false;
}

function canDownloadLibraryBook(book, format) {
  if (!canReadInternalBook(book)) return false;

  if (book.downloadEnabled !== true) return false;
  if (book.downloadAllowed !== true) return false;

  const normalizedFormat = String(format || "").toLowerCase();

  if (!["pdf", "epub", "txt"].includes(normalizedFormat)) {
    return false;
  }

  const downloads = book.downloads;

  if (!isObject(downloads)) return false;

  const item = downloads[normalizedFormat];

  if (!isObject(item)) return false;

  return (
    item.available === true &&
    item.downloadAllowed === true &&
    isHttpsUrl(item.url)
  );
}

function canPublishLibraryBook(book) {
  if (!isObject(book)) return false;

  if (getAccessMode(book) === ACCESS_MODES.INTERNAL_READER) {
    return (
      hasVerifiedPageCount(book) &&
      hasVerifiedRights(book) &&
      hasVerifiedCoverRights(book) &&
      hasReaderContent(book)
    );
  }

  if (getAccessMode(book) === ACCESS_MODES.EXTERNAL_LINK) {
    return hasVerifiedExternalRead(book);
  }

  return false;
}

function getLibraryBookAccessMode(book) {
  if (canReadInternalBook(book)) {
    return ACCESS_MODES.INTERNAL_READER;
  }

  if (canReadExternalBook(book)) {
    return ACCESS_MODES.EXTERNAL_LINK;
  }

  return null;
}

function validateLibraryBook(book) {
  const errors = [];
  const warnings = [];

  if (!isObject(book)) {
    return {
      valid: false,
      errors: ["Invalid book record."],
      warnings,
    };
  }

  if (!String(book.id || "").trim()) {
    errors.push("Book ID is required.");
  }

  if (!String(book.title || "").trim()) {
    errors.push("Book title is required.");
  }

  if (!VALID_STATUSES.includes(book.status)) {
    errors.push("Invalid publication status.");
  }

  if (!VALID_RIGHTS.includes(book.rightsStatus)) {
    errors.push("Invalid rights status.");
  }

  if (!hasVerifiedPageCount(book)) {
    errors.push(
      `Verified book page count of at least ${MIN_BOOK_PAGES} pages is required.`
    );
  }

  const mode = getAccessMode(book);

  if (!mode) {
    errors.push("A valid accessMode is required.");
  } else if (mode === ACCESS_MODES.INTERNAL_READER) {
    if (!hasReaderContent(book)) {
      errors.push("Complete and validated reader content is required.");
    }

    if (!hasVerifiedRights(book)) {
      errors.push("Automated hosting and reading rights evidence is missing or invalid.");
    }

    if (!hasVerifiedCoverRights(book)) {
      errors.push("Verified cover display and hosting evidence is required.");
    }
  } else if (mode === ACCESS_MODES.EXTERNAL_LINK) {
    if (!hasVerifiedExternalRead(book)) {
      errors.push(
        "Verified public full-book reading, page count and cover evidence are required."
      );
    }

    if (book.downloadEnabled === true || book.downloadAllowed === true) {
      warnings.push("External Link books cannot provide downloads.");
    }
  }

  if (
    book.showOnHomepage === true &&
    book.language !== "hi"
  ) {
    warnings.push("Homepage language eligibility must be checked by the homepage policy.");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

module.exports = {
  VALID_STATUSES,
  VALID_RIGHTS,
  ACCESS_MODES,
  MIN_BOOK_PAGES,
  MIN_BOOK_TEXT_LENGTH,
  MIN_CHAPTER_TEXT_LENGTH,
  MAX_CHAPTERS,
  isHttpsUrl,
  hasReaderContent,
  hasVerifiedPageCount,
  hasVerifiedExternalCover,
  hasVerifiedRights,
  hasVerifiedCoverRights,
  hasVerifiedExternalRead,
  canReadInternalBook,
  canReadExternalBook,
  canReadLibraryBook,
  canDownloadLibraryBook,
  canPublishLibraryBook,
  getLibraryBookAccessMode,
  validateLibraryBook,
};
