
import {
  normalizePanchangLocation,
} from "../../lib/panchang.js";

import {
  getUnifiedPanchangEventService,
} from "../../lib/astronomy/createCommonAstronomy.js";

const DEFAULT_TIMEZONE = "Asia/Kolkata";
const VALID_MONTH_SYSTEMS = new Set([
  "purnimanta",
  "amanta",
]);

function getQueryString(value, fieldName) {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new TypeError(
      `${fieldName} का मान अमान्य है।`
    );
  }

  return value;
}

function getCurrentMonth() {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}`;
}

function isValidMonth(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  ) {
    return false;
  }

  const [year, month] = value.split("-").map(Number);

  return (
    year >= 1900 &&
    year <= 2200 &&
    month >= 1 &&
    month <= 12
  );
}

function isValidDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day)
  );

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function parseLocation(value) {
  if (value === undefined) {
    return normalizePanchangLocation();
  }

  if (typeof value !== "string") {
    throw new TypeError(
      "स्थान का विवरण अमान्य है।"
    );
  }

  let parsed;

  try {
    parsed = JSON.parse(value);
  } catch {
    throw new TypeError(
      "स्थान का JSON विवरण पढ़ा नहीं जा सका।"
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new TypeError(
      "स्थान का विवरण एक वैध object होना चाहिए।"
    );
  }

  return normalizePanchangLocation(parsed);
}

function getMonthSystem(value) {
  const monthSystem =
    value === undefined
      ? "purnimanta"
      : value;

  if (
    typeof monthSystem !== "string" ||
    !VALID_MONTH_SYSTEMS.has(monthSystem)
  ) {
    throw new TypeError(
      "अमान्य monthSystem। केवल purnimanta या amanta स्वीकार्य है।"
    );
  }

  return monthSystem;
}

function getTimezone(location) {
  const timezone =
    location?.timezone ||
    location?.timeZone ||
    DEFAULT_TIMEZONE;

  if (typeof timezone !== "string" || !timezone.trim()) {
    throw new TypeError(
      "स्थान का timezone अमान्य है।"
    );
  }

  // Validate the IANA timezone identifier.
  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    });
  } catch {
    throw new TypeError(
      `अमान्य timezone: ${timezone}`
    );
  }

  return timezone;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);

    return res.status(405).json({
      success: false,
      error: "केवल GET अनुरोध स्वीकार किया जाता है।",
    });
  }

  let month;
  let selectedDate;
  let location;
  let timezone;
  let monthSystem;

  try {
    month =
      getQueryString(req.query.month, "month") ??
      getCurrentMonth();

    selectedDate = getQueryString(
      req.query.selectedDate,
      "selectedDate"
    );

    monthSystem = getMonthSystem(
      req.query.monthSystem
    );

    location = parseLocation(
      req.query.location
    );

    timezone = getTimezone(location);
  } catch (error) {
    return res.status(400).json({
      success: false,
      error:
        error?.message ||
        "अनुरोध के parameters अमान्य हैं।",
    });
  }

  if (!isValidMonth(month)) {
    return res.status(400).json({
      success: false,
      error: "अमान्य महीना। YYYY-MM प्रारूप का उपयोग करें।",
    });
  }

  if (
    selectedDate !== undefined &&
    (
      !isValidDate(selectedDate) ||
      selectedDate.slice(0, 7) !== month
    )
  ) {
    return res.status(400).json({
      success: false,
      error: "चयनित तारीख दिए गए महीने के अंदर होनी चाहिए।",
    });
  }

  try {
    const [year, monthNumber] = month
      .split("-")
      .map(Number);

    const eventService =
      getUnifiedPanchangEventService();

    const result = await eventService.getCalendarMonth({
      year,
      month: monthNumber,
      selectedDate: selectedDate ?? null,
      forceRefresh: req.query.refresh === "true",
      location,
      timezone,
      monthSystem,
    });

    return res.status(200).json({
      ...result,

      success: true,

      month,
      year,
      monthNumber,
      monthSystem,

      daysInMonth: result.totalDays,

      selectedDate: result.selectedDate,

      timeZone: result.timezone,
      timezone: result.timezone,

      location: result.location,
    });
  } catch (error) {
    console.error(
      "Unified Hindu Calendar API failed:",
      error
    );

    return res.status(500).json({
      success: false,
      error:
        error?.message ||
        "हिंदू कैलेंडर डेटा प्राप्त नहीं हो सका।",
    });
  }
}
