
import {
  getAstronomyModuleRequirements,
} from "./astronomyModuleRequirements.js";
import { formatInTimeZone } from "./timeUtils.js";

export const ASTRONOMY_MODULES = Object.freeze({
  DAILY_PANCHANG: "dailyPanchang",
  HINDU_CALENDAR: "hinduCalendar",
  VRAT_FESTIVALS: "vratFestivals",
  SHUBH_MUHURAT: "shubhMuhurta",
  JANAM_KUNDALI: "janamKundali",
  KUNDALI_MILAN: "kundaliMilan",
});

const DEFAULT_TIME_ZONE = "Asia/Kolkata";

// These calculations are geocentric. Location is accepted as an optional
// argument for the service contract; callers can supply their configured
// location. The neutral coordinates do not affect geocentric positions.
const DEFAULT_LOCATION = Object.freeze({
  latitude: 0,
  longitude: 0,
  elevation: 0,
});
let activeAstronomyService = null;
const NAKSHATRA_SPAN = 360 / 27;
const PADA_SPAN = 360 / 108;
const BOUNDARY_EPSILON_DEGREES = 1e-10;
const SEARCH_LIMIT_DAYS = 3;
const SEARCH_STEP_MS = 2 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const YOGA_SPAN = 360 / 27;
const KARANA_SPAN = 6;
const YOGA_KARANA_SEARCH_DAYS = 3;
const YOGA_KARANA_SEARCH_STEP_MS = 2 * 60 * 60 * 1000;
const PANCHANG_BOUNDARY_EPSILON = 1e-10;
const SOLAR_INGRESS_SEARCH_DAYS = 370;
const SOLAR_INGRESS_SEARCH_STEP_MS = 6 * 60 * 60 * 1000;
const SOLAR_INGRESS_BOUNDARY_SPAN = 30;
const VISHTI_KARANA_INDICES = new Set([
  7, 14, 21, 28, 35, 42, 49, 56,
]);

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

export function normalizeDegrees(degrees) {
  if (!Number.isFinite(degrees)) {
    throw new Error("Angle must be a finite number.");
  }

  const normalized = degrees % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

function toValidDate(value) {
  const date =
    value instanceof Date
      ? new Date(value.getTime())
      : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(
      "Invalid date. Pass a valid Date or ISO date string."
    );
  }

  return date;
}

function validateTimeZone(timeZone) {
  if (typeof timeZone !== "string" || !timeZone.trim()) {
    throw new Error("A valid timezone string is required.");
  }

  return timeZone;
}

function validateLocation(location) {
  if (
    !location ||
    typeof location !== "object" ||
    !Number.isFinite(Number(location.latitude)) ||
    !Number.isFinite(Number(location.longitude))
  ) {
    throw new Error("A valid astronomy location is required.");
  }

  return {
    latitude: Number(location.latitude),
    longitude: Number(location.longitude),
    elevation: Number(location.elevation ?? 0),
  };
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

/**
 * Every position request goes through the Common Astronomy Service.
 * The service/orchestrator owns provider fallback and qualification.
 */

async function calculatePanchangEnvelope(
  date,
  timeZone,
  location,
  calculateDailyPanchangFn = activeAstronomyService?.calculateDailyPanchang
) {
  const validDate = toValidDate(date);
  const timezone = validateTimeZone(timeZone);
  const validLocation = validateLocation(location);

  if (typeof calculateDailyPanchangFn !== "function") {
    throw new Error(
      "A valid Common Astronomy calculation function is required."
    );
  }

  const envelope = await calculateDailyPanchangFn({
    timestampUtc: validDate.toISOString(),
    timezone,
    location: validLocation,
    monthSystem: "purnimanta",
    requestedData: {},
    requestedRules: {},
  });

  if (
    !envelope ||
    envelope.status !== "success" ||
    !envelope.result ||
    !envelope.selectedEngine
  ) {
    throw new Error(
      "Common Astronomy did not return a successful qualified calculation."
    );
  }

  return {
    result: envelope.result,
    selectedEngine: envelope.selectedEngine,
  };
}

function getPosition(result, bodyName) {
  const positions = result.positions;

  if (!positions || typeof positions !== "object") {
    throw new Error("Astronomy result does not contain planetary positions.");
  }

  const body = positions[bodyName];

  if (!body || typeof body !== "object") {
    throw new Error(
      `Astronomy result is missing the ${bodyName} position.`
    );
  }

  const siderealLongitude =
    body.siderealLongitude ?? body.longitude;

  if (!Number.isFinite(siderealLongitude)) {
    throw new Error(
      `Astronomy provider returned an invalid ${bodyName} longitude.`
    );
  }

  return {
    siderealLongitude: normalizeDegrees(siderealLongitude),
    tropicalLongitude: Number.isFinite(body.tropicalLongitude)
      ? normalizeDegrees(body.tropicalLongitude)
      : null,
    latitude: Number.isFinite(body.latitude)
      ? body.latitude
      : null,
  };
}

function getAyanamsa(result) {
  const value =
    result.ayanamsa?.degrees ??
    result.ayanamsa?.value ??
    result.ayanamsa;

  return Number.isFinite(value) ? value : null;
}

async function getNakshatraSiderealPosition(
  date,
  timeZone,
  location,
  expectedEngine = null
) {
  const calculation = await calculatePanchangEnvelope(
    date,
    timeZone,
    location
  );

  if (
    expectedEngine &&
    calculation.selectedEngine !== expectedEngine
  ) {
    throw new Error(
      `Astronomy provider changed during Nakshatra calculation. Expected ${expectedEngine}, received ${calculation.selectedEngine}.`
    );
  }

  const moon = getPosition(calculation.result, "moon");

  return {
    ...moon,
    ayanamsa: getAyanamsa(calculation.result),
    selectedEngine: calculation.selectedEngine,
  };
}

export function getNakshatraDetails(siderealLongitude) {
  const longitude = normalizeDegrees(siderealLongitude);

  const nakshatraIndex = Math.min(
    Math.floor(
      (longitude + BOUNDARY_EPSILON_DEGREES) /
        NAKSHATRA_SPAN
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
      end: padaStart + PADA_SPAN,
    },
  };
}

async function findNextCrossing({
  targetLongitude,
  fromDate,
  timeZone,
  location,
  selectedEngine,
}) {
  const startDate = toValidDate(fromDate);

  const initial = await getNakshatraSiderealPosition(
    startDate,
    timeZone,
    location,
    selectedEngine
  );

  const targetDistance = normalizeDegrees(
    targetLongitude - initial.siderealLongitude
  );

  if (targetDistance <= BOUNDARY_EPSILON_DEGREES) {
    throw new Error("Invalid or non-future Nakshatra boundary.");
  }

  const hasCrossed = async (date) => {
    const position = await getNakshatraSiderealPosition(
      date,
      timeZone,
      location,
      selectedEngine
    );

    const progress = normalizeDegrees(
      position.siderealLongitude - initial.siderealLongitude
    );

    return progress >= targetDistance;
  };

  let previousDate = startDate;
  let bracketEnd = null;

  const searchEnd =
    startDate.getTime() + SEARCH_LIMIT_DAYS * DAY_MS;

  for (
    let timestamp = startDate.getTime() + SEARCH_STEP_MS;
    timestamp <= searchEnd;
    timestamp += SEARCH_STEP_MS
  ) {
    const sampleDate = new Date(timestamp);

    if (await hasCrossed(sampleDate)) {
      bracketEnd = sampleDate;
      break;
    }

    previousDate = sampleDate;
  }

  if (!bracketEnd) {
    throw new Error(
      `Could not find the next Moon longitude crossing at ${targetLongitude} degrees.`
    );
  }

  let low = previousDate.getTime();
  let high = bracketEnd.getTime();

  while (high - low > 1000) {
    const middle = Math.floor((low + high) / 2);

    if (await hasCrossed(new Date(middle))) {
      high = middle;
    } else {
      low = middle;
    }
  }

  const transitionDate = new Date(high);

  if (transitionDate.getTime() <= startDate.getTime()) {
    throw new Error("Calculated Nakshatra boundary is not in the future.");
  }

  const local = formatInTimeZone(transitionDate, timeZone);

  return {
    targetLongitude,
    utc: transitionDate.toISOString(),
    localDate: local.date,
    localTime: local.time,
    localDateTime: local.dateTime,
    timeZone,
    remaining: getRemainingDuration(startDate, transitionDate),
  };
}

export async function getNakshatraAt(
  date,
  timeZone = DEFAULT_TIME_ZONE,
  location = DEFAULT_LOCATION
) {
  const validDate = toValidDate(date);
  validateTimeZone(timeZone);
  formatInTimeZone(validDate, timeZone);

  const validLocation = validateLocation(location);

  const position = await getNakshatraSiderealPosition(
    validDate,
    timeZone,
    validLocation
  );

  const current = getNakshatraDetails(
    position.siderealLongitude
  );

  const nextPadaBoundary =
    (Math.floor(position.siderealLongitude / PADA_SPAN) + 1) *
    PADA_SPAN;

  const nextNakshatraBoundary =
    (Math.floor(position.siderealLongitude / NAKSHATRA_SPAN) + 1) *
    NAKSHATRA_SPAN;

  const [nextPadaTransition, nextNakshatraTransition] =
    await Promise.all([
      findNextCrossing({
        targetLongitude: normalizeDegrees(nextPadaBoundary),
        fromDate: validDate,
        timeZone,
        location: validLocation,
        selectedEngine: position.selectedEngine,
      }),
      findNextCrossing({
        targetLongitude: normalizeDegrees(nextNakshatraBoundary),
        fromDate: validDate,
        timeZone,
        location: validLocation,
        selectedEngine: position.selectedEngine,
      }),
    ]);

  return {
    utc: validDate.toISOString(),
    timeZone,
    coordinateSystem: "geocentric-ecliptic",
    zodiac: "sidereal",
    ayanamsaSystem: "Lahiri",
    tropicalLongitude: position.tropicalLongitude,
    moonLatitude: position.latitude,
    ayanamsa: position.ayanamsa,
    selectedEngine: position.selectedEngine,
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

async function getPanchangAnglesAt(
  date,
  timeZone,
  location,
  expectedEngine = null
) {
  const calculation = await calculatePanchangEnvelope(
    date,
    timeZone,
    location
  );

  if (
    expectedEngine &&
    calculation.selectedEngine !== expectedEngine
  ) {
    throw new Error(
      `Astronomy provider changed during Yoga/Karana calculation. Expected ${expectedEngine}, received ${calculation.selectedEngine}.`
    );
  }

  const sun = getPosition(calculation.result, "sun");
  const moon = getPosition(calculation.result, "moon");

  const sunSiderealLongitude = sun.siderealLongitude;
  const moonSiderealLongitude = moon.siderealLongitude;

  return {
    date: toValidDate(date),
    selectedEngine: calculation.selectedEngine,
    ayanamsa: getAyanamsa(calculation.result),
    sunSiderealLongitude,
    moonSiderealLongitude,
    yogaAngle: normalizeDegrees(
      sunSiderealLongitude + moonSiderealLongitude
    ),
    elongation: normalizeDegrees(
      moonSiderealLongitude - sunSiderealLongitude
    ),
  };
}

async function findPanchangBoundary({
  fromDate,
  getIndex,
  getTargetAngle,
  boundaryCount,
  timeZone,
  location,
  selectedEngine,
}) {
  const startDate = toValidDate(fromDate);

  if (
    typeof getIndex !== "function" ||
    typeof getTargetAngle !== "function" ||
    !Number.isInteger(boundaryCount) ||
    boundaryCount < 1
  ) {
    throw new Error("Invalid Panchang boundary configuration.");
  }

  const initialAngles = await getPanchangAnglesAt(
    startDate,
    timeZone,
    location,
    selectedEngine
  );

  const initialIndex = getIndex(initialAngles);

  if (
    !Number.isInteger(initialIndex) ||
    initialIndex < 0 ||
    initialIndex >= boundaryCount
  ) {
    throw new Error("Invalid current Panchang boundary index.");
  }

  const targetIndex = (initialIndex + 1) % boundaryCount;
  const targetAngleDegrees = normalizeDegrees(
    getTargetAngle(targetIndex)
  );

  let previousDate = startDate;
  let bracketEnd = null;

  const searchEnd =
    startDate.getTime() +
    YOGA_KARANA_SEARCH_DAYS * DAY_MS;

  for (
    let timestamp =
      startDate.getTime() + YOGA_KARANA_SEARCH_STEP_MS;
    timestamp <= searchEnd;
    timestamp += YOGA_KARANA_SEARCH_STEP_MS
  ) {
    const sampleDate = new Date(timestamp);

    const sampleAngles = await getPanchangAnglesAt(
      sampleDate,
      timeZone,
      location,
      selectedEngine
    );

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

  while (high - low > 1000) {
    const middle = Math.floor((low + high) / 2);

    const middleAngles = await getPanchangAnglesAt(
      new Date(middle),
      timeZone,
      location,
      selectedEngine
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
    currentIndex: initialIndex,
    targetIndex,
    targetAngleDegrees,
    targetLongitude: targetAngleDegrees,
    utc: transitionDate.toISOString(),
    localDate: local.date,
    localTime: local.time,
    localDateTime: local.dateTime,
    timeZone,
    remaining: getRemainingDuration(startDate, transitionDate),
  };
}

function getLocalTransition(date, timeZone) {
  const local = formatInTimeZone(date, timeZone);

  return {
    utc: date.toISOString(),
    localDate: local.date,
    localTime: local.time,
    localDateTime: local.dateTime,
    timeZone,
  };
}

async function findPreviousKaranaBoundary({
  fromDate,
  timeZone,
  location,
  selectedEngine,
}) {
  const startDate = toValidDate(fromDate);
  const initialAngles = await getPanchangAnglesAt(
    startDate,
    timeZone,
    location,
    selectedEngine
  );

  const initialIndex = getKaranaIndex(
    initialAngles.elongation
  );

  let previousDate = startDate;
  let bracketStart = null;

  const searchEnd =
    startDate.getTime() -
    YOGA_KARANA_SEARCH_DAYS * DAY_MS;

  for (
    let timestamp =
      startDate.getTime() - YOGA_KARANA_SEARCH_STEP_MS;
    timestamp >= searchEnd;
    timestamp -= YOGA_KARANA_SEARCH_STEP_MS
  ) {
    const sampleDate = new Date(timestamp);

    const sampleAngles = await getPanchangAnglesAt(
      sampleDate,
      timeZone,
      location,
      selectedEngine
    );

    if (getKaranaIndex(sampleAngles.elongation) !== initialIndex) {
      bracketStart = sampleDate;
      break;
    }

    previousDate = sampleDate;
  }

  if (!bracketStart) {
    throw new Error(
      "Could not find the previous Karana transition."
    );
  }

  let low = bracketStart.getTime();
  let high = previousDate.getTime();

  while (high - low > 1000) {
    const middle = Math.floor((low + high) / 2);

    const angles = await getPanchangAnglesAt(
      new Date(middle),
      timeZone,
      location,
      selectedEngine
    );

    if (getKaranaIndex(angles.elongation) === initialIndex) {
      high = middle;
    } else {
      low = middle;
    }
  }

  return new Date(high);
}

async function findNextKaranaBoundary({
  fromDate,
  timeZone,
  location,
  selectedEngine,
}) {
  return findPanchangBoundary({
    fromDate,
    timeZone,
    location,
    selectedEngine,
    boundaryCount: 60,
    getIndex: (value) =>
      getKaranaIndex(value.elongation),
    getTargetAngle: (targetIndex) =>
      targetIndex * KARANA_SPAN,
  });
}

/**
 * Calculates the actual Vishti (Bhadra) interval containing
 * the supplied instant.
 *
 * Returns null when the supplied instant is not inside Vishti.
 */
async function calculateCurrentBhadraInterval({
  date,
  timeZone,
  location,
  selectedEngine,
}) {
  const validDate = toValidDate(date);

  const angles = await getPanchangAnglesAt(
    validDate,
    timeZone,
    location,
    selectedEngine
  );

  const karanaIndex = getKaranaIndex(
    angles.elongation
  );

  if (!VISHTI_KARANA_INDICES.has(karanaIndex)) {
    return null;
  }

  const [startDate, endTransition] = await Promise.all([
    findPreviousKaranaBoundary({
      fromDate: validDate,
      timeZone,
      location,
      selectedEngine,
    }),
    findNextKaranaBoundary({
      fromDate: validDate,
      timeZone,
      location,
      selectedEngine,
    }),
  ]);

  const endDate = new Date(endTransition.utc);

  const start = getLocalTransition(startDate, timeZone);
  const end = getLocalTransition(endDate, timeZone);

  return {
    status: "FOUND",
    karana: "VISHTI",
    name: "विष्टि (भद्रा)",
    startUtc: start.utc,
    endUtc: end.utc,
    start,
    end,
  };
}

export async function getYogaKaranaAt(
  date,
  timeZone = DEFAULT_TIME_ZONE,
  location = DEFAULT_LOCATION
) {
  const validDate = toValidDate(date);
  validateTimeZone(timeZone);
  formatInTimeZone(validDate, timeZone);

  const validLocation = validateLocation(location);

  const angles = await getPanchangAnglesAt(
    validDate,
    timeZone,
    validLocation
  );

  const yogaIndex = getYogaIndex(angles.yogaAngle);
  const karanaIndex = getKaranaIndex(angles.elongation);

  const [nextYogaTransition, nextKaranaTransition] =
    await Promise.all([
      findPanchangBoundary({
        fromDate: validDate,
        timeZone,
        location: validLocation,
        selectedEngine: angles.selectedEngine,
        boundaryCount: 27,
        getIndex: (value) => getYogaIndex(value.yogaAngle),
        getTargetAngle: (targetIndex) =>
          targetIndex * YOGA_SPAN,
      }),
      findPanchangBoundary({
        fromDate: validDate,
        timeZone,
        location: validLocation,
        selectedEngine: angles.selectedEngine,
        boundaryCount: 60,
        getIndex: (value) => getKaranaIndex(value.elongation),
        getTargetAngle: (targetIndex) =>
          targetIndex * KARANA_SPAN,
      }),
    ]);

  return {
    utc: validDate.toISOString(),
    timeZone,
    ayanamsaSystem: "Lahiri",
    coordinateSystem: "geocentric-apparent-ecliptic",
    selectedEngine: angles.selectedEngine,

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

export function createAstronomyService({ orchestrator } = {}) {
  if (!orchestrator || typeof orchestrator.calculate !== "function") {
    throw new TypeError(
      "A valid astronomy orchestrator with calculate() method is required."
    );
  }

  const ALL_NINE_PLANETS = Object.freeze([
    "sun",
    "moon",
    "mars",
    "mercury",
    "jupiter",
    "venus",
    "saturn",
    "rahu",
    "ketu",
  ]);

   function buildBaseRequest({
    module,
    timestampUtc,
    timezone,
    location,
    positionType = "geocentric",
    requestedData = {},
    requestedRules = {},
    requestedBodies = [],
    nodeMode,
    additionalOptions = {},
  }) {
    const requirements = getAstronomyModuleRequirements(module);

    const validDate = toValidDate(timestampUtc);
    const validTimezone = validateTimeZone(
      timezone ?? DEFAULT_TIME_ZONE
    );
    const validLocation = validateLocation(location);

    const requiredData = Object.fromEntries(
      requirements.astronomy.requiredData.map((field) => [
        field,
        true,
      ])
    );

    const requiredRules = Object.fromEntries(
      (requirements.rules?.requiredData ?? []).map((field) => [
        field,
        true,
      ])
    );

    return {
      profile: requirements.profile,
      timestampUtc: validDate.toISOString(),
      timezone: validTimezone,
      location: validLocation,
      ayanamsa: "Lahiri",
      coordinateSystem: "sidereal",
      positionType,
     requestedBodies: [
        ...new Set([
          ...requirements.astronomy.requiredBodies,
          ...requestedBodies,
        ]),
      ],
      ...(nodeMode !== undefined ? { nodeMode } : {}),

      options: {
        module,

        requestedData: {
          ...requestedData,
          ...requiredData,
        },

        requestedRules: {
          ...requestedRules,
          ...requiredRules,
        },

        ...additionalOptions,
      },
    };
  }

   function buildDailyPanchangRequest(input = {}) {
    return buildBaseRequest({
      module: ASTRONOMY_MODULES.DAILY_PANCHANG,
      timestampUtc: input.timestampUtc,
      timezone: input.timezone,
      location: input.location,
      requestedData: input.requestedData,
      requestedRules: input.requestedRules,
      requestedBodies: input.requestedBodies,
      additionalOptions: {
        monthSystem: input.monthSystem ?? "purnimanta",
      },
    });
  }

  function buildHinduCalendarRequest(input = {}) {
  return buildBaseRequest({
    module: ASTRONOMY_MODULES.HINDU_CALENDAR,
    timestampUtc: input.timestampUtc,
    timezone: input.timezone,
    location: input.location,
    requestedData: input.requestedData,
    requestedRules: input.requestedRules,
    requestedBodies: input.requestedBodies,
    additionalOptions: {
      monthSystem: input.monthSystem ?? "purnimanta",
      regionalRuleSet: input.regionalRuleSet,
      calendarRuleSet: input.calendarRuleSet,
    },
  });
}

 function buildVratFestivalRequest(input = {}) {
  return buildBaseRequest({
    module: ASTRONOMY_MODULES.VRAT_FESTIVALS,
    timestampUtc: input.timestampUtc,
    timezone: input.timezone,
    location: input.location,
    requestedData: input.requestedData,
    requestedRules: input.requestedRules,
    requestedBodies: input.requestedBodies,
    additionalOptions: {
      monthSystem: input.monthSystem ?? "purnimanta",
      regionalRuleSet: input.regionalRuleSet,
      calendarRuleSet: input.calendarRuleSet,
    },
  });
}

function buildPanchangOperationRequest(input = {}) {
  const module =
    input.module ?? ASTRONOMY_MODULES.DAILY_PANCHANG;

  switch (module) {
    case ASTRONOMY_MODULES.DAILY_PANCHANG:
      return buildDailyPanchangRequest(input);

    case ASTRONOMY_MODULES.HINDU_CALENDAR:
      return buildHinduCalendarRequest(input);

    case ASTRONOMY_MODULES.VRAT_FESTIVALS:
      return buildVratFestivalRequest(input);

    default:
      throw new Error(
        `Unsupported atomic Panchang module: ${module}`
      );
  }
}

  function buildMuhurtaRequest(input = {}) {
  const request = buildBaseRequest({
    module: ASTRONOMY_MODULES.SHUBH_MUHURAT,
    timestampUtc: input.timestampUtc,
    timezone: input.timezone,
    location: input.location,
    positionType: "geocentric",
    requestedData: input.requestedData,
    requestedRules: input.requestedRules,
    nodeMode: input.nodeMode,
    additionalOptions: {
      rules: input.rules ?? {},
    },
  });

  return {
    ...request,
    timeWindow: input.timeWindow,
    muhurtaType: input.muhurtaType ?? "general",
  };
}

  function buildJanamKundaliRequest(input = {}) {
    const person = input.person;

    if (!person || typeof person !== "object") {
      throw new TypeError(
        "Janam Kundali requires a valid person object."
      );
    }

    return {
      ...buildBaseRequest({
        module: ASTRONOMY_MODULES.JANAM_KUNDALI,
        timestampUtc: person.birthTimestampUtc,
        timezone: person.timezone,
        location: person.location,
        positionType: "topocentric",
        requestedData: input.requestedData,
        requestedRules: input.requestedRules,
        nodeMode: input.nodeMode,
        additionalOptions: {
          houseSystem: input.houseSystem ?? null,
          dashaSystem: input.dashaSystem ?? null,
        },
      }),
      localDate: person.localDate,
      localTime: person.localTime,
    };
  }

  function buildKundaliMilanRequest(person, input = {}) {
    if (!person || typeof person !== "object") {
      throw new TypeError(
        "Kundali Milan requires valid person details."
      );
    }

    return {
      ...buildBaseRequest({
        module: ASTRONOMY_MODULES.KUNDALI_MILAN,
        timestampUtc: person.birthTimestampUtc,
        timezone: person.timezone,
        location: person.location,
        positionType: "topocentric",
        requestedData: input.requestedData,
        requestedRules: input.requestedRules,
        nodeMode: input.nodeMode,
        additionalOptions: {
          houseSystem: input.houseSystem ?? null,
          dashaSystem: input.dashaSystem ?? null,
        },
      }),
      localDate: person.localDate,
      localTime: person.localTime,
    };
  }

  async function calculateDailyPanchang(input = {}) {
    return orchestrator.calculate(
      buildDailyPanchangRequest(input)
    );
  }

  async function calculateDailyPanchangOperation({
  input = {},
  execute,
} = {}) {
  if (typeof execute !== "function") {
    throw new TypeError(
      "A valid Panchang operation callback is required."
    );
  }

  if (typeof orchestrator.calculateOperation !== "function") {
    throw new TypeError(
      "A valid astronomy orchestrator with calculateOperation() method is required for atomic Panchang operations."
    );
  }

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    throw new TypeError(
      "A valid atomic Panchang request object is required."
    );
  }

  const operationModule =
    input.module ?? ASTRONOMY_MODULES.DAILY_PANCHANG;

  // Initial request retains the original module identity
  // and its complete module-specific requirements.
  const initialRequest = buildPanchangOperationRequest({
    ...input,
    module: operationModule,
  });

  return orchestrator.calculateOperation({
    request: initialRequest,

    execute: async ({ engine, calculate }) => {
      if (typeof calculate !== "function") {
        throw new TypeError(
          "Atomic astronomy calculation callback is unavailable."
        );
      }

      if (
        typeof engine !== "string" ||
        !engine.trim()
      ) {
        throw new Error(
          "Atomic operation did not identify its pinned provider."
        );
      }

      const calculateDailyPanchang = async (
        subInput = {}
      ) => {
        if (
          !subInput ||
          typeof subInput !== "object" ||
          Array.isArray(subInput)
        ) {
          throw new TypeError(
            "A valid Panchang sub-request object is required."
          );
        }

        // Preserve the initial operation's module identity.
        // A sub-request cannot silently switch modules.
        const subRequest = buildPanchangOperationRequest({
          ...subInput,
          module: operationModule,
        });

        const result = await calculate(subRequest);

        return {
          status: "success",
          result,
          selectedEngine: engine,
        };
      };

      return execute({
        engine,
        calculateDailyPanchang,
      });
    },
  });
}

  async function calculateHinduCalendar(input = {}) {
    return orchestrator.calculate(
      buildHinduCalendarRequest(input)
    );
  }

  async function calculateVratFestivals(input = {}) {
    return orchestrator.calculate(
      buildVratFestivalRequest(input)
    );
  }

  async function calculateShubhMuhurta(input = {}) {
    return orchestrator.calculate(
      buildMuhurtaRequest(input)
    );
  }

  async function calculateJanamKundali(input = {}) {
    return orchestrator.calculate(
      buildJanamKundaliRequest(input)
    );
  }

   async function calculateKundaliMilan(input = {}) {
    if (
      typeof orchestrator.calculateOperation !== "function"
    ) {
      throw new TypeError(
        "Kundali Milan requires an atomic astronomy operation."
      );
    }

    const requestA = buildKundaliMilanRequest(
      input.personA,
      input
    );

    const requestB = buildKundaliMilanRequest(
      input.personB,
      input
    );

    return orchestrator.calculateOperation({
      request: requestA,

      execute: async ({ engine, calculate }) => {
        if (typeof calculate !== "function") {
          throw new TypeError(
            "Atomic astronomy calculation callback is unavailable."
          );
        }

        // Both birth charts are calculated by the same pinned provider.
        const resultA = await calculate(requestA);
        const resultB = await calculate(requestB);

        return {
          personA: resultA,
          personB: resultB,
          selectedEngine: engine,
          matchingMethod: input.matchingMethod ?? "ashtakoota",
          includeManglikAnalysis:
            input.includeManglikAnalysis ?? true,
        };
      },
    });
  }

    async function calculateForModule(
    moduleName,
    input = {}
  ) {
    switch (moduleName) {
      case ASTRONOMY_MODULES.DAILY_PANCHANG:
        return calculateDailyPanchang(input);

      case ASTRONOMY_MODULES.HINDU_CALENDAR:
        return calculateHinduCalendar(input);

      case ASTRONOMY_MODULES.VRAT_FESTIVALS:
        return calculateVratFestivals(input);

      case ASTRONOMY_MODULES.SHUBH_MUHURAT:
        return calculateShubhMuhurta(input);

      case ASTRONOMY_MODULES.JANAM_KUNDALI:
        return calculateJanamKundali(input);

      case ASTRONOMY_MODULES.KUNDALI_MILAN:
        return calculateKundaliMilan(input);

      default:
        throw new Error(
          `Unsupported astronomy module: ${moduleName}`
        );
    }
  }

  const service = Object.freeze({
    calculateDailyPanchang,
    calculateDailyPanchangOperation,
    calculateHinduCalendar,
    calculateVratFestivals,
    calculateShubhMuhurta,
    calculateJanamKundali,
    calculateKundaliMilan,
     calculateForModule,
  });

  activeAstronomyService = service;

  return service;
}