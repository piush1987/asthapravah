
import { getCommonAstronomy } from "./astronomy/createCommonAstronomy.js";

export const DEFAULT_PANCHANG_LOCATION = Object.freeze({
  name: "Ambedkar Nagar, Uttar Pradesh, India",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: "Asia/Kolkata",
});

const PANCHANG_DATA = Object.freeze({
  sunPosition: true,
  moonPosition: true,
  tithi: true,
  karana: true,
  nakshatra: true,
  nakshatraPada: true,
  yoga: true,
  sunrise: true,
  sunset: true,
  moonrise: true,
  moonset: true,
  tithiBoundaries: true,
  karanaBoundaries: true,
  nakshatraBoundaries: true,
  yogaBoundaries: true,
  padaBoundaries: true,
  ayanamsa: true,
  newMoon: true,
  fullMoon: true,
  lunationEvents: true,
});

const PANCHANG_RULES = Object.freeze({
  paksha: true,
  lunarMonth: true,
});

const TITHI_NAMES = [
  "प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पंचमी",
  "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी",
  "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी", "पूर्णिमा",
  "प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पंचमी",
  "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी",
  "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी", "अमावस्या",
];

const YOGA_NAMES = [
  "विष्कुम्भ", "प्रीति", "आयुष्मान", "सौभाग्य", "शोभन",
  "अतिगण्ड", "सुकर्मा", "धृति", "शूल", "गण्ड",
  "वृद्धि", "ध्रुव", "व्याघात", "हर्षण", "वज्र",
  "सिद्धि", "व्यतीपात", "वरीयान", "परिघ", "शिव",
  "सिद्ध", "साध्य", "शुभ", "शुक्ल", "ब्रह्म",
  "इन्द्र", "वैधृति",
];

const KARANA_CYCLE = Object.freeze([
  "बव",
  "बालव",
  "कौलव",
  "तैतिल",
  "गर",
  "वणिज",
  "विष्टि (भद्रा)",
]);

const KARANA_NAMES = Object.freeze([
  "किंस्तुघ्न",

  ...Array.from(
    { length: 56 },
    (_, index) => KARANA_CYCLE[index % KARANA_CYCLE.length]
  ),

  "शकुनि",
  "चतुष्पद",
  "नाग",
]);

const NAKSHATRA_NAMES = [
  "अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा",
  "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा",
  "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी", "हस्त", "चित्रा",
  "स्वाती", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल",
  "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा",
  "शतभिषा", "पूर्वाभाद्रपद", "उत्तराभाद्रपद", "रेवती",
];

const NAKSHATRA_NAMES_ENGLISH = Object.freeze([
  "Ashwini",
  "Bharani",
  "Krittika",
  "Rohini",
  "Mrigashira",
  "Ardra",
  "Punarvasu",
  "Pushya",
  "Ashlesha",
  "Magha",
  "Purva Phalguni",
  "Uttara Phalguni",
  "Hasta",
  "Chitra",
  "Swati",
  "Vishakha",
  "Anuradha",
  "Jyeshtha",
  "Mula",
  "Purva Ashadha",
  "Uttara Ashadha",
  "Shravana",
  "Dhanishta",
  "Shatabhisha",
  "Purva Bhadrapada",
  "Uttara Bhadrapada",
  "Revati",
]);
const RASHI_NAMES = [
  "मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या",
  "तुला", "वृश्चिक", "धनु", "मकर", "कुम्भ", "मीन",
];

const LUNAR_MONTH_NAMES = [
  "चैत्र", "वैशाख", "ज्येष्ठ", "आषाढ़",
  "श्रावण", "भाद्रपद", "आश्विन", "कार्तिक",
  "मार्गशीर्ष", "पौष", "माघ", "फाल्गुन",
];

const VARA_NAMES_ENGLISH = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MONTH_SYSTEMS = Object.freeze({
  AMANTA: "amanta",
  PURNIMANTA: "purnimanta",
});

const SUCCESS = "success";

function normalizeRequestFlags(value, label) {
  if (value === undefined || value === null) {
    return {};
  }

  if (Array.isArray(value)) {
    return Object.fromEntries(
      value.map((name) => [name, true])
    );
  }

  assert(
    typeof value === "object" && !Array.isArray(value),
    `${label} must be an object or array.`
  );

  return { ...value };
}

function mergeRequestFlags(base, additional, label) {
  const normalized = normalizeRequestFlags(
    additional,
    label
  );

  return {
    ...base,
    ...normalized,
  };
}

function normalizeRequestedBodies(value) {
  if (value === undefined || value === null) {
    return undefined;
  }

  assert(
    Array.isArray(value),
    "Requested astronomy bodies must be an array."
  );

  const bodies = [
    ...new Set(
      value.map((body) =>
        String(body).trim().toLowerCase()
      )
    ),
  ];

  assert(
    bodies.every(Boolean),
    "Requested astronomy bodies contain an invalid entry."
  );

  return bodies;
}


function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function normalizeDateString(value) {
  if (value instanceof Date) {
    assert(!Number.isNaN(value.getTime()), "Invalid Panchang date.");
    return getDateParts(value, "Asia/Kolkata").date;
  }

  const text = String(value ?? "").trim();

  assert(
    /^\d{4}-\d{2}-\d{2}$/.test(text),
    "Date must be provided in YYYY-MM-DD format."
  );

  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  assert(
    date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day,
    "Invalid calendar date."
  );

  return text;
}

function getDateParts(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    date: `${values.year}-${values.month}-${values.day}`,
  };
}

function getTimezoneOffsetMinutes(timestamp, timezone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));

  const values = Object.fromEntries(
    parts.map((part) => [part.type, Number(part.value)])
  );

  const representedUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour,
    values.minute,
    values.second
  );

  return (
    (representedUtc - Math.floor(timestamp / 1000) * 1000) / 60000
  );
}

function localDateTimeToUtc(dateString, timezone, hour = 0) {
  const [year, month, day] = dateString.split("-").map(Number);
  const targetUtc = Date.UTC(year, month - 1, day, hour);

  let timestamp = targetUtc;

  for (let index = 0; index < 3; index += 1) {
    const offset = getTimezoneOffsetMinutes(timestamp, timezone);
    timestamp = targetUtc - offset * 60000;
  }

  return new Date(timestamp).toISOString();
}


function normalizeLocation(location = {}) {
  const merged = {
    ...DEFAULT_PANCHANG_LOCATION,
    ...location,
  };

  const latitude = Number(merged.latitude);
  const longitude = Number(merged.longitude);

  const elevationValue = merged.elevation;
  const elevationKnown =
    elevationValue !== null &&
    elevationValue !== undefined &&
    Number.isFinite(Number(elevationValue)) &&
    merged.elevationKnown !== false;

  const elevation = Number(elevationValue ?? 0);

  assert(
    Number.isFinite(latitude) && latitude >= -90 && latitude <= 90,
    "Invalid location latitude."
  );

  assert(
    Number.isFinite(longitude) && longitude >= -180 && longitude <= 180,
    "Invalid location longitude."
  );

  assert(
    Number.isFinite(elevation),
    "Invalid location elevation."
  );

  assert(
    typeof merged.timezone === "string" &&
      merged.timezone.length > 0,
    "A valid timezone is required."
  );

  // Validate the timezone identifier.
  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: merged.timezone,
    });
  } catch {
    throw new Error(`Invalid timezone: ${merged.timezone}`);
  }

  return Object.freeze({
    ...merged,
    latitude,
    longitude,
    elevation,
    elevationKnown,
  });
}


export function normalizePanchangLocation(location) {
  return normalizeLocation(location);
}

export function getIndiaToday() {
  return getDateParts(new Date(), "Asia/Kolkata").date;
}

export function getEnglishDate(
  dateString,
  timezone = "Asia/Kolkata"
) {
  const date = new Date(
    `${normalizeDateString(dateString)}T12:00:00Z`
  );

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: timezone,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getEngineName(envelope) {
  return (
    envelope?.selectedEngine ??
    envelope?.result?.metadata?.engine ??
    envelope?.result?.metadata?.provider ??
    null
  );
}

function unwrapResult(envelope) {
  if (!envelope || typeof envelope !== "object") {
    throw new Error(
      "Common Astronomy returned an invalid response."
    );
  }

  if (envelope.status !== SUCCESS) {
    const diagnostics = {
      status: envelope.status,
      selectedEngine: envelope.selectedEngine ?? null,
      attempts: envelope.attempts ?? [],
      errors: envelope.errors ?? [],
    };

    throw new Error(
      `Panchang calculation failed: ${JSON.stringify(
        diagnostics,
        null,
        2
      )}`
    );
  }

  const result = envelope.result;

  assert(
    result && typeof result === "object",
    "Common Astronomy returned no qualified result."
  );

  assert(
    result.status === SUCCESS,
    "The selected provider result is not successful."
  );

  assert(
    result.positions && result.panchangIndices && result.events,
    "The selected provider returned incomplete Panchang data."
  );

  return result;
}

function assertSameEngine(expectedEngine, envelope) {
  const actualEngine = getEngineName(envelope);

  assert(
    expectedEngine,
    "The first calculation did not identify its provider."
  );

  assert(
    actualEngine === expectedEngine,
    `Panchang calculation stopped because the provider changed from ${expectedEngine} to ${
      actualEngine ?? "UNKNOWN"
    }. Results from different providers cannot be combined.`
  );
}

function getTimestamp(value) {
  if (
    typeof value === "string" ||
    (typeof value === "number" && Number.isFinite(value))
  ) {
    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? null
      : date.toISOString();
  }

  if (!value || typeof value !== "object") {
    return null;
  }

  for (const key of [
    "utc",
    "timestampUtc",
    "time",
    "date",
    "value",
  ]) {
    if (value[key] !== undefined && value[key] !== null) {
      const date = new Date(value[key]);

      if (!Number.isNaN(date.getTime())) {
        return date.toISOString();
      }
    }
  }

  return null;
}

function getEvent(result, name) {
  const event = result.events?.[name];

  if (event === undefined || event === null) {
    return {
      status: "NOT_AVAILABLE",
      utc: null,
      reason: "EVENT_NOT_RETURNED",
    };
  }

  const utc = getTimestamp(event);
  const eventStatus = result.events?.eventStatus?.[name];

  const status =
    typeof eventStatus === "object"
      ? eventStatus.status
      : eventStatus ??
        event?.status ??
        (utc ? "FOUND" : "NOT_AVAILABLE");

  return {
    status,
    utc,
    reason:
      typeof eventStatus === "object"
        ? eventStatus.reason ?? null
        : event?.reason ?? null,
  };
}

function getBoundary(result, type) {
  const boundaries = result.events?.boundaries;

  if (!Array.isArray(boundaries)) {
    throw new Error(
      `Boundary collection is missing for ${type}.`
    );
  }

  const matching = boundaries.filter(
    (item) =>
      String(item.type).toLowerCase() === type.toLowerCase()
  );

  assert(
    matching.length === 1,
    `Expected exactly one ${type} boundary; received ${matching.length}.`
  );

  const boundary = matching[0];

  assert(
    boundary.found === true && boundary.status === "FOUND",
    `${type} boundary is not available from the selected provider.`
  );

  const utc = getTimestamp(boundary);

  assert(
    utc,
    `${type} boundary has no valid UTC timestamp.`
  );

  return {
    type,
    status: "FOUND",
    utc,
  };
}

function normalizeDegrees(value) {
  return ((value % 360) + 360) % 360;
}

function getSiderealLongitude(position, body) {
  const value =
    position?.siderealLongitude ?? position?.longitude;

  assert(
    value !== null &&
      value !== undefined &&
      value !== "" &&
      Number.isFinite(Number(value)),
    `Missing sidereal longitude for ${body}.`
  );

  return normalizeDegrees(Number(value));
}

function getIndex(indices, key, min, max) {
  const rawValue = indices?.[key];

  assert(
    rawValue !== null &&
      rawValue !== undefined &&
      rawValue !== "" &&
      Number.isInteger(Number(rawValue)),
    `Missing or invalid ${key} index returned by the selected provider.`
  );

  const value = Number(rawValue);

  assert(
    value >= min && value <= max,
    `Out-of-range ${key} index returned by the selected provider.`
  );

  return value;
}

function getPaksha(tithiIndex) {
  return tithiIndex < 15 ? "शुक्ल पक्ष" : "कृष्ण पक्ष";
}


function getTithiData(result) {
  const index = getIndex(
    result.panchangIndices,
    "tithi",
    0,
    29
  );

  const number = (index % 15) + 1;
  const name = TITHI_NAMES[index];
  const paksha = getPaksha(index);

  return {
    index,
    number,
    name,
    paksha,
    displayName: `${paksha} ${name}`,
    boundary: getBoundary(result, "tithi"),
  };
}

function getYogaData(result) {
  const index = getIndex(
    result.panchangIndices,
    "yoga",
    0,
    26
  );

  const sun = getSiderealLongitude(
    result.positions.sun,
    "Sun"
  );

  const moon = getSiderealLongitude(
    result.positions.moon,
    "Moon"
  );

  const angle = normalizeDegrees(sun + moon);
  const derivedIndex = Math.floor(angle / (360 / 27));

  assert(
    derivedIndex === index,
    "Yoga index does not match the returned sidereal positions."
  );

  return {
    index,
    number: index + 1,
    name: YOGA_NAMES[index],
    angle,
    boundary: getBoundary(result, "yoga"),
  };
}

function getKaranaData(result) {
  const index = getIndex(
    result.panchangIndices,
    "karana",
    0,
    59
  );

  const sun = getSiderealLongitude(
    result.positions.sun,
    "Sun"
  );

  const moon = getSiderealLongitude(
    result.positions.moon,
    "Moon"
  );

  const elongation = normalizeDegrees(moon - sun);
  const derivedIndex = Math.floor(elongation / 6);

  assert(
    derivedIndex === index,
    "Karana index does not match the returned sidereal positions."
  );

  return {
    index,
    number: index + 1,
    name: KARANA_NAMES[index],
    elongation,
    boundary: getBoundary(result, "karana"),
  };
}

function getNakshatraData(result) {
  const index = getIndex(
    result.panchangIndices,
    "nakshatra",
    0,
    26
  );

  const globalPadaIndex = getIndex(
    result.panchangIndices,
    "pada",
    0,
    107
  );

  const moon = getSiderealLongitude(
    result.positions.moon,
    "Moon"
  );

  const nakshatraSize = 360 / 27;
  const padaSize = nakshatraSize / 4;

  const derivedIndex = Math.floor(moon / nakshatraSize);
  const derivedGlobalPadaIndex = Math.floor(moon / padaSize);

  const pada = (globalPadaIndex % 4) + 1;

  assert(
    derivedIndex === index &&
      derivedGlobalPadaIndex === globalPadaIndex,
    "Nakshatra or Pada does not match the returned Moon position."
  );

  return {
    index,
    number: index + 1,
    name: NAKSHATRA_NAMES[index],
    nameHindi: NAKSHATRA_NAMES[index],
    nameEnglish: NAKSHATRA_NAMES_ENGLISH[index],
    pada,
    siderealLongitude: moon,
    ayanamsa: getAyanamsaDegrees(result),
    boundary: getBoundary(result, "nakshatra"),
    padaBoundary: getBoundary(result, "pada"),
  };
}


function getLunationEvent(result, name, side) {
  const event = result.events?.[name];

  assert(
    event && typeof event === "object",
    `Missing ${name} lunation event.`
  );

  assert(
    event.status === "FOUND",
    `${name} lunation event is not available.`
  );

  const item = event[side];

  assert(
    item && typeof item === "object",
    `Missing ${side} ${name} event.`
  );

  const utc = getTimestamp(item);

  assert(
    utc,
    `${side} ${name} event has no valid timestamp.`
  );

  return {
    status: "FOUND",
    utc,
  };
}

function getLunarMonthEvents(result) {
  return {
    newMoon: {
      previous: getLunationEvent(
        result,
        "newMoon",
        "previous"
      ),
      next: getLunationEvent(
        result,
        "newMoon",
        "next"
      ),
    },
    fullMoon: {
      previous: getLunationEvent(
        result,
        "fullMoon",
        "previous"
      ),
      next: getLunationEvent(
        result,
        "fullMoon",
        "next"
      ),
    },
  };
}

function getSunSign(longitude) {
  return Math.floor(normalizeDegrees(longitude) / 30);
}

async function calculateAt(
  service,
  timestampUtc,
  location,
  monthSystem,
  requestOptions = {}
) {
  const envelope = await service.calculateDailyPanchang({
    timestampUtc,
    timezone: location.timezone,

    location: {
      latitude: location.latitude,
      longitude: location.longitude,
      elevation: location.elevation,
    },

    monthSystem,

    requestedData: {
      ...PANCHANG_DATA,
      ...(requestOptions.requestedData ?? {}),
    },

    requestedRules: {
      ...PANCHANG_RULES,
      ...(requestOptions.requestedRules ?? {}),
    },

    ...(requestOptions.requestedBodies
      ? {
          requestedBodies:
            requestOptions.requestedBodies,
        }
      : {}),

    ...(requestOptions.module
      ? {
          module: requestOptions.module,
        }
      : {}),
  });

  return {
    envelope,
    result: unwrapResult(envelope),
    engine: getEngineName(envelope),
  };
}

async function getSunSignAt(
  service,
  timestampUtc,
  location,
  monthSystem,
  expectedEngine,
  requestOptions = {}
) {
  const calculation = await calculateAt(
    service,
    timestampUtc,
    location,
    monthSystem,
    requestOptions
  );

  assertSameEngine(
    expectedEngine,
    calculation.envelope
  );

  const longitude = getSiderealLongitude(
    calculation.result.positions.sun,
    "Sun"
  );

  return getSunSign(longitude);
}


async function calculateLunarMonth(
  service,
  result,
  location,
  monthSystem,
  expectedEngine,
  requestOptions = {}
) {
  const lunations = getLunarMonthEvents(result);

  const previousNewMoon = lunations.newMoon.previous.utc;
  const nextNewMoon = lunations.newMoon.next.utc;
  const previousFullMoon = lunations.fullMoon.previous.utc;
  const nextFullMoon = lunations.fullMoon.next.utc;

  const previousNewMoonSign = await getSunSignAt(
    service,
    previousNewMoon,
    location,
    monthSystem,
    expectedEngine,
    requestOptions
  );

  const nextNewMoonSign = await getSunSignAt(
    service,
    new Date(
      new Date(nextNewMoon).getTime() - 1000
    ).toISOString(),
    location,
    monthSystem,
    expectedEngine,
    requestOptions
  );

  const previousFullMoonSign = await getSunSignAt(
    service,
    previousFullMoon,
    location,
    monthSystem,
    expectedEngine,
    requestOptions
  );

  const nextFullMoonSign = await getSunSignAt(
    service,
    new Date(
      new Date(nextFullMoon).getTime() - 1000
    ).toISOString(),
    location,
    monthSystem,
    expectedEngine,
    requestOptions
  );

  const adhikMaas =
    previousNewMoonSign === nextNewMoonSign;

  const amantaIndex =
    (previousNewMoonSign + 1) % 12;

  const purnimantaIndex =
    (previousFullMoonSign + 1) % 12;

  const selectedIndex =
    monthSystem === MONTH_SYSTEMS.PURNIMANTA
      ? purnimantaIndex
      : amantaIndex;

  const signAdvance =
    (nextNewMoonSign - previousNewMoonSign + 12) % 12;

  const kshayaMaas =
    !adhikMaas && signAdvance > 1;

  return {
    system: monthSystem,
    name: LUNAR_MONTH_NAMES[selectedIndex],
    index: selectedIndex,

    amanta: {
      name: LUNAR_MONTH_NAMES[amantaIndex],
      index: amantaIndex,
    },

    purnimanta: {
      name: LUNAR_MONTH_NAMES[purnimantaIndex],
      index: purnimantaIndex,
    },

    adhikMaas,
    kshayaMaas,
    lunations,

    signs: {
      previousNewMoon: previousNewMoonSign,
      nextNewMoon: nextNewMoonSign,
      previousFullMoon: previousFullMoonSign,
      nextFullMoon: nextFullMoonSign,
    },
  };
}

function getVikramSamvat(dateString) {
  const [year, month, day] = dateString
    .split("-")
    .map(Number);

  return (
    year +
    (month < 4 || (month === 4 && day < 14) ? 56 : 57)
  );
}

function formatEvent(event, timezone) {
  if (!event.utc) {
    return {
      status: event.status,
      utc: null,
      local: null,
      reason: event.reason ?? null,
    };
  }

  return {
    status: event.status,
    utc: event.utc,
    local: new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(event.utc)),
    reason: event.reason ?? null,
  };
}

function formatEventTime(event, timezone) {
  if (!event?.utc) {
    return null;
  }

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: timezone,
    timeStyle: "short",
  }).format(new Date(event.utc));
}

function formatBoundary(boundary, timezone) {
  if (!boundary?.utc) {
    return {
      ...boundary,
      localDate: null,
      localTime: null,
    };
  }

  const date = new Date(boundary.utc);

  return {
    ...boundary,
    localDate: getDateParts(date, timezone).date,
    localTime: new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date),
  };
}

function getVaraData(sunriseUtc, timezone) {
  const date = new Date(sunriseUtc);

  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "long",
  }).format(date);

  const weekdayIndex = VARA_NAMES_ENGLISH.indexOf(weekday);

  assert(
    weekdayIndex >= 0,
    "Unable to determine local weekday from sunrise."
  );

  const hindiName = new Intl.DateTimeFormat("hi-IN", {
    timeZone: timezone,
    weekday: "long",
  }).format(date);

  return {
    index: weekdayIndex,
    name: hindiName,
    nameHindi: hindiName,
    nameEnglish: weekday,
  };
}

function getAyanamsaDegrees(result) {
  const ayanamsa = result?.ayanamsa;

  if (
    typeof ayanamsa === "number" &&
    Number.isFinite(ayanamsa)
  ) {
    return ayanamsa;
  }

  if (ayanamsa && typeof ayanamsa === "object") {
    const degrees =
      ayanamsa.degrees ??
      ayanamsa.value ??
      ayanamsa.longitude;

    if (
      degrees !== null &&
      degrees !== undefined &&
      Number.isFinite(Number(degrees))
    ) {
      return Number(degrees);
    }
  }

  return null;
}

function getCalculationMetadata(
  envelope,
  result,
  engine,
  sunriseUtc,
  location
) {
  return {
    status: envelope.status,
    selectedEngine: engine,
    contractVersion: result.contractVersion ?? null,
    profile: result.metadata?.profile ?? null,
    coordinateSystem:
      result.metadata?.coordinateSystem ?? null,
    positionType:
      result.metadata?.positionType ?? "GEOCENTRIC",
    ayanamsa: result.ayanamsa ?? null,

    nakshatraCalculationTime: sunriseUtc,

    locationLatitude: location.latitude,
    locationLongitude: location.longitude,
    locationElevation: location.elevation,
    locationElevationKnown:
      location.elevationKnown === true,
    elevationUsedForCalculation: location.elevation,

    attempts: envelope.attempts ?? [],
    errors: envelope.errors ?? [],
  };
}

function buildDisplayDetails({
  tithi,
  yoga,
  karana,
  nakshatra,
  month,
  events,
}) {
  return {
    tithi: tithi.displayName,
    yoga: yoga.name,
    karana: karana.name,
    nakshatra: `${nakshatra.name}, चरण ${nakshatra.pada}`,
    month: month.name,
    sunrise: events.sunrise.local,
    sunset: events.sunset.local,
    moonrise: events.moonrise.local,
    moonset: events.moonset.local,
  };
}

function buildDisplay(details) {
  return [
    `तिथि: ${details.tithi}`,
    `नक्षत्र: ${details.nakshatra}`,
    `योग: ${details.yoga}`,
    `करण: ${details.karana}`,
    `मास: ${details.month}`,
    `सूर्योदय: ${details.sunrise ?? "उपलब्ध नहीं"}`,
    `सूर्यास्त: ${details.sunset ?? "उपलब्ध नहीं"}`,
  ].join(" | ");
}


export async function getPanchang(
  dateInput = getIndiaToday(),
  locationInput = DEFAULT_PANCHANG_LOCATION,
  options = {}
) {
  const dateString = normalizeDateString(dateInput);
  const location = normalizeLocation(locationInput);

  const monthSystem =
    options.monthSystem === MONTH_SYSTEMS.AMANTA
      ? MONTH_SYSTEMS.AMANTA
      : MONTH_SYSTEMS.PURNIMANTA;

        const requestedData = mergeRequestFlags(
    PANCHANG_DATA,
    options.requestedData,
    "Requested astronomy data"
  );

  const requestedRules = mergeRequestFlags(
    PANCHANG_RULES,
    options.requestedRules,
    "Requested astronomy rules"
  );

  const requestedBodies = normalizeRequestedBodies(
    options.requestedBodies
  );

  const requestOptions = {
    requestedData,
    requestedRules,
    requestedBodies,
    module: options.moduleName ?? options.module ?? null,
  };

  const service = getCommonAstronomy().service;

  assert(
    typeof service.calculateDailyPanchangOperation === "function",
    "Common Astronomy Service does not support atomic Panchang operations."
  );

  const localMidnightUtc = localDateTimeToUtc(
    dateString,
    location.timezone
  );

  // Every request in this operation uses the same calculation scope.
  // If any stage fails, the orchestrator restarts this entire callback
  // with the next eligible production provider.
  const operation = await service.calculateDailyPanchangOperation({
    input: {
      timestampUtc: localMidnightUtc,
      timezone: location.timezone,
      location: {
        latitude: location.latitude,
        longitude: location.longitude,
        elevation: location.elevation,
      },
      monthSystem,
     requestedData: { ...requestedData },
requestedRules: { ...requestedRules },

...(requestedBodies
  ? { requestedBodies }
  : {}),

...(requestOptions.module
  ? { module: requestOptions.module }
  : {}),
},
    execute: async ({ engine, calculateDailyPanchang }) => {
      // This service is deliberately scoped to the operation's
      // pinned provider. Do not use the global service here.
      const operationService = {
        calculateDailyPanchang,
      };

      // First calculation: local day's astronomical events.
      const dailyCalculation = await calculateAt(
  operationService,
  localMidnightUtc,
  location,
  monthSystem,
  requestOptions
);

      const dailyResult = dailyCalculation.result;

      assert(
        dailyCalculation.engine === engine,
        "Daily events were not calculated by the pinned provider."
      );

      const sunrise = getEvent(dailyResult, "sunrise");
      const sunset = getEvent(dailyResult, "sunset");
      const moonrise = getEvent(dailyResult, "moonrise");
      const moonset = getEvent(dailyResult, "moonset");

      assert(
        sunrise.status === "FOUND" && sunrise.utc,
        "Sunrise is unavailable. Panchang cannot be anchored to sunrise."
      );

      // Second calculation: Panchang indices at local sunrise.
      const sunriseCalculation = await calculateAt(
  operationService,
  sunrise.utc,
  location,
  monthSystem,
  requestOptions
);

      assert(
        sunriseCalculation.engine === engine,
        "Sunrise calculation did not use the pinned provider."
      );

      const result = sunriseCalculation.result;

      const tithi = getTithiData(result);
      const yoga = getYogaData(result);
      const karana = getKaranaData(result);
      const nakshatra = getNakshatraData(result);

      // All four lunar-month auxiliary calculations also use
      // the same operation-scoped provider.
      const month = await calculateLunarMonth(
  operationService,
  result,
  location,
  monthSystem,
  engine,
  requestOptions
);

      const events = {
        sunrise: formatEvent(sunrise, location.timezone),
        sunset: formatEvent(sunset, location.timezone),
        moonrise: formatEvent(moonrise, location.timezone),
        moonset: formatEvent(moonset, location.timezone),
      };

      const vara = getVaraData(
        sunrise.utc,
        location.timezone
      );

      const transitions = {
        tithi: formatBoundary(
          tithi.boundary,
          location.timezone
        ),
        yoga: formatBoundary(
          yoga.boundary,
          location.timezone
        ),
        karana: formatBoundary(
          karana.boundary,
          location.timezone
        ),
        nakshatra: formatBoundary(
          nakshatra.boundary,
          location.timezone
        ),
        nakshatraPada: formatBoundary(
          nakshatra.padaBoundary,
          location.timezone
        ),
      };

      const ayanamsaDegrees = getAyanamsaDegrees(result);

      const calculation = getCalculationMetadata(
        sunriseCalculation.envelope,
        result,
        engine,
        sunrise.utc,
        location
      );

      const amanta = {
        month: month.amanta.name,
        monthIndex: month.amanta.index,
        isAdhikMaas: month.adhikMaas,
        isKshayaMaas: month.kshayaMaas,
      };

      const purnimanta = {
        month: month.purnimanta.name,
        monthIndex: month.purnimanta.index,
        isAdhikMaas: month.adhikMaas,
        isKshayaMaas: month.kshayaMaas,
      };

      const enrichedNakshatra = {
        ...nakshatra,
        nextPadaTransition: transitions.nakshatraPada,
        nextNakshatraTransition: transitions.nakshatra,
      };

      const enrichedTithi = {
        ...tithi,
        nextTransition: transitions.tithi,
      };

      const enrichedYoga = {
        ...yoga,
        nextTransition: transitions.yoga,
      };

      const enrichedKarana = {
        ...karana,
        nextTransition: transitions.karana,
      };

      const tithiDisplayName = enrichedTithi.displayName;

      const displayDetails = buildDisplayDetails({
        tithi: enrichedTithi,
        yoga: enrichedYoga,
        karana: enrichedKarana,
        nakshatra: enrichedNakshatra,
        month,
        events,
      });

       console.log("[PANCAHNG BHADRA SELECTION]", {
  dailyBhadraStart: dailyResult.specialRuleData?.bhadraStart,
  dailyBhadraEnd: dailyResult.specialRuleData?.bhadraEnd,
  sunriseBhadraStart: result.specialRuleData?.bhadraStart,
  sunriseBhadraEnd: result.specialRuleData?.bhadraEnd,
});

      return {
        date: dateString,

        englishDate: getEnglishDate(
          dateString,
          location.timezone
        ),

        location,
        selectedLocation: location,

        timezone: location.timezone,
        timeZone: location.timezone,

        monthSystem,
        month,
        amanta,
        purnimanta,

        vikramSamvat: getVikramSamvat(dateString),

        vara,

        events,

        sunrise: formatEventTime(sunrise, location.timezone),
        sunset: formatEventTime(sunset, location.timezone),
        moonrise: formatEventTime(moonrise, location.timezone),
        moonset: formatEventTime(moonset, location.timezone),

        sunriseTime: formatEventTime(sunrise, location.timezone),
        sunsetTime: formatEventTime(sunset, location.timezone),
        moonriseTime: formatEventTime(moonrise, location.timezone),
        moonsetTime: formatEventTime(moonset, location.timezone),

        paksha: enrichedTithi.paksha,

        tithi: enrichedTithi,
        yoga: enrichedYoga,
        karana: enrichedKarana,
        nakshatra: enrichedNakshatra,

        tithiIndex: enrichedTithi.index,
        tithiNumber: enrichedTithi.number,
        tithiDisplayName,

        yogaIndex: enrichedYoga.index,
        karanaIndex: enrichedKarana.index,
        nakshatraIndex: enrichedNakshatra.index,

        tithiNextTransition: transitions.tithi,
        yogaNextTransition: transitions.yoga,
        karanaNextTransition: transitions.karana,

        transitions,

        ayanamsa: ayanamsaDegrees,


        display: buildDisplay(displayDetails),
        displayDetails,

        // Preserve provider-calculated special astronomy data.
        // Prefer the sunrise calculation; fall back to the
        // same operation's local-midnight calculation.
        specialRuleData:
          dailyResult.specialRuleData ??
          result.specialRuleData ??
          null,

        requestedData:
          result.requestedData ??
          dailyResult.requestedData ??
          null,

        availableData:
          result.availableData ??
          dailyResult.availableData ??
          null,

        calculation,


      };
    },
  });



  if (
    !operation ||
    operation.status !== SUCCESS ||
    !operation.result ||
    operation.selectedEngine === null
  ) {
    throw new Error(
      `Complete Panchang operation failed: ${JSON.stringify(
        {
          status: operation?.status,
          attempts: operation?.attempts ?? [],
          errors: operation?.errors ?? [],
        },
        null,
        2
      )}`
    );
  }

  // Record the provider and attempts for the complete operation,
  // rather than just the final sunrise sub-calculation.
  operation.result.calculation.selectedEngine =
    operation.selectedEngine;

  operation.result.calculation.attempts =
    operation.attempts ?? [];

  operation.result.calculation.errors =
    operation.errors ?? [];

  return operation.result;
}
