
import { getCommonAstronomy } from "./createCommonAstronomy.js";
import { formatInTimeZone } from "./timeUtils.js";

const DEFAULT_TIME_ZONE = "Asia/Kolkata";

const DEFAULT_PANCHANG_LOCATION = Object.freeze({
  name: "Ambedkar Nagar, Uttar Pradesh, India",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: DEFAULT_TIME_ZONE,
});

const NAKSHATRA_SPAN = 360 / 27;
const PADA_SPAN = 360 / 108;
const BOUNDARY_EPSILON_DEGREES = 1e-10;
const SEARCH_LIMIT_DAYS = 3;
const SEARCH_STEP_MS = 30 * 60 * 1000;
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

const YOGA_SPAN = 360 / 27;
const KARANA_SPAN = 6;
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

const REQUESTED_DATA = Object.freeze({
  sunPosition: true,
  moonPosition: true,
  ayanamsa: true,
});

const REQUESTED_RULES = Object.freeze({
  paksha: true,
  lunarMonth: true,
});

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

function validateTimeZone(timeZone) {
  if (typeof timeZone !== "string" || !timeZone.trim()) {
    throw new Error("A valid timezone string is required.");
  }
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

function getElapsedDuration(fromDate, transitionDate) {
  const totalMilliseconds =
    fromDate.getTime() - transitionDate.getTime();

  if (totalMilliseconds <= 0) {
    throw new Error(
      "Previous transition must occur before the requested instant."
    );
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


function getSiderealLongitude(position, bodyName) {
  if (!position || typeof position !== "object") {
    throw new Error(`Astronomy result is missing the ${bodyName} position.`);
  }

  const longitude =
    Number.isFinite(position.siderealLongitude)
      ? position.siderealLongitude
      : position.longitude;

  if (!Number.isFinite(longitude)) {
    throw new Error(
      `Astronomy result has an invalid sidereal ${bodyName} longitude.`
    );
  }

  return normalizeDegrees(longitude);
}

function getAyanamsaDegrees(result) {
  const degrees = result?.ayanamsa?.degrees;

  if (!Number.isFinite(degrees)) {
    throw new Error("Astronomy result is missing valid Lahiri ayanamsa.");
  }

  return degrees;
}

function createCalculationSession({
  service,
  timeZone,
  location,
}) {
  if (
  !service ||
  typeof service.calculateDailyPanchang !== "function"
) {
  throw new Error(
    "NakshatraEngine requires a service with calculateDailyPanchang()."
  );
}
  let selectedEngine = null;

  async function calculate(date) {
    const validDate = toValidDate(date);

    const envelope = await service.calculateDailyPanchang({
  timestampUtc: validDate.toISOString(),
  timezone: timeZone,
  location: {
    latitude: location.latitude,
    longitude: location.longitude,
    elevation: location.elevation,
  },
  monthSystem: "purnimanta",
  requestedData: { ...REQUESTED_DATA },
  requestedRules: { ...REQUESTED_RULES },
});

    if (!envelope || envelope.status !== "success") {
      const details = envelope?.errors?.join("; ");
      throw new Error(
        `Common Astronomy calculation failed${
          details ? `: ${details}` : "."
        }`
      );
    }

    if (
      typeof envelope.selectedEngine !== "string" ||
      !envelope.selectedEngine.trim()
    ) {
      throw new Error(
        "Common Astronomy did not identify the selected calculation engine."
      );
    }

    const result = envelope.result;

    if (!result || result.status !== "success") {
      throw new Error(
        "Common Astronomy returned an unsuccessful astronomy result."
      );
    }

    const resultEngine = result.metadata?.engine;

    if (resultEngine !== envelope.selectedEngine) {
      throw new Error(
        "Selected engine does not match the result's calculation engine."
      );
    }

    if (selectedEngine === null) {
      selectedEngine = envelope.selectedEngine;
    } else if (selectedEngine !== envelope.selectedEngine) {
      throw new Error(
        `Astronomy provider changed during one transition search: ` +
        `${selectedEngine} -> ${envelope.selectedEngine}. ` +
        "Mixed-provider calculations are not allowed."
      );
    }

    const sun = result.positions?.sun;
    const moon = result.positions?.moon;

    const sunSiderealLongitude = getSiderealLongitude(sun, "Sun");
    const moonSiderealLongitude = getSiderealLongitude(moon, "Moon");
    const ayanamsa = getAyanamsaDegrees(result);

    const sunTropicalLongitude = Number.isFinite(sun.tropicalLongitude)
      ? normalizeDegrees(sun.tropicalLongitude)
      : normalizeDegrees(sunSiderealLongitude + ayanamsa);

    const moonTropicalLongitude = Number.isFinite(moon.tropicalLongitude)
      ? normalizeDegrees(moon.tropicalLongitude)
      : normalizeDegrees(moonSiderealLongitude + ayanamsa);

    if (!Number.isFinite(moon.latitude)) {
      throw new Error("Astronomy result has an invalid Moon latitude.");
    }

    return {
      date: validDate,
      selectedEngine: envelope.selectedEngine,
      attempts: envelope.attempts ?? [],
      ayanamsa,
      sunSiderealLongitude,
      moonSiderealLongitude,
      sunTropicalLongitude,
      moonTropicalLongitude,
      moonLatitude: moon.latitude,
      yogaAngle: normalizeDegrees(
        sunSiderealLongitude + moonSiderealLongitude
      ),
      elongation: normalizeDegrees(
        moonSiderealLongitude - sunSiderealLongitude
      ),
    };
  }

  return Object.freeze({
    calculate,
    getSelectedEngine: () => selectedEngine,
  });
}

function createDefaultService() {
  return getCommonAstronomy().service;
}

/**
 * Factory is exported so integration tests can inject a real
 * Common Astronomy service backed by test providers.
 */
export function createNakshatraEngine({
  service = null,
  location = DEFAULT_PANCHANG_LOCATION,
} = {}) {
    const activeService = service ?? createDefaultService();
  if (
    !location ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    !Number.isFinite(location.elevation)
  ) {
    throw new Error("A valid Panchang calculation location is required.");
  }

  async function getPositionAt(session, date) {
    const value = await session.calculate(date);

    return {
      ...value,
      siderealLongitude: value.moonSiderealLongitude,
      tropicalLongitude: value.moonTropicalLongitude,
    };
  }

  async function findNextMoonCrossing({
    session,
    targetLongitude,
    fromDate,
    timeZone,
  }) {
    const startDate = toValidDate(fromDate);
    const initial = await getPositionAt(session, startDate);

    const targetDistance = normalizeDegrees(
      targetLongitude - initial.siderealLongitude
    );

    if (
      !Number.isFinite(targetDistance) ||
      targetDistance <= BOUNDARY_EPSILON_DEGREES
    ) {
      throw new Error("Invalid or non-future Nakshatra boundary.");
    }

    async function hasCrossed(date) {
      const position = await getPositionAt(session, date);

      const progress = normalizeDegrees(
        position.siderealLongitude - initial.siderealLongitude
      );

      return progress >= targetDistance;
    }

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

  async function getNakshatraAt(
    date,
    timeZone = DEFAULT_TIME_ZONE
  ) {
    const validDate = toValidDate(date);
    validateTimeZone(timeZone);
    formatInTimeZone(validDate, timeZone);

    const session = createCalculationSession({
  service: activeService,
  timeZone,
  location,
});

    const position = await getPositionAt(session, validDate);
    const current = getNakshatraDetails(position.siderealLongitude);

    const nextPadaIndex =
      Math.floor(
        (position.siderealLongitude + BOUNDARY_EPSILON_DEGREES) /
          PADA_SPAN
      ) + 1;

    const nextNakshatraIndex =
      Math.floor(
        (position.siderealLongitude + BOUNDARY_EPSILON_DEGREES) /
          NAKSHATRA_SPAN
      ) + 1;


      const previousPadaIndex =
  Math.floor(
    (position.siderealLongitude + BOUNDARY_EPSILON_DEGREES) /
      PADA_SPAN
  );

const previousNakshatraIndex =
  Math.floor(
    (position.siderealLongitude + BOUNDARY_EPSILON_DEGREES) /
      NAKSHATRA_SPAN
  );

const previousPadaLongitude = normalizeDegrees(
  previousPadaIndex * PADA_SPAN
);

const previousNakshatraLongitude = normalizeDegrees(
  previousNakshatraIndex * NAKSHATRA_SPAN
);
    const nextPadaLongitude = normalizeDegrees(
      nextPadaIndex * PADA_SPAN
    );

    const nextNakshatraLongitude = normalizeDegrees(
      nextNakshatraIndex * NAKSHATRA_SPAN
    );

    const [
  previousPadaTransition,
  nextPadaTransition,
  previousNakshatraTransition,
  nextNakshatraTransition,
] = await Promise.all([
  findPreviousMoonCrossing({
    session,
    targetLongitude: previousPadaLongitude,
    fromDate: validDate,
    timeZone,
    boundarySpan: PADA_SPAN,
  }),

  findNextMoonCrossing({
    session,
    targetLongitude: nextPadaLongitude,
    fromDate: validDate,
    timeZone,
  }),

  findPreviousMoonCrossing({
    session,
    targetLongitude: previousNakshatraLongitude,
    fromDate: validDate,
    timeZone,
    boundarySpan: NAKSHATRA_SPAN,
  }),

  findNextMoonCrossing({
    session,
    targetLongitude: nextNakshatraLongitude,
    fromDate: validDate,
    timeZone,
  }),
]);
    return {
      utc: validDate.toISOString(),
      timeZone,
      coordinateSystem: "geocentric-ecliptic",
      zodiac: "sidereal",
      ayanamsaSystem: "Lahiri",
      selectedEngine: session.getSelectedEngine(),
      tropicalLongitude: position.tropicalLongitude,
      moonLatitude: position.moonLatitude,
      ayanamsa: position.ayanamsa,
      ...current,
     previousPadaTransition,
nextPadaTransition,
previousNakshatraTransition,
nextNakshatraTransition,
    };
  }


  async function findPreviousMoonCrossing({
  session,
  targetLongitude,
  fromDate,
  timeZone,
  boundarySpan,
}) {
  const startDate = toValidDate(fromDate);
  const initial = await getPositionAt(session, startDate);

  let targetDistance = normalizeDegrees(
    initial.siderealLongitude - targetLongitude
  );

  // If the requested instant is exactly on a boundary,
  // find the preceding boundary, not the same instant.
  if (targetDistance <= BOUNDARY_EPSILON_DEGREES) {
    targetDistance = boundarySpan;
  }

  if (
    !Number.isFinite(targetDistance) ||
    targetDistance <= 0
  ) {
    throw new Error("Invalid previous Nakshatra boundary.");
  }

  async function hasCrossedBackward(date) {
    const position = await getPositionAt(session, date);

    const progress = normalizeDegrees(
      initial.siderealLongitude - position.siderealLongitude
    );

    return progress >= targetDistance;
  }

  let previousDate = startDate;
  let bracketStart = null;

  const searchStart =
    startDate.getTime() - SEARCH_LIMIT_DAYS * DAY_MS;

  for (
    let timestamp = startDate.getTime() - SEARCH_STEP_MS;
    timestamp >= searchStart;
    timestamp -= SEARCH_STEP_MS
  ) {
    const sampleDate = new Date(timestamp);

    if (await hasCrossedBackward(sampleDate)) {
      bracketStart = sampleDate;
      break;
    }

    previousDate = sampleDate;
  }

  if (!bracketStart) {
    throw new Error(
      `Could not find the previous Moon longitude crossing at ${targetLongitude} degrees.`
    );
  }

  // Earlier side has crossed; later side has not crossed.
  let low = bracketStart.getTime();
  let high = previousDate.getTime();

  while (high - low > 1000) {
    const middle = Math.floor((low + high) / 2);

    if (await hasCrossedBackward(new Date(middle))) {
      low = middle;
    } else {
      high = middle;
    }
  }

  const transitionDate = new Date(high);

  if (transitionDate.getTime() >= startDate.getTime()) {
    throw new Error(
      "Calculated Nakshatra boundary is not in the past."
    );
  }

  const local = formatInTimeZone(transitionDate, timeZone);

  return {
    targetLongitude,
    utc: transitionDate.toISOString(),
    localDate: local.date,
    localTime: local.time,
    localDateTime: local.dateTime,
    timeZone,
    elapsed: getElapsedDuration(startDate, transitionDate),
  };
}

  async function getYogaKaranaAt(
    date,
    timeZone = DEFAULT_TIME_ZONE
  ) {
    const validDate = toValidDate(date);
    validateTimeZone(timeZone);
    formatInTimeZone(validDate, timeZone);

   const session = createCalculationSession({
  service: activeService,
  timeZone,
  location,
});

    const angles = await session.calculate(validDate);

    const yogaIndex = getYogaIndex(angles.yogaAngle);
    const karanaIndex = getKaranaIndex(angles.elongation);

    const [
  previousYogaTransition,
  nextYogaTransition,
  previousKaranaTransition,
  nextKaranaTransition,
] = await Promise.all([
  findPreviousPanchangBoundary({
    session,
    fromDate: validDate,
    timeZone,
    boundaryCount: 27,
    getIndex: (value) => getYogaIndex(value.yogaAngle),
    getTargetAngle: (targetIndex) =>
      targetIndex * YOGA_SPAN,
  }),

  findPanchangBoundary({
    session,
    fromDate: validDate,
    timeZone,
    boundaryCount: 27,
    getIndex: (value) => getYogaIndex(value.yogaAngle),
    getTargetAngle: (targetIndex) =>
      targetIndex * YOGA_SPAN,
  }),

  findPreviousPanchangBoundary({
    session,
    fromDate: validDate,
    timeZone,
    boundaryCount: 60,
    getIndex: (value) => getKaranaIndex(value.elongation),
    getTargetAngle: (targetIndex) =>
      targetIndex * KARANA_SPAN,
  }),

  findPanchangBoundary({
    session,
    fromDate: validDate,
    timeZone,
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
      selectedEngine: session.getSelectedEngine(),

      yoga: {
  index: yogaIndex,
  number: yogaIndex + 1,
  name: YOGA_NAMES[yogaIndex],
  angle: angles.yogaAngle,
  previousTransition: previousYogaTransition,
  nextTransition: nextYogaTransition,
},

karana: {
  index: karanaIndex,
  number: karanaIndex + 1,
  name: getKaranaName(karanaIndex),
  elongation: angles.elongation,
  previousTransition: previousKaranaTransition,
  nextTransition: nextKaranaTransition,
},

      calculation: {
        ayanamsa: angles.ayanamsa,
        sunSiderealLongitude: angles.sunSiderealLongitude,
        moonSiderealLongitude: angles.moonSiderealLongitude,
      },
    };
  }

  return Object.freeze({
    getNakshatraAt,
    getYogaKaranaAt,
  });
}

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

async function findPanchangBoundary({
  session,
  fromDate,
  getIndex,
  getTargetAngle,
  boundaryCount,
  timeZone,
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

  const initialAngles = await session.calculate(startDate);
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
    startDate.getTime() + SEARCH_LIMIT_DAYS * DAY_MS;

  for (
    let timestamp = startDate.getTime() + SEARCH_STEP_MS;
    timestamp <= searchEnd;
    timestamp += SEARCH_STEP_MS
  ) {
    const sampleDate = new Date(timestamp);
    const sampleAngles = await session.calculate(sampleDate);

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
    const middleAngles = await session.calculate(new Date(middle));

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

let defaultEngine = null;

function getDefaultEngine() {
  if (!defaultEngine) {
    defaultEngine = createNakshatraEngine({
      service: getCommonAstronomy().service,
    });
  }

  return defaultEngine;
}

async function findPreviousPanchangBoundary({
  session,
  fromDate,
  getIndex,
  getTargetAngle,
  boundaryCount,
  timeZone,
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

  const initialAngles = await session.calculate(startDate);
  const initialIndex = getIndex(initialAngles);

  if (
    !Number.isInteger(initialIndex) ||
    initialIndex < 0 ||
    initialIndex >= boundaryCount
  ) {
    throw new Error("Invalid current Panchang boundary index.");
  }

  const targetIndex =
    (initialIndex - 1 + boundaryCount) % boundaryCount;

  const targetAngleDegrees = normalizeDegrees(
    getTargetAngle(initialIndex)
  );

  let previousDate = startDate;
  let bracketStart = null;

  const searchStart =
    startDate.getTime() - SEARCH_LIMIT_DAYS * DAY_MS;

  for (
    let timestamp = startDate.getTime() - SEARCH_STEP_MS;
    timestamp >= searchStart;
    timestamp -= SEARCH_STEP_MS
  ) {
    const sampleDate = new Date(timestamp);
    const sampleAngles = await session.calculate(sampleDate);

    if (getIndex(sampleAngles) !== initialIndex) {
      bracketStart = sampleDate;
      break;
    }

    previousDate = sampleDate;
  }

  if (!bracketStart) {
    throw new Error(
      "Could not find the previous Panchang transition within the search limit."
    );
  }

  let low = bracketStart.getTime();
  let high = previousDate.getTime();

  while (high - low > 1000) {
    const middle = Math.floor((low + high) / 2);
    const middleAngles = await session.calculate(new Date(middle));

    if (getIndex(middleAngles) !== initialIndex) {
      low = middle;
    } else {
      high = middle;
    }
  }

  const transitionDate = new Date(high);

  if (transitionDate.getTime() >= startDate.getTime()) {
    throw new Error(
      "Calculated Panchang boundary is not in the past."
    );
  }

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
    elapsed: getElapsedDuration(startDate, transitionDate),
  };
}

export async function getNakshatraAt(
  date,
  timeZone = DEFAULT_TIME_ZONE
) {
  return getDefaultEngine().getNakshatraAt(date, timeZone);
}

export async function getYogaKaranaAt(
  date,
  timeZone = DEFAULT_TIME_ZONE
) {
  return getDefaultEngine().getYogaKaranaAt(date, timeZone);
}

export function getNakshatraNames() {
  return NAKSHATRAS.map((item, index) => ({
    number: index + 1,
    hindi: item.hindi,
    english: item.english,
  }));
}
