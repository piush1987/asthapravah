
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

    const view = String(req.query.view || "catalogue").toLowerCase();

    if (view === "homepage") {
      const homepageBooks = preparePublicHomepageBooks(storedBooks);

      return res.status(200).json({
        success: true,
        view: "homepage",
        total: homepageBooks.length,
        books: homepageBooks,
      });
    }

    const books = preparePublicCatalogue(storedBooks);

    return res.status(200).json({
      success: true,
      view: "catalogue",
      total: books.length,
      books,
    });
  } catch (error) {
    console.error("[Library API]", error);

    return res.status(500).json({
      success: false,
      error: "Unable to load library books.",
    });
  }
}
