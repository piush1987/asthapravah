
import * as Astronomy from "astronomy-engine";

/**
 * Sun and Moon geocentric ecliptic position utilities.
 *
 * Longitude values are normalized to [0, 360).
 * The angular difference is Moon longitude - Sun longitude.
 * This difference is useful as the basis for Tithi calculations.
 */

function toValidDate(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date. Pass a valid Date or ISO date string.");
  }

  return date;
}

export function normalizeDegrees(degrees) {
  if (!Number.isFinite(degrees)) {
    throw new Error("Angle must be a finite number.");
  }

  return ((degrees % 360) + 360) % 360;
}

export function calculateAngularDifference(
  firstLongitude,
  secondLongitude
) {
  if (
    !Number.isFinite(firstLongitude) ||
    !Number.isFinite(secondLongitude)
  ) {
    throw new Error("Both longitudes must be finite numbers.");
  }

  return normalizeDegrees(secondLongitude - firstLongitude);
}

/**
 * Returns geocentric ecliptic coordinates of the Sun.
 */
export function getSunPosition(date) {
  const validDate = toValidDate(date);
  const position = Astronomy.SunPosition(validDate);

  return {
    body: "sun",
    longitude: normalizeDegrees(position.elon),
    latitude: position.elat,
    utc: validDate.toISOString(),
    coordinateType: "geocentric-ecliptic",
  };
}

/**
 * Returns geocentric ecliptic coordinates of the Moon.
 */
export function getMoonPosition(date) {
  const validDate = toValidDate(date);
  const position = Astronomy.EclipticGeoMoon(validDate);

  return {
    body: "moon",
    longitude: normalizeDegrees(position.lon),
    latitude: position.lat,
    utc: validDate.toISOString(),
    coordinateType: "geocentric-ecliptic",
  };
}

/**
 * Returns Sun and Moon positions plus their angular difference.
 *
 * angularDifferenceDegrees = Moon longitude - Sun longitude,
 * normalized to [0, 360).
 */
export function getSunMoonPosition(date) {
  const validDate = toValidDate(date);

  const sun = getSunPosition(validDate);
  const moon = getMoonPosition(validDate);

  const angularDifferenceDegrees = calculateAngularDifference(
    sun.longitude,
    moon.longitude
  );

  return {
    utc: validDate.toISOString(),
    coordinateType: "geocentric-ecliptic",
    sun,
    moon,
    angularDifferenceDegrees,
  };
}
