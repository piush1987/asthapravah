import {
  normalizePanchangLocation,
} from "../../lib/panchang.js";

import {
  DEFAULT_LOCATION_PROFILE,
  createLocationProfile,
} from "../../data/vratFestivals.js";

import {
  getUnifiedPanchangEventService,
} from "../../lib/astronomy/createCommonAstronomy.js";

const TIME_ZONE = "Asia/Kolkata";
const DEFAULT_IMAGE = "/images/festivals/festival-default.webp";

const HINDU_MONTH_NAMES = [
  "चैत्र",
  "वैशाख",
  "ज्येष्ठ",
  "आषाढ़",
  "श्रावण",
  "भाद्रपद",
  "आश्विन",
  "कार्तिक",
  "मार्गशीर्ष",
  "पौष",
  "माघ",
  "फाल्गुन",
];

const HINDU_MONTH_ALIASES = Object.freeze({
  chaitra: 0,
  चैत्र: 0,

  vaishakha: 1,
  vaisakha: 1,
  वैशाख: 1,

  jyeshtha: 2,
  jyestha: 2,
  ज्येष्ठ: 2,

  ashadha: 3,
  आषाढ़: 3,
  आषाढ: 3,

  shravana: 4,
  sravana: 4,
  श्रावण: 4,
  सावन: 4,

  bhadrapada: 5,
  bhadra: 5,
  भाद्रपद: 5,
  भादो: 5,

  ashwin: 6,
  ashwina: 6,
  ashvina: 6,
  आश्विन: 6,
  अश्विन: 6,

  kartika: 7,
  kartik: 7,
  कार्तिक: 7,

  margashirsha: 8,
  margasirsha: 8,
  agrahayana: 8,
  मार्गशीर्ष: 8,
  अगहन: 8,

  pausha: 9,
  pousha: 9,
  पौष: 9,

  magha: 10,
  माघ: 10,

  phalguna: 11,
  फाल्गुन: 11,
});

class RequestValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "RequestValidationError";
    this.statusCode = 400;
  }
}

function normalizeCategory(value) {
  return String(value ?? "observance")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "-");
}

function getCategoryLabel(value) {
  const category = normalizeCategory(value);

  const labels = {
    vrat: "व्रत",
    parva: "पर्व / त्योहार",
    festival: "पर्व / त्योहार",
    jayanti: "जयंती",
    sankranti: "संक्रांति",
    regional: "क्षेत्रीय पर्व",
    seasonal: "ऋतु पर्व",
    national: "राष्ट्रीय दिवस",
    "religious-mela": "धार्मिक मेला",
    "national-civil": "राष्ट्रीय दिवस",
    "national-civil-jayanti": "जयंती",
    observance: "धार्मिक आयोजन",
  };

  return labels[category] ?? "पर्व / त्योहार";
}

function isValidDateString(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function requireDateString(value, name = "date") {
  if (!isValidDateString(value)) {
    throw new RequestValidationError(
      `${name} वैध YYYY-MM-DD तारीख होनी चाहिए।`,
    );
  }

  return value;
}

function toDateString(date) {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function addDays(dateString, amount) {
  const date = new Date(
    `${requireDateString(dateString)}T00:00:00.000Z`,
  );

  date.setUTCDate(date.getUTCDate() + amount);

  return toDateString(date);
}

function getMonthDates(year, monthIndex) {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const last = new Date(Date.UTC(year, monthIndex + 1, 0));
  const dates = [];

  for (
    let cursor = first;
    cursor <= last;
    cursor = new Date(cursor.getTime() + 86400000)
  ) {
    dates.push(toDateString(cursor));
  }

  return dates;
}

function getHinduMonthSearchStart(vikramSamvat, monthIndex) {
  // यह केवल search anchor है।
  // वास्तविक हिंदू मास Astronomy Dataset से निर्धारित होगा।
  const gregorianMonth = monthIndex + 2;

  let year = vikramSamvat - 57;
  let month = gregorianMonth;

  if (month > 11) {
    year += 1;
    month -= 12;
  }

  return toDateString(
    new Date(Date.UTC(year, month, 1)),
  );
}

function unwrapAstronomy(value) {
  let result = value;

  for (let depth = 0; depth < 2; depth += 1) {
    if (
      result?.result &&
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

function getMonthInfo(astronomy, monthSystem) {
  const monthRoot = astronomy?.month ?? {};

  const hasExplicitSystems =
    monthRoot &&
    typeof monthRoot === "object" &&
    (
      Object.prototype.hasOwnProperty.call(
        monthRoot,
        "amanta",
      ) ||
      Object.prototype.hasOwnProperty.call(
        monthRoot,
        "purnimanta",
      )
    );

  const selected =
    monthSystem === "amanta"
      ? monthRoot.amanta
      : monthRoot.purnimanta;

  if (selected && typeof selected === "object") {
    return {
      ...selected,

      month:
        selected.month ??
        selected.name ??
        null,

      monthIndex:
        Number.isInteger(selected.monthIndex)
          ? selected.monthIndex
          : Number.isInteger(selected.index)
            ? selected.index
            : null,

      isAdhikMaas: Boolean(
        selected.isAdhikMaas ??
        selected.adhikMaas ??
        false
      ),
    };
  }

  if (hasExplicitSystems) {
    return {
      month: null,
      monthIndex: null,
      isAdhikMaas: false,
    };
  }

  const legacyMonth =
    typeof monthRoot === "string"
      ? monthRoot
      : (
          typeof monthRoot.month === "string"
            ? monthRoot.month
            : monthRoot.month?.name ??
              monthRoot.name ??
              astronomy?.monthName ??
              null
        );

  const legacyMonthIndex =
    monthRoot.monthIndex ??
    monthRoot.index ??
    monthRoot.month?.monthIndex ??
    monthRoot.month?.index ??
    astronomy?.monthIndex ??
    null;

  return {
    month: legacyMonth,

    monthIndex:
      Number.isInteger(legacyMonthIndex)
        ? legacyMonthIndex
        : null,

    isAdhikMaas: Boolean(
      monthRoot.isAdhikMaas ??
      monthRoot.adhikMaas ??
      monthRoot.month?.isAdhikMaas ??
      astronomy?.isAdhikMaas ??
      false
    ),
  };
}

function getHindiHinduMonthName(
  monthValue,
  monthIndex,
  isAdhikMaas,
) {
  const rawMonth = String(monthValue ?? "").trim();

  const normalized = rawMonth
    .normalize("NFC")
    .toLocaleLowerCase("hi-IN");

  let resolvedIndex =
    Number.isInteger(monthIndex) &&
    monthIndex >= 0 &&
    monthIndex < HINDU_MONTH_NAMES.length
      ? monthIndex
      : null;

  if (
    resolvedIndex === null &&
    Object.prototype.hasOwnProperty.call(
      HINDU_MONTH_ALIASES,
      normalized,
    )
  ) {
    resolvedIndex = HINDU_MONTH_ALIASES[normalized];
  }

  const baseName =
    resolvedIndex !== null
      ? HINDU_MONTH_NAMES[resolvedIndex]
      : rawMonth;

  if (!baseName) return null;

  const alreadyAdhik =
    normalized.includes("अधिक") ||
    normalized.includes("adhik");

  return isAdhikMaas && !alreadyAdhik
    ? `अधिक ${baseName}`
    : baseName;
}

function getWeekday(dateString) {
  return new Intl.DateTimeFormat("hi-IN", {
    weekday: "long",
    timeZone: "UTC",
  }).format(
    new Date(`${dateString}T12:00:00.000Z`),
  );
}

function validateTimezone(timezone) {
  if (
    typeof timezone !== "string" ||
    !timezone.trim()
  ) {
    throw new RequestValidationError(
      "वैध timezone आवश्यक है।",
    );
  }

  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    }).format(new Date());
  } catch {
    throw new RequestValidationError(
      `अमान्य timezone: ${timezone}`,
    );
  }

  return timezone;
}

function formatBoundary(value, timezone) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  const time =
    `${values.hour}:${values.minute} ${values.dayPeriod ?? ""}`
      .trim();

  const formattedDate =
    `${values.day}-${values.month}-${values.year}`;

  return {
    utc: date.toISOString(),
    date: formattedDate,
    time,
    display: `${formattedDate} ${time}`,
  };
}

function parseLocation(value, monthSystem) {
  let supplied = null;

  if (value !== undefined && value !== null && value !== "") {
    if (typeof value === "string") {
      try {
        supplied = JSON.parse(value);
      } catch {
        throw new RequestValidationError(
          "location query वैध JSON नहीं है।",
        );
      }
    } else if (
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      supplied = value;
    } else {
      throw new RequestValidationError(
        "location का format अमान्य है।",
      );
    }
  }

  if (
    supplied !== null &&
    (
      typeof supplied !== "object" ||
      Array.isArray(supplied)
    )
  ) {
    throw new RequestValidationError(
      "location का format अमान्य है।",
    );
  }

  const isDefaultLocation = !supplied;

  const stateCode = String(
    supplied?.stateCode ??
    (
      isDefaultLocation
        ? DEFAULT_LOCATION_PROFILE.stateCode
        : ""
    ),
  )
    .trim()
    .toUpperCase();

  if (!stateCode) {
    throw new RequestValidationError(
      "Location के लिए stateCode आवश्यक है। Coordinates से राज्य का अनुमान नहीं लगाया जाएगा।",
    );
  }

  const astronomyLocation = normalizePanchangLocation(
    supplied ?? {},
  );

  const city =
    supplied?.city ??
    supplied?.cityName ??
    (
      isDefaultLocation
        ? "Ambedkar Nagar"
        : null
    );

  const requestedTimezone = validateTimezone(
    supplied?.timezone ??
    supplied?.timeZone ??
    TIME_ZONE,
  );

  const profile = createLocationProfile({
    stateCode,
    city,
    latitude: astronomyLocation.latitude,
    longitude: astronomyLocation.longitude,
    timezone: requestedTimezone,
    monthSystem,
  });

  return {
    ...astronomyLocation,
    ...profile,

    stateCode,

    latitude: astronomyLocation.latitude,
    longitude: astronomyLocation.longitude,

    elevation: astronomyLocation.elevation ?? 0,

    timezone: requestedTimezone,

    monthSystem,

    displayName:
      supplied?.displayName ??
      profile.displayName ??
      astronomyLocation.displayName ??
      city ??
      null,
  };
}

function getDayAstronomy(day) {
  return unwrapAstronomy(
    day?.astronomyPayload ??
    day?.astronomy ??
    null,
  );
}

function getPakshaType(value) {
  const raw =
    typeof value === "object" && value !== null
      ? (
          value.name ??
          value.value ??
          value.displayName ??
          ""
        )
      : value;

  const normalized = String(raw ?? "")
    .trim()
    .toLowerCase();

  if (
    normalized.includes("krishna") ||
    normalized.includes("कृष्ण") ||
    normalized.includes("वदी") ||
    normalized.includes("बदी")
  ) {
    return "krishna";
  }

  if (
    normalized.includes("shukla") ||
    normalized.includes("शुक्ल") ||
    normalized.includes("सुदी")
  ) {
    return "shukla";
  }

  return null;
}



function getNormalizedTithiIndex(astronomy) {
  /*
   * Canonical absolute tithi index:
   * 0–29. Prefer this over display number.
   */
  const directIndex =
    astronomy?.panchangIndices?.tithi ??
    astronomy?.tithiIndex ??
    astronomy?.tithi?.index ??
    astronomy?.tithi?.tithiIndex;

  if (
    Number.isInteger(directIndex) &&
    directIndex >= 0 &&
    directIndex <= 29
  ) {
    return directIndex;
  }

  /*
   * Paksha-relative display number:
   * Shukla 1–15 => absolute index 0–14
   * Krishna 1–15 => absolute index 15–29
   */
  const number = Number(
    astronomy?.tithi?.number ??
    astronomy?.tithiNumber
  );

  const paksha = getPakshaType(
    astronomy?.paksha ??
    astronomy?.tithi?.paksha
  );

  if (
    !Number.isInteger(number) ||
    number < 1 ||
    number > 15
  ) {
    return null;
  }

  if (paksha === "shukla") {
    return number - 1;
  }

  if (paksha === "krishna") {
    return number + 14;
  }

  return null;
}



function buildDaySummary(day, monthSystem, timezone) {
  const astronomy = getDayAstronomy(day);
  const monthInfo = getMonthInfo(astronomy, monthSystem);

  const monthIndex = Number.isInteger(monthInfo?.monthIndex)
    ? monthInfo.monthIndex
    : null;

  const isAdhikMaas = Boolean(monthInfo?.isAdhikMaas);
  const date = day.date;

  return {
    date,

    weekday: getWeekday(date),

    month: getHindiHinduMonthName(
      monthInfo?.month,
      monthIndex,
      isAdhikMaas,
    ),

    monthIndex,
    isAdhikMaas,
    monthSystem,

    paksha:
      astronomy?.paksha ??
      astronomy?.tithi?.paksha ??
      null,

    tithi:
      astronomy?.tithiDisplayName ??
      astronomy?.tithi?.displayName ??
      astronomy?.tithi?.name ??
      (
        typeof astronomy?.tithi === "string"
          ? astronomy.tithi
          : null
      ),

    tithiIndex: getNormalizedTithiIndex(astronomy),

    vikramSamvat: astronomy?.vikramSamvat ?? null,

    sunrise: astronomy?.sunrise ?? null,
    sunset: astronomy?.sunset ?? null,
    moonrise: astronomy?.moonrise ?? null,
    moonset: astronomy?.moonset ?? null,

    eventStatus: day.eventStatus ?? null,

    eventReasons: Array.isArray(day.eventReasons)
      ? day.eventReasons
      : [],

    calculation:
      astronomy?.calculation ??
      astronomy?.execution ??
      null,
  };
}

function getCalculationStatusLabel(status) {
  switch (status) {
    case "verified":
      return "प्रमाणित गणना";

    case "special-rule-pending":
      return "विशेष नियम सत्यापन लंबित";

    case "preliminary":
      return "प्रारंभिक गणना";

    case "unavailable":
    case "not-available":
      return "गणना उपलब्ध नहीं";

    case "failed":
      return "गणना विफल";

    default:
      return status
        ? "गणना स्थिति की जाँच आवश्यक"
        : "स्थिति उपलब्ध नहीं";
  }
}

function getLocalizedValue(value, language = "hi") {
  if (typeof value === "string") {
    return value;
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "";
  }

  const fallbackLanguage = language === "hi" ? "en" : "hi";

  return (
    value[language] ??
    value[fallbackLanguage] ??
    value.text ??
    value.value ??
    ""
  );
}

function getLocalizedList(value, language = "hi") {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (typeof item === "string") {
        return item;
      }

      return getLocalizedValue(item, language);
    })
    .filter((item) => typeof item === "string" && item.trim());
}

function getBoundaryTimestamp(...values) {
  for (const value of values) {
    if (typeof value === "string" || value instanceof Date) {
      const timestamp = new Date(value);

      if (Number.isFinite(timestamp.getTime())) {
        return timestamp.toISOString();
      }

      continue;
    }

    if (value && typeof value === "object") {
      const nested =
        value.utc ??
        value.timestampUtc ??
        value.dateTime ??
        value.value;

      if (nested) {
        const timestamp = new Date(nested);

        if (Number.isFinite(timestamp.getTime())) {
          return timestamp.toISOString();
        }
      }
    }
  }

  return null;
}

function buildObservance(event, day, daySummary, timezone) {
  const date = event.date ?? day.date;

  requireDateString(
    date,
    `event ${event.eventId ?? event.id} date`,
  );

  const astronomy = getDayAstronomy(day);
  const details = event.details ?? {};

  // Catalog descriptions and content are localized objects.
  const description =
    getLocalizedValue(event.description, "hi") ||
    getLocalizedValue(details.importance, "hi");

  const descriptionEn =
    getLocalizedValue(event.description, "en") ||
    getLocalizedValue(details.importance, "en");

  const significance =
    getLocalizedValue(event.significance, "hi") ||
    getLocalizedValue(details.significance, "hi") ||
    getLocalizedValue(details.story, "hi");

  const significanceEn =
    getLocalizedValue(event.significance, "en") ||
    getLocalizedValue(details.significance, "en") ||
    getLocalizedValue(details.story, "en");

    const pujaVidhiSource =
    Array.isArray(event.pujaVidhi) &&
    event.pujaVidhi.length > 0
      ? event.pujaVidhi
      : details.pujaVidhi;

  const pujaVidhi = getLocalizedList(
    pujaVidhiSource,
    "hi",
  );

  const pujaVidhiEn = getLocalizedList(
    pujaVidhiSource,
    "en",
  );

  const vratRulesSource =
    Array.isArray(event.vratRules) &&
    event.vratRules.length > 0
      ? event.vratRules
      : details.vratRules;

  const vratRules = getLocalizedList(
    vratRulesSource,
    "hi",
  );

  const vratRulesEn = getLocalizedList(
    vratRulesSource,
    "en",
  );

  const pujaMaterials = getLocalizedList(
    details.pujaMaterials,
    "hi",
  );

  const pujaMaterialsEn = getLocalizedList(
    details.pujaMaterials,
    "en",
  );

  const mantra = getLocalizedList(details.mantra, "hi");
  const mantraEn = getLocalizedList(details.mantra, "en");

  const traditions = getLocalizedList(details.traditions, "hi");
  const traditionsEn = getLocalizedList(details.traditions, "en");

  // Prefer actual event interval boundaries.
  // Never manufacture a missing start or end time.
  const tithiObject =
    event.tithi && typeof event.tithi === "object"
      ? event.tithi
      : {};

  const specialRuleData = event.specialRuleData ?? {};

  const tithiStartUtc = getBoundaryTimestamp(
    event.tithiStart,
    tithiObject.startUtc,
    specialRuleData.tithiStart,
    astronomy?.tithi?.startUtc,
  );

  const tithiEndUtc = getBoundaryTimestamp(
    event.tithiEnd,
    tithiObject.endUtc,
    specialRuleData.tithiEnd,
    astronomy?.tithi?.endUtc,
    astronomy?.tithiNextTransition?.utc,
    astronomy?.tithi?.nextTransition?.utc,
  );

  const tithiStart = formatBoundary(
    tithiStartUtc,
    timezone,
  );

  const tithiEnd = formatBoundary(
    tithiEndUtc,
    timezone,
  );

  const tithiBoundaryStatus =
    tithiStart && tithiEnd
      ? "complete"
      : tithiStart
        ? "start-available-end-unavailable"
        : tithiEnd
          ? "end-available-start-unavailable"
          : "boundary-unavailable";

  const image =
    event.image_url ??
    event.image ??
    event.media?.image ??
    DEFAULT_IMAGE;

  const fallbackImage =
    event.imageFallback ??
    event.fallbackImage ??
    event.media?.fallbackImage ??
    DEFAULT_IMAGE;

  const category = normalizeCategory(
    event.categoryId ?? event.category,
  );

  const calculationStatus =
    event.calculationStatus ?? "preliminary";

  return {
    ...event,

    id: `${event.eventId ?? event.id}-${date}`,
    ruleId: event.eventId ?? event.id,

    date,
    weekday: getWeekday(date),

    category,
    categoryId: category,
    categoryLabel: getCategoryLabel(category),

    image,
    image_url: image,
    fallbackImage,
    imageFallback: fallbackImage,

    imageAlt:
      event.imageAlt ??
      event.media?.imageAlt ??
      `${event.title ?? event.name ?? "पर्व"} का धार्मिक चित्र`,

    symbol: event.symbol ?? "ॐ",

    // Localized content for the existing Hindi UI.
    description,
    descriptionEn,

    significance,
    significanceEn,

    pujaVidhi,
    pujaVidhiEn,

    vratRules,
    vratRulesEn,

    pujaMaterials,
    pujaMaterialsEn,

    mantra,
    mantraEn,

    traditions,
    traditionsEn,

    // Preserve the complete original details object.
    details,

    contentStatus:
      details.contentStatus ??
      event.contentStatus ??
      "needs-source-validation",

    specialMuhurta: event.specialMuhurta ?? null,

    tithi:
      event.tithiDisplayName ??
      tithiObject.displayName ??
      tithiObject.name ??
      (
        typeof event.tithi === "string"
          ? event.tithi
          : daySummary.tithi
      ),

    tithiIndex:
      event.tithiIndex ??
      tithiObject.index ??
      daySummary.tithiIndex,

    paksha:
      event.paksha ??
      tithiObject.paksha ??
      daySummary.paksha,

    month: daySummary.month,
    monthIndex: daySummary.monthIndex,
    isAdhikMaas: daySummary.isAdhikMaas,

    vikramSamvat: daySummary.vikramSamvat,

    tithiStart,
    tithiEnd,
    tithiBoundaryStatus,

    calculationStatus,

    calculationStatusLabel:
      event.calculationStatusLabel ??
      getCalculationStatusLabel(calculationStatus),

    dateBasis: event.dateBasis ?? null,

    sunrise: daySummary.sunrise,
    sunset: daySummary.sunset,
    moonrise: daySummary.moonrise,
    moonset: daySummary.moonset,

    panchang: daySummary,
  };
}

function getSummary(items, days) {
  return {
    dayCount: days.length,

    observanceCount: items.length,

    vratCount: items.filter(
      (item) =>
        normalizeCategory(
          item.categoryId ?? item.category,
        ) === "vrat",
    ).length,

    festivalCount: items.filter(
      (item) =>
        normalizeCategory(
          item.categoryId ?? item.category,
        ) !== "vrat",
    ).length,
  };
}

async function getYearDataset(
  service,
  year,
  location,
  monthSystem,
) {
  return service.getYearDataset(year, {
    moduleName: "vratFestivals",
    location,
    timezone: location.timezone,
    monthSystem,
  });
}

async function getDatasetsForDates(
  service,
  dates,
  location,
  monthSystem,
) {
  const years = [
    ...new Set(
      dates.map((date) => Number(date.slice(0, 4))),
    ),
  ];

  return Promise.all(
    years.map((year) =>
      getYearDataset(
        service,
        year,
        location,
        monthSystem,
      ),
    ),
  );
}

function collectDays(datasets) {
  const daysByDate = new Map();

  for (const dataset of datasets) {
    if (!Array.isArray(dataset?.days)) {
      throw new Error(
        "Unified Event Service ने वैध year dataset नहीं लौटाया।",
      );
    }

    for (const day of dataset.days) {
      if (
        day?.date &&
        isValidDateString(day.date)
      ) {
        daysByDate.set(day.date, day);
      }
    }
  }

  return daysByDate;
}

function collectObservances(
  days,
  dates,
  monthSystem,
  timezone,
) {
  const selectedDates = new Set(dates);

  const summaries = [];
  const items = [];

  for (const date of dates) {
    const day = days.get(date);

    if (!day) continue;

    const summary = buildDaySummary(
      day,
      monthSystem,
      timezone,
    );

    summaries.push(summary);

    const events = Array.isArray(day.events)
      ? day.events
      : [];

    for (const event of events) {
      if (!event || typeof event !== "object") {
        continue;
      }

      const eventDate = event.date ?? date;

      if (
        !isValidDateString(eventDate) ||
        !selectedDates.has(eventDate)
      ) {
        continue;
      }

      items.push(
        buildObservance(
          event,
          day,
          summary,
          timezone,
        ),
      );
    }
  }

  return {
    days: summaries,
    items,
  };
}

function getGregorianMonthLabel(year, month) {
  return new Intl.DateTimeFormat("hi-IN-u-nu-latn", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(
    new Date(Date.UTC(year, month, 15)),
  );
}

function getHinduMonthMatches(
  days,
  monthIndex,
  vikramSamvat,
  isAdhikMaas,
  monthSystem,
) {
  return [...days.values()]
    .filter((day) => {
      const astronomy = getDayAstronomy(day);

      const monthInfo = getMonthInfo(
        astronomy,
        monthSystem,
      );

      const calculatedMonthIndex =
        monthInfo?.monthIndex;

      if (
        !Number.isInteger(calculatedMonthIndex) ||
        calculatedMonthIndex !== monthIndex
      ) {
        return false;
      }

      if (
        Number(astronomy?.vikramSamvat) !==
        vikramSamvat
      ) {
        return false;
      }

      if (
        isAdhikMaas !== null &&
        Boolean(monthInfo?.isAdhikMaas) !== isAdhikMaas
      ) {
        return false;
      }

      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

function validateGregorianQuery(query) {
  const year = Number(query.year);
  const month = Number(query.month);

  if (
    !Number.isInteger(year) ||
    year < 1900 ||
    year > 2200 ||
    !Number.isInteger(month) ||
    month < 0 ||
    month > 11
  ) {
    throw new RequestValidationError(
      "Gregorian calendar के लिए year और month (0 से 11) दें।",
    );
  }

  return {
    year,
    month,
  };
}

function validateHinduQuery(query) {
  const monthIndex = Number(query.monthIndex);
  const vikramSamvat = Number(query.vikramSamvat);

  const isAdhikMaas =
    query.isAdhikMaas === "true"
      ? true
      : query.isAdhikMaas === "false"
        ? false
        : null;

  if (
    !Number.isInteger(monthIndex) ||
    monthIndex < 0 ||
    monthIndex > 11 ||
    !Number.isInteger(vikramSamvat) ||
    vikramSamvat < 1900 ||
    vikramSamvat > 2200
  ) {
    throw new RequestValidationError(
      "Hindu calendar के लिए monthIndex (0 से 11) और vikramSamvat दें।",
    );
  }

  if (
    query.isAdhikMaas !== undefined &&
    query.isAdhikMaas !== "true" &&
    query.isAdhikMaas !== "false"
  ) {
    throw new RequestValidationError(
      "isAdhikMaas का मान true या false होना चाहिए।",
    );
  }

  return {
    monthIndex,
    vikramSamvat,
    isAdhikMaas,
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      success: false,
      error: "केवल GET अनुरोध स्वीकार्य है।",
    });
  }

  try {
    const calendar =
      req.query.calendar === "hindu"
        ? "hindu"
        : "gregorian";

    if (
      req.query.calendar !== undefined &&
      req.query.calendar !== "hindu" &&
      req.query.calendar !== "gregorian"
    ) {
      throw new RequestValidationError(
        "calendar का मान gregorian या hindu होना चाहिए।",
      );
    }

    const monthSystem =
      req.query.monthSystem === "amanta"
        ? "amanta"
        : "purnimanta";

    if (
      req.query.monthSystem !== undefined &&
      req.query.monthSystem !== "amanta" &&
      req.query.monthSystem !== "purnimanta"
    ) {
      throw new RequestValidationError(
        "monthSystem का मान amanta या purnimanta होना चाहिए।",
      );
    }

    const location = parseLocation(
      req.query.location,
      monthSystem,
    );

    const service = getUnifiedPanchangEventService();

    let dates = [];
    let selectedMonth = null;
    let datasets = [];

    if (calendar === "gregorian") {
      const {
        year,
        month,
      } = validateGregorianQuery(req.query);

      dates = getMonthDates(year, month);

      selectedMonth = {
        calendar,
        year,
        month,
        label: getGregorianMonthLabel(year, month),
      };

      datasets = await getDatasetsForDates(
        service,
        dates,
        location,
        monthSystem,
      );
    } else {
      const {
        monthIndex,
        vikramSamvat,
        isAdhikMaas,
      } = validateHinduQuery(req.query);

      const anchor = getHinduMonthSearchStart(
        vikramSamvat,
        monthIndex,
      );

      const searchStart = addDays(anchor, -20);

const searchDates = Array.from(
  { length: 91 },
  (_, index) => addDays(searchStart, index),
);

      datasets = await getDatasetsForDates(
        service,
        searchDates,
        location,
        monthSystem,
      );

      const allDays = collectDays(datasets);

      const matchingDays = getHinduMonthMatches(
        allDays,
        monthIndex,
        vikramSamvat,
        isAdhikMaas,
        monthSystem,
      );

      dates = matchingDays.map(
        (day) => day.date,
      );

      const firstAstronomy =
        matchingDays.length > 0
          ? getDayAstronomy(matchingDays[0])
          : null;

      const firstMonthInfo = getMonthInfo(
        firstAstronomy,
        monthSystem,
      );

      const monthName = firstAstronomy
        ? getHindiHinduMonthName(
            firstMonthInfo?.month,
            monthIndex,
            Boolean(firstMonthInfo?.isAdhikMaas),
          )
        : (
            isAdhikMaas
              ? `अधिक ${HINDU_MONTH_NAMES[monthIndex]}`
              : HINDU_MONTH_NAMES[monthIndex]
          );

      selectedMonth = {
        calendar,
        monthIndex,
        month: monthName,
        vikramSamvat,
        isAdhikMaas,
        monthSystem,
        label: `${monthName} ${vikramSamvat}`,
      };
    }

    const allDays = collectDays(datasets);

    const calculated = collectObservances(
      allDays,
      dates,
      monthSystem,
      location.timezone,
    );

    const days = calculated.days;
    const items = calculated.items;

    const warnings = [];

    if (
      calendar === "hindu" &&
      days.length === 0
    ) {
      warnings.push(
        "चयनित विक्रम संवत और हिंदू मास के लिए उपलब्ध dataset में कोई matching दिन नहीं मिला।",
      );
    }

    if (days.length !== dates.length) {
      warnings.push(
        "चयनित अवधि के कुछ दिनों का Panchang Dataset उपलब्ध नहीं मिला।",
      );
    }

    const result = {
      success: true,

      calendar,
      monthSystem,
      selectedMonth,

      range: {
        from: days[0]?.date ?? null,
        to: days.at(-1)?.date ?? null,
        dayCount: days.length,
      },

      location: {
        name: location.displayName ?? null,
        stateCode: location.stateCode,
        stateName: location.stateName,
        region: location.region,
        timeZone: location.timezone,
        latitude: location.latitude,
        longitude: location.longitude,
        elevation: location.elevation,
      },

      days,
      items,
      warnings,

      summary: getSummary(items, days),
    };

    res.setHeader(
      "Cache-Control",
      "private, max-age=300",
    );

    return res.status(200).json(result);
  } catch (error) {
    const message =
      error?.message ??
      "व्रत-पर्व डेटा प्राप्त नहीं हो सका।";

    const statusCode =
      error instanceof RequestValidationError
        ? 400
        : 503;

    return res.status(statusCode).json({
      success: false,
      error: message,
    });
  }
}