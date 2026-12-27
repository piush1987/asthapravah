
import { evaluateSpecialRule } from "./SpecialRuleEvaluator.js";

const DEFAULT_TIMEZONE = "Asia/Kolkata";

function requireDate(date) {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    throw new TypeError("date must use YYYY-MM-DD format.");
  }

  const parsed = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new RangeError("Invalid calendar date.");
  }

  return date;
}

function addCalendarDays(date, days = 1) {
  const parsed = new Date(`${requireDate(date)}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

function unwrapAstronomy(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  let result = value;

  for (let depth = 0; depth < 2; depth += 1) {
    if (
      result.result &&
      typeof result.result === "object" &&
      !Array.isArray(result.result)
    ) {
      result = result.result;
    } else {
      break;
    }
  }

  return result;
}

function getFoundTimestamp(value) {
  if (!value || typeof value !== "object") {
    return null;
  }

  if (value.status !== "FOUND") {
    return null;
  }

  const timestamp = value.utc;

  if (
    typeof timestamp !== "string" ||
    !Number.isFinite(Date.parse(timestamp))
  ) {
    return null;
  }

  return new Date(timestamp).toISOString();
}

function getLocalDate(timestamp, timezone) {
  if (!Number.isFinite(timestamp)) {
    return null;
  }

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(timestamp));

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value])
    );

    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    return null;
  }
}

function getTithiName(astronomy) {
  const value =
    astronomy?.tithi?.name ??
    astronomy?.tithiName ??
    null;

  return typeof value === "string"
    ? value.trim()
    : null;
}

function getTithiPaksha(astronomy) {
  const value =
    astronomy?.paksha ??
    astronomy?.tithi?.paksha ??
    astronomy?.lunarDay?.paksha ??
    null;

  const rawValue =
    typeof value === "string"
      ? value
      : value && typeof value === "object"
        ? value.name ?? value.value ?? value.displayName ?? null
        : null;

  if (typeof rawValue !== "string") {
    return null;
  }

  const normalized = rawValue
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  if (
    normalized.includes("krishna") ||
    normalized.includes("कृष्ण")
  ) {
    return "krishna";
  }

  if (
    normalized.includes("shukla") ||
    normalized.includes("शुक्ल")
  ) {
    return "shukla";
  }

  return null;
}

function getAbsoluteTithiIndex(astronomy) {
  const explicitIndex =
    astronomy?.tithiIndex ??
    astronomy?.tithi?.tithiIndex;

  if (
    Number.isInteger(explicitIndex) &&
    explicitIndex >= 1 &&
    explicitIndex <= 30
  ) {
    return explicitIndex;
  }

  // इस project में tithi.index का मान 0–29 है।
  const zeroBasedIndex = astronomy?.tithi?.index;

  if (
    Number.isInteger(zeroBasedIndex) &&
    zeroBasedIndex >= 0 &&
    zeroBasedIndex <= 29
  ) {
    return zeroBasedIndex + 1;
  }

  const number = Number(
    astronomy?.tithi?.number ??
    astronomy?.tithiNumber
  );

  const paksha = getTithiPaksha(astronomy);

  if (
    Number.isInteger(number) &&
    number >= 1 &&
    number <= 15
  ) {
    if (paksha === "shukla") {
      return number;
    }

    if (paksha === "krishna") {
      return number + 15;
    }
  }

  return null;
}

function isDwadashi(astronomy) {
  const absoluteIndex = getAbsoluteTithiIndex(astronomy);

  if (absoluteIndex !== null) {
    return absoluteIndex === 12 || absoluteIndex === 27;
  }

  const name = getTithiName(astronomy);

  return Boolean(
    name &&
    /(?:^|\\s)(?:dwadashi|द्वादशी)(?:\\s|$)/i.test(name)
  );
}

function getSelectedEngine(value, payload) {
  return (
    value?.calculation?.selectedEngine ??
    payload?.calculation?.selectedEngine ??
    value?.engine ??
    payload?.engine ??
    null
  );
}

function getPayloadDate(payload) {
  return (
    payload?.date ??
    payload?.localDate ??
    payload?.calculationDate ??
    null
  );
}

function pending(reason, details = {}) {
  return {
    status: "pending",
    reason,
    ...details,
  };
}

/**
 * Finds the first UTC instant belonging to the next local calendar date.
 *
 * This handles timezones where a local day is not exactly 24 hours.
 */
function getNextLocalMidnightUtc(date, timezone, lowerBound) {
  const nextDate = addCalendarDays(date, 1);

  let low = lowerBound;
  let high = lowerBound + 48 * 60 * 60 * 1000;

  if (
    getLocalDate(low, timezone) !== date ||
    getLocalDate(high, timezone) < nextDate
  ) {
    return null;
  }

  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    const localDate = getLocalDate(middle, timezone);

    if (localDate === nextDate || localDate > nextDate) {
      high = middle;
    } else {
      low = middle;
    }
  }

  return high;
}

/**
 * Resolves and validates Parana using the canonical Panchang result
 * for the following civil date.
 *
 * No astronomy calculation is performed here.
 * No provider results are merged.
 */
export function resolveParanaRule({
  rule,
  festivalDate,
  festivalAstronomy: festivalAstronomyResponse,
  paranaDate = null,
  paranaAstronomy: paranaAstronomyResponse,
  timezone = DEFAULT_TIMEZONE,
} = {}) {
  if (!rule || typeof rule !== "object") {
    throw new TypeError("Parana rule is required.");
  }

  if (rule.type !== "parana") {
    throw new TypeError("Rule type must be parana.");
  }

  if (rule.resolve !== "next-dwadashi-after-sunrise") {
    return {
      status: "unsupported",
      reason: "UNSUPPORTED_PARANA_RESOLUTION_METHOD",
    };
  }

  const sourceDate = requireDate(festivalDate);
  const expectedParanaDate = addCalendarDays(sourceDate, 1);

  const resolvedParanaDate = requireDate(
    paranaDate ?? expectedParanaDate
  );

  if (resolvedParanaDate !== expectedParanaDate) {
    return pending("PARANA_DATE_DOES_NOT_MATCH_NEXT_CIVIL_DATE", {
      expectedDate: expectedParanaDate,
      actualDate: resolvedParanaDate,
    });
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
  } catch {
    return {
      status: "unsupported",
      reason: "INVALID_TIMEZONE",
    };
  }

  const festivalAstronomy = unwrapAstronomy(
    festivalAstronomyResponse
  );

  const paranaAstronomy = unwrapAstronomy(
    paranaAstronomyResponse
  );

  if (!festivalAstronomy) {
  return pending("FESTIVAL_ASTRONOMY_DATA_NOT_AVAILABLE", {
    festivalDate: sourceDate,
    paranaDate: resolvedParanaDate,
  });
}

if (!paranaAstronomy) {
  return pending(
    "PARANA_REQUIRES_SEPARATE_PARANA_DATE_VALIDATION",
    {
      festivalDate: sourceDate,
      paranaDate: resolvedParanaDate,
    }
  );
}
  const actualPayloadDate = getPayloadDate(paranaAstronomy);

  if (
    actualPayloadDate &&
    actualPayloadDate !== resolvedParanaDate
  ) {
    return pending("PARANA_ASTRONOMY_DATE_MISMATCH", {
      expectedDate: resolvedParanaDate,
      actualDate: actualPayloadDate,
    });
  }

  const required = Array.isArray(rule.requires)
    ? [...new Set(rule.requires)]
    : [];

  const supportedRequirements = new Set([
    "tithiStart",
    "tithiEnd",
    "sunrise",
  ]);

  const unsupportedRequirements = required.filter(
    (key) => !supportedRequirements.has(key)
  );

  if (unsupportedRequirements.length > 0) {
    return {
      status: "unsupported",
      reason: "UNSUPPORTED_PARANA_REQUIREMENTS",
      unsupportedRequirements,
    };
  }

  const specialRuleData =
    paranaAstronomy.specialRuleData ?? {};

  const tithiStart = getFoundTimestamp(
    specialRuleData.tithiStart
  );

  const tithiEnd = getFoundTimestamp(
    specialRuleData.tithiEnd
  );

  const sunrise = getFoundTimestamp(
    paranaAstronomy.events?.sunrise
  );

  const missing = [];

  if (required.includes("tithiStart") && !tithiStart) {
    missing.push("tithiStart");
  }

  if (required.includes("tithiEnd") && !tithiEnd) {
    missing.push("tithiEnd");
  }

  if (required.includes("sunrise") && !sunrise) {
    missing.push("sunrise");
  }

  if (missing.length > 0) {
    return pending("PARANA_REQUIRED_DATA_NOT_AVAILABLE", {
      paranaDate: resolvedParanaDate,
      missing,
    });
  }

  if (!tithiStart || !tithiEnd || !sunrise) {
    return pending("PARANA_REQUIRED_DATA_NOT_AVAILABLE", {
      paranaDate: resolvedParanaDate,
      missing: [
        ...(!tithiStart ? ["tithiStart"] : []),
        ...(!tithiEnd ? ["tithiEnd"] : []),
        ...(!sunrise ? ["sunrise"] : []),
      ],
    });
  }

  if (!isDwadashi(paranaAstronomy)) {
  return pending("NEXT_DWADASHI_NOT_CONFIRMED", {
    paranaDate: resolvedParanaDate,
    tithi: getTithiName(paranaAstronomy),
    tithiIndex: paranaAstronomy?.tithiIndex,
    tithiObject: paranaAstronomy?.tithi,
    tithiNumber: paranaAstronomy?.tithi?.number ?? paranaAstronomy?.tithiNumber,
    paksha: paranaAstronomy?.paksha ?? paranaAstronomy?.tithi?.paksha,
  });
}

  const start = Date.parse(tithiStart);
  const end = Date.parse(tithiEnd);
  const sunriseTime = Date.parse(sunrise);

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(sunriseTime) ||
    start >= end
  ) {
    return pending("PARANA_TITHI_BOUNDARIES_INVALID", {
      paranaDate: resolvedParanaDate,
    });
  }

  const sunriseLocalDate = getLocalDate(
    sunriseTime,
    timezone
  );

  if (sunriseLocalDate !== resolvedParanaDate) {
    return pending("PARANA_SUNRISE_DATE_MISMATCH", {
      paranaDate: resolvedParanaDate,
      sunriseLocalDate,
    });
  }

  const dwadashiPresentAtSunrise =
    start <= sunriseTime && sunriseTime < end;

  if (!dwadashiPresentAtSunrise) {
    return pending("DWADASHI_NOT_PRESENT_AT_SUNRISE", {
      paranaDate: resolvedParanaDate,
      sunriseUtc: sunrise,
      tithiStartUtc: tithiStart,
      tithiEndUtc: tithiEnd,
    });
  }

  const localMidnight = getNextLocalMidnightUtc(
    resolvedParanaDate,
    timezone,
    sunriseTime
  );

  if (localMidnight === null) {
    return pending("PARANA_LOCAL_DAY_BOUNDARY_NOT_AVAILABLE", {
      paranaDate: resolvedParanaDate,
    });
  }

  const paranaEnd = Math.min(end, localMidnight);

  if (
    paranaEnd <= sunriseTime ||
    getLocalDate(paranaEnd - 1, timezone) !== resolvedParanaDate
  ) {
    return pending("PARANA_WINDOW_BOUNDARIES_INVALID", {
      paranaDate: resolvedParanaDate,
      sunriseUtc: sunrise,
      tithiEndUtc: tithiEnd,
    });
  }

  const paranaWindow = {
    status: "FOUND",
    basis: "next-dwadashi-after-sunrise",
    startUtc: sunrise,
    endUtc: new Date(paranaEnd).toISOString(),

    validation: {
      nextDwadashiConfirmed: true,
      sunriseOnParanaDate: true,
      ekadashiEndedBeforeParanaStart: start <= sunriseTime,
      dwadashiPresentAtSunrise,
    },
  };

  const evaluatorAstronomy = {
    ...paranaAstronomy,
    specialRuleData: {
      ...specialRuleData,
      paranaWindow,
    },
  };

  const evaluation = evaluateSpecialRule({
    rule,
    astronomy: evaluatorAstronomy,
    date: resolvedParanaDate,
    timezone,
  });

  return {
    ...evaluation,
    paranaDate: resolvedParanaDate,
    ruleId: rule.id ?? null,
    engine: getSelectedEngine(
      paranaAstronomyResponse,
      paranaAstronomy
    ),
  };
}
