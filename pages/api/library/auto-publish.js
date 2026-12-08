
import { runAutoPublisher } from "../../../utils/library/autoPublisher";

function isAuthorized(req) {
  const secret = process.env.LIBRARY_AUTOPUBLISH_SECRET;
  const supplied = req.headers["x-library-autopublish-secret"];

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
      error: "Unauthorized publishing request.",
    });
  }

  try {
    const sources = Array.isArray(req.body?.sources)
      ? req.body.sources
      : undefined;

    const query =
      typeof req.body?.query === "string"
        ? req.body.query.trim().slice(0, 200)
        : "";

    if (!query) {
      return res.status(400).json({
        success: false,
        error: "A search query is required.",
      });
    }

    const result = await runAutoPublisher({
      query,
      sources,
    });

    return res.status(200).json({
      success: true,
      result,
    });
  } catch (error) {
    console.error("[Library Auto Publish API]", error);

    return res.status(500).json({
      success: false,
      error: "Automated library publishing failed.",
    });
  }
}
