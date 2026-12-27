
import {
  getPanchang,
  getEnglishDate,
  normalizePanchangLocation,
} from "../../lib/panchang.js";

export function createPanchangHandler({
  getPanchangFn = getPanchang,
  getEnglishDateFn = getEnglishDate,
  normalizeLocationFn = normalizePanchangLocation,
} = {}) {
  return async function handler(req, res) {
    if (req.method !== "GET") {
      res.setHeader("Allow", ["GET"]);

      return res.status(405).json({
        error: "केवल GET अनुरोध स्वीकार किया जाता है।",
      });
    }

    const { date } = req.query;

    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      return res.status(400).json({
        error: "अमान्य तारीख। YYYY-MM-DD प्रारूप का उपयोग करें।",
      });
    }

    const parsedDate = new Date(`${date}T00:00:00.000Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date
    ) {
      return res.status(400).json({
        error: "अमान्य कैलेंडर तारीख।",
      });
    }

    const requestedMonthSystem = req.query.monthSystem;

    if (
      requestedMonthSystem !== undefined &&
      (
        typeof requestedMonthSystem !== "string" ||
        !["amanta", "purnimanta"].includes(requestedMonthSystem)
      )
    ) {
      return res.status(400).json({
        error: "अमान्य मास प्रणाली। amanta या purnimanta चुनें।",
      });
    }

    const monthSystem =
      requestedMonthSystem || "purnimanta";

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

      const location = normalizeLocationFn(locationInput);

      const [panchang, englishDate] = await Promise.all([
        getPanchangFn(date, location, { monthSystem }),
        Promise.resolve(getEnglishDateFn(date)),
      ]);

      return res.status(200).json({
        ...panchang,
        englishDate,
      });
    } catch (error) {
      console.error("[Panchang API Error]", error);

      return res.status(500).json({
        error: "पंचांग की गणना करते समय त्रुटि हुई।",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : undefined,
      });
    }
  };
}

export default createPanchangHandler();
