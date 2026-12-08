
import {
  createEphemera,
  Body,
  Ayanamsa,
} from "@astrologer/ephemera";

import { formatInTimeZone } from "./timeUtils.js";

const DEFAULT_TIME_ZONE = "Asia/Kolkata";

const NAKSHATRA_SPAN = 360 / 27;
const PADA_SPAN = 360 / 108;
const BOUNDARY_EPSILON_DEGREES = 1e-10;
const SEARCH_LIMIT_DAYS = 3;
const JULIAN_UNIX_EPOCH = 2440587.5;
const MILLISECONDS_PER_DAY = 86400000;
const DAY_MS = 24 * 60 * 60 * 1000;

const NAKSHATRAS = [
  { hindi: "अश्विनी", english: "Ashwini" },
  { hindi: "भरणी", english: "Bharani" },
  { hindi: "कृत्तिका", english: "Krittika" },
  { hindi: "रोहिणी", english: "Rohini" },
  { hindi: "मृगशीर्ष", english: "Mrigashira" },
  { hindi: "आर्द्रा", english: "Ardra" },
  { hindi: "पुनर्वसु", english: "Punarvasu" },
  { hindi: "पुष्य", english: "Pushya" },
  { hindi: "आश्लेषा", english: "Ashlesha" },
  { hindi: "मघा", english: "Magha" },
  { hindi: "पूर्वाफाल्गुनी", english: "Purva Phalguni" },
  { hindi: "उत्तराफाल्गुनी", english: "Uttara Phalguni" },
  { hindi: "हस्त", english: "Hasta" },
  { hindi: "चित्रा", english: "Chitra" },
  { hindi: "स्वाती", english: "Swati" },
  { hindi: "विशाखा", english: "Vishakha" },
  { hindi: "अनुराधा", english: "Anuradha" },
  { hindi: "ज्येष्ठा", english: "Jyeshtha" },
  { hindi: "मूल", english: "Mula" },
  { hindi: "पूर्वाषाढ़ा", english: "Purva Ashadha" },
  { hindi: "उत्तराषाढ़ा", english: "Uttara Ashadha" },
  { hindi: "श्रवण", english: "Shravana" },
  { hindi: "धनिष्ठा", english: "Dhanishta" },
  { hindi: "शतभिषा", english: "Shatabhisha" },
  { hindi: "पूर्वाभाद्रपद", english: "Purva Bhadrapada" },
  { hindi: "उत्तराभाद्रपद", english: "Uttara Bhadrapada" },
  { hindi: "रेवती", english: "Revati" },
];

let ephemeraPromise;

/**
 * Initializes Ephemera once and reuses the same instance.
 */
async function getEphemera() {
  if (!ephemeraPromise) {
    ephemeraPromise = createEphemera().catch((error) => {
      ephemeraPromise = null;
      throw error;
    });
  }

  return ephemeraPromise;
}

/**
 * Normalize an angle into [0, 360).
 *
 * Avoid adding 360 to every positive remainder.
 * This preserves floating-point precision near boundaries.
 */
export function normalizeDegrees(degrees) {
  if (!Number.isFinite(degrees)) {
    throw new Error("Angle must be a finite number.");
  }

  const normalized = degrees % 360;

  return normalized < 0 ? normalized + 360 : normalized;
}

function toValidDate(value) {
  const date =
    value instanceof Date ? new Date(value.getTime()) : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date. Pass a valid Date or ISO date string.");
  }

  return date;
}

function getJulianDates(eph, date) {
  return eph.utcToJd(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds() + date.getUTCMilliseconds() / 1000
  );
}

function julianUtToDate(julianDate) {
  if (!Number.isFinite(julianDate)) {
    throw new Error("Invalid Julian Date returned by Ephemera.");
  }

  const date = new Date(
    (julianDate - JULIAN_UNIX_EPOCH) * MILLISECONDS_PER_DAY
  );

  if (Number.isNaN(date.getTime())) {
    throw new Error("Could not convert Julian Date into a valid date.");
  }

  return date;
}

function getRemainingDuration(fromDate, transitionDate) {
  const totalMilliseconds =
    transitionDate.getTime() - fromDate.getTime();

  if (totalMilliseconds <= 0) {
    throw new Error("Transition must occur after the requested instant.");
  }

  const totalSeconds = Math.floor(totalMilliseconds / 1000);

  return {
    totalMilliseconds,
    totalSeconds,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

async function findNextCrossing({
  eph,
  targetLongitude,
  jdUt,
  fromDate,
  timeZone,
}) {
  const crossingJd = eph.longitudeCrossing(
    Body.Moon,
    targetLongitude,
    jdUt,
    1,
    SEARCH_LIMIT_DAYS,
    { ayanamsa: Ayanamsa.Lahiri }
  );

  if (!Number.isFinite(crossingJd)) {
    throw new Error(
      `Could not find the next Moon longitude crossing at ${targetLongitude} degrees.`
    );
  }

  const transitionDate = julianUtToDate(crossingJd);

  if (transitionDate.getTime() <= fromDate.getTime()) {
    throw new Error("Ephemera returned a non-future longitude crossing.");
  }

  const local = formatInTimeZone(transitionDate, timeZone);

  return {
    targetLongitude,
    utc: transitionDate.toISOString(),
    localDate: local.date,
    localTime: local.time,
    localDateTime: local.dateTime,
    timeZone,
    remaining: getRemainingDuration(fromDate, transitionDate),
  };
}

/**
 * Calculate Nakshatra and Pada from sidereal Moon longitude.
 *
 * Boundary calculations use a tiny floating-point tolerance
 * to correctly classify mathematically exact boundaries.
 */
export function getNakshatraDetails(siderealLongitude) {
  const longitude = normalizeDegrees(siderealLongitude);

  const nakshatraIndex = Math.min(
  Math.floor(
    (longitude + BOUNDARY_EPSILON_DEGREES) / NAKSHATRA_SPAN
  ),
  26
);

  const nakshatraStart = nakshatraIndex * NAKSHATRA_SPAN;

  const longitudeWithinNakshatra = Math.max(
    0,
    longitude - nakshatraStart
  );

 const padaIndex = Math.min(
  Math.floor(
    (longitudeWithinNakshatra + BOUNDARY_EPSILON_DEGREES) /
      PADA_SPAN
  ),
  3
);

  const padaStart = nakshatraStart + padaIndex * PADA_SPAN;
  const padaEnd = padaStart + PADA_SPAN;

  const nakshatra = NAKSHATRAS[nakshatraIndex];

  return {
    nakshatraIndex,
    nakshatraNumber: nakshatraIndex + 1,
    nameHindi: nakshatra.hindi,
    nameEnglish: nakshatra.english,
    displayName: `${nakshatra.hindi} (${nakshatra.english})`,
    pada: padaIndex + 1,
    siderealLongitude: longitude,
    nakshatraBoundary: {
      start: nakshatraStart,
      end: nakshatraStart + NAKSHATRA_SPAN,
    },
    padaBoundary: {
      start: padaStart,
      end: padaEnd,
    },
  };
}

export async function getNakshatraAt(
  date,
  timeZone = DEFAULT_TIME_ZONE
) {
  const validDate = toValidDate(date);

  if (typeof timeZone !== "string" || !timeZone.trim()) {
    throw new Error("A valid timezone string is required.");
  }

  formatInTimeZone(validDate, timeZone);

  const eph = await getEphemera();
  const { jdUt, jdTt } = getJulianDates(eph, validDate);

  const moon = eph.position(
    Body.Moon,
    jdUt,
    { apparent: true }
  );

  if (
    !moon ||
    !Number.isFinite(moon.longitude) ||
    !Number.isFinite(moon.latitude)
  ) {
    throw new Error("Ephemera returned an invalid Moon position.");
  }

  const ayanamsa = eph.ayanamsaLahiri(jdTt);

  if (!Number.isFinite(ayanamsa)) {
    throw new Error("Ephemera returned an invalid Lahiri Ayanamsa.");
  }

  const siderealLongitude = normalizeDegrees(
    moon.longitude - ayanamsa
  );

  const current = getNakshatraDetails(siderealLongitude);

  const nextPadaBoundary =
    (Math.floor(siderealLongitude / PADA_SPAN) + 1) *
    PADA_SPAN;

  const nextNakshatraBoundary =
    (Math.floor(siderealLongitude / NAKSHATRA_SPAN) + 1) *
    NAKSHATRA_SPAN;

  const nextPadaLongitude = normalizeDegrees(nextPadaBoundary);

  const nextNakshatraLongitude = normalizeDegrees(
    nextNakshatraBoundary
  );

  const [nextPadaTransition, nextNakshatraTransition] =
    await Promise.all([
      findNextCrossing({
        eph,
        targetLongitude: nextPadaLongitude,
        jdUt,
        fromDate: validDate,
        timeZone,
      }),
      findNextCrossing({
        eph,
        targetLongitude: nextNakshatraLongitude,
        jdUt,
        fromDate: validDate,
        timeZone,
      }),
    ]);

  return {
    utc: validDate.toISOString(),
    timeZone,
    coordinateSystem: "geocentric-apparent-ecliptic",
    zodiac: "sidereal",
    ayanamsaSystem: "Lahiri",
    tropicalLongitude: normalizeDegrees(moon.longitude),
    moonLatitude: moon.latitude,
    ayanamsa,
    ...current,
    nextPadaTransition,
    nextNakshatraTransition,
  };
}

export function getNakshatraNames() {
  return NAKSHATRAS.map((item, index) => ({
    number: index + 1,
    hindi: item.hindi,
    english: item.english,
  }));
}


// ============================================================
// PANCHANG YOGA & KARANA ENGINE
// Uses Ephemera + Lahiri Ayanamsa
// ============================================================

const YOGA_SPAN = 360 / 27;
const KARANA_SPAN = 6;
const PANCHANG_TRANSITION_SEARCH_DAYS = 3;
const PANCHANG_SEARCH_STEP_MS = 30 * 60 * 1000;
const PANCHANG_BOUNDARY_EPSILON = 1e-10;

const YOGA_NAMES = [
  "विष्कम्भ",
  "प्रीति",
  "आयुष्मान",
  "सौभाग्य",
  "शोभन",
  "अतिगण्ड",
  "सुकर्मा",
  "धृति",
  "शूल",
  "गण्ड",
  "वृद्धि",
  "ध्रुव",
  "व्याघात",
  "हर्षण",
  "वज्र",
  "सिद्धि",
  "व्यतीपात",
  "वरीयान",
  "परिघ",
  "शिव",
  "सिद्ध",
  "साध्य",
  "शुभ",
  "शुक्ल",
  "ब्रह्म",
  "इन्द्र",
  "वैधृति",
];

const FIXED_KARANA_NAMES = [
  "किंस्तुघ्न",
  "शकुनि",
  "चतुष्पद",
  "नाग",
];

const REPEATING_KARANA_NAMES = [
  "बव",
  "बालव",
  "कौलव",
  "तैतिल",
  "गर",
  "वणिज",
  "विष्टि (भद्रा)",
];

function getYogaIndex(angle) {
  return Math.min(
    26,
    Math.floor(
      (normalizeDegrees(angle) + PANCHANG_BOUNDARY_EPSILON) /
        YOGA_SPAN
    )
  );
}

function getKaranaIndex(elongation) {
  return Math.min(
    59,
    Math.floor(
      (normalizeDegrees(elongation) + PANCHANG_BOUNDARY_EPSILON) /
        KARANA_SPAN
    )
  );
}

function getKaranaName(index) {
  if (index === 0) {
    return FIXED_KARANA_NAMES[0];
  }

  if (index >= 57) {
    return FIXED_KARANA_NAMES[index - 56];
  }

  return REPEATING_KARANA_NAMES[(index - 1) % 7];
}

/**
 * Returns geocentric apparent sidereal Sun and Moon longitudes.
 * Both longitudes use the same Lahiri Ayanamsa.
 */
async function getPanchangAnglesAt(date) {
  const eph = await getEphemera();

  const validDate = toValidDate(date);
  const julianDates = getJulianDates(eph, validDate);

  if (
    !julianDates ||
    !Number.isFinite(julianDates.jdUt) ||
    !Number.isFinite(julianDates.jdTt)
  ) {
    throw new Error("Could not calculate Julian dates for Panchang.");
  }

  const { jdUt, jdTt } = julianDates;

  const [sun, moon] = [
    eph.position(Body.Sun, jdUt, { apparent: true }),
    eph.position(Body.Moon, jdUt, { apparent: true }),
  ];

  if (
    !sun ||
    !moon ||
    !Number.isFinite(sun.longitude) ||
    !Number.isFinite(moon.longitude)
  ) {
    throw new Error(
      "Ephemera returned invalid Sun or Moon positions."
    );
  }

  const ayanamsa = eph.ayanamsaLahiri(jdTt);

  if (!Number.isFinite(ayanamsa)) {
    throw new Error("Could not calculate Lahiri Ayanamsa.");
  }

  const sunSiderealLongitude = normalizeDegrees(
    sun.longitude - ayanamsa
  );

  const moonSiderealLongitude = normalizeDegrees(
    moon.longitude - ayanamsa
  );

  const yogaAngle = normalizeDegrees(
    sunSiderealLongitude + moonSiderealLongitude
  );

  const elongation = normalizeDegrees(
    moonSiderealLongitude - sunSiderealLongitude
  );

  return {
    date: validDate,
    ayanamsa,
    sunSiderealLongitude,
    moonSiderealLongitude,
    yogaAngle,
    elongation,
  };
}

/**
 * Finds the next boundary crossing by evaluating actual
 * astronomical positions and refining the crossing with
 * binary search.
 */
async function findPanchangBoundary({
  fromDate,
  getIndex,
  timeZone,
}) {
  const startDate = toValidDate(fromDate);

  const initialAngles = await getPanchangAnglesAt(startDate);
  const initialIndex = getIndex(initialAngles);

  let previousDate = startDate;
  let bracketEnd = null;

  const searchEnd =
    startDate.getTime() +
    PANCHANG_TRANSITION_SEARCH_DAYS * DAY_MS;

  for (
    let timestamp = startDate.getTime() +
      PANCHANG_SEARCH_STEP_MS;
    timestamp <= searchEnd;
    timestamp += PANCHANG_SEARCH_STEP_MS
  ) {
    const sampleDate = new Date(timestamp);
    const sampleAngles = await getPanchangAnglesAt(sampleDate);

    if (getIndex(sampleAngles) !== initialIndex) {
      bracketEnd = sampleDate;
      break;
    }

    previousDate = sampleDate;
  }

  if (!bracketEnd) {
    throw new Error(
      "Could not find the next Panchang transition within the search limit."
    );
  }

  let low = previousDate.getTime();
  let high = bracketEnd.getTime();

  // Refine transition to approximately one-second precision.
  while (high - low > 1000) {
    const middle = Math.floor((low + high) / 2);
    const middleAngles = await getPanchangAnglesAt(
      new Date(middle)
    );

    if (getIndex(middleAngles) === initialIndex) {
      low = middle;
    } else {
      high = middle;
    }
  }

  const transitionDate = new Date(high);
  const local = formatInTimeZone(transitionDate, timeZone);

  return {
    utc: transitionDate.toISOString(),
    localDate: local.date,
    localTime: local.time,
    localDateTime: local.dateTime,
    timeZone,
    remaining: getRemainingDuration(startDate, transitionDate),
  };
}

/**
 * Calculates current Yoga and Karana and their next
 * transition times for the supplied instant.
 */
export async function getYogaKaranaAt(
  date,
  timeZone = DEFAULT_TIME_ZONE
) {
  const validDate = toValidDate(date);

  if (typeof timeZone !== "string" || !timeZone.trim()) {
    throw new Error("A valid timezone string is required.");
  }

  formatInTimeZone(validDate, timeZone);

  const angles = await getPanchangAnglesAt(validDate);

  const yogaIndex = getYogaIndex(angles.yogaAngle);
  const karanaIndex = getKaranaIndex(angles.elongation);

  const [nextYogaTransition, nextKaranaTransition] =
    await Promise.all([
      findPanchangBoundary({
        fromDate: validDate,
        timeZone,
        getIndex: (value) => getYogaIndex(value.yogaAngle),
      }),

      findPanchangBoundary({
        fromDate: validDate,
        timeZone,
        getIndex: (value) => getKaranaIndex(value.elongation),
      }),
    ]);

  return {
    utc: validDate.toISOString(),
    timeZone,
    ayanamsaSystem: "Lahiri",
    coordinateSystem: "geocentric-apparent-ecliptic",

    yoga: {
      index: yogaIndex,
      number: yogaIndex + 1,
      name: YOGA_NAMES[yogaIndex],
      angle: angles.yogaAngle,
      nextTransition: nextYogaTransition,
    },

    karana: {
      index: karanaIndex,
      number: karanaIndex + 1,
      name: getKaranaName(karanaIndex),
      elongation: angles.elongation,
      nextTransition: nextKaranaTransition,
    },

    calculation: {
      ayanamsa: angles.ayanamsa,
      sunSiderealLongitude: angles.sunSiderealLongitude,
      moonSiderealLongitude: angles.moonSiderealLongitude,
    },
  };
}


