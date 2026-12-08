
import * as Astronomy from "astronomy-engine";
import { normalizeDegrees } from "./sunMoonPosition.js";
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
const TITHI_ANGLE = 12;
const SEARCH_LIMIT_DAYS = 2;

function toValidDate(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date. Pass a valid Date or ISO date string.");
  }

  return date;
}

/**
 * Converts a Moon-Sun angular difference into Tithi details.
 *
 * phaseDegrees must be in degrees.
 * Tithi index ranges from 0 to 29.
 */
export function getTithiDetails(phaseDegrees) {
  if (!Number.isFinite(phaseDegrees)) {
    throw new Error("phaseDegrees must be a finite number.");
  }

  const normalizedPhase = normalizeDegrees(phaseDegrees);
  const tithiIndex = Math.floor(normalizedPhase / TITHI_ANGLE);
  const safeIndex = Math.min(tithiIndex, 29);

  const paksha = safeIndex < 15 ? "शुक्ल पक्ष" : "कृष्ण पक्ष";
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
 * Calculates the current Tithi and searches for its next boundary.
 *
 * SearchMoonPhase finds the next exact 12-degree phase boundary.
 * The returned transition is an astronomical instant in UTC.
 */
export function getTithiAt(date, timeZone = DEFAULT_TIME_ZONE) {
  const validDate = toValidDate(date);

  if (typeof timeZone !== "string" || !timeZone.trim()) {
    throw new Error("A valid timezone string is required.");
  }

  // Validate timezone before performing the astronomical search.
  formatInTimeZone(validDate, timeZone);

  const phaseDegrees = normalizeDegrees(Astronomy.MoonPhase(validDate));
  const currentTithi = getTithiDetails(phaseDegrees);

  // The next boundary is always the next multiple of 12 degrees.
  // Modulo handles the transition from 348 degrees to 0 degrees.
  const nextBoundaryDegrees =
    ((Math.floor(phaseDegrees / TITHI_ANGLE) + 1) * TITHI_ANGLE) % 360;

  const transition = Astronomy.SearchMoonPhase(
    nextBoundaryDegrees,
    validDate,
    SEARCH_LIMIT_DAYS
  );

  if (transition === null) {
    throw new Error(
      "Could not find the next Tithi transition within the search window."
    );
  }

  const transitionDate = transition.date;

  if (
    !(transitionDate instanceof Date) ||
    Number.isNaN(transitionDate.getTime()) ||
    transitionDate.getTime() <= validDate.getTime()
  ) {
    throw new Error("Astronomy Engine returned an invalid Tithi transition.");
  }

  const localTransition = formatInTimeZone(transitionDate, timeZone);

  return {
    utc: validDate.toISOString(),
    timeZone,
    ...currentTithi,
    nextTransition: {
      targetLongitude: nextBoundaryDegrees,
      utc: transitionDate.toISOString(),
      localDate: localTransition.date,
      localTime: localTransition.time,
      localDateTime: localTransition.dateTime,
    },
  };
}
