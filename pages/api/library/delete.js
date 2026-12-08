
import {
  getStoredLibraryBook,
  deleteLibraryBook,
} from "../../../utils/library/libraryStore";

function isAuthorized(req) {
  const secret = process.env.LIBRARY_DELETE_SECRET;
  const supplied = req.headers["x-library-delete-secret"];

  if (
    !secret ||
    typeof supplied !== "string" ||
    supplied.length !== secret.length
  ) {
    return false;
  }

  const expectedBuffer = Buffer.from(secret, "utf8");
  const suppliedBuffer = Buffer.from(supplied, "utf8");

  const { timingSafeEqual } = require("crypto");

  return timingSafeEqual(expectedBuffer, suppliedBuffer);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");

    return res.status(405).json({
      success: false,
      error: "Method not allowed.",
    });
  }

  if (!isAuthorized(req)) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized delete request.",
    });
  }

  const id =
    typeof req.body?.id === "string"
      ? req.body.id.trim()
      : "";

  const confirmTitle =
    typeof req.body?.confirmTitle === "string"
      ? req.body.confirmTitle.trim()
      : "";

  if (!id || !confirmTitle) {
    return res.status(400).json({
      success: false,
      error: "Book ID and exact title confirmation are required.",
    });
  }

  try {
    const book = await getStoredLibraryBook(id);

    if (!book) {
      return res.status(404).json({
        success: false,
        error: "Book not found.",
      });
    }

    if (book.title !== confirmTitle) {
      return res.status(409).json({
        success: false,
        error: "Book title confirmation does not match.",
      });
    }

    const result = await deleteLibraryBook(id);

    return res.status(200).json({
      success: true,
      deleted: result.deleted,
      id,
      title: book.title,
    });
  } catch (error) {
    console.error("[Library Delete API]", error);

    return res.status(500).json({
      success: false,
      error: "Library book deletion failed.",
    });
  }
}
