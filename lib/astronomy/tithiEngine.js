
import {
  getSunMoonPosition,
  normalizeDegrees,
} from "./sunMoonPosition.js";

import { formatInTimeZone } from "./timeUtils.js";

const TITHI_NAMES = [
  "प्रतिपदा",
  "द्वितीया",
  "तृतीया",
  "चतुर्थी",
  "पंचमी",
  "षष्ठी",
  "सप्तमी",
  "अष्टमी",
  "नवमी",
  "दशमी",
  "एकादशी",
  "द्वादशी",
  "त्रयोदशी",
  "चतुर्दशी",
  "पूर्णिमा",
];

const DEFAULT_TIME_ZONE = "Asia/Kolkata";

const DEFAULT_LOCATION = Object.freeze({
  latitude: 0,
  longitude: 0,
  elevation: 0,
});

const TITHI_ANGLE = 12;
const SEARCH_LIMIT_HOURS = 48;
const SEARCH_STEP_MINUTES = 30;
const SEARCH_TOLERANCE_MS = 1000;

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

function getForwardAngularDistance(startAngle, currentAngle) {
  return normalizeDegrees(currentAngle - startAngle);
}

function getBackwardAngularDistance(startAngle, currentAngle) {
  return normalizeDegrees(startAngle - currentAngle);
}

/**
 * Calculates geocentric Moon-Sun elongation through
 * the existing Common Astronomy service and fallback pipeline.
 *
 * expectedEngine locks the calculation to the provider
 * selected for the initial Tithi calculation.
 */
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

  const elongation = positions.angularDifferenceDegrees;

  if (!Number.isFinite(elongation)) {
    throw new Error(
      "Unable to calculate valid geocentric Sun-Moon elongation."
    );
  }

  return {
    elongation: normalizeDegrees(elongation),
    selectedEngine: positions.selectedEngine,
  };
}

/**
 * Converts Moon-Sun angular difference into Tithi details.
 *
 * phaseDegrees must be geocentric elongation in degrees.
 * Tithi index ranges from 0 to 29.
 */
export function getTithiDetails(phaseDegrees) {
  if (!Number.isFinite(phaseDegrees)) {
    throw new Error("phaseDegrees must be a finite number.");
  }

  const normalizedPhase = normalizeDegrees(phaseDegrees);

  const tithiIndex = Math.floor(
    normalizedPhase / TITHI_ANGLE
  );

  const safeIndex = Math.min(tithiIndex, 29);

  const paksha =
    safeIndex < 15
      ? "शुक्ल पक्ष"
      : "कृष्ण पक्ष";

  const tithiNumber = (safeIndex % 15) + 1;

  const name =
    tithiNumber === 15
      ? safeIndex < 15
        ? "पूर्णिमा"
        : "अमावस्या"
      : TITHI_NAMES[tithiNumber - 1];

  return {
    tithiIndex: safeIndex,
    tithiNumber,
    paksha,
    name,
    displayName: `${paksha} ${name}`,
    phaseDegrees: normalizedPhase,
  };
}

/**
 * Finds the next 12-degree Tithi boundary.
 *
 * Every sample uses the same Common Astronomy provider.
 * A provider change causes the calculation to fail rather
 * than mixing results from different providers.
 */
async function findNextTithiBoundary({
  startDate,
  startAngle,
  currentIndex,
  timeZone,
  location,
  selectedEngine,
}) {
  const nextBoundaryDegrees =
    ((currentIndex + 1) * TITHI_ANGLE) % 360;

  const targetAdvance = getForwardAngularDistance(
    startAngle,
    nextBoundaryDegrees
  );

  const startTime = startDate.getTime();

  const maxTime =
    startTime +
    SEARCH_LIMIT_HOURS * 60 * 60 * 1000;

  const stepMs = SEARCH_STEP_MINUTES * 60 * 1000;

  let previousTime = startTime;
  let nextTime = null;

  while (previousTime < maxTime) {
    const candidateTime = Math.min(
      previousTime + stepMs,
      maxTime
    );

    const candidate = await getElongation(
      new Date(candidateTime),
      {
        timeZone,
        location,
        expectedEngine: selectedEngine,
      }
    );

    const angularAdvance = getForwardAngularDistance(
      startAngle,
      candidate.elongation
    );

    if (angularAdvance >= targetAdvance) {
      nextTime = candidateTime;
      break;
    }

    previousTime = candidateTime;
  }

  if (nextTime === null) {
    throw new Error(
      "Could not find the next Tithi transition within the search window."
    );
  }

  let low = previousTime;
  let high = nextTime;

  while (high - low > SEARCH_TOLERANCE_MS) {
    const middle = Math.floor((low + high) / 2);

    const calculation = await getElongation(
      new Date(middle),
      {
        timeZone,
        location,
        expectedEngine: selectedEngine,
      }
    );

    const angularAdvance = getForwardAngularDistance(
      startAngle,
      calculation.elongation
    );

    if (angularAdvance >= targetAdvance) {
      high = middle;
    } else {
      low = middle;
    }
  }

  const transitionDate = new Date(high);

  if (
    Number.isNaN(transitionDate.getTime()) ||
    transitionDate.getTime() <= startTime
  ) {
    throw new Error(
      "Calculated Tithi transition is invalid."
    );
  }

  return {
    targetLongitude: nextBoundaryDegrees,
    utc: transitionDate.toISOString(),
  };
}


/**
 * Finds the previous 12-degree Tithi boundary.
 *
 * Searches backward using the same selected Common
 * Astronomy provider used by the initial calculation.
 *
 * Provider changes are not permitted during the search.
 */
async function findPreviousTithiBoundary({
  startDate,
  startAngle,
  currentIndex,
  timeZone,
  location,
  selectedEngine,
}) {
  const previousBoundaryDegrees =
    (currentIndex * TITHI_ANGLE) % 360;

  const targetAdvance = getBackwardAngularDistance(
    startAngle,
    previousBoundaryDegrees
  );

  const startTime = startDate.getTime();

  // Already exactly at the beginning of the current Tithi.
  if (targetAdvance === 0) {
    return {
      targetLongitude: previousBoundaryDegrees,
      utc: startDate.toISOString(),
    };
  }

  const minTime =
    startTime -
    SEARCH_LIMIT_HOURS * 60 * 60 * 1000;

  const stepMs = SEARCH_STEP_MINUTES * 60 * 1000;

  let laterTime = startTime;
  let earlierTime = null;

  // Search backward until the previous boundary is crossed.
  while (laterTime > minTime) {
    const candidateTime = Math.max(
      laterTime - stepMs,
      minTime
    );

    const candidate = await getElongation(
      new Date(candidateTime),
      {
        timeZone,
        location,
        expectedEngine: selectedEngine,
      }
    );

    const angularAdvance = getBackwardAngularDistance(
      startAngle,
      candidate.elongation
    );

    if (angularAdvance >= targetAdvance) {
      earlierTime = candidateTime;
      break;
    }

    laterTime = candidateTime;
  }

  if (earlierTime === null) {
    throw new Error(
      "Could not find the previous Tithi transition within the search window."
    );
  }

  // Binary search:
  // earlierTime = before boundary
  // laterTime   = after boundary
  let low = earlierTime;
  let high = laterTime;

  while (high - low > SEARCH_TOLERANCE_MS) {
    const middle = Math.floor((low + high) / 2);

    const calculation = await getElongation(
      new Date(middle),
      {
        timeZone,
        location,
        expectedEngine: selectedEngine,
      }
    );

    const angularAdvance = getBackwardAngularDistance(
      startAngle,
      calculation.elongation
    );

    if (angularAdvance >= targetAdvance) {
      low = middle;
    } else {
      high = middle;
    }
  }

  const transitionDate = new Date(low);

  if (
    Number.isNaN(transitionDate.getTime()) ||
    transitionDate.getTime() > startTime
  ) {
    throw new Error(
      "Calculated previous Tithi transition is invalid."
    );
  }

  return {
    targetLongitude: previousBoundaryDegrees,
    utc: transitionDate.toISOString(),
  };
}


/**
 * Calculates current Tithi and its next transition.
 *
 * Both current position and boundary search use the
 * same selected Common Astronomy provider.
 */
export async function getTithiAt(
  date,
  timeZone = DEFAULT_TIME_ZONE,
  location = DEFAULT_LOCATION
) {
  const validDate = toValidDate(date);

  if (
    typeof timeZone !== "string" ||
    !timeZone.trim()
  ) {
    throw new Error("A valid timezone string is required.");
  }

  formatInTimeZone(validDate, timeZone);

  const validLocation = {
    latitude: Number(location?.latitude),
    longitude: Number(location?.longitude),
    elevation: Number(location?.elevation ?? 0),
  };

  if (
    !Number.isFinite(validLocation.latitude) ||
    !Number.isFinite(validLocation.longitude) ||
    !Number.isFinite(validLocation.elevation)
  ) {
    throw new Error("A valid astronomy location is required.");
  }

  const initialCalculation = await getElongation(
    validDate,
    {
      timeZone,
      location: validLocation,
    }
  );

  const phaseDegrees = initialCalculation.elongation;

  const currentTithi = getTithiDetails(phaseDegrees);

  const nextTransition = await findNextTithiBoundary({
    startDate: validDate,
    startAngle: phaseDegrees,
    currentIndex: currentTithi.tithiIndex,
    timeZone,
    location: validLocation,
    selectedEngine: initialCalculation.selectedEngine,
  });

const previousTransition = await findPreviousTithiBoundary({
  startDate: validDate,
  startAngle: phaseDegrees,
  currentIndex: currentTithi.tithiIndex,
  timeZone,
  location: validLocation,
  selectedEngine: initialCalculation.selectedEngine,
});

  const transitionDate = new Date(nextTransition.utc);

  const previousTransitionDate = new Date(
  previousTransition.utc
);

const localPreviousTransition = formatInTimeZone(
  previousTransitionDate,
  timeZone
);

  const localTransition = formatInTimeZone(
    transitionDate,
    timeZone
  );

  return {
    utc: validDate.toISOString(),
    timeZone,
    selectedEngine: initialCalculation.selectedEngine,
    coordinateType: "geocentric-ecliptic",
    ...currentTithi,
    previousTransition: {
  ...previousTransition,
  localDate: localPreviousTransition.date,
  localTime: localPreviousTransition.time,
  localDateTime: localPreviousTransition.dateTime,
},

    nextTransition: {
      ...nextTransition,
      localDate: localTransition.date,
      localTime: localTransition.time,
      localDateTime: localTransition.dateTime,
    },
  };
}
