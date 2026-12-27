import {
  DEFAULT_LOCATION_PROFILE,
  getVratFestivalRule,
  getVratFestivalsForLocation,
  getVratFestivalCategories,
  resolveNationalCivilDate,
} from "../../data/vratFestivals.js";

import {
  evaluateSpecialRule,
} from "./specialRules/SpecialRuleEvaluator.js";

import {
  resolveParanaRule,
} from "./specialRules/ParanaRuleResolver.js";

const SPECIAL_RULE_PATTERN =
  /bhadra|pradosh|madhyahn|madhyahna|nishith|arunodaya|sunrise|sunset|solar ingress|sun ingress|sankranti|punyak[aā]l|actual date|actual observance|must be verified|requires? .*rule|purnima only|preliminary/i;

const SPECIAL_EVENT_IDS = new Set([
  "holika-dahan",
  "holi",
  "makara-sankranti",
]);

const NATIONAL_CIVIL_EVENT_TYPES = new Set([
  "national-civil",
  "national-civil-jayanti",
]);

const EMPTY_ARRAY = Object.freeze([]);

const ZODIAC_SIGNS = Object.freeze([
  Object.freeze({ english: "aries", hindi: "मेष" }),
  Object.freeze({ english: "taurus", hindi: "वृषभ" }),
  Object.freeze({ english: "gemini", hindi: "मिथुन" }),
  Object.freeze({ english: "cancer", hindi: "कर्क" }),
  Object.freeze({ english: "leo", hindi: "सिंह" }),
  Object.freeze({ english: "virgo", hindi: "कन्या" }),
  Object.freeze({ english: "libra", hindi: "तुला" }),
  Object.freeze({ english: "scorpio", hindi: "वृश्चिक" }),
  Object.freeze({ english: "sagittarius", hindi: "धनु" }),
  Object.freeze({ english: "capricorn", hindi: "मकर" }),
  Object.freeze({ english: "aquarius", hindi: "कुंभ" }),
  Object.freeze({ english: "pisces", hindi: "मीन" }),
]);

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
}

function normalizeId(value) {
  return normalizeText(value).replace(/\s+/g, "-");
}

function normalizeDate(value) {
  if (typeof value === "string") {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (match) {
      const [, year, month, day] = match;
      const parsed = new Date(
        `${year}-${month}-${day}T00:00:00.000Z`,
      );

      if (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) ===
          `${year}-${month}-${day}`
      ) {
        return `${year}-${month}-${day}`;
      }
    }
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  throw new TypeError(
    `Invalid observance date: ${String(value)}. Expected YYYY-MM-DD.`,
  );
}

/**
 * Keeps the original astronomy payload and its outer execution metadata.
 * The resolver does not calculate astronomy; it only reads the result.
 */
function unwrapAstronomyResult(astronomy) {
  if (!astronomy || typeof astronomy !== "object") {
    throw new TypeError("Astronomy result is required.");
  }

  let result = astronomy;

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

function getAstronomyStatus(astronomyResponse, astronomy) {
  const calculation =
    astronomyResponse?.calculation ??
    astronomy?.calculation ??
    null;

  return {
    engine:
      calculation?.selectedEngine ??
      astronomyResponse?.engine ??
      astronomy?.engine ??
      null,

    isFallback:
      calculation?.isFallback ??
      astronomyResponse?.isFallback ??
      astronomy?.isFallback ??
      false,

    status:
      astronomyResponse?.status ??
      astronomy?.status ??
      calculation?.status ??
      astronomy?.status ??
      null,
  };
}

function diagnosticMonthComparison() {
  const months = [
    ["chaitra", "चैत्र"],
    ["vaishakha", "वैशाख"],
    ["jyeshtha", "ज्येष्ठ"],
    ["ashadha", "आषाढ़"],
    ["shravana", "श्रावण"],
    ["bhadrapada", "भाद्रपद"],
    ["ashwin", "आश्विन"],
    ["kartika", "कार्तिक"],
    ["margashirsha", "मार्गशीर्ष"],
    ["pausha", "पौष"],
    ["magha", "माघ"],
    ["phalguna", "फाल्गुन"],
  ];

  return months.map(([catalog, panchang]) => ({
    catalog,
    panchang,
    catalogNormalized: normalizeText(catalog),
    panchangNormalized: normalizeText(panchang),
  }));
}


function getMonthName(astronomy, monthSystem = "purnimanta") {
  const monthRoot = astronomy?.month;

  const monthSystems = [
    monthRoot,
    astronomy,
    astronomy?.monthSystems,
  ];

  const hasExplicitMonthSystems = monthSystems.some(
    (source) =>
      source &&
      typeof source === "object" &&
      (
        Object.prototype.hasOwnProperty.call(source, "amanta") ||
        Object.prototype.hasOwnProperty.call(source, "purnimanta")
      ),
  );

  const selectedMonth =
    monthSystem === "amanta"
      ? monthRoot?.amanta ??
        astronomy?.amanta ??
        astronomy?.monthSystems?.amanta
      : monthRoot?.purnimanta ??
        astronomy?.purnimanta ??
        astronomy?.monthSystems?.purnimanta;

  if (
    selectedMonth !== null &&
    selectedMonth !== undefined
  ) {
    const value =
      selectedMonth?.name ??
      selectedMonth?.month ??
      selectedMonth;

    return typeof value === "string" ? value : null;
  }

  // Never substitute the other month system.
  if (hasExplicitMonthSystems) {
    return null;
  }

  // Legacy response compatibility.
  const legacyValue =
    monthRoot?.name ??
    (typeof monthRoot === "string" ? monthRoot : null) ??
    astronomy?.hinduMonth ??
    astronomy?.lunarMonth?.name;

  return typeof legacyValue === "string"
    ? legacyValue
    : null;
}



function getTithiIndex(astronomy) {
  // Canonical absolute zero-based index: 0–29.
  const directIndex =
    astronomy?.tithi?.index ??
    astronomy?.tithiIndex ??
    astronomy?.tithi?.tithiIndex;

  if (
    Number.isInteger(directIndex) &&
    directIndex >= 0 &&
    directIndex <= 29
  ) {
    return directIndex;
  }

  // Paksha-relative display number: 1–15.
  const tithiNumber = Number(
    astronomy?.tithi?.number ??
    astronomy?.tithiNumber
  );

  const paksha = normalizePaksha(getPaksha(astronomy));

  if (
    !Number.isInteger(tithiNumber) ||
    tithiNumber < 1 ||
    tithiNumber > 15
  ) {
    return null;
  }

  if (paksha === "shukla") {
    return tithiNumber - 1;
  }

  if (paksha === "krishna") {
    return tithiNumber + 14;
  }

  return null;
}

function getPaksha(astronomy) {
  const value =
    astronomy?.paksha ??
    astronomy?.tithi?.paksha ??
    astronomy?.lunarDay?.paksha;

  if (typeof value === "string") {
    return value;
  }

  if (value && typeof value === "object") {
    return (
      value.name ??
      value.value ??
      value.displayName ??
      null
    );
  }

  return null;
}

function normalizePaksha(value) {
  const normalized = normalizeText(value);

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

  return normalized;
}

function matchesPaksha(expectedPaksha, astronomy) {
  if (!expectedPaksha) {
    return true;
  }

  const calculatedPaksha = getPaksha(astronomy);

  if (!calculatedPaksha) {
    return false;
  }

  return (
    normalizePaksha(expectedPaksha) ===
    normalizePaksha(calculatedPaksha)
  );
}

function matchesMonth(
  rule,
  astronomy,
  monthSystem = "purnimanta",
) {
  if (!Array.isArray(rule.months) || rule.months.length === 0) {
    return true;
  }

  const calculatedMonth = normalizeText(
    getMonthName(astronomy, monthSystem),
  );

  if (!calculatedMonth) {
    return false;
  }

  return rule.months.some(
    (month) => normalizeText(month) === calculatedMonth,
  );
}

function matchesTithi(rule, astronomy) {
  if (!Array.isArray(rule.tithiIndices) || rule.tithiIndices.length === 0) {
    return false;
  }

  const tithiIndex = getTithiIndex(astronomy);

  if (!Number.isInteger(tithiIndex)) {
    return false;
  }

  return rule.tithiIndices.includes(tithiIndex);
}

function matchesFixedGregorianDate(rule, date) {
  if (
    !Number.isInteger(rule.month) ||
    !Number.isInteger(rule.day)
  ) {
    return false;
  }

  const [, month, day] = date.split("-").map(Number);

  // Legacy rule format uses zero-based Gregorian month.
  return month - 1 === rule.month && day === rule.day;
}

function requiresSpecialRule(rule) {
  const id = normalizeId(rule.id);
  const note = String(rule.ruleNote ?? "");

  return (
    SPECIAL_EVENT_IDS.has(id) ||
    SPECIAL_RULE_PATTERN.test(note)
  );
}


function getSolarIngress(astronomy) {
  return (
    astronomy?.specialRuleData?.solarIngress ??
    astronomy?.solarIngress ??
    astronomy?.solarIngressEvent ??
    astronomy?.ingress ??
    astronomy?.sun?.solarIngress ??
    null
  );
}


function getSolarIngressDetails(astronomy) {
  const ingress = getSolarIngress(astronomy);

  if (!ingress) {
    return null;
  }

  const rawSign =
    (typeof ingress === "string" ? ingress : null) ??
    ingress?.sign ??
    ingress?.rashi ??
    ingress?.zodiacSign ??
    astronomy?.solarIngressSign ??
    astronomy?.ingressSign ??
    null;

  const rawIndex = ingress?.toSignIndex;

  let signDetails = null;

  if (typeof rawSign === "string" && rawSign.trim()) {
    const normalizedSign = normalizeText(rawSign);

    signDetails = ZODIAC_SIGNS.find(
      (item) =>
        normalizeText(item.english) === normalizedSign ||
        normalizeText(item.hindi) === normalizedSign,
    ) ?? null;

    // दिया गया sign अमान्य है।
    if (!signDetails) {
      return null;
    }
  }

  let indexDetails = null;

  if (rawIndex !== undefined && rawIndex !== null) {
    if (
      !Number.isInteger(rawIndex) ||
      rawIndex < 0 ||
      rawIndex >= ZODIAC_SIGNS.length
    ) {
      return null;
    }

    indexDetails = ZODIAC_SIGNS[rawIndex];
  }

  // Sign और index दोनों उपलब्ध हैं तो दोनों का मेल आवश्यक है।
  if (
    signDetails &&
    indexDetails &&
    signDetails !== indexDetails
  ) {
    return null;
  }

  const matchedSign = signDetails ?? indexDetails;

  if (!matchedSign) {
    return null;
  }

  return {
    ...matchedSign,
    index: ZODIAC_SIGNS.indexOf(matchedSign),
  };
}


function getSolarIngressSign(astronomy) {
  return getSolarIngressDetails(astronomy)?.english ?? null;
}

function normalizeSolarIngressForEvaluator(astronomy) {
  const details = getSolarIngressDetails(astronomy);

  if (!details) {
    return astronomy;
  }

  const existingIngress = getSolarIngress(astronomy);

  const ingress =
    existingIngress &&
    typeof existingIngress === "object" &&
    !Array.isArray(existingIngress)
      ? existingIngress
      : {};

  return {
    ...astronomy,

    specialRuleData: {
      ...(
        astronomy?.specialRuleData &&
        typeof astronomy.specialRuleData === "object"
          ? astronomy.specialRuleData
          : {}
      ),

      solarIngress: {
        ...ingress,
        status: ingress.status ?? "FOUND",
        sign: details.english,
        signHindi: details.hindi,
        signIndex: details.index,
      },
    },
  };
}

function getSolarIngressDate(
  astronomy,
  timezone = "Asia/Kolkata",
) {
  const specialIngressTime =
    astronomy?.specialRuleData?.ingressTime;

  // Canonical contract: derive local date from the verified UTC instant.
  if (specialIngressTime !== undefined) {
    if (
      !specialIngressTime ||
      specialIngressTime.status !== "FOUND" ||
      typeof specialIngressTime.utc !== "string"
    ) {
      return null;
    }

    const timestamp = Date.parse(specialIngressTime.utc);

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
        parts.map((part) => [part.type, part.value]),
      );

      return `${values.year}-${values.month}-${values.day}`;
    } catch {
      return null;
    }
  }

  // Legacy compatibility: only used when canonical data is absent.
  const ingress = getSolarIngress(astronomy);

  const value =
    ingress?.localDate ??
    ingress?.date ??
    ingress?.ingressDate ??
    astronomy?.solarIngressDate ??
    astronomy?.ingressDate ??
    null;

  if (typeof value !== "string") {
    return null;
  }

  try {
    return normalizeDate(value);
  } catch {
    return null;
  }
}

function matchesSolarIngress(
  expectedSign,
  astronomy,
  date,
  timezone = "Asia/Kolkata",
) {
  if (!expectedSign) {
    return false;
  }

  const calculatedSign = getSolarIngressSign(astronomy);
  const ingressDate = getSolarIngressDate(
    astronomy,
    timezone,
  );

  if (!calculatedSign || !ingressDate) {
    return false;
  }

  return (
    normalizeText(expectedSign) === calculatedSign &&
    ingressDate === date
  );
}


function getNakshatraName(astronomy) {
  const value =
    astronomy?.nakshatra?.name ??
    astronomy?.nakshatraName ??
    astronomy?.nakshatra ??
    null;

  if (typeof value === "string") {
    return value;
  }

  return null;
}

function matchesNakshatra(expectedNakshatra, astronomy) {
  if (!expectedNakshatra) {
    return true;
  }

  const calculatedNakshatra = getNakshatraName(astronomy);

  if (!calculatedNakshatra) {
    return false;
  }

  return (
    normalizeText(expectedNakshatra) ===
    normalizeText(calculatedNakshatra)
  );
}

function getSolarMonthName(astronomy) {
  const value =
    astronomy?.solarMonth?.name ??
    astronomy?.solarMonth ??
    astronomy?.sun?.solarMonth ??
    null;

  return typeof value === "string" ? value : null;
}

function matchesSolarMonth(expectedSolarMonth, astronomy) {
  if (!expectedSolarMonth) {
    return true;
  }

  const calculatedSolarMonth = getSolarMonthName(astronomy);

  if (!calculatedSolarMonth) {
    return false;
  }

  return (
    normalizeText(expectedSolarMonth) ===
    normalizeText(calculatedSolarMonth)
  );
}

/**
 * Legacy fixed Gregorian date rule.
 */
function getLegacyRuleMatch(
  rule,
  astronomy,
  date,
  monthSystem = "purnimanta",
) {
  const isFixedGregorianRule =
    Number.isInteger(rule.month) &&
    Number.isInteger(rule.day);

  if (isFixedGregorianRule) {
    if (!matchesFixedGregorianDate(rule, date)) {
      return null;
    }

    return {
      dateBasis: "fixed-gregorian-candidate",
      matchedBy: "fixed-gregorian-date",
    };
  }

  if (!matchesTithi(rule, astronomy)) {
    return null;
  }

  if (!matchesMonth(rule, astronomy, monthSystem)) {
    return null;
  }

  return {
    dateBasis: "sunrise-tithi-candidate",
    matchedBy: "tithi-and-month",
  };
}

function getEventTitle(event, language = "hi") {
  if (typeof event.title === "string") {
    return event.title;
  }

  if (typeof event.name === "string") {
    return event.name;
  }

  return (
    event.name?.[language] ??
    event.name?.hi ??
    event.name?.en ??
    event.id
  );
}

function getEventDescription(event, language = "hi") {
  if (typeof event.description === "string") {
    return event.description;
  }

  return (
    event.description?.[language] ??
    event.description?.hi ??
    event.description?.en ??
    null
  );
}

function getRuleTithis(rule, event) {
  const values = [
    ...(Array.isArray(rule?.tithiIndices) ? rule.tithiIndices : []),
    ...(Array.isArray(event?.tithiIndices) ? event.tithiIndices : []),
    rule?.tithiIndex,
    rule?.tithi,
    event?.tithiIndex,
    event?.tithi,
  ];

  return [
    ...new Set(
      values
        .map((value) => {
          if (Number.isInteger(value)) return value;

          if (
            typeof value === "string" &&
            /^\d+$/.test(value.trim())
          ) {
            return Number(value);
          }

          return null;
        })
        .filter(Number.isInteger),
    ),
  ];
}

function matchesCatalogTithi(rule, event, astronomy) {
  const expectedTithis = getRuleTithis(rule, event);
  const calculatedTithi = getTithiIndex(astronomy);

  if (!expectedTithis.length || !Number.isInteger(calculatedTithi)) {
    return false;
  }

  return expectedTithis.includes(calculatedTithi);
}

function createAstronomyForTithiInterval(astronomy, interval) {
  if (!interval || typeof interval !== "object") {
    return null;
  }

  const index = Number(interval.index);

  if (!Number.isInteger(index) || index < 0 || index > 29) {
    return null;
  }

  const start = Date.parse(interval.startUtc);
  const end = Date.parse(interval.endUtc);

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start
  ) {
    return null;
  }

  const paksha = normalizePaksha(interval.paksha);

  if (paksha !== "shukla" && paksha !== "krishna") {
    return null;
  }

  const tithiNumber =
    Number.isInteger(interval.number) &&
    interval.number >= 1 &&
    interval.number <= 15
      ? interval.number
      : (index % 15) + 1;

  const tithiStartUtc = new Date(start).toISOString();
  const tithiEndUtc = new Date(end).toISOString();

  return {
    ...astronomy,

    tithi: {
      ...(
        astronomy?.tithi &&
        typeof astronomy.tithi === "object"
          ? astronomy.tithi
          : {}
      ),

      index,
      number: tithiNumber,
      paksha,
      startUtc: tithiStartUtc,
      endUtc: tithiEndUtc,
    },

    paksha,

     // Resolver uses the canonical zero-based absolute tithi index: 0–29.
    // tithi.index and tithiIndex follow the same convention.
    tithiIndex: index,

    specialRuleData: {
      ...(
        astronomy?.specialRuleData &&
        typeof astronomy.specialRuleData === "object"
          ? astronomy.specialRuleData
          : {}
      ),

      tithiStart: {
        status: "FOUND",
        utc: tithiStartUtc,
      },

      tithiEnd: {
        status: "FOUND",
        utc: tithiEndUtc,
      },
    },
  };
}


function validateObservanceTithiIntervals({
  sunriseUtc,
  nextSunriseUtc,
  tithiIntervals,
  astronomyStatus,
} = {}) {
  const sunrise = Date.parse(sunriseUtc);
  const nextSunrise = Date.parse(nextSunriseUtc);

  if (
    !Number.isFinite(sunrise) ||
    !Number.isFinite(nextSunrise) ||
    nextSunrise <= sunrise
  ) {
    return {
      valid: false,
      reason: "INVALID_SUNRISE_WINDOW",
      intervals: EMPTY_ARRAY,
    };
  }

  if (!Array.isArray(tithiIntervals) || !tithiIntervals.length) {
    return {
      valid: false,
      reason: "TITHI_INTERVALS_NOT_AVAILABLE",
      intervals: EMPTY_ARRAY,
    };
  }

  const intervals = tithiIntervals
    .map((interval) => {
      if (!interval || typeof interval !== "object") {
        return null;
      }

      const index = Number(interval.index);
      const start = Date.parse(interval.startUtc);
      const end = Date.parse(interval.endUtc);
      const paksha = normalizePaksha(interval.paksha);

    if (
  !Number.isInteger(index) ||
  index < 0 ||
  index > 29
) {
  return null;
}

const expectedPaksha = index < 15
  ? "shukla"
  : "krishna";

if (
  !Number.isFinite(start) ||
  !Number.isFinite(end) ||
  end <= start ||
  (paksha !== "shukla" && paksha !== "krishna") ||
  paksha !== expectedPaksha
) {
  return null;
}
      return {
        ...interval,
        index,
        paksha,
        start,
        end,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start);

  if (!intervals.length) {
    return {
      valid: false,
      reason: "NO_VALID_TITHI_INTERVALS",
      intervals: EMPTY_ARRAY,
    };
  }

  const overlapping = intervals.filter(
    (interval) =>
      interval.start < nextSunrise &&
      interval.end > sunrise,
  );

  if (!overlapping.length) {
    return {
      valid: false,
      reason: "NO_TITHI_INTERVAL_COVERS_SUNRISE_WINDOW",
      intervals: EMPTY_ARRAY,
    };
  }

  const toleranceMilliseconds = 1000;

  if (
    overlapping[0].start > sunrise + toleranceMilliseconds ||
    overlapping[0].end <= sunrise
  ) {
    return {
      valid: false,
      reason: "FIRST_TITHI_INTERVAL_DOES_NOT_COVER_SUNRISE",
      intervals: EMPTY_ARRAY,
    };
  }

  let coverageEnd = overlapping[0].end;

  for (let index = 1; index < overlapping.length; index += 1) {
    const current = overlapping[index];

    if (current.start > coverageEnd + toleranceMilliseconds) {
      return {
        valid: false,
        reason: "GAP_IN_TITHI_INTERVAL_SEQUENCE",
        intervals: EMPTY_ARRAY,
      };
    }

    coverageEnd = Math.max(coverageEnd, current.end);
  }

  if (coverageEnd < nextSunrise - toleranceMilliseconds) {
    return {
      valid: false,
      reason: "TITHI_INTERVALS_DO_NOT_COVER_NEXT_SUNRISE",
      intervals: EMPTY_ARRAY,
    };
  }

  const expectedEngine = astronomyStatus?.engine ?? null;

  if (
    typeof expectedEngine !== "string" ||
    !expectedEngine.trim()
  ) {
    return {
      valid: false,
      reason: "ASTRONOMY_ENGINE_NOT_AVAILABLE",
      intervals: EMPTY_ARRAY,
    };
  }

  const normalizedExpectedEngine = expectedEngine
    .trim()
    .toLowerCase();

  const hasEngineMismatch = overlapping.some((interval) => {
    const intervalEngine = interval.calculationEngine;

    return (
      typeof intervalEngine !== "string" ||
      !intervalEngine.trim() ||
      intervalEngine.trim().toLowerCase() !== normalizedExpectedEngine
    );
  });

  if (hasEngineMismatch) {
    return {
      valid: false,
      reason: "TITHI_INTERVAL_ENGINE_MISMATCH",
      intervals: EMPTY_ARRAY,
    };
  }

  return {
    valid: true,
    reason: "TITHI_INTERVALS_VALIDATED",
    intervals: overlapping,
  };
}


const HINDU_MONTH_ALIASES = Object.freeze({
  chaitra: ["chaitra", "चैत्र"],
  vaishakha: ["vaishakha", "वैशाख"],
  jyeshtha: ["jyeshtha", "ज्येष्ठ"],
  ashadha: ["ashadha", "आषाढ़"],
  shravana: ["shravana", "श्रावण"],
  bhadrapada: ["bhadrapada", "भाद्रपद"],
  ashwin: ["ashwin", "ashwina", "आश्विन"],
  kartika: ["kartika", "कार्तिक"],
  margashirsha: ["margashirsha", "मार्गशीर्ष"],
  pausha: ["pausha", "पौष"],
  magha: ["magha", "माघ"],
  phalguna: ["phalguna", "फाल्गुन"],
});


function normalizeHinduMonth(value) {
  const normalized = normalizeText(value);

  for (const [canonical, aliases] of Object.entries(HINDU_MONTH_ALIASES)) {
    if (aliases.some((alias) => normalizeText(alias) === normalized)) {
      return canonical;
    }
  }

  return normalized;
}

function matchesCatalogMonth(
  event,
  rule,
  astronomy,
  monthSystem = "purnimanta",
) {
  const expectedMonth =
    rule?.months ??
    rule?.month ??
    event?.months ??
    event?.month ??
    null;

  if (!expectedMonth) return true;

  const calculatedMonth = getMonthName(astronomy, monthSystem);

  if (!calculatedMonth) return false;

  const expectedMonths = Array.isArray(expectedMonth)
    ? expectedMonth
    : [expectedMonth];

  const actualMonth = normalizeHinduMonth(calculatedMonth);

  return expectedMonths.some(
    (month) => normalizeHinduMonth(month) === actualMonth,
  );
}

function hasDateMatchingCriteria(rule) {
  if (!rule || typeof rule !== "object") return false;

  const type = normalizeId(rule.type);

  const supportedTypes = new Set([
    "fixed-national-day",
    "fixed-civil-date",
    "solar-ingress",
    "onam-thiruvonam",
    "solar-month-nakshatra",
    "pongal-sequence",
    "multi-day-solar-festival",
  ]);

  if (supportedTypes.has(type)) return true;

  return (
    Number.isInteger(rule.month) &&
    Number.isInteger(rule.day)
  ) ||
    Number.isInteger(rule.tithi) ||
    Number.isInteger(rule.tithiIndex) ||
    (Array.isArray(rule.tithiIndices) &&
      rule.tithiIndices.length > 0);
}

function getCatalogRuleMatch(
  event,
  ruleDefinition,
  astronomy,
  date,
  monthSystem = "purnimanta",
  timezone = "Asia/Kolkata",
) {
  const normalRule = ruleDefinition?.normalRule ?? null;
  const specialRule = ruleDefinition?.specialRule ?? null;

  const specialRuleType = normalizeId(specialRule?.type);

  // Parana rule festival date निर्धारित नहीं करता।
  // Special rule तभी date matching करेगा जब उसमें
  // वास्तव में date-matching criteria मौजूद हों।
  const rule =
    specialRule &&
    specialRuleType !== "parana" &&
    hasDateMatchingCriteria(specialRule)
      ? specialRule
      : normalRule;

  if (!rule) return null;

  const ruleType = normalizeId(rule.type);

  // 1. National civil dates
  if (
    NATIONAL_CIVIL_EVENT_TYPES.has(event.eventType) ||
    (
      ruleType === "fixed-national-day" ||
      ruleType === "fixed-civil-date"
    )
  ) {
    const civilDate = resolveNationalCivilDate(
      event.id,
      Number(date.slice(0, 4)),
    );

    if (civilDate !== date) {
      return null;
    }

    return {
      dateBasis: "fixed-national-civil-date",
      matchedBy: "national-civil-date",
    };
  }

  // 2. Solar ingress
  if (ruleType === "solar-ingress") {
    const expectedSign =
      rule.sign ??
      rule.solarIngress ??
      event.solarIngress ??
      null;

    if (!matchesSolarIngress(expectedSign, astronomy, date, timezone)) {
      return null;
    }

    return {
      dateBasis: "solar-ingress-candidate",
      matchedBy: "solar-ingress",
    };
  }

  // 3. Solar-month and nakshatra festivals
  if (
    ruleType === "onam-thiruvonam" ||
    ruleType === "solar-month-nakshatra"
  ) {
    if (
      !matchesSolarMonth(rule.solarMonth, astronomy) ||
      !matchesNakshatra(rule.nakshatra, astronomy)
    ) {
      return null;
    }

    return {
      dateBasis: rule.dateBasis ?? "local-sunrise",
      matchedBy: "solar-month-nakshatra-rule",
    };
  }

  // 4. Multi-day solar festivals
  if (
    ruleType === "pongal-sequence" ||
    ruleType === "multi-day-solar-festival"
  ) {
    const expectedSign =
      rule.solarIngress ??
      event.solarIngress ??
      "capricorn";

    if (!matchesSolarIngress(expectedSign, astronomy, date, timezone)) {
      return null;
    }

    return {
      dateBasis: rule.dateBasis ?? "solar-ingress",
      matchedBy: "solar-festival-ingress",
    };
  }

  // 5. Lunar tithi and special observance candidates
  if (!matchesCatalogTithi(rule, event, astronomy)) {
    return null;
  }

  const expectedPaksha =
    rule.paksha ??
    event.paksha ??
    null;

  if (!matchesPaksha(expectedPaksha, astronomy)) {
    return null;
  }

console.log("[HOLIKA MONTH TRACE]", {
  date,
  eventId: event?.id,
  monthSystem,
  expectedMonth: event?.month,
  astronomyMonth: astronomy?.month,
  resolvedMonth: getMonthName(astronomy, monthSystem),
  tithiIndex: getTithiIndex(astronomy),
  paksha: getPaksha(astronomy),
  monthMatches: matchesCatalogMonth(
    event,
    normalRule,
    astronomy,
    monthSystem
  ),
});

  if (!matchesCatalogMonth(event, rule, astronomy, monthSystem)) {
    return null;
  }

  return {
    dateBasis: rule.dateBasis ?? "sunrise-tithi-candidate",
    matchedBy: "catalog-tithi-rule",
  };
}

function getRuleMatch(rule, astronomy, date, monthSystem, timezone = "Asia/Kolkata",) {
  // New Catalog event: resolve its linked normal/special rule.
  if (
    rule.name ||
    rule.normalRuleId ||
    rule.specialRuleId ||
    rule.eventType ||
    rule.media
  ) {
    const ruleDefinition = getVratFestivalRule(rule);

    return getCatalogRuleMatch(
  rule,
  ruleDefinition,
  astronomy,
  date,
  monthSystem,
  timezone,
);
  }

  // Catalog wrapper format: { event, normalRule, specialRule }.
  if (rule.event && typeof rule.event === "object") {
   return getCatalogRuleMatch(
  rule.event,
  rule,
  astronomy,
  date,
  monthSystem,
  timezone,
);
  }

  // Original flat legacy rule format.
  return getLegacyRuleMatch(rule, astronomy, date, monthSystem,);
}

function getSpecialRuleRequired(rule, ruleDefinition) {
  const specialRule =
    ruleDefinition?.specialRule ??
    rule.specialRule ??
    null;

  return Boolean(
    specialRule &&
    normalizeId(specialRule.type) !== "parana"
  );
}


function createObservance(
  rule,
  astronomy,
  astronomyStatus,
  date,
  match,
  ruleDefinition = null,
  specialRuleResult = null,
  paranaResult = null,
  monthSystem = "purnimanta",
) {
  const event = rule.event ?? rule;

  const title = getEventTitle(event);
  const titleEn = getEventTitle(event, "en");

  const imageUrl =
    event.media?.image ??
    event.image_url ??
    null;

  const fallbackImage =
    event.media?.fallbackImage ??
    event.fallbackImage ??
    null;

  const description = getEventDescription(event);
  const descriptionEn = getEventDescription(event, "en");

  const normalRule =
    ruleDefinition?.normalRule ??
    rule.normalRule ??
    null;

  const specialRule =
    ruleDefinition?.specialRule ??
    rule.specialRule ??
    null;

  const paranaRule =
    ruleDefinition?.paranaRule ??
    rule.paranaRule ??
    null;

  const paranaRuleId =
    ruleDefinition?.paranaRuleId ??
    rule.paranaRuleId ??
    paranaRule?.id ??
    null;

  const specialRuleRequired = getSpecialRuleRequired(
    event,
    ruleDefinition,
  );

  const isParanaOnlyRule =
    normalizeId(specialRule?.type) === "parana";

    const paranaStatus = isParanaOnlyRule
    ? paranaResult?.status ?? null
    : null;

  const calculationStatus = specialRuleRequired
    ? specialRuleResult?.status ?? "pending"
    : isParanaOnlyRule
      ? paranaStatus ?? "pending"
      : "preliminary";

  const calculationReason = specialRuleRequired
    ? specialRuleResult?.reason ??
      "SPECIAL_RULE_EVALUATION_NOT_AVAILABLE"
    : isParanaOnlyRule
      ? paranaResult?.reason ??
        "PARANA_REQUIRES_SEPARATE_PARANA_DATE_VALIDATION"
      : "This is a catalog candidate. Final observance validation is still required.";

  const priorityValue = Number(event.priority);

  return {
    ...event,
    eventId: event.id,
    id: event.id,

    date,

    title,
    titleEn,
    subtitle: event.subtitle ?? null,

    category:
      event.category ??
      event.categoryId ??
      "observance",

    categoryId: event.categoryId ?? null,
    subcategoryId: event.subcategoryId ?? null,

    priority: Number.isFinite(priorityValue)
      ? priorityValue
      : 100,

    symbol: event.symbol ?? null,
    symbol_key: event.symbol_key ?? null,

    image_url: imageUrl,
    fallbackImage,
    imageAlt:
      event.media?.imageAlt ??
      event.imageAlt ??
      title,

    description,
    descriptionEn,
    significance: event.significance ?? null,

    pujaVidhi: Array.isArray(event.pujaVidhi)
      ? event.pujaVidhi
      : EMPTY_ARRAY,

    vratRules: Array.isArray(event.vratRules)
      ? event.vratRules
      : EMPTY_ARRAY,

    month: getMonthName(astronomy, monthSystem),
    monthIndex: astronomy?.monthIndex ?? null,

    paksha:
      astronomy?.paksha ??
      astronomy?.tithi?.paksha ??
      null,

    tithiIndex: getTithiIndex(astronomy),
    tithi: astronomy?.tithi ?? null,
    tithiDisplayName: astronomy?.tithiDisplayName ?? null,

    dateBasis: match.dateBasis,
    matchedBy: match.matchedBy,

    specialRuleRequired,

    calculationStatus,
    calculationReason,

    specialRuleResult,

    paranaResult,

    ruleNote: event.ruleNote ?? null,

    normalRule,
    specialRule,

    paranaRule,
    paranaRuleId,

    eventType: event.eventType ?? null,
    verificationStatus: event.verificationStatus ?? null,

    monthSystem,

    astronomy: {
      engine: astronomyStatus.engine,
      isFallback: astronomyStatus.isFallback,
      status: astronomyStatus.status,
    },
  };
}


/**
 * Creates the shared observance resolver used by
 * UnifiedPanchangEventService.
 *
 * This resolver identifies catalog candidates only.
 * It does not independently calculate astronomical values
 * or claim that special observance rules are fully validated.
 */
export function createUnifiedPanchangObservanceResolver({
  getFestivalMetadata = ({ location } = {}) =>
    getVratFestivalsForLocation({
      location: location ?? DEFAULT_LOCATION_PROFILE,
    }),
} = {}) {
  if (typeof getFestivalMetadata !== "function") {
    throw new TypeError("getFestivalMetadata must be a function.");
  }



function resolveSpecialRuleWithTithiIntervals({
  event,
  ruleDefinition,
  specialRule,
  astronomy,
  date,
  timezone,
  monthSystem,
  validatedIntervals,
}) {
  if (
    !specialRule ||
    !Array.isArray(validatedIntervals) ||
    validatedIntervals.length === 0
  ) {
    return null;
  }

  const normalRule =
    ruleDefinition?.normalRule ??
    event?.normalRule ??
    null;

  const expectedTithis = getRuleTithis(normalRule, event);

    // Sunset-based observances may cross a lunar-month boundary.
  // Other interval-based observances must match the catalog month.
  const allowsLunarMonthBoundaryCrossing =
    normalizeText(
      specialRule?.type ??
      specialRule?.ruleType ??
      specialRule?.evaluator ??
      "",
    ) === "sunset-tithi-and-bhadra";

  if (
    !allowsLunarMonthBoundaryCrossing &&
    !matchesCatalogMonth(event, specialRule, astronomy, monthSystem)
  ) {
    return null;
  }

  let firstPending = null;

  for (const interval of validatedIntervals) {
    const intervalAstronomy = createAstronomyForTithiInterval(
      astronomy,
      interval,
    );

    if (!intervalAstronomy) {
      continue;
    }

    // Validate the catalog Tithi and Paksha.
    // Month matching is intentionally not repeated here:
    // a sunset-based observance can cross a lunar-month boundary.
    if (expectedTithis.length > 0) {
      if (
        !matchesCatalogTithi(
          normalRule,
          event,
          intervalAstronomy,
        )
      ) {
        continue;
      }

      if (
        !matchesPaksha(
          normalRule?.paksha ?? event?.paksha ?? null,
          intervalAstronomy,
        )
      ) {
        continue;
      }
    }

      const result = evaluateSpecialRule({
      rule: specialRule,
      astronomy: normalizeSolarIngressForEvaluator(
        intervalAstronomy,
      ),
      date,
      timezone,
      monthSystem,
    });

    if (!result || typeof result !== "object") {
      continue;
    }

    const status = normalizeText(result.status);

    const isNotApplicable =
      result.applicable === false ||
      status === "not applicable" ||
      status === "not_applicable" ||
      status === "not-applicable";

    if (isNotApplicable) {
      continue;
    }

    const match = {
      dateBasis:
        result.dateBasis ??
        specialRule.dateBasis ??
        "special-rule-tithi-interval",
      matchedBy: "special-rule-tithi-interval",
    };

    const candidate = {
      match,
      result,
      astronomy: intervalAstronomy,
    };

    const isConfirmed =
      result.confirmed === true ||
      status === "confirmed" ||
      status === "valid" ||
      status === "success";

    if (isConfirmed) {
      return candidate;
    }

    // Preserve the first unresolved candidate.
    if (!firstPending) {
      firstPending = candidate;
    }
  }

  return firstPending;
}


function resolveObservances({
  date: dateValue,
  astronomy: astronomyResponse,
  paranaAstronomy: paranaAstronomyResponse = null,
  metadata: suppliedMetadata,
  location = DEFAULT_LOCATION_PROFILE,
  monthSystem = "purnimanta",
  timezone: suppliedTimezone = null,
  previousSunriseUtc = null,
previousSunriseTithiInterval = null,
sunriseUtc = null,
nextSunriseUtc = null,
tithiIntervals = EMPTY_ARRAY,
} = {}) {
  const date = normalizeDate(dateValue);

  const astronomy = unwrapAstronomyResult(astronomyResponse);

  const astronomyStatus = getAstronomyStatus(
    astronomyResponse,
    astronomy,
  );

  const timezone =
    suppliedTimezone ??
    location?.timezone ??
    location?.timeZone ??
    "Asia/Kolkata";

  const catalog = Array.isArray(suppliedMetadata)
    ? suppliedMetadata
    : getFestivalMetadata({ location, date });

  if (!Array.isArray(catalog)) {
    throw new TypeError(
      "Festival metadata provider must return an array.",
    );
  }

  const hasTithiIntervalContext =
  sunriseUtc !== null ||
  nextSunriseUtc !== null ||
  (
    Array.isArray(tithiIntervals) &&
    tithiIntervals.length > 0
  );

  // Sunrise-to-next-Sunrise Tithi interval validation.
  const intervalValidation = validateObservanceTithiIntervals({
    sunriseUtc,
    nextSunriseUtc,
    tithiIntervals,
    astronomyStatus,
  });

  const validatedIntervals = intervalValidation.valid
    ? intervalValidation.intervals
    : EMPTY_ARRAY;

    // ---------------------------------------------------------
// Vriddhi Tithi detection
// Compare the Tithi active at previous Sunrise with
// the Tithi active at current Sunrise.
// ---------------------------------------------------------

const previousSunriseTime = Date.parse(
  previousSunriseUtc
);

const currentSunriseTime = Date.parse(
  sunriseUtc
);

const previousIntervalStart = Date.parse(
  previousSunriseTithiInterval?.startUtc
);

const previousIntervalEnd = Date.parse(
  previousSunriseTithiInterval?.endUtc
);

const previousTithiIndex = Number(
  previousSunriseTithiInterval?.index
);

const currentSunriseInterval = intervalValidation.valid
  ? validatedIntervals.find(
      (interval) =>
        interval.start <= currentSunriseTime &&
        interval.end > currentSunriseTime
    )
  : null;

const previousTithiContextValid =
  Number.isFinite(previousSunriseTime) &&
  Number.isFinite(currentSunriseTime) &&
  previousSunriseTime < currentSunriseTime &&
  Number.isInteger(previousTithiIndex) &&
  previousTithiIndex >= 0 &&
  previousTithiIndex <= 29 &&
  Number.isFinite(previousIntervalStart) &&
  Number.isFinite(previousIntervalEnd) &&
  previousIntervalStart <= previousSunriseTime &&
  previousIntervalEnd > previousSunriseTime &&
  previousSunriseTithiInterval?.calculationEngine ===
    astronomyStatus?.engine;

const isVriddhiTithiAtSunrise =
  previousTithiContextValid &&
  currentSunriseInterval !== null &&
  previousTithiIndex === currentSunriseInterval.index;

  const events = [];

  for (const rule of catalog) {
    if (
      !rule ||
      typeof rule !== "object" ||
      !rule.id ||
      rule.active === false ||
      rule.event?.active === false
    ) {
      continue;
    }

    const event = rule.event ?? rule;

    let ruleDefinition = null;

    if (
      event.name ||
      event.normalRuleId ||
      event.specialRuleId ||
      event.eventType ||
      event.media
    ) {
      ruleDefinition = rule.event
        ? rule
        : getVratFestivalRule(event);
    }

    const specialRule =
      ruleDefinition?.specialRule ??
      rule.specialRule ??
      null;

    const paranaRule =
      ruleDefinition?.paranaRule ??
      rule.paranaRule ??
      null;

    const specialRuleRequired = Boolean(
      specialRule &&
      normalizeId(specialRule.type) !== "parana"
    );


let match = null;
let specialRuleResult = null;
let observanceAstronomy = astronomy;

// सामान्य Tithi observance के लिए भी वास्तविक
// validated interval की boundaries उपलब्ध कराएँ।
if (intervalValidation.valid) {
  const sunrise = Date.parse(sunriseUtc);

  const sunriseTithiInterval = validatedIntervals.find(
    (interval) =>
      interval.start <= sunrise &&
      interval.end > sunrise,
  );

  if (sunriseTithiInterval) {
    observanceAstronomy =
      createAstronomyForTithiInterval(
        astronomy,
        sunriseTithiInterval,
      ) ?? astronomy;
  }
}

const normalRule =
  ruleDefinition?.normalRule ??
  rule.normalRule ??
  null;

const normalRuleHasTithiCriteria =
  getRuleTithis(normalRule, event).length > 0;

const specialRuleHasTithiCriteria =
  getRuleTithis(specialRule, event).length > 0;

const requiresIntervalEvaluation =
  specialRuleRequired &&
  (
    normalRuleHasTithiCriteria ||
    specialRuleHasTithiCriteria
  );


    // 1. Special-rule observances:
    // पहले वास्तविक Tithi intervals evaluate करें।
    if (specialRuleRequired && intervalValidation.valid) {
      const intervalResult = resolveSpecialRuleWithTithiIntervals({
        event,
        ruleDefinition,
        specialRule,
        astronomy,
        date,
        timezone,
        monthSystem,
        validatedIntervals,
      });

      if (intervalResult) {
        match = intervalResult.match;
        specialRuleResult = intervalResult.result;
        observanceAstronomy = intervalResult.astronomy;
      }
    }

    // 2. यदि interval evaluation से candidate नहीं मिला,
    // तो existing catalog matching सुरक्षित रखें।

if (!match) {
  // Valid intervals के बावजूद lunar Special Rule का
  // matching interval नहीं मिला तो Sunrise fallback नहीं करें।
  if (
    requiresIntervalEvaluation &&
    intervalValidation.valid
  ) {
    continue;
  }

  match = getRuleMatch(
    rule,
    astronomy,
    date,
    monthSystem,
    timezone,
  );
}


    if (!match) {
      continue;
    }
    // ---------------------------------------------------------
    // Vriddhi Tithi: suppress the second Sunrise occurrence
    // for ordinary catalog-based lunar Tithi observances only.
    // Special-rule observances retain their own date selection.
    // ---------------------------------------------------------

    const observanceDateBasis = normalizeId(
      match.dateBasis ??
      normalRule?.dateBasis ??
      "sunrise-tithi-candidate"
    );

    const isOrdinarySunriseTithiObservance =
      !specialRuleRequired &&
      normalRuleHasTithiCriteria &&
      match.matchedBy === "catalog-tithi-rule" &&
      [
        "sunrise-tithi-candidate",
        "local-sunrise",
        "sunrise",
      ].includes(observanceDateBasis);

    if (
      isVriddhiTithiAtSunrise &&
      isOrdinarySunriseTithiObservance
    ) {
      continue;
    }

    // 3. Special Rule का fallback evaluation.
    // Invalid/unavailable intervals में इसे final confirmation
    // नहीं माना जाएगा।
    if (specialRuleRequired && !specialRuleResult) {
            specialRuleResult = evaluateSpecialRule({
        rule: specialRule,
        astronomy: normalizeSolarIngressForEvaluator(astronomy),
        date,
        timezone,
        monthSystem,
      });

      if (
  hasTithiIntervalContext &&
  !intervalValidation.valid
) {
  specialRuleResult = {
          ...(
            specialRuleResult &&
            typeof specialRuleResult === "object"
              ? specialRuleResult
              : {}
          ),

          status: "PENDING",

          reason:
            intervalValidation.reason ??
            "TITHI_INTERVAL_VALIDATION_FAILED",

          intervalValidation: {
            valid: false,
            reason: intervalValidation.reason,
          },
        };
      }
    }

        // Exact Solar Ingress events must be astronomically confirmed.
    // A PENDING result (including a different local ingress date)
    // must never create an observance candidate.
    // Exact Solar Ingress events must not be emitted
// from unresolved or mismatched ingress candidates.
const requiresConfirmedSolarIngress =
  normalizeId(specialRule?.type) === "solar-ingress" &&
  normalizeId(specialRule?.dateBasis) === "exact-ingress";

if (requiresConfirmedSolarIngress) {
  const specialStatus = normalizeText(
    specialRuleResult?.status,
  );

  const isSpecialRuleConfirmed =
    specialRuleResult?.confirmed === true ||
    specialStatus === "confirmed" ||
    specialStatus === "valid" ||
    specialStatus === "success";

  const expectedIngressSign =
    specialRule?.sign ??
    specialRule?.solarIngress ??
    event.solarIngress;

  const isLegacyIngressConfirmed =
  matchesSolarIngress(
    expectedIngressSign,
    astronomy,
    date,
    timezone,
  );

  if (
    !isSpecialRuleConfirmed &&
    !isLegacyIngressConfirmed
  ) {
    continue;
  }
}



       // 4. Parana अलग Parana-date sunrise पर सक्रिय
    // वास्तविक Tithi interval से resolve होगा।

    let paranaAstronomyForRule = paranaAstronomyResponse;

    if (
      paranaRule &&
      paranaAstronomyResponse &&
      intervalValidation.valid &&
      Number.isFinite(Date.parse(nextSunriseUtc))
    ) {
      const paranaSunrise = Date.parse(nextSunriseUtc);

      // Parana date के sunrise पर सक्रिय Tithi चुनें।
      const paranaTithiInterval = validatedIntervals.find(
        (interval) =>
          interval.start <= paranaSunrise &&
          interval.end > paranaSunrise,
      );

      if (paranaTithiInterval) {
        const paranaAstronomy =
          unwrapAstronomyResult(paranaAstronomyResponse);

        const intervalAstronomy =
          createAstronomyForTithiInterval(
            paranaAstronomy,
            paranaTithiInterval,
          );

        if (intervalAstronomy) {
          paranaAstronomyForRule = intervalAstronomy;
        }
      }
    }

    const paranaResult = paranaRule
      ? resolveParanaRule({
          rule: paranaRule,
          festivalDate: date,
          festivalAstronomy: astronomyResponse,
          paranaAstronomy: paranaAstronomyForRule,
          timezone,
        })
      : null;

    events.push(
      createObservance(
        rule,
        observanceAstronomy,
        astronomyStatus,
        date,
        match,
        ruleDefinition,
        specialRuleResult,
        paranaResult,
        monthSystem,
      ),
    );
  }

  events.sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }

    return String(a.title).localeCompare(String(b.title));
  });

  return events;
}


  return Object.freeze({
    getFestivalMetadata,
    resolveObservances,
  });
}

const defaultResolver =
  createUnifiedPanchangObservanceResolver();

export function getUnifiedFestivalMetadata(
  location = DEFAULT_LOCATION_PROFILE,
) {
  return defaultResolver.getFestivalMetadata({ location });
}

export function getUnifiedFestivalCategories() {
  return getVratFestivalCategories();
}

export function resolveUnifiedObservances(input) {
  return defaultResolver.resolveObservances(input);
}