
import { getSunMoonPosition } from "../astronomy/sunMoonPosition.js";

const MINUTE_MS = 60 * 1000;

const DEFAULT_SEARCH_HOURS = 48;
const DEFAULT_STEP_MINUTES = 30;
const DEFAULT_TOLERANCE_MS = 1000;

function normalizeDegrees(value) {
  return ((value % 360) + 360) % 360;
}

function validateDate(value) {
  let date;

  if (value instanceof Date) {
    date = new Date(value.getTime());
  } else if (typeof value === "string") {
    const hasTimezone =
      /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);

    if (!hasTimezone) {
      throw new TypeError(
        "Date string must include a timezone, such as Z or +05:30."
      );
    }

    date = new Date(value);
  } else {
    throw new TypeError(
      "dateInput must be a Date object or timezone-aware ISO date string."
    );
  }

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("A valid date is required.");
  }

  return date;
}

function validateOptions(options) {
  if (
    !options ||
    typeof options !== "object" ||
    Array.isArray(options)
  ) {
    throw new TypeError("options must be a valid object.");
  }

  const searchHours =
    options.searchHours ?? DEFAULT_SEARCH_HOURS;

  const stepMinutes =
    options.stepMinutes ?? DEFAULT_STEP_MINUTES;

  const toleranceMs =
    options.toleranceMs ?? DEFAULT_TOLERANCE_MS;

  if (
    !Number.isFinite(searchHours) ||
    searchHours <= 0 ||
    searchHours > 720
  ) {
    throw new RangeError(
      "searchHours must be greater than 0 and at most 720."
    );
  }

  if (
    !Number.isFinite(stepMinutes) ||
    stepMinutes <= 0 ||
    stepMinutes > 1440
  ) {
    throw new RangeError(
      "stepMinutes must be greater than 0 and at most 1440."
    );
  }

  if (
    !Number.isFinite(toleranceMs) ||
    toleranceMs < 1 ||
    toleranceMs > 60000
  ) {
    throw new RangeError(
      "toleranceMs must be between 1 and 60000."
    );
  }

  return {
    searchHours,
    stepMinutes,
    toleranceMs,
  };
}

async function getElongation(
  date,
  {
    timeZone,
    location,
    expectedEngine = null,
  }
) {
  const positions = await getSunMoonPosition(date, {
    timeZone,
    location,
    expectedEngine,
  });

  if (
    !positions ||
    !Number.isFinite(positions.angularDifferenceDegrees) ||
    !positions.selectedEngine
  ) {
    throw new Error(
      "Unable to calculate a valid Sun-Moon angular separation."
    );
  }

  return {
    angle: normalizeDegrees(
      positions.angularDifferenceDegrees
    ),
    selectedEngine: positions.selectedEngine,
    coordinateFrame: positions.coordinateFrame,
  };
}

function getForwardAngularDistance(startAngle, currentAngle) {
  return normalizeDegrees(currentAngle - startAngle);
}

async function findBoundary({
  startDate,
  startAngle,
  currentIndex,
  intervalDegrees,
  searchHours,
  stepMinutes,
  toleranceMs,
  timeZone,
  location,
  expectedEngine,
}) {
  const targetAngle = normalizeDegrees(
    (currentIndex + 1) * intervalDegrees
  );

  const targetAdvance = normalizeDegrees(
    targetAngle - startAngle
  );

  let previousTime = startDate.getTime();
  let nextTime = null;

  const maxTime =
    previousTime + searchHours * 60 * MINUTE_MS;

  const stepMs = stepMinutes * MINUTE_MS;

  while (previousTime < maxTime) {
    const candidateTime = Math.min(
      previousTime + stepMs,
      maxTime
    );

    const candidateDate = new Date(candidateTime);

    const candidate = await getElongation(candidateDate, {
      timeZone,
      location,
      expectedEngine,
    });

    const angularAdvance = getForwardAngularDistance(
      startAngle,
      candidate.angle
    );

    if (angularAdvance >= targetAdvance) {
      nextTime = candidateTime;
      break;
    }

    previousTime = candidateTime;
  }

  if (nextTime === null) {
    return {
      found: false,
      time: null,
      timeScale: "UTC",
      targetAngleDegrees: targetAngle,
      intervalDegrees,
      accuracyToleranceMs: toleranceMs,
      selectedEngine: expectedEngine,
    };
  }

  let low = previousTime;
  let high = nextTime;

  while (high - low > toleranceMs) {
    const middle = Math.floor((low + high) / 2);

    const middleResult = await getElongation(
      new Date(middle),
      {
        timeZone,
        location,
        expectedEngine,
      }
    );

    const angularAdvance = getForwardAngularDistance(
      startAngle,
      middleResult.angle
    );

    if (angularAdvance >= targetAdvance) {
      high = middle;
    } else {
      low = middle;
    }
  }

  return {
    found: true,
    time: new Date(high).toISOString(),
    timeScale: "UTC",
    targetAngleDegrees: targetAngle,
    intervalDegrees,
    accuracyToleranceMs: toleranceMs,
    selectedEngine: expectedEngine,
  };
}

export async function calculateAstronomyBoundaries(
  dateInput,
  options = {}
) {
  const date = validateDate(dateInput);
  const settings = validateOptions(options);

  const timeZone =
    options.timeZone ?? "Asia/Kolkata";

  const location =
    options.location ?? {
      latitude: 0,
      longitude: 0,
      elevation: 0,
    };

  if (
    typeof timeZone !== "string" ||
    !timeZone.trim()
  ) {
    throw new TypeError("A valid timezone string is required.");
  }

  // Initial calculation selects the provider for this
  // entire boundary calculation.
  const initialResult = await getElongation(date, {
    timeZone,
    location,
  });

  const startAngle = initialResult.angle;
  const selectedEngine = initialResult.selectedEngine;

  // Use one consistent index calculation for both
  // returned indices and next-boundary searches.
  const tithiIndex = Math.floor(startAngle / 12);
  const karanaIndex = Math.floor(startAngle / 6);

  const sharedBoundaryOptions = {
    ...settings,
    startDate: date,
    startAngle,
    timeZone,
    location,
    expectedEngine: selectedEngine,
  };

  const tithiBoundary = await findBoundary({
    ...sharedBoundaryOptions,
    currentIndex: tithiIndex,
    intervalDegrees: 12,
  });

  const karanaBoundary = await findBoundary({
    ...sharedBoundaryOptions,
    currentIndex: karanaIndex,
    intervalDegrees: 6,
  });

  const warnings = [
    "Boundary times are calculated from geocentric Sun-Moon angular separation.",
    "Boundary timing accuracy depends on the selected ephemeris and search tolerance.",
    "This module does not calculate sidereal Nakshatra or Yoga boundaries.",
  ];

  if (!tithiBoundary.found) {
    warnings.push(
      "Next Tithi boundary was not found within the configured search window."
    );
  }

  if (!karanaBoundary.found) {
    warnings.push(
      "Next Karana boundary was not found within the configured search window."
    );
  }

  return {
    engine: selectedEngine,
    source: "common-astronomy",

    inputUtc: date.toISOString(),

    startingElongationDegrees: startAngle,

    coordinateType: "geocentric-ecliptic",
    coordinateFrame: initialResult.coordinateFrame,

    selectedEngine,

    tithi: {
      currentIndex: tithiIndex,
      nextBoundary: tithiBoundary,
    },

    karana: {
      currentIndex: karanaIndex,
      nextBoundary: karanaBoundary,
    },

    calculationMethod: "geocentric-angular-separation",

    searchSettings: {
      searchHours: settings.searchHours,
      stepMinutes: settings.stepMinutes,
      toleranceMs: settings.toleranceMs,
    },

    warnings,
  };
}
