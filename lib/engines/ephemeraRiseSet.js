
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

const DAY_MS = 86400000;
const STEP_MS = 5 * 60 * 1000;
const SEARCH_TOLERANCE_MS = 1000;

const ASTRONOMICAL_UNIT_KM = 149597870.7;
const MOON_RADIUS_KM = 1737.4;

const SUN_HORIZON_THRESHOLD = -0.833;
const MOON_REFRACTION_THRESHOLD = 0.5667;

function normalizeDegrees(value) {
  return ((value % 360) + 360) % 360;
}

function isValidDate(date) {
  return date instanceof Date && Number.isFinite(date.getTime());
}

function getTimeZoneFormatter(timezone) {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
  } catch {
    throw new RangeError(`Invalid timezone: ${timezone}`);
  }
}

function getZonedParts(date, formatter) {
  const parts = formatter.formatToParts(date);
  const values = {};

  for (const part of parts) {
    if (part.type !== 'literal') {
      values[part.type] = Number(part.value);
    }
  }

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

function getTimeZoneOffset(date, formatter) {
  const parts = getZonedParts(date, formatter);

  const zonedAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );

  return zonedAsUtc - date.getTime();
}

/**
 * Converts a local wall-clock time in an IANA timezone to UTC.
 * Iterative offset resolution also handles ordinary DST transitions.
 */
function zonedDateTimeToUtc(parts, formatter) {
  const wallTime = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour ?? 0,
    parts.minute ?? 0,
    parts.second ?? 0
  );

  let candidate = wallTime;

  for (let i = 0; i < 6; i++) {
    const offset = getTimeZoneOffset(
      new Date(candidate),
      formatter
    );

    const nextCandidate = wallTime - offset;

    if (nextCandidate === candidate) {
      break;
    }

    candidate = nextCandidate;
  }

  const result = new Date(candidate);

  if (!isValidDate(result)) {
    throw new RangeError('Could not resolve local date to UTC.');
  }

  return result;
}

function getLocalCalendarDate(date, formatter, inputDate) {
  // A date-only string represents a local calendar date,
  // not a UTC instant.
  if (
    typeof inputDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(inputDate)
  ) {
    const [year, month, day] = inputDate.split('-').map(Number);

    const check = new Date(Date.UTC(year, month - 1, day));

    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() + 1 !== month ||
      check.getUTCDate() !== day
    ) {
      throw new RangeError('Invalid calendar date.');
    }

    return { year, month, day };
  }

  const parts = getZonedParts(date, formatter);

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
  };
}

function getNextCalendarDate({ year, month, day }) {
  const next = new Date(Date.UTC(year, month - 1, day + 1));

  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function toJulianDate(eph, date) {
  const result = eph.utcToJd(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds() + date.getUTCMilliseconds() / 1000
  );

  if (!result || !Number.isFinite(result.jdUt)) {
    throw new Error('Ephemera could not convert UTC date to Julian Date.');
  }

  return result.jdUt;
}

function getDecimalYear(date) {
  const year = date.getUTCFullYear();

  const yearStart = Date.UTC(year, 0, 1);
  const nextYearStart = Date.UTC(year + 1, 0, 1);

  return year +
    (date.getTime() - yearStart) /
    (nextYearStart - yearStart);
}

function getAltitude(eph, body, date, location) {
  const jdUt = toJulianDate(eph, date);
  const year = getDecimalYear(date);

  const position = eph.topocentric(
    body,
    jdUt,
    location.longitude,
    location.latitude,
    location.elevation ?? 0,
    { year }
  );

  if (
    !position ||
    !Number.isFinite(position.longitude) ||
    !Number.isFinite(position.latitude)
  ) {
    return null;
  }

  const jdTt = eph.utToTt(jdUt, year);

  if (!Number.isFinite(jdTt)) {
    return null;
  }

  const equatorial = eph.eclipticToEquatorial(
    position.longitude,
    position.latitude,
    jdTt
  );

  if (
    !equatorial ||
    !Number.isFinite(equatorial.rightAscension) ||
    !Number.isFinite(equatorial.declination)
  ) {
    return null;
  }

  const siderealTime = eph.siderealTime(jdUt);

  if (!Number.isFinite(siderealTime)) {
    return null;
  }

  const localSiderealTime = normalizeDegrees(
    siderealTime + location.longitude
  );

  const hourAngle = normalizeDegrees(
    localSiderealTime - equatorial.rightAscension + 180
  ) - 180;

  const latitude = location.latitude * DEG;
  const declination = equatorial.declination * DEG;
  const hourAngleRad = hourAngle * DEG;

  const sinAltitude =
    Math.sin(latitude) * Math.sin(declination) +
    Math.cos(latitude) * Math.cos(declination) *
    Math.cos(hourAngleRad);

  return Math.asin(
    Math.max(-1, Math.min(1, sinAltitude))
  ) * RAD;
}

/**
 * Moonrise/set threshold:
 * Standard atmospheric refraction plus the Moon's apparent
 * semidiameter. Topocentric position already accounts for
 * observer parallax.
 */
function getMoonHorizonThreshold(position) {
  if (
    !position ||
    !Number.isFinite(position.distance) ||
    position.distance <= 0
  ) {
    return null;
  }

  const distanceKm = position.distance * ASTRONOMICAL_UNIT_KM;

  const ratio = MOON_RADIUS_KM / distanceKm;

  const semidiameter = Math.asin(
    Math.max(-1, Math.min(1, ratio))
  ) * RAD;

  return -(MOON_REFRACTION_THRESHOLD + semidiameter);
}

function getThreshold(eph, body, Body, date, location) {
  if (body === Body.Sun) {
    return SUN_HORIZON_THRESHOLD;
  }

  if (body === Body.Moon) {
    const jdUt = toJulianDate(eph, date);
    const year = getDecimalYear(date);

    const position = eph.topocentric(
      body,
      jdUt,
      location.longitude,
      location.latitude,
      location.elevation ?? 0,
      { year }
    );

    return getMoonHorizonThreshold(position);
  }

  throw new TypeError('Unsupported celestial body.');
}

function findCrossing(
  eph,
  body,
  start,
  end,
  location,
  threshold,
  direction
) {
  if (!Number.isFinite(threshold)) {
    return {
      status: 'NOT_AVAILABLE',
      time: null,
      reason: 'The horizon threshold is unavailable.',
    };
  }

  function sampleAltitude(time) {
    try {
      const altitude = getAltitude(
        eph,
        body,
        new Date(time),
        location
      );

      if (!Number.isFinite(altitude)) {
        return {
          valid: false,
          value: null,
          reason: 'Altitude calculation returned an invalid value.',
        };
      }

      return { valid: true, value: altitude, reason: null };
    } catch (error) {
      return {
        valid: false,
        value: null,
        reason: error instanceof Error
          ? error.message
          : 'Unknown altitude calculation failure.',
      };
    }
  }

  let previousTime = start.getTime();
  const firstSample = sampleAltitude(previousTime);

  if (!firstSample.valid) {
    return {
      status: 'CALCULATION_FAILED',
      time: null,
      reason: firstSample.reason,
    };
  }

  let previousAltitude = firstSample.value;
  let currentTime = Math.min(previousTime + STEP_MS, end.getTime());

  while (currentTime > previousTime) {
    const currentSample = sampleAltitude(currentTime);

    if (!currentSample.valid) {
      return {
        status: 'CALCULATION_FAILED',
        time: null,
        reason: currentSample.reason,
      };
    }

    const altitude = currentSample.value;
    const previousDifference = previousAltitude - threshold;
    const currentDifference = altitude - threshold;

    const crossed = direction === 'rise'
      ? previousDifference <= 0 && currentDifference > 0
      : previousDifference >= 0 && currentDifference < 0;

    if (crossed) {
      let low = previousTime;
      let high = currentTime;

      for (
        let i = 0;
        i < 40 && high - low > SEARCH_TOLERANCE_MS;
        i++
      ) {
        const middle = Math.floor((low + high) / 2);
        const middleSample = sampleAltitude(middle);

        if (!middleSample.valid) {
          return {
            status: 'CALCULATION_FAILED',
            time: null,
            reason: middleSample.reason,
          };
        }

        const difference = middleSample.value - threshold;

        if (
          (direction === 'rise' && difference > 0) ||
          (direction === 'set' && difference < 0)
        ) {
          high = middle;
        } else {
          low = middle;
        }
      }

      return {
        status: 'FOUND',
        time: new Date(Math.floor((low + high) / 2)).toISOString(),
        reason: null,
      };
    }

    previousTime = currentTime;
    previousAltitude = altitude;
    currentTime = Math.min(currentTime + STEP_MS, end.getTime());
  }

  return {
    status: 'NO_EVENT',
    time: null,
    reason: 'The complete search interval contained no horizon crossing.',
  };
}
export function calculateEphemeraRiseSet(
  eph,
  Body,
  date,
  location,
  options = {}
) {
  if (!eph || !Body || date === undefined || date === null || !location) {
    throw new TypeError(
      'Ephemera, Body, date and location are required.'
    );
  }

  if (
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    Math.abs(location.latitude) > 90 ||
    Math.abs(location.longitude) > 180
  ) {
    throw new RangeError('Invalid observer coordinates.');
  }

  if (
    location.elevation !== undefined &&
    (!Number.isFinite(location.elevation) ||
      location.elevation < -500 ||
      location.elevation > 10000)
  ) {
    throw new RangeError('Invalid observer elevation.');
  }

  const timezone = options.timezone ?? 'Asia/Kolkata';

  if (typeof timezone !== 'string' || !timezone.trim()) {
    throw new TypeError('A valid IANA timezone is required.');
  }

  const formatter = getTimeZoneFormatter(timezone);

  let inputDate;

  if (date instanceof Date) {
    inputDate = date;
  } else if (typeof date === 'string' || typeof date === 'number') {
    // Handle date-only strings separately so they remain local dates.
    if (
      typeof date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      inputDate = date;
    } else {
      inputDate = new Date(date);
    }
  } else {
    throw new TypeError('Date must be a Date, ISO string or timestamp.');
  }

  if (inputDate instanceof Date && !isValidDate(inputDate)) {
    throw new TypeError('Invalid date.');
  }

  const localDate = getLocalCalendarDate(
    inputDate instanceof Date ? inputDate : new Date(0),
    formatter,
    inputDate
  );

  const nextLocalDate = getNextCalendarDate(localDate);

  const start = zonedDateTimeToUtc(
    { ...localDate, hour: 0, minute: 0, second: 0 },
    formatter
  );

  const end = zonedDateTimeToUtc(
    { ...nextLocalDate, hour: 0, minute: 0, second: 0 },
    formatter
  );

  if (end.getTime() <= start.getTime()) {
    throw new Error('Could not resolve the requested local day.');
  }

  const sunThreshold = SUN_HORIZON_THRESHOLD;

  let moonThreshold = null;
  let moonThresholdStatus = 'NOT_AVAILABLE';
  let moonThresholdReason = 'The Moon horizon threshold is unavailable.';

  try {
    moonThreshold = getThreshold(
      eph,
      Body.Moon,
      Body,
      start,
      location
    );

    if (Number.isFinite(moonThreshold)) {
      moonThresholdStatus = null;
      moonThresholdReason = null;
    } else {
      moonThresholdStatus = 'NOT_AVAILABLE';
    }
  } catch (error) {
    moonThresholdStatus = 'CALCULATION_FAILED';
    moonThresholdReason = error instanceof Error
      ? error.message
      : 'Unknown Moon threshold calculation failure.';
  }

  const sunriseResult = findCrossing(
    eph, Body.Sun, start, end, location, sunThreshold, 'rise'
  );

  const sunsetResult = findCrossing(
    eph, Body.Sun, start, end, location, sunThreshold, 'set'
  );

  const moonriseResult = moonThresholdStatus
    ? {
        status: moonThresholdStatus,
        time: null,
        reason: moonThresholdReason,
      }
    : findCrossing(
        eph, Body.Moon, start, end, location, moonThreshold, 'rise'
      );

  const moonsetResult = moonThresholdStatus
    ? {
        status: moonThresholdStatus,
        time: null,
        reason: moonThresholdReason,
      }
    : findCrossing(
        eph, Body.Moon, start, end, location, moonThreshold, 'set'
      );

  const sunrise = sunriseResult.time;
  const sunset = sunsetResult.time;
  const moonrise = moonriseResult.time;
  const moonset = moonsetResult.time;

  return {
    sunrise,
    sunset,
    moonrise,
    moonset,

    eventStatus: {
      sunrise: {
        status: sunriseResult.status,
        reason: sunriseResult.reason,
      },
      sunset: {
        status: sunsetResult.status,
        reason: sunsetResult.reason,
      },
      moonrise: {
        status: moonriseResult.status,
        reason: moonriseResult.reason,
      },
      moonset: {
        status: moonsetResult.status,
        reason: moonsetResult.reason,
      },
    },

    source: 'Ephemera',
    coordinateSystem: 'topocentric',
    timeStandard: 'UTC',

    timezone,
    localDate: [
      String(localDate.year).padStart(4, '0'),
      String(localDate.month).padStart(2, '0'),
      String(localDate.day).padStart(2, '0'),
    ].join('-'),

    localDayStartUtc: start.toISOString(),
    localDayEndUtc: end.toISOString(),

    thresholds: {
      sun: sunThreshold,
      moon: moonThreshold,
    },

    search: {
      intervalSeconds: STEP_MS / 1000,
      toleranceMilliseconds: SEARCH_TOLERANCE_MS,
    },
  };
}
