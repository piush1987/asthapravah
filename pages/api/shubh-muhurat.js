import {
  getCommonAstronomy,
} from "../../lib/astronomy/createCommonAstronomy.js";

import {
  DEFAULT_PANCHANG_LOCATION,
  normalizePanchangLocation,
} from "../../lib/panchang.js";

function isValidDateString(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function localDateTimeToUtc(dateString, timeZone) {
  const [year, month, day] = dateString.split("-").map(Number);

  const targetUtcLike = Date.UTC(
    year,
    month - 1,
    day
  );

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  let guess = targetUtcLike;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = Object.fromEntries(
      formatter
        .formatToParts(new Date(guess))
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, Number(part.value)])
    );

    const representedUtcLike = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );

    const difference = representedUtcLike - targetUtcLike;

    if (difference === 0) break;

    guess -= difference;
  }

  return new Date(guess).toISOString();
}

function validateObject(value, name) {
  if (
    value !== undefined &&
    (
      value === null ||
      typeof value !== "object" ||
      Array.isArray(value)
    )
  ) {
    throw new TypeError(`${name} must be an object.`);
  }

  return value ?? {};
}

export function createShubhMuhurtaHandler({
  getService = () => getCommonAstronomy().service,
  normalizeLocation = normalizePanchangLocation,
} = {}) {
  return async function shubhMuhurtaHandler(req, res) {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");

      return res.status(405).json({
        status: "error",
        message: "Method not allowed. Use POST.",
      });
    }

    try {
      const body = req.body ?? {};

      const {
        date,
        location = DEFAULT_PANCHANG_LOCATION,
        muhurtaType = "general",
      } = body;

      if (!isValidDateString(date)) {
        return res.status(400).json({
          status: "error",
          message: "A valid date in YYYY-MM-DD format is required.",
        });
      }

      if (
        typeof muhurtaType !== "string" ||
        !muhurtaType.trim() ||
        muhurtaType.length > 80
      ) {
        return res.status(400).json({
          status: "error",
          message: "A valid muhurtaType is required.",
        });
      }

      const requestedData = validateObject(
        body.requestedData,
        "requestedData"
      );

      const requestedRules = validateObject(
        body.requestedRules,
        "requestedRules"
      );

      const rules = validateObject(
        body.rules,
        "rules"
      );

      const normalizedLocation = normalizeLocation(location);
      const timezone = normalizedLocation.timezone;

      const startUtc = localDateTimeToUtc(
        date,
        timezone
      );

      const nextDate = new Date(`${date}T12:00:00Z`);
      nextDate.setUTCDate(nextDate.getUTCDate() + 1);

      const nextDateString = [
        nextDate.getUTCFullYear(),
        String(nextDate.getUTCMonth() + 1).padStart(2, "0"),
        String(nextDate.getUTCDate()).padStart(2, "0"),
      ].join("-");

      const endUtc = localDateTimeToUtc(
        nextDateString,
        timezone
      );

      const service = getService();

      if (
        !service ||
        typeof service.calculateShubhMuhurta !== "function"
      ) {
        throw new Error(
          "Common Astronomy Shubh Muhurta service is unavailable."
        );
      }

      const calculation = await service.calculateShubhMuhurta({
        timestampUtc: startUtc,
        timezone,
        location: normalizedLocation,
        timeWindow: {
          startUtc,
          endUtc,
        },
        muhurtaType: muhurtaType.trim(),
        requestedData,
        requestedRules,
        rules,
      });

      const successful =
        calculation?.status === "success" &&
        calculation?.result &&
        calculation?.selectedEngine;

      return res.status(successful ? 200 : 422).json({
        status: calculation?.status ?? "error",
        date,
        timezone,
        location: normalizedLocation,
        muhurtaType: muhurtaType.trim(),
        timeWindow: {
          startUtc,
          endUtc,
        },
        selectedEngine: calculation?.selectedEngine ?? null,
        calculation,
      });
    } catch (error) {
      console.error(
        "[Shubh Muhurta API]",
        error
      );

      return res.status(500).json({
        status: "error",
        message:
          error?.message ??
          "Unable to calculate Shubh Muhurta.",
      });
    }
  };
}

export default createShubhMuhurtaHandler();