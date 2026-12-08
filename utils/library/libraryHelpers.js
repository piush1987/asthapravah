
const {
  ACCESS_MODES,
  canReadInternalBook,
  canReadExternalBook,
  canReadLibraryBook,
  canDownloadLibraryBook,
  getLibraryBookAccessMode,
} = require("./libraryValidation");

function getBooksArray(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.books)) return data.books;
  if (data && Array.isArray(data.data?.books)) return data.data.books;
  return [];
}

function getBookDate(book) {
  const value =
    book?.publishedAt ||
    book?.publicationDate ||
    book?.createdAt ||
    book?.updatedAt;

  const timestamp = Date.parse(value || "");

  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function getDisplayOrder(book) {
  const value = Number(
    book?.displayOrder ??
    book?.homepageDisplayOrder ??
    999999
  );

  return Number.isFinite(value) ? value : 999999;
}

function compareDisplayOrder(a, b) {
  const orderDifference = getDisplayOrder(a) - getDisplayOrder(b);

  if (orderDifference !== 0) return orderDifference;

  const dateDifference = getBookDate(b) - getBookDate(a);

  if (dateDifference !== 0) return dateDifference;

  return String(a?.title || "").localeCompare(
    String(b?.title || ""),
    "hi"
  );
}

function sortCatalogueBooks(books) {
  return [...getBooksArray(books)]
    .filter(canReadLibraryBook)
    .sort((a, b) => {
      const modeA = getLibraryBookAccessMode(a);
      const modeB = getLibraryBookAccessMode(b);

      if (modeA !== modeB) {
        if (modeA === ACCESS_MODES.INTERNAL_READER) return -1;
        if (modeB === ACCESS_MODES.INTERNAL_READER) return 1;
      }

      return compareDisplayOrder(a, b);
    });
}

function sortHomepageBooks(books) {
  return [...getBooksArray(books)].sort(compareDisplayOrder);
}

function canReadBook(book) {
  return canReadLibraryBook(book);
}

function canDownloadBook(book, format) {
  if (!format) {
    return ["pdf", "epub", "txt"].some((item) =>
      canDownloadLibraryBook(book, item)
    );
  }

  return canDownloadLibraryBook(book, format);
}

function getCatalogueBooks(books) {
  return sortCatalogueBooks(books);
}

function getHomepageBooks(books) {
  const eligible = getBooksArray(books).filter((book) => {
    return (
      book?.showOnHomepage === true &&
      canReadLibraryBook(book)
    );
  });

  const internalBooks = eligible.filter(canReadInternalBook);

  const selectedBooks = internalBooks.length > 0
    ? internalBooks
    : eligible.filter(canReadExternalBook);

  return sortHomepageBooks(selectedBooks);
}

function safeString(value, maxLength = 500) {
  if (typeof value !== "string") return "";

  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function safeIdentifier(value) {
  const id = safeString(String(value || ""), 150);

  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return "";

  return id;
}

function safeHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";

  try {
    const url = new URL(value);

    if (url.protocol !== "https:") return "";

    return url.toString();
  } catch {
    return "";
  }
}

function getSafeAuthors(book) {
  const authors = Array.isArray(book?.authors)
    ? book.authors
    : book?.author
      ? [book.author]
      : [];

  return authors
    .map((author) => safeString(String(author || ""), 150))
    .filter(Boolean)
    .slice(0, 20);
}

function getSafeCover(book) {
  return safeHttpsUrl(
    book?.coverUrl ||
    book?.coverImage ||
    book?.cover ||
    ""
  );
}

function getSafeDownloads(book) {
  if (!canReadInternalBook(book)) return {};

  const result = {};

  for (const format of ["pdf", "epub", "txt"]) {
    if (!canDownloadLibraryBook(book, format)) continue;

    const item = book.downloads?.[format];

    result[format] = {
      available: true,
      url: safeHttpsUrl(item?.url),
      format,
    };
  }

  return result;
}

function preparePublicLibraryBook(book) {
  if (!canReadLibraryBook(book)) return null;

  const accessMode = getLibraryBookAccessMode(book);

  if (!accessMode) return null;

  const internal = accessMode === ACCESS_MODES.INTERNAL_READER;
  const external = accessMode === ACCESS_MODES.EXTERNAL_LINK;

  const id = safeIdentifier(book.id);

  if (!id) return null;

  const externalReadUrl = external
    ? safeHttpsUrl(book.externalReadUrl)
    : "";

  if (external && !externalReadUrl) return null;

  const coverUrl = getSafeCover(book);

  const downloads = internal
    ? getSafeDownloads(book)
    : {};

  const availableFormats = Object.keys(downloads);

  const readerContent = internal
    ? {
        schema: "chapters-v1",
        completeness: "complete",
        chapterCount: book.readerContent.chapters.length,
      }
    : null;

  return {
    id,
    slug: safeString(book.slug || "", 180),
    title: safeString(book.title, 300),
    subtitle: safeString(book.subtitle || "", 300),
    description: safeString(book.description || "", 2000),

    author: safeString(
      book.author ||
      (Array.isArray(book.authors) ? book.authors.join(", ") : ""),
      500
    ),

    authors: getSafeAuthors(book),
    language: safeString(book.language || "", 20),
    category: safeString(book.category || "", 100),
    categories: Array.isArray(book.categories)
      ? book.categories.map((item) => safeString(item, 100)).filter(Boolean)
      : [],

    publisher: safeString(book.publisher || "", 200),
    year: safeString(String(book.year || ""), 20),
    isbn: safeString(book.isbn || "", 30),

    coverUrl,

    accessMode,

    canRead: true,
    canDownload: internal && availableFormats.length > 0,

    readUrl: internal
      ? `/library/read/${encodeURIComponent(id)}`
      : null,

    externalReadUrl: external
      ? externalReadUrl
      : null,

    downloads,

    availableFormats,

    readerContent,

    showOnHomepage:
      book.showOnHomepage === true &&
      Boolean(coverUrl),

    homepageDisplayOrder: Number.isFinite(
      Number(book.homepageDisplayOrder)
    )
      ? Number(book.homepageDisplayOrder)
      : 999999,

    displayOrder: Number.isFinite(Number(book.displayOrder))
      ? Number(book.displayOrder)
      : 999999,

    status: "published",
    publicationStatus: "published",

    publishedAt: safeString(book.publishedAt || "", 50),

    sourceName: safeString(book.sourceName || "", 100),

    sourceRefs: Array.isArray(book.sourceRefs)
      ? book.sourceRefs.slice(0, 20).map((source) => ({
          source: safeString(source?.source || "", 100),
          id: safeString(source?.id || "", 200),
        }))
      : [],
  };
}

function preparePublicCatalogue(books) {
  return getCatalogueBooks(books)
    .map(preparePublicLibraryBook)
    .filter(Boolean);
}

function preparePublicHomepageBooks(books) {
  return getHomepageBooks(books)
    .map(preparePublicLibraryBook)
    .filter(Boolean);
}

module.exports = {
  getBooksArray,
  sortCatalogueBooks,
  sortHomepageBooks,
  canReadBook,
  canDownloadBook,
  getCatalogueBooks,
  getHomepageBooks,
  preparePublicLibraryBook,
  preparePublicCatalogue,
  preparePublicHomepageBooks,
};
