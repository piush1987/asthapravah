
import * as Astronomy from "astronomy-engine";

/**
 * Astronomy Engine adapter
 *
 * Responsibilities:
 * - Create a geographic observer.
 * - Calculate Sun/Moon rise and set times.
 * - Handle events that do not occur within the search window.
 *
 * All returned event times are UTC ISO strings.
 * Local timezone conversion belongs to the Panchang presentation layer.
 */

const BODIES = {
  sun: Astronomy.Body.Sun,
  moon: Astronomy.Body.Moon,
};

function validateLocation({ latitude, longitude, elevation = 0 }) {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error("Invalid latitude. Expected a number from -90 to 90.");
  }

  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error("Invalid longitude. Expected a number from -180 to 180.");
  }

  if (!Number.isFinite(elevation) || elevation < 0) {
    throw new Error("Invalid elevation. Expected a non-negative number.");
  }

  return { latitude, longitude, elevation };
}

export function createObserver(location) {
  const validLocation = validateLocation(location);

  return new Astronomy.Observer(
    validLocation.latitude,
    validLocation.longitude,
    validLocation.elevation
  );
}

/**
 * Finds the next rise or set event.
 *
 * @param {Object} options
 * @param {"sun"|"moon"} options.body
 * @param {"rise"|"set"} options.event
 * @param {Object} options.location
 * @param {string|Date} options.dateStart
 * @param {number} [options.limitDays=1]
 *
 * @returns {{
 *   body: string,
 *   event: string,
 *   found: boolean,
 *   time: string|null,
 *   timeScale: "UTC"
 * }}
 */
export function findRiseSet({
  body,
  event,
  location,
  dateStart,
  limitDays = 1,
}) {
  const selectedBody = BODIES[body];

  if (!selectedBody) {
    throw new Error('Invalid body. Use "sun" or "moon".');
  }

  if (event !== "rise" && event !== "set") {
    throw new Error('Invalid event. Use "rise" or "set".');
  }

  if (
    typeof limitDays !== "number" ||
    !Number.isFinite(limitDays) ||
    limitDays <= 0
  ) {
    throw new Error("limitDays must be a positive number.");
  }

  const startDate =
    dateStart instanceof Date ? dateStart : new Date(dateStart);

  if (Number.isNaN(startDate.getTime())) {
    throw new Error("Invalid dateStart. Pass a valid Date or ISO date string.");
  }

  const observer = createObserver(location);

  // Astronomy Engine: +1 = rise, -1 = set.
  const direction = event === "rise" ? +1 : -1;

  const result = Astronomy.SearchRiseSet(
    selectedBody,
    observer,
    direction,
    startDate,
    limitDays
  );

  // A rise or set event may not occur within the requested time window.
  if (result === null) {
    return {
      body,
      event,
      found: false,
      time: null,
      timeScale: "UTC",
    };
  }

  return {
    body,
    event,
    found: true,
    time: result.date.toISOString(),
    timeScale: "UTC",
  };
}

export function getSunriseSunset(options) {
  return {
    sunrise: findRiseSet({
      ...options,
      body: "sun",
      event: "rise",
    }),
    sunset: findRiseSet({
      ...options,
      body: "sun",
      event: "set",
    }),
  };
}

export function getMoonriseMoonset(options) {
  return {
    moonrise: findRiseSet({
      ...options,
      body: "moon",
      event: "rise",
      limitDays: 2,
    }),

    moonset: findRiseSet({
      ...options,
      body: "moon",
      event: "set",
      limitDays: 2,
    }),
  };
}