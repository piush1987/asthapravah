
import {
  ACCESS_MODES,
  canPublishLibraryBook,
  validateLibraryBook,
} from "./libraryValidation";

import {
  getAllStoredLibraryBooks,
  upsertLibraryBooks,
} from "./libraryStore";

import {
  cleanText,
  cleanUrl,
} from "./libraryImport";

const MAX_BOOKS_PER_RUN = 20;
const MAX_CANDIDATES_PER_SOURCE = 20;
const REQUEST_TIMEOUT_MS = 15000;
const REQUEST_DELAY_MS = 900;
const MAX_RETRIES = 2;

const MIN_BOOK_TEXT_LENGTH = 25000;
const MIN_CHAPTER_TEXT_LENGTH = 80;
const MAX_CHAPTERS = 150;

export const SOURCES = [
  "wikisource",
  "wikibooks",
  "gutenberg",
  "internet_archive",
  "open_library",
  "google_books",
];

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function getWikisourceDomain(query) {
  return /[\u0900-\u097F]/.test(query)
    ? "https://hi.wikisource.org"
    : "https://en.wikisource.org";
}

function getWikibooksDomain(query) {
  return /[\u0900-\u097F]/.test(query)
    ? "https://hi.wikibooks.org"
    : "https://en.wikibooks.org";
}

function getRestHtmlUrl(domain, title) {
  return `${domain}/w/rest.php/v1/page/${encodeURIComponent(title)}/html`;
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      redirect: "follow",
      headers: {
        Accept: "application/json, text/plain, text/html;q=0.9",
        "User-Agent": "AsthaPravahLibrary/1.0",
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchRetry(url, options = {}) {
  let lastError;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetchWithTimeout(url, options);

      if (response.status === 429 || response.status >= 500) {
        throw new Error(
          `Temporary source error: HTTP ${response.status}`
        );
      }

      return response;
    } catch (error) {
      lastError = error;

      if (attempt < MAX_RETRIES) {
        await sleep(500 * (attempt + 1));
      }
    }
  }

  throw lastError || new Error("Source request failed.");
}

function stripHtml(html = "") {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, number) =>
      String.fromCodePoint(Number(number))
    )
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeAuthors(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === "string"
          ? cleanText(item, 200)
          : cleanText(item?.name || "", 200)
      )
      .filter(Boolean);
  }

  if (typeof value === "string" && value.trim()) {
    return [cleanText(value, 200)];
  }

  return [];
}


function splitIntoChapters(text) {
  const source = String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .trim();

  if (!source || source.length < MIN_TEXT_LENGTH) {
    return [];
  }

  const lines = source
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const headingPatterns = [
    /^(?:अध्याय|अध्याय संख्या)\s*[:.-]?\s*\d+\b.*$/i,
    /^(?:प्रकरण|प्रकरण संख्या)\s*[:.-]?\s*\d+\b.*$/i,
    /^(?:chapter|chap\.?)\s+\d+\b.*$/i,
    /^(?:part|book)\s+\d+\b.*$/i,
    /^\d{1,3}\s*[.)-]\s+[A-Zअ-ह].{2,120}$/,
  ];

  const chapters = [];
  let current = null;

  for (const line of lines) {
    const isHeading = headingPatterns.some((pattern) =>
      pattern.test(line)
    );

    if (isHeading) {
      if (current) {
        const content = current.content.join("\n").trim();

        if (content.length >= MIN_CHAPTER_LENGTH) {
          chapters.push({
            title: current.title,
            content,
          });
        }
      }

      current = {
        title: cleanText(line, 200),
        content: [],
      };

      continue;
    }

    if (current) {
      current.content.push(line);
    }
  }

  if (current) {
    const content = current.content.join("\n").trim();

    if (content.length >= MIN_CHAPTER_LENGTH) {
      chapters.push({
        title: current.title,
        content,
      });
    }
  }

  // No artificial paragraph splitting.
  // A book without identifiable chapter structure is not
  // suitable for automatic internal-reader publication.
  if (chapters.length < 2) {
    return [];
  }

  if (chapters.length > MAX_CHAPTERS) {
    return [];
  }

  const totalContentLength = chapters.reduce(
    (total, chapter) => total + chapter.content.length,
    0
  );

  if (totalContentLength < MIN_TEXT_LENGTH) {
    return [];
  }

  return chapters.map((chapter, index) => ({
    id: `chapter-${index + 1}`,
    number: index + 1,
    title: chapter.title,
    content: chapter.content,
  }));
}



function makeReaderContent(text, options = {}) {
  const source = String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .trim();

  if (!source || source.length < MIN_TEXT_LENGTH) {
    return null;
  }

  const chapters = splitIntoChapters(source);

  if (!chapters || chapters.length < 2) {
    return null;
  }

  const totalLength = chapters.reduce(
    (total, chapter) =>
      total + String(chapter.content || "").length,
    0
  );

  if (totalLength < MIN_TEXT_LENGTH) {
    return null;
  }

  // Internal reading requires independent rights evidence.
  const rightsProof = options.rightsProof;

  if (
    !rightsProof ||
    rightsProof.verified !== true ||
    rightsProof.fullTextHostingAllowed !== true
  ) {
    return null;
  }

  const coverRightsProof = options.coverRightsProof;

  if (
    !coverRightsProof ||
    coverRightsProof.verified !== true ||
    coverRightsProof.displayAllowed !== true
  ) {
    return null;
  }

  return {
    format: "chapters",
    chapters,
    chapterCount: chapters.length,
    totalCharacters: totalLength,
    completeness: "complete",
    verified: true,
    verifiedAt: new Date().toISOString(),
    rightsProof,
    coverRightsProof,
  };
}

/**
 * This verifies public external reading access.
 * It does NOT establish permission to copy or host the book internally.
 */

async function verifyPublicTextPage(
  externalReadUrl,
  fullTextUrl,
  candidate
) {
  const failed = (reason) => ({
    evidence: null,
    reason,
  });

  const readUrl = cleanUrl(externalReadUrl || "");
  const textUrl = cleanUrl(fullTextUrl || "");

  if (!readUrl || !textUrl) {
    return failed("Public reading or full-text URL is missing");
  }

  // Only HTTPS sources are accepted.
  if (
    !readUrl.startsWith("https://") ||
    !textUrl.startsWith("https://")
  ) {
    return failed("Only secure HTTPS reading sources are accepted");
  }

  if (!candidate || candidate.metadataOnly === true) {
    return failed("Metadata-only records cannot be published");
  }

  // A long text file alone does not prove that it is a complete book.
  const completeness = candidate.sourceCompletenessEvidence;

  if (
    !completeness ||
    completeness.verified !== true ||
    completeness.completeBookAvailable !== true ||
    completeness.publiclyAccessible !== true ||
    !completeness.evidenceUrl ||
    !completeness.checkedAt
  ) {
    return failed(
      "Independent evidence of complete public book access is missing"
    );
  }

  if (
    completeness.requiresLogin === true ||
    completeness.requiresPermission === true ||
    completeness.requiresPayment === true ||
    completeness.requiresBorrowing === true ||
    completeness.requiresCheckout === true
  ) {
    return failed(
      "The book is not freely accessible to every public reader"
    );
  }

  try {
    const [readResponse, textResponse] = await Promise.all([
      fetchWithTimeout(readUrl, REQUEST_TIMEOUT_MS),
      fetchWithTimeout(textUrl, REQUEST_TIMEOUT_MS),
    ]);

    if (!readResponse.ok) {
      return failed(
        `Public reading page returned HTTP ${readResponse.status}`
      );
    }

    if (!textResponse.ok) {
      return failed(
        `Full-text source returned HTTP ${textResponse.status}`
      );
    }

    const readContentType =
      readResponse.headers.get("content-type") || "";

    const textContentType =
      textResponse.headers.get("content-type") || "";

    if (
      !readContentType.includes("text/html") &&
      !readContentType.includes("text/plain")
    ) {
      return failed("Public reading page has an unsupported content type");
    }

    if (
      !textContentType.includes("text/") &&
      !textContentType.includes("application/")
    ) {
      return failed("Full-text response has an unsupported content type");
    }

    const [readHtml, fullTextRaw] = await Promise.all([
      readResponse.text(),
      textResponse.text(),
    ]);

    const readText = stripHtml(readHtml)
      .replace(/\s+/g, " ")
      .trim();

    const fullText = stripHtml(fullTextRaw)
      .replace(/\s+/g, " ")
      .trim();

    if (readText.length < 100) {
      return failed("Public reading page does not contain readable content");
    }

    if (fullText.length < MIN_TEXT_LENGTH) {
      return failed("Full-text content is too short to qualify as a book");
    }

    const blockedPatterns = [
      /sign\s*in\s*to\s*read/i,
      /log\s*in\s*to\s*read/i,
      /borrow\s*this\s*book/i,
      /request\s*permission/i,
      /access\s*restricted/i,
      /preview\s*only/i,
      /limited\s*preview/i,
      /buy\s*this\s*book/i,
      /purchase\s*required/i,
      /subscribe\s*to\s*read/i,
    ];

    const blocked = blockedPatterns.some(
      (pattern) =>
        pattern.test(readText) ||
        pattern.test(fullText.slice(0, 5000))
    );

    if (blocked) {
      return failed(
        "Reading source appears to require restricted access"
      );
    }

    // Text length is a content sanity check only.
    // Completeness is accepted only from independent source evidence.
    return {
      evidence: {
        verified: true,
        publiclyAccessible: true,
        completeBookAvailable: true,
        requiresLogin: false,
        requiresPermission: false,
        requiresPayment: false,
        requiresBorrowing: false,
        requiresCheckout: false,
        checkedAt: new Date().toISOString(),
        evidenceUrl: cleanUrl(completeness.evidenceUrl),
        readingUrl: readUrl,
        fullTextUrl: textUrl,
        verificationMethod: "public-source-and-independent-completeness-evidence",
        textLength: fullText.length,
      },
      reason: "",
    };
  } catch (error) {
    return failed(
      cleanText(
        error?.message || "Public reading verification failed",
        250
      )
    );
  }
}



async function discoverGutenberg(query) {
  if (!query) return [];

  const url = new URL("https://gutendex.com/books/");

  url.searchParams.set("search", query);
  url.searchParams.set(
    "page_size",
    String(MAX_CANDIDATES_PER_SOURCE)
  );

  const response = await fetchRetry(url.href);

  if (!response.ok) {
    throw new Error(
      `Project Gutenberg returned HTTP ${response.status}`
    );
  }

  const data = await response.json();

  return (data.results || []).map((item) => {
    const formats = item.formats || {};

    const textUrl =
      formats["text/plain; charset=utf-8"] ||
      formats["text/plain; charset=us-ascii"] ||
      formats["text/plain"] ||
      "";

    const coverUrl =
      formats["image/jpeg"] ||
      "";

    return {
      sourceName: "gutenberg",
      sourceId: String(item.id || ""),
      title: item.title || "",
      authors: normalizeAuthors(item.authors),
      language: item.languages?.[0] || "unknown",
      category: "other",
      description: "",
      sourceUrl: `https://www.gutenberg.org/ebooks/${item.id}`,
      externalReadUrl: textUrl
        ? `https://www.gutenberg.org/ebooks/${item.id}.html.images`
        : "",
      fullTextUrl: textUrl,
      coverUrl: "",
      metadataOnly: true,
      rejectionReason:
        "Gutenberg search metadata does not independently verify 50-page count and reusable cover rights",
    };
  });
}


async function discoverWikisource(query) {
  if (!query) return [];

  const apiUrl = new URL(
    "https://en.wikisource.org/w/api.php"
  );

  apiUrl.searchParams.set("action", "query");
  apiUrl.searchParams.set("list", "search");
  apiUrl.searchParams.set("srsearch", query);
  apiUrl.searchParams.set("srnamespace", "0");
  apiUrl.searchParams.set(
    "srlimit",
    String(MAX_CANDIDATES_PER_SOURCE)
  );
  apiUrl.searchParams.set("format", "json");
  apiUrl.searchParams.set("origin", "*");

  const response = await fetchRetry(apiUrl.href);

  if (!response.ok) {
    throw new Error(
      `Wikisource returned HTTP ${response.status}`
    );
  }

  const data = await response.json();

  return (data.query?.search || []).map((item) => {
    const title = item.title || "";

    const pageUrl =
      `https://en.wikisource.org/wiki/${encodeURIComponent(
        title.replace(/ /g, "_")
      )}`;

    return {
      sourceName: "wikisource",
      sourceId: title,
      title: title.replace(/\/.*/, "").replace(/_/g, " "),
      authors: [],
      language: "en",
      category: "other",
      description: "",
      sourceUrl: pageUrl,
      externalReadUrl: "",
      fullTextUrl: "",
      coverUrl: "",
      metadataOnly: true,
      rejectionReason:
        "Wikisource search result is not verified as a complete 50-page book",
    };
  });
}


async function discoverWikibooks(query) {
  if (!query) return [];

  const apiUrl = new URL(
    "https://en.wikibooks.org/w/api.php"
  );

  apiUrl.searchParams.set("action", "query");
  apiUrl.searchParams.set("list", "search");
  apiUrl.searchParams.set("srsearch", query);
  apiUrl.searchParams.set("srnamespace", "0");
  apiUrl.searchParams.set(
    "srlimit",
    String(MAX_CANDIDATES_PER_SOURCE)
  );
  apiUrl.searchParams.set("format", "json");
  apiUrl.searchParams.set("origin", "*");

  const response = await fetchRetry(apiUrl.href);

  if (!response.ok) {
    throw new Error(
      `Wikibooks returned HTTP ${response.status}`
    );
  }

  const data = await response.json();

  return (data.query?.search || []).map((item) => {
    const title = item.title || "";

    const normalizedTitle = title.toLowerCase();

    const isPrintVersion =
      normalizedTitle.includes("print version") ||
      normalizedTitle.includes("latex") ||
      normalizedTitle.includes("pdf version");

    const pageUrl =
      `https://en.wikibooks.org/wiki/${encodeURIComponent(
        title.replace(/ /g, "_")
      )}`;

    return {
      sourceName: "wikibooks",
      sourceId: title,
      title: title.replace(/_/g, " "),
      authors: [],
      language: "en",
      category: "other",
      description: "",
      sourceUrl: pageUrl,
      externalReadUrl: "",
      fullTextUrl: "",
      coverUrl: "",
      metadataOnly: true,
      rejectionReason: isPrintVersion
        ? "Print/LaTeX versions are not eligible"
        : "Wikibooks search result is not verified as a complete 50-page book",
    };
  }).filter((item) =>
    !item.title.toLowerCase().includes("print version") &&
    !item.title.toLowerCase().includes("latex")
  );
}


async function discoverOpenLibrary(query) {
  if (!query) return [];

  const url = new URL(
    "https://openlibrary.org/search.json"
  );

  url.searchParams.set("q", query);
  url.searchParams.set(
    "limit",
    String(MAX_CANDIDATES_PER_SOURCE)
  );

  url.searchParams.set(
    "fields",
    "key,title,author_name,language,first_publish_year,number_of_pages_median,subject"
  );

  const response = await fetchRetry(url.href);

  if (!response.ok) {
    throw new Error(
      `Open Library search returned HTTP ${response.status}`
    );
  }

  const data = await response.json();
  const docs = Array.isArray(data?.docs)
    ? data.docs
    : [];

  return docs
    .filter((item) => item && item.key && item.title)
    .map((item) => {
      const workKey = String(item.key);

      const title = cleanText(
        item.title || "",
        300
      );

      const authors = normalizeAuthors(
        item.author_name || []
      );

      const language = Array.isArray(item.language)
        ? item.language[0] || "unknown"
        : item.language || "unknown";

      const subjects = Array.isArray(item.subject)
        ? item.subject.slice(0, 10)
        : [];

      return {
        sourceName: "open_library",
        sourceId: workKey,

        title,
        authors,

        language: cleanText(
          language,
          20
        ),

        description: "",
        category: cleanText(
          subjects[0] || "other",
          100
        ),

        sourceUrl:
          `https://openlibrary.org${workKey}`,

        externalReadUrl: "",
        fullTextUrl: "",
        coverUrl: "",

        // This is catalog metadata, not verified page evidence.
        reportedPageCount:
          Number.isInteger(item.number_of_pages_median)
            ? item.number_of_pages_median
            : null,

        pageCount: null,
        pageCountEvidence: null,
        coverEvidence: null,
        sourceCompletenessEvidence: null,

        metadataOnly: true,
        rejectionReason:
          "Open Library search metadata does not verify a complete, unrestricted readable book or cover display rights.",
      };
    });
}






async function discoverGoogleBooks(query) {
  if (!query) return [];

  const url = new URL(
    "https://www.googleapis.com/books/v1/volumes"
  );

  url.searchParams.set("q", query);
  url.searchParams.set(
    "maxResults",
    String(Math.min(MAX_CANDIDATES_PER_SOURCE, 40))
  );

  url.searchParams.set("printType", "books");

  const response = await fetchRetry(url.href);

  if (!response.ok) {
    throw new Error(
      `Google Books search returned HTTP ${response.status}`
    );
  }

  const data = await response.json();

  const items = Array.isArray(data?.items)
    ? data.items
    : [];

  return items
    .filter((item) => item?.id && item?.volumeInfo?.title)
    .map((item) => {
      const info = item.volumeInfo || {};
      const access = item.accessInfo || {};

      const title = cleanText(
        info.title || "",
        300
      );

      const authors = normalizeAuthors(
        info.authors || []
      );

      const language = cleanText(
        info.language || "unknown",
        20
      );

      const categories = Array.isArray(info.categories)
        ? info.categories
        : [];

      const viewability = String(
        access.viewability || ""
      ).toUpperCase();

      const webReaderLink = cleanUrl(
        access.webReaderLink || ""
      );

      const allPagesReported =
        viewability === "ALL_PAGES" &&
        Boolean(webReaderLink);

      return {
        sourceName: "google_books",
        sourceId: String(item.id),

        title,
        authors,
        language,

        description: cleanText(
          info.description || "",
          3000
        ),

        category: cleanText(
          categories[0] || "other",
          100
        ),

        sourceUrl:
          `https://books.google.com/books?id=${encodeURIComponent(item.id)}`,

        externalReadUrl: allPagesReported
          ? webReaderLink
          : "",

        fullTextUrl: "",
        coverUrl: "",

        // Google Books API pageCount is reported metadata only.
        reportedPageCount:
          Number.isInteger(info.pageCount)
            ? info.pageCount
            : null,

        pageCount: null,
        pageCountEvidence: null,
        coverEvidence: null,
        sourceCompletenessEvidence: null,

        metadataOnly: true,

        rejectionReason: allPagesReported
          ? "Google Books reports ALL_PAGES viewability, but unrestricted access, independently verified page count and cover display rights still require verification."
          : "Google Books metadata does not establish complete public reading access.",
      };
    });
}


const DISCOVERERS = {
  wikisource: discoverWikisource,
  wikibooks: discoverWikibooks,
  gutenberg: discoverGutenberg,
  internet_archive: discoverInternetArchive,
  open_library: discoverOpenLibrary,
  google_books: discoverGoogleBooks,
};

/**
 * Interleave source results so the first source cannot consume
 * the entire processing limit.
 */

function interleaveBySource(candidates = []) {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return [];
  }

  const sourceGroups = new Map();

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== "object") {
      continue;
    }

    const sourceName = String(
      candidate.sourceName || "unknown"
    );

    if (!sourceGroups.has(sourceName)) {
      sourceGroups.set(sourceName, []);
    }

    sourceGroups.get(sourceName).push(candidate);
  }

  const sourceNames = [...sourceGroups.keys()];
  const result = [];

  let hasRemaining = true;

  while (hasRemaining) {
    hasRemaining = false;

    for (const sourceName of sourceNames) {
      const group = sourceGroups.get(sourceName);

      if (group && group.length > 0) {
        result.push(group.shift());
        hasRemaining = true;
      }
    }
  }

  return result;
}


async function discoverCandidates(options = {}) {
  const query = cleanText(
    options.query || options.search || "",
    200
  );

  if (!query) {
    return [];
  }

  const selectedSources = Array.isArray(options.sources)
    ? options.sources.filter((source) =>
        SOURCES.includes(source)
      )
    : SOURCES;

  const results = [];

  for (const source of selectedSources) {
    try {
      const discoverer = DISCOVERERS[source];

      if (typeof discoverer !== "function") {
        results.push({
          sourceName: source,
          discoveryError: "Source discoverer is unavailable",
        });
        continue;
      }

      const items = await discoverer(query);

      for (const item of (items || []).slice(
        0,
        MAX_CANDIDATES_PER_SOURCE
      )) {
        if (!item || item.discoveryError || !item.title) {
          results.push({
            sourceName: source,
            discoveryError:
              item?.discoveryError ||
              "Invalid or incomplete source result",
          });
          continue;
        }

        const pageCount = Number(item.pageCount);

        const hasPageEvidence =
          Number.isInteger(pageCount) &&
          pageCount >= 50 &&
          item.pageCountEvidence?.verified === true &&
          Number(item.pageCountEvidence.pageCount) === pageCount &&
          Boolean(item.pageCountEvidence.evidenceUrl) &&
          Boolean(item.pageCountEvidence.checkedAt);

        const hasCoverEvidence =
          Boolean(item.coverUrl) &&
          item.coverEvidence?.verified === true &&
          item.coverEvidence?.displayAllowed === true &&
          Boolean(item.coverEvidence.evidenceUrl) &&
          Boolean(item.coverEvidence.checkedAt);

        const hasCompleteBookEvidence =
          item.sourceCompletenessEvidence?.verified === true &&
          item.sourceCompletenessEvidence?.completeBookAvailable === true &&
          item.sourceCompletenessEvidence?.publiclyAccessible === true &&
          Boolean(item.sourceCompletenessEvidence.evidenceUrl) &&
          Boolean(item.sourceCompletenessEvidence.checkedAt);

        const hasUnrestrictedAccess =
          item.sourceCompletenessEvidence?.requiresLogin !== true &&
          item.sourceCompletenessEvidence?.requiresPermission !== true &&
          item.sourceCompletenessEvidence?.requiresPayment !== true &&
          item.sourceCompletenessEvidence?.requiresBorrowing !== true &&
          item.sourceCompletenessEvidence?.requiresCheckout !== true;

        const eligibleForVerification =
          hasPageEvidence &&
          hasCoverEvidence &&
          hasCompleteBookEvidence &&
          hasUnrestrictedAccess;

        results.push({
          ...item,

          // Discovery is retained for every source.
          // Missing proof means the candidate cannot be published.
          metadataOnly: !eligibleForVerification,

          publicationEvidenceStatus: eligibleForVerification
            ? "evidence_available_for_validation"
            : "insufficient_publication_evidence",
        });
      }
    } catch (error) {
      results.push({
        sourceName: source,
        discoveryError: cleanText(
          error?.message || "Source unavailable",
          250
        ),
      });
    }

    await sleep(REQUEST_DELAY_MS);
  }

  return interleaveBySource(results);
}


function findExistingRecord(records, candidate) {
  if (!Array.isArray(records) || !candidate) {
    return undefined;
  }

  return records.find((record) => {
    const sameSource =
      String(record.sourceId || "").toLowerCase() ===
        String(candidate.sourceId || "").toLowerCase() &&
      String(record.sourceName || "").toLowerCase() ===
        String(candidate.sourceName || "").toLowerCase();

    if (sameSource) {
      return true;
    }

    const normalizeTitle = (value) =>
      cleanText(value || "", 300)
        .toLowerCase()
        .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
        .trim();

    const sameTitle =
      normalizeTitle(record.title) ===
      normalizeTitle(candidate.title);

    const sameLanguage =
      String(record.language || "").toLowerCase() ===
      String(candidate.language || "").toLowerCase();

    return sameTitle && sameLanguage;
  });
}




function preserveExistingValidRecord(existing, incoming) {
  if (!existing) {
    return incoming;
  }

  const merged = {
    ...existing,
    ...incoming,

    sourceRefs: [
      ...new Set([
        ...(existing.sourceRefs || []),
        ...(incoming.sourceRefs || []),
      ]),
    ],
  };

  // Never reuse stale external verification evidence.
  merged.externalReadEvidence =
    incoming.externalReadEvidence || null;

  merged.pageCountEvidence =
    incoming.pageCountEvidence || null;

  merged.coverEvidence =
    incoming.coverEvidence || null;

  merged.sourceCompletenessEvidence =
    incoming.sourceCompletenessEvidence || null;

  // Preserve internal content only when the incoming record
  // is explicitly an internal-reader record.
  if (incoming.accessMode !== ACCESS_MODES.INTERNAL) {
    merged.readerContent = null;
    merged.contentCompleteness =
      "external_full_text_verified";
  }

  if (incoming.accessMode === ACCESS_MODES.INTERNAL) {
    if (existing.rightsProof) {
      merged.rightsProof = existing.rightsProof;
    }

    if (existing.coverRightsProof) {
      merged.coverRightsProof = existing.coverRightsProof;
    }
  }

  return merged;
}



async function prepareExternalRecord(candidate) {
  if (!candidate || candidate.discoveryError) {
    return {
      record: null,
      reason:
        candidate?.discoveryError ||
        "Invalid discovery result",
    };
  }

  if (!candidate.title) {
    return {
      record: null,
      reason: "Book title is missing",
    };
  }

  if (candidate.metadataOnly === true) {
    return {
      record: null,
      reason: "Metadata only; full book is unavailable",
    };
  }

  if (!candidate.externalReadUrl) {
    return {
      record: null,
      reason: "Public reading URL is missing",
    };
  }

  if (!candidate.fullTextUrl) {
    return {
      record: null,
      reason: "Full text URL is missing",
    };
  }

  // Verify unrestricted public access and complete book text.
  let verification;

  try {
   verification = await verifyPublicTextPage(
  candidate.externalReadUrl,
  candidate.fullTextUrl,
  candidate
);
  } catch (error) {
    return {
      record: null,
      reason: cleanText(
        error?.message || "Public reading verification failed",
        250
      ),
    };
  }

  if (!verification?.evidence) {
    return {
      record: null,
      reason:
        verification?.reason ||
        "Public reading verification failed",
    };
  }

  const evidence = verification.evidence;

  if (
    evidence.verified !== true ||
    evidence.publiclyAccessible !== true ||
    evidence.completeBookAvailable !== true
  ) {
    return {
      record: null,
      reason: "Complete public book access is not verified",
    };
  }

  if (
    evidence.requiresLogin === true ||
    evidence.requiresPermission === true ||
    evidence.requiresPayment === true ||
    evidence.requiresBorrowing === true ||
    evidence.requiresCheckout === true
  ) {
    return {
      record: null,
      reason: "Book requires login, permission, payment or borrowing",
    };
  }

  // Require a verified minimum of 50 pages.
  const pageCount = Number(candidate.pageCount);
  const pageEvidence = candidate.pageCountEvidence;

  if (
    !Number.isInteger(pageCount) ||
    pageCount < 50 ||
    pageEvidence?.verified !== true ||
    Number(pageEvidence.pageCount) !== pageCount ||
    !pageEvidence.evidenceUrl ||
    !pageEvidence.checkedAt
  ) {
    return {
      record: null,
      reason: "Verified minimum 50-page count is missing",
    };
  }

  // Require an actual cover and evidence that it may be displayed.
  const coverUrl = cleanUrl(candidate.coverUrl || "");
  const coverEvidence = candidate.coverEvidence;

  if (
    !coverUrl ||
    !coverEvidence ||
    coverEvidence.verified !== true ||
    coverEvidence.displayAllowed !== true ||
    !coverEvidence.evidenceUrl ||
    !coverEvidence.checkedAt
  ) {
    return {
      record: null,
      reason: "Verified displayable book cover is missing",
    };
  }

  const authors = normalizeAuthors(candidate.authors);

  const sourceName = cleanText(candidate.sourceName || "", 50);
  const sourceId = cleanText(candidate.sourceId || "", 200);

  if (!sourceName || !sourceId) {
    return {
      record: null,
      reason: "Book source identification is missing",
    };
  }

  const externalReadUrl = cleanUrl(
    candidate.externalReadUrl
  );

  const sourceUrl = cleanUrl(candidate.sourceUrl || "");

  if (!externalReadUrl) {
    return {
      record: null,
      reason: "Invalid external reading URL",
    };
  }

  const record = {
    id: `${sourceName}-${sourceId}`
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .slice(0, 150),

    slug: `${sourceName}-${sourceId}`
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .slice(0, 180),

    title: cleanText(candidate.title, 300),

    author: cleanText(
      authors.join(", "),
      500
    ),

    authors,

    language: cleanText(
      candidate.language || "unknown",
      20
    ),

    category: candidate.category || "other",
    categoryId: candidate.category || "other",

    description: cleanText(
      candidate.description || "",
      3000
    ),

    coverUrl,
    pageCount,
    pageCountEvidence,
    coverEvidence,

    coverEvidence,

    pageCount,
    pageCountEvidence: pageEvidence,

    sourceName,
    sourceId,
    sourceUrl,

    accessMode: ACCESS_MODES.EXTERNAL_LINK,

    externalReadUrl,
    externalReadEvidence: evidence,

    rightsStatus: "unknown",

    enabled: true,
    status: "published",
    publicationStatus: "published",

    candidateOnly: false,
    reviewRequired: false,

    showOnHomepage: false,

    downloadEnabled: false,
    downloadAllowed: false,
    downloads: {},

    readerContent: null,
    contentCompleteness: "external_full_text_verified",

    publishedAt: new Date().toISOString(),
  };

  const validation = validateLibraryBook(record);

  if (
    !validation.valid ||
    !canPublishLibraryBook(record)
  ) {
    return {
      record: null,
      reason: "Library eligibility validation failed",
    };
  }

  return {
    record,
    reason: "",
  };
}



function makePreviewItem(candidate) {
  return {
    title: cleanText(
      candidate?.title || "Unknown title",
      300
    ),

    author: cleanText(
      normalizeAuthors(candidate?.authors).join(", "),
      300
    ),

    language: cleanText(
      candidate?.language || "unknown",
      30
    ),

    source: cleanText(
      candidate?.sourceName || "unknown",
      50
    ),

    sourceUrl: cleanUrl(
      candidate?.sourceUrl || ""
    ),

    status: "rejected",

    reason: cleanText(
      candidate?.rejectionReason || "",
      300
    ),
  };
}


export async function runAutoPublisher(options = {}) {
  const startedAt = Date.now();

  const query = cleanText(
    options.query || options.search || "",
    200
  );

  if (!query) {
    throw new Error("A search query is required.");
  }

  const currentRecords =
    await getAllStoredLibraryBooks();

  const candidates =
    await discoverCandidates(options);

  const accepted = [];
  const preview = [];

  let rejected = 0;
  let skippedExisting = 0;
  let updatedExisting = 0;

  const processedCandidates = candidates.slice(
    0,
    MAX_BOOKS_PER_RUN
  );

  for (const candidate of processedCandidates) {
    const item = makePreviewItem(candidate);

    if (
      !candidate ||
      candidate.discoveryError ||
      !candidate.title
    ) {
      item.status = "rejected";
      item.reason =
        candidate?.discoveryError ||
        "Book title is missing";

      rejected += 1;
      preview.push(item);
      continue;
    }

    if (candidate.metadataOnly === true) {
      item.status = "rejected";
      item.reason =
        candidate.rejectionReason ||
        "Metadata only; complete book eligibility is not verified";

      rejected += 1;
      preview.push(item);
      continue;
    }

    const existing = findExistingRecord(
      currentRecords,
      candidate
    );

    let prepared;

    try {
      prepared = await prepareExternalRecord(candidate);
    } catch (error) {
      prepared = {
        record: null,
        reason: cleanText(
          error?.message ||
            "Book verification failed",
          250
        ),
      };
    }

    await sleep(REQUEST_DELAY_MS);

    if (!prepared?.record) {
      item.status = "rejected";
      item.reason =
        prepared?.reason ||
        "Book did not pass eligibility checks";

      rejected += 1;
      preview.push(item);
      continue;
    }

    const finalRecord = preserveExistingValidRecord(
      existing,
      prepared.record
    );

    const validation =
      validateLibraryBook(finalRecord);

    if (
      !validation.valid ||
      !canPublishLibraryBook(finalRecord)
    ) {
      item.status = "rejected";
      item.reason =
        "Final publication validation failed";

      rejected += 1;
      preview.push(item);
      continue;
    }

    if (
      existing &&
      canPublishLibraryBook(existing)
    ) {
      skippedExisting += 1;

      item.status = "already_published";
      item.reason =
        "A valid published copy already exists";

      preview.push(item);
      continue;
    }

    if (existing) {
      updatedExisting += 1;
    }

    accepted.push(finalRecord);

    item.status = existing
      ? "updated"
      : "published";

    item.reason =
      "Passed final publication eligibility checks";

    preview.push(item);
  }

  if (accepted.length > 0) {
    await upsertLibraryBooks(accepted);
  }

  return {
    query,

    discovered: candidates.length,
    processed: processedCandidates.length,

    collected: accepted.length,
    published: accepted.filter(
      (book) => !currentRecords.some(
        (existing) => existing.id === book.id
      )
    ).length,

    updatedExisting,
    rejected,
    skippedExisting,

    preview,

    durationMs: Date.now() - startedAt,
  };
}
