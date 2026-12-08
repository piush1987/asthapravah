
import {
  getPanchang,
  getEnglishDate,
  normalizePanchangLocation,
} from "../../lib/panchang.js";

// ======================================================
// HINDU CALENDAR API
// एक अनुरोध में पूरे महीने का पंचांग डेटा
// ======================================================

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);

    return res.status(405).json({
      error: "केवल GET अनुरोध स्वीकार किया जाता है।",
    });
  }

  const month = req.query.month;

  if (
    typeof month !== "string" ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)
  ) {
    return res.status(400).json({
      error: "अमान्य महीना। YYYY-MM प्रारूप का उपयोग करें।",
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

    const [year, monthNumber] = month.split("-").map(Number);

    const daysInMonth = new Date(
      Date.UTC(year, monthNumber, 0)
    ).getUTCDate();

    const days = [];

    // ==================================================
    // MONTHLY PANCHANG CALCULATION
    // क्रमबद्ध गणना से अनावश्यक CPU भार से बचें
    // ==================================================

    for (let day = 1; day <= daysInMonth; day++) {
      const date =
        `${year}-${String(monthNumber).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

      const panchang = await getPanchang(date, location);

      days.push({
        date,
        englishDate: getEnglishDate(date),

        vikramSamvat: panchang.vikramSamvat,

        monthSystem: panchang.monthSystem,
        month: panchang.month,
        monthIndex: panchang.monthIndex,
        isAdhikMaas: panchang.isAdhikMaas,

        purnimanta: panchang.purnimanta,
        amanta: panchang.amanta,

        paksha: panchang.paksha,
        tithi: panchang.tithi,
        tithiIndex: panchang.tithiIndex,
        tithiNumber: panchang.tithiNumber,
        tithiDisplayName: panchang.tithiDisplayName,
        tithiNextTransition: panchang.tithiNextTransition,

        vara: panchang.vara,
        yoga: panchang.yoga,
        karana: panchang.karana,
        nakshatra: panchang.nakshatra,

        sunrise: panchang.sunrise,
        sunset: panchang.sunset,
        moonrise: panchang.moonrise,
        moonset: panchang.moonset,
      });
    }

    return res.status(200).json({
      success: true,
      month,
      year,
      monthNumber,
      daysInMonth,
      location: days.length ? location : null,
      timeZone: "Asia/Kolkata",
      days,
    });
  } catch (error) {
    console.error("Hindu Calendar API calculation failed:", error);

    const message =
      error?.message || "हिंदू कैलेंडर की गणना नहीं हो सकी।";

    const isDateError =
      message.includes("Invalid date") ||
      message.includes("Invalid Indian calendar date");

    const isLocationError =
      message.includes("स्थान") ||
      message.includes("निर्देशांक");

    return res.status(
      isDateError || isLocationError ? 400 : 500
    ).json({
      success: false,
      error: message,
    });
  }
}
