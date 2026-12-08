
import {
  getAllStoredLibraryBooks,
} from "../../../utils/library/libraryStore";

import {
  preparePublicCatalogue,
} from "../../../utils/library/libraryHelpers";

function normalize(value) {
  return String(value || "")
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase();
}

function matchesBook(book, query, category, language, accessMode) {
  const searchableFields = [
    book.title,
    book.titleEn,
    book.author,
    book.description,
    book.descriptionEn,
    book.publisher,
    ...(Array.isArray(book.authors) ? book.authors : []),
  ];

  const searchableText = normalize(searchableFields.filter(Boolean).join(" "));

  return (
    (!query || searchableText.includes(query)) &&
    (!category || category === "all" || book.category === category ||
      book.categoryId === category ||
      (Array.isArray(book.categories) && book.categories.includes(category))) &&
    (!language || language === "all" || normalize(book.language) === language) &&
    (!accessMode || accessMode === "all" || book.accessMode === accessMode)
  );
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      success: false,
      error: "Method not allowed.",
    });
  }

  try {
    const query = normalize(req.query.q || req.query.search || "");
    const category = String(req.query.category || "all").trim();
    const language = normalize(req.query.language || "all");
    const accessMode = String(req.query.accessMode || "all").trim();

    const requestedPage = Number.parseInt(req.query.page, 10);
    const requestedLimit = Number.parseInt(req.query.limit, 10);

    const page = Number.isFinite(requestedPage)
      ? Math.max(1, requestedPage)
      : 1;

    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 50)
      : 24;

    const allowedModes = ["all", "internal_reader", "external_link"];

    if (!allowedModes.includes(accessMode)) {
      return res.status(400).json({
        success: false,
        error: "Invalid access mode.",
      });
    }

    const storedBooks = await getAllStoredLibraryBooks();
    const publicBooks = preparePublicCatalogue(storedBooks);

    const filteredBooks = publicBooks.filter((book) =>
      matchesBook(book, query, category, language, accessMode)
    );

    const total = filteredBooks.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;

    return res.status(200).json({
      success: true,
      query,
      filters: {
        category,
        language,
        accessMode,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasPreviousPage: page > 1,
        hasNextPage: page < totalPages,
      },
      books: filteredBooks.slice(start, start + limit),
    });
  } catch (error) {
    console.error("[Library Search API]", error);

    return res.status(500).json({
      success: false,
      error: "Unable to search library books.",
    });
  }
}
