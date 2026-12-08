
import {
  getAllStoredLibraryBooks,
} from "../../../utils/library/libraryStore";

import {
  preparePublicCatalogue,
  preparePublicHomepageBooks,
} from "../../../utils/library/libraryHelpers";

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
    const storedBooks = await getAllStoredLibraryBooks();

    const books = preparePublicCatalogue(storedBooks);
    const homepageBooks = preparePublicHomepageBooks(storedBooks);

    return res.status(200).json({
      success: true,
      total: books.length,
      readableTotal: books.length,
      homepageTotal: homepageBooks.length,
      candidateTotal: 0,
      books,
      homepageBooks,
    });
  } catch (error) {
    console.error("[Library Discover API]", error);

    return res.status(500).json({
      success: false,
      error: "Unable to load the library catalogue.",
    });
  }
}
