
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { put, list } from "@vercel/blob";

const STORE_VERSION = 1;
const BLOB_PATH = "library/catalogue.json";
const STORE_CACHE_TTL_MS = 30 * 1000;

const LOCAL_STORE_PATH = path.join(
  process.cwd(),
  "data",
  "library",
  "libraryStore.json"
);

let storeCache = null;
let storeCacheExpiresAt = 0;
let mutationQueue = Promise.resolve();

const runMutation = (operation) => {
  const result = mutationQueue.then(operation);
  mutationQueue = result.catch(() => {});
  return result;
};

const cloneStore = (store) => JSON.parse(JSON.stringify(store));

const hasBlobToken = () =>
  Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const isProduction = () =>
  process.env.NODE_ENV === "production";

const assertStorageConfigured = () => {
  if (isProduction() && !hasBlobToken()) {
    throw new Error(
      "Library storage is not configured. Add BLOB_READ_WRITE_TOKEN to Vercel Environment Variables."
    );
  }
};

const createEmptyStore = () => ({
  version: STORE_VERSION,
  updatedAt: new Date().toISOString(),
  books: [],
});

const normalizeStore = (data) => ({
  version: STORE_VERSION,
  updatedAt: data?.updatedAt || new Date().toISOString(),
  books: Array.isArray(data?.books) ? data.books : [],
});

const normalizeText = (value = "") =>
  String(value).trim().toLowerCase().replace(/\s+/g, " ");

const getAuthors = (book) => {
  if (Array.isArray(book?.authors)) {
    return book.authors.filter(Boolean);
  }

  return book?.author ? [book.author] : [];
};

const getSourceReferences = (book) => {
  const references = [
    ...(Array.isArray(book?.sourceRefs) ? book.sourceRefs : []),
    ...(Array.isArray(book?.sourceReferences)
      ? book.sourceReferences
      : []),
  ];

  if (book?.source && (book?.externalId || book?.sourceId)) {
    references.push({
      source: book.source,
      externalId: book.externalId || book.sourceId,
    });
  }

  return references.filter(
    (reference) => reference && typeof reference === "object"
  );
};

const getIdentityKeys = (book) => {
  const keys = [];

  const isbnValues = [
    book?.isbn,
    book?.isbn10,
    book?.isbn13,
    ...(Array.isArray(book?.isbns) ? book.isbns : []),
  ];

  for (const value of isbnValues) {
    const isbn = String(value || "")
      .replace(/[^0-9Xx]/g, "")
      .toUpperCase();

    if (isbn.length === 10 || isbn.length === 13) {
      keys.push(`isbn:${isbn}`);
    }
  }

  for (const reference of getSourceReferences(book)) {
    const source = normalizeText(reference.source);
    const externalId = normalizeText(
      reference.externalId || reference.id
    );

    if (source && externalId) {
      keys.push(`source:${source}:${externalId}`);
    }
  }

  if (book?.id) {
    keys.push(`id:${normalizeText(book.id)}`);
  }

  const title = normalizeText(book?.title);
  const language = normalizeText(book?.language);
  const author = normalizeText(getAuthors(book)[0]);

  if (title && language) {
    keys.push(`title:${language}:${title}:${author}`);
  }

  return [...new Set(keys)];
};

const mergeUniqueArrays = (...arrays) => {
  const result = [];
  const seen = new Set();

  for (const array of arrays) {
    if (!Array.isArray(array)) continue;

    for (const item of array) {
      const key = typeof item === "object" && item !== null
        ? JSON.stringify(item)
        : String(item);

      if (!seen.has(key)) {
        seen.add(key);
        result.push(item);
      }
    }
  }

  return result;
};

const mergeObject = (existing, incoming) => ({
  ...(incoming && typeof incoming === "object" && !Array.isArray(incoming)
    ? incoming
    : {}),
  ...(existing && typeof existing === "object" && !Array.isArray(existing)
    ? existing
    : {}),
});

const extractText = (html = "") =>
  String(html)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();

const hasValidReaderContent = (content) => {
  const chapters = content?.chapters;

  if (
    content?.schema !== "chapters-v1" ||
    !Array.isArray(chapters) ||
    chapters.length === 0
  ) {
    return false;
  }

  const ids = new Set();

  return chapters.every((chapter) => {
    if (
      !chapter ||
      typeof chapter.id !== "string" ||
      !chapter.id.trim() ||
      typeof chapter.title !== "string" ||
      !chapter.title.trim() ||
      typeof chapter.contentHtml !== "string" ||
      !extractText(chapter.contentHtml) ||
      ids.has(chapter.id)
    ) {
      return false;
    }

    ids.add(chapter.id);
    return true;
  });
};

const hasAdminRightsDecision = (book) =>
  Boolean(
    book?.rightsReviewed === true ||
    book?.rightsDecisionAt ||
    book?.rightsProof?.reviewedAt ||
    book?.rightsStatus === "restricted"
  );

const hasAdminPublicationDecision = (book) =>
  Boolean(
    book?.publicationReviewed === true ||
    book?.publicationDecisionAt ||
    ["published", "unpublished", "rejected", "draft"].includes(
      book?.publicationStatus
    ) ||
    ["published", "unpublished", "rejected", "draft"].includes(
      book?.status
    )
  );

const isDiscoveryRecord = (book) =>
  book?.reviewRequired === true ||
  book?.classificationReviewRequired === true ||
  ["unverified", "unknown"].includes(book?.rightsStatus);

const preserveFields = (target, source, fields) => {
  for (const field of fields) {
    if (source[field] !== undefined) {
      target[field] = source[field];
    }
  }
};

const mergeBook = (existing, incoming) => {
  const merged = {
    ...existing,
    ...incoming,
  };

  if (hasAdminRightsDecision(existing)) {
    preserveFields(merged, existing, [
      "rightsStatus",
      "rightsProof",
      "rightsReviewed",
      "rightsDecisionAt",
      "verifiedAt",
      "editionVerified",
      "hostingAllowed",
      "readingAllowed",
      "downloadAllowed",
      "coverRightsProof",
    ]);
  }

  if (hasAdminPublicationDecision(existing)) {
    preserveFields(merged, existing, [
      "publicationStatus",
      "publicationReviewed",
      "publicationDecisionAt",
      "status",
      "enabled",
      "showOnHomepage",
      "homepageDisplayOrder",
      "displayOrder",
      "readingEnabled",
      "downloadEnabled",
    ]);
  }

  if (
    !isDiscoveryRecord(existing) ||
    existing.classificationReviewed === true
  ) {
    preserveFields(merged, existing, [
      "categoryId",
      "categoryName",
      "contentType",
      "title",
      "titleEn",
      "description",
      "descriptionEn",
      "author",
      "authorEn",
      "authors",
      "language",
      "tags",
      "coverUrl",
      "coverImage",
      "slug",
      "classificationReviewed",
    ]);

    if (existing.classificationReviewRequired !== undefined) {
      merged.classificationReviewRequired =
        existing.classificationReviewRequired;
    }
  }

  if (hasValidReaderContent(existing.readerContent)) {
    preserveFields(merged, existing, [
      "readerContent",
      "contentCompleteness",
      "expectedChapterCount",
      "importedChapterCount",
      "totalTextLength",
      "chapterCount",
      "readerContentUpdatedAt",
    ]);
  }

  merged.sourceRefs = mergeUniqueArrays(
    existing.sourceRefs,
    existing.sourceReferences,
    incoming.sourceRefs,
    incoming.sourceReferences
  );

  merged.sourceReferences = merged.sourceRefs;
  merged.formats = mergeObject(existing.formats, incoming.formats);
  merged.availableFormats = {
    ...(incoming.availableFormats || {}),
    ...(existing.availableFormats || {}),
  };
  merged.updatedAt = new Date().toISOString();

  return merged;
};

const mergeBookCollections = (
  existingBooks = [],
  incomingBooks = []
) => {
  const result = [];
  const identityMap = new Map();

  const registerIdentities = (book, index) => {
    for (const key of getIdentityKeys(book)) {
      if (!identityMap.has(key)) identityMap.set(key, index);
    }
  };

  for (const book of [...existingBooks, ...incomingBooks]) {
    if (
      !book ||
      typeof book !== "object" ||
      Array.isArray(book) ||
      !book.title
    ) {
      continue;
    }

    const keys = getIdentityKeys(book);
    const matchingIndex = keys
      .map((key) => identityMap.get(key))
      .find((index) => index !== undefined);

    if (matchingIndex !== undefined) {
      result[matchingIndex] = mergeBook(
        result[matchingIndex],
        book
      );

      registerIdentities(result[matchingIndex], matchingIndex);
    } else {
      const index = result.length;
      result.push(book);
      registerIdentities(book, index);
    }
  }

  return result;
};

const readLocalStore = async () => {
  try {
    const content = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    return normalizeStore(JSON.parse(content));
  } catch (error) {
    if (error.code === "ENOENT") return createEmptyStore();

    throw new Error(
      `Library local storage read failed: ${error.message}`
    );
  }
};

const writeLocalStore = async (store) => {
  const directory = path.dirname(LOCAL_STORE_PATH);
  await fs.mkdir(directory, { recursive: true });

  const temporaryPath = `${LOCAL_STORE_PATH}.${randomUUID()}.tmp`;

  try {
    await fs.writeFile(
      temporaryPath,
      JSON.stringify(normalizeStore(store), null, 2),
      "utf8"
    );

    await fs.rename(temporaryPath, LOCAL_STORE_PATH);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }

  return normalizeStore(store);
};

const readBlobStore = async () => {
  const result = await list({
    prefix: BLOB_PATH,
    limit: 100,
  });

  const blob = result.blobs?.find(
    (item) => item.pathname === BLOB_PATH
  );

  if (!blob) return createEmptyStore();

  const response = await fetch(blob.url, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`Library Blob read failed: HTTP ${response.status}`);
  }

  return normalizeStore(await response.json());
};

const writeBlobStore = async (store) => {
  const normalized = normalizeStore(store);

  await put(
    BLOB_PATH,
    JSON.stringify(normalized, null, 2),
    {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    }
  );

  return normalized;
};

export async function readLibraryStore() {
  assertStorageConfigured();

  if (storeCache && Date.now() < storeCacheExpiresAt) {
    return cloneStore(storeCache);
  }

  const store = hasBlobToken()
    ? await readBlobStore()
    : await readLocalStore();

  storeCache = cloneStore(store);
  storeCacheExpiresAt = Date.now() + STORE_CACHE_TTL_MS;

  return cloneStore(storeCache);
}

export async function writeLibraryStore(store) {
  assertStorageConfigured();

  const normalized = {
    ...normalizeStore(store),
    updatedAt: new Date().toISOString(),
  };

  const savedStore = hasBlobToken()
    ? await writeBlobStore(normalized)
    : await writeLocalStore(normalized);

  storeCache = cloneStore(savedStore);
  storeCacheExpiresAt = Date.now() + STORE_CACHE_TTL_MS;

  return cloneStore(savedStore);
}

export async function getAllStoredLibraryBooks() {
  const store = await readLibraryStore();
  return store.books;
}

export async function getStoredLibraryBook(bookId) {
  if (!bookId) return null;

  const books = await getAllStoredLibraryBooks();

  return books.find(
    (book) => String(book.id) === String(bookId)
  ) || null;
}

export async function upsertLibraryBooks(incomingBooks = []) {
  if (!Array.isArray(incomingBooks)) {
    throw new TypeError("incomingBooks must be an array.");
  }

  return runMutation(async () => {
    const currentStore = await readLibraryStore();

    if (incomingBooks.length === 0) return currentStore.books;

    const mergedBooks = mergeBookCollections(
      currentStore.books,
      incomingBooks
    );

    const updatedStore = await writeLibraryStore({
      ...currentStore,
      books: mergedBooks,
    });

    return updatedStore.books;
  });
}

export async function deleteLibraryBook(bookId) {
  if (!bookId) throw new Error("A book ID is required.");

  return runMutation(async () => {
    const store = await readLibraryStore();

    const updatedBooks = store.books.filter(
      (book) => String(book.id) !== String(bookId)
    );

    if (updatedBooks.length === store.books.length) {
      return { deleted: false, books: store.books };
    }

    const updatedStore = await writeLibraryStore({
      ...store,
      books: updatedBooks,
    });

    return {
      deleted: true,
      books: updatedStore.books,
    };
  });
}

export async function replaceLibraryBooks(books = []) {
  if (!Array.isArray(books)) {
    throw new TypeError("books must be an array.");
  }

  return runMutation(async () => {
    const uniqueBooks = mergeBookCollections([], books);

    const updatedStore = await writeLibraryStore({
      version: STORE_VERSION,
      updatedAt: new Date().toISOString(),
      books: uniqueBooks,
    });

    return updatedStore.books;
  });
}
