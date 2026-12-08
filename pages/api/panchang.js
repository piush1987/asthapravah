
import {
  getPanchang,
  getEnglishDate,
  normalizePanchangLocation,
} from "../../lib/panchang.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);

    return res.status(405).json({
      error: "केवल GET अनुरोध स्वीकार किया जाता है।",
    });
  }

  const date = req.query.date;

  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return res.status(400).json({
      error: "अमान्य तारीख। YYYY-MM-DD प्रारूप का उपयोग करें।",
    });
  }

  try {
    let locationInput;

    if (req.query.location !== undefined) {
      if (typeof req.query.location !== "string") {
        return res.status(400).json({
          error: "स्थान का विवरण अमान्य है।",
        });
      }

      try {
        locationInput = JSON.parse(req.query.location);
      } catch {
        return res.status(400).json({
          error: "स्थान का JSON विवरण पढ़ा नहीं जा सका।",
        });
      }
    }

    const location = normalizePanchangLocation(locationInput);

    const [panchang, englishDate] = await Promise.all([
      getPanchang(date, location),
      Promise.resolve(getEnglishDate(date)),
    ]);

    return res.status(200).json({
      ...panchang,
      englishDate,
    });
  } catch (error) {
    console.error("Panchang API calculation failed:", error);

    const message =
      error?.message || "पंचांग की गणना नहीं हो सकी।";

    const isDateError =
      message.includes("Invalid date") ||
      message.includes("Invalid Indian calendar date");

    const isLocationError =
      message.includes("स्थान") ||
      message.includes("निर्देशांक");

    return res.status(
      isDateError || isLocationError ? 400 : 500
    ).json({
      error: message,
    });
  }
}
