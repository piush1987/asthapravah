
import {
  getSunriseSunset,
  getMoonriseMoonset,
} from "./astronomyEngine.js";

import {
  getIndiaDayUtcRange,
  formatInTimeZone,
} from "./timeUtils.js";

const TIME_ZONE = "Asia/Kolkata";

/**
 * Adds Indian local date and time to a UTC astronomy event.
 * The original UTC result is preserved.
 */
function addLocalTime(event, utcRange) {
  if (!event.found || !event.time) {
    return {
      ...event,
      localDate: null,
      localTime: null,
      localDateTime: null,
    };
  }

  const eventMilliseconds = new Date(event.time).getTime();
  const startMilliseconds = new Date(utcRange.startUtc).getTime();
  const endMilliseconds = new Date(utcRange.endUtc).getTime();

  // An event must belong to the requested Indian calendar day.
  if (
    eventMilliseconds < startMilliseconds ||
    eventMilliseconds >= endMilliseconds
  ) {
    throw new Error(
      `Astronomy event falls outside the requested Indian day: ${event.time}`
    );
  }

  const local = formatInTimeZone(event.time, TIME_ZONE);

  return {
    ...event,
    localDate: local.date,
    localTime: local.time,
    localDateTime: local.dateTime,
  };
}

/**
 * Calculates Sun and Moon rise/set events for one Indian calendar day.
 *
 * @param {Object} options
 * @param {string} options.localDate - YYYY-MM-DD in India
 * @param {Object} options.location - latitude, longitude, elevation
 *
 * @returns {Object} Daily astronomy data with UTC and IST values
 */
export function getDailyAstronomy({ localDate, location }) {
  if (!localDate) {
    throw new Error("localDate is required in YYYY-MM-DD format.");
  }

  if (!location || typeof location !== "object") {
    throw new Error("A valid geographic location is required.");
  }

  // Converts Indian midnight boundaries to UTC.
  const utcRange = getIndiaDayUtcRange(localDate);

  const searchOptions = {
    location,
    dateStart: utcRange.startUtc,
    limitDays: 1,
  };

  const sunEvents = getSunriseSunset(searchOptions);
  const moonEvents = getMoonriseMoonset(searchOptions);

  return {
    date: localDate,
    timeZone: TIME_ZONE,
    utcRange,
    sunrise: addLocalTime(sunEvents.sunrise, utcRange),
    sunset: addLocalTime(sunEvents.sunset, utcRange),
    moonrise: addLocalTime(moonEvents.moonrise, utcRange),
    moonset: addLocalTime(moonEvents.moonset, utcRange),
  };
}
