
import { upsertLibraryBooks } from "../../../utils/library/libraryStore";
import { prepareLibraryImport } from "../../../utils/library/libraryImport";

const MAX_BODY_BYTES = 128 * 1024;

function isAuthorized(req) {
  const secret = process.env.LIBRARY_COLLECT_SECRET;
  const supplied = req.headers["x-library-collect-secret"];

  return Boolean(
    secret &&
    typeof supplied === "string" &&
    supplied.length === secret.length &&
    supplied === secret
  );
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
      error: "Unauthorized collection request.",
    });
  }

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).json({
      success: false,
      error: "A valid JSON request body is required.",
    });
  }

  let bodySize;

  try {
    bodySize = Buffer.byteLength(JSON.stringify(req.body), "utf8");
  } catch {
    bodySize = MAX_BODY_BYTES + 1;
  }

  if (bodySize > MAX_BODY_BYTES) {
    return res.status(413).json({
      success: false,
      error: "Request body is too large.",
    });
  }

  const incoming = Array.isArray(req.body.books)
    ? req.body.books
    : [req.body.book || req.body];

  if (incoming.length < 1 || incoming.length > 50) {
    return res.status(400).json({
      success: false,
      error: "Submit between 1 and 50 book candidates.",
    });
  }

  try {
    const candidates = [];
    const rejectedItems = [];

    incoming.forEach((item, index) => {
      try {
        const result = prepareLibraryImport(item, {
          source: req.body.source,
        });

        candidates.push(result.book);
      } catch (error) {
        rejectedItems.push({
          index,
          reason: error.message || "Invalid candidate.",
        });
      }
    });

    if (candidates.length > 0) {
      await upsertLibraryBooks(candidates);
    }

    return res.status(200).json({
      success: true,
      received: incoming.length,
      collected: candidates.length,
      rejected: rejectedItems.length,
      published: 0,
      candidates: candidates.map((book) => ({
        id: book.id,
        title: book.title,
        status: book.status,
        accessMode: book.accessMode,
      })),
      rejectedItems,
      message: "Candidates stored. No book was published by this endpoint.",
    });
  } catch (error) {
    console.error("[Library Collect API]", error);

    return res.status(500).json({
      success: false,
      error: "Unable to collect library candidates.",
    });
  }
}
