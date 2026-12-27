
import { getCommonAstronomy } from "./createCommonAstronomy.js";

const DEFAULT_TIME_ZONE = "Asia/Kolkata";

const DEFAULT_LOCATION = Object.freeze({
  latitude: 0,
  longitude: 0,
  elevation: 0,
});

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

function toValidDate(value) {
  const date =
    value instanceof Date
      ? new Date(value.getTime())
      : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid astronomical calculation date.");
  }

  return date;
}

function validateLocation(location) {
  if (
    !location ||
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

function getBodyPosition(result, bodyName) {
  const body = result?.positions?.[bodyName];

  if (!body || typeof body !== "object") {
    throw new Error(
      `Common Astronomy result is missing ${bodyName} position.`
    );
  }

  const siderealLongitude =
    body.siderealLongitude ?? body.longitude;

  if (!Number.isFinite(siderealLongitude)) {
    throw new Error(
      `Invalid ${bodyName} longitude returned by astronomy provider.`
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

/**
 * Calculates geocentric Sun and Moon positions through
 * the existing Common Astronomy provider/fallback pipeline.
 *
 * Provider selection and fallback remain owned by the
 * existing orchestrator and scoped decorator.
 */
export async function getSunMoonPosition(
  date,
  {
    timeZone = DEFAULT_TIME_ZONE,
    location = DEFAULT_LOCATION,
    expectedEngine = null,
  } = {}
) {
  const validDate = toValidDate(date);
  const validLocation = validateLocation(location);

  if (typeof timeZone !== "string" || !timeZone.trim()) {
    throw new Error("A valid timezone string is required.");
  }

  const common = getCommonAstronomy();
  const service = common.service;

  if (
    !service ||
    typeof service.calculateDailyPanchang !== "function"
  ) {
    throw new Error(
      "Common Astronomy Panchang calculation service is unavailable."
    );
  }

  const envelope = await service.calculateDailyPanchang({
    timestampUtc: validDate.toISOString(),
    timezone: timeZone,
    location: validLocation,
    monthSystem: "purnimanta",

    requestedData: {
      sunPosition: true,
      moonPosition: true,
      ayanamsa: true,
    },

    requestedRules: {},
  });

  if (
    !envelope ||
    envelope.status !== "success" ||
    !envelope.result ||
    !envelope.selectedEngine
  ) {
    throw new Error(
      "Common Astronomy could not produce a qualified Sun-Moon calculation."
    );
  }

  if (
    expectedEngine &&
    envelope.selectedEngine !== expectedEngine
  ) {
    throw new Error(
      `Astronomy provider changed during Tithi calculation. Expected ${expectedEngine}, received ${envelope.selectedEngine}.`
    );
  }

  const sun = getBodyPosition(envelope.result, "sun");
  const moon = getBodyPosition(envelope.result, "moon");

  // Prefer tropical longitudes when both are available.
  // Otherwise use both sidereal longitudes from the same provider.
  const useTropical =
    Number.isFinite(sun.tropicalLongitude) &&
    Number.isFinite(moon.tropicalLongitude);

  const sunLongitude = useTropical
    ? sun.tropicalLongitude
    : sun.siderealLongitude;

  const moonLongitude = useTropical
    ? moon.tropicalLongitude
    : moon.siderealLongitude;

  const angularDifferenceDegrees = calculateAngularDifference(
    sunLongitude,
    moonLongitude
  );

  return {
    utc: validDate.toISOString(),

    coordinateType: "geocentric-ecliptic",

    coordinateFrame: useTropical
      ? "tropical"
      : "sidereal",

    selectedEngine: envelope.selectedEngine,

    sun: {
      body: "sun",
      longitude: sunLongitude,
      siderealLongitude: sun.siderealLongitude,
      tropicalLongitude: sun.tropicalLongitude,
      latitude: sun.latitude,
    },

    moon: {
      body: "moon",
      longitude: moonLongitude,
      siderealLongitude: moon.siderealLongitude,
      tropicalLongitude: moon.tropicalLongitude,
      latitude: moon.latitude,
    },

    angularDifferenceDegrees,
  };
}

/**
 * Standalone Sun position helper.
 */
export async function getSunPosition(
  date,
  options = {}
) {
  const positions = await getSunMoonPosition(date, options);
  return positions.sun;
}

/**
 * Standalone Moon position helper.
 */
export async function getMoonPosition(
  date,
  options = {}
) {
  const positions = await getSunMoonPosition(date, options);
  return positions.moon;
}
