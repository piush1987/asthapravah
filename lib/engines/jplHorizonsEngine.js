
import {
  createEmptyResult,
  ENGINE_NAMES,
  RESULT_STATUS,
} from './engineContract.js';

const DEFAULT_BASE_URL = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const API_VERSION = '1.2';

const BODY_COMMANDS = {
  sun: '10',
  moon: '301',
};

const DEG = 180 / Math.PI;
const SAFE_FAILURE_TIMESTAMP = '1970-01-01T00:00:00.000Z';

function toDegrees(radians) {
  return radians * DEG;
}

function normalizeLongitude(longitude) {
  if (
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude)
  ) {
    throw new TypeError('Longitude must be a finite number.');
  }

  return ((longitude % 360) + 360) % 360;
}

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000);
}

function formatHorizonsDate(date) {
  return date.toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, '');
}

function extractVector(resultText) {
  if (typeof resultText !== 'string') {
    throw new Error('JPL response result is not text.');
  }

  const start = resultText.indexOf('$$SOE');
  const end = resultText.indexOf('$$EOE');

  if (start < 0 || end <= start) {
    throw new Error('JPL vector data block was not found.');
  }

  const dataBlock = resultText.slice(start + 5, end);
  const number = '([+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[Ee][+-]?\\d+)?)';

  const positionMatch = dataBlock.match(
    new RegExp(
      `X\\s*=\\s*${number}\\s+Y\\s*=\\s*${number}\\s+Z\\s*=\\s*${number}`,
      'i'
    )
  );

  const velocityMatch = dataBlock.match(
    new RegExp(
      `VX\\s*=\\s*${number}\\s+VY\\s*=\\s*${number}\\s+VZ\\s*=\\s*${number}`,
      'i'
    )
  );

  if (!positionMatch || !velocityMatch) {
    throw new Error('Could not parse JPL position or velocity vectors.');
  }

  const [x, y, z] = positionMatch.slice(1).map(Number);
  const [vx, vy, vz] = velocityMatch.slice(1).map(Number);

  const values = [x, y, z, vx, vy, vz];

  if (!values.every(Number.isFinite)) {
    throw new Error('JPL returned invalid vector values.');
  }

  const distance = Math.sqrt(x * x + y * y + z * z);

  if (!Number.isFinite(distance) || distance <= 0) {
    throw new Error('JPL returned an invalid or zero-distance vector.');
  }

  const horizontalDistance = Math.sqrt(x * x + y * y);

  const longitude = normalizeLongitude(
    toDegrees(Math.atan2(y, x))
  );

  const latitude = toDegrees(
    Math.atan2(z, horizontalDistance)
  );

  const longitudeSpeed =
    horizontalDistance === 0
      ? 0
      : toDegrees(
          (x * vy - y * vx) / (horizontalDistance ** 2)
        );

  const latitudeSpeed =
    horizontalDistance === 0
      ? 0
      : toDegrees(
          (
            vz * horizontalDistance ** 2 -
            z * (x * vx + y * vy)
          ) /
          (distance ** 2 * horizontalDistance)
        );

  const distanceSpeed =
    (x * vx + y * vy + z * vz) / distance;

  const derivedValues = [
    longitude,
    latitude,
    longitudeSpeed,
    latitudeSpeed,
    distanceSpeed,
  ];

  if (!derivedValues.every(Number.isFinite)) {
    throw new Error('JPL returned non-finite derived position values.');
  }

  if (latitude < -90 || latitude > 90) {
    throw new Error('JPL returned latitude outside the valid range.');
  }

  return {
    longitude,
    latitude,
    distance,
    longitudeSpeed,
    latitudeSpeed,
    distanceSpeed,
    coordinateSystem: 'ecliptic',
    positionType: 'geocentric',
    reference: 'ICRF / ECLIPTIC',
    source: 'NASA JPL Horizons',
  };
}

async function requestBodyVector({
  body,
  timestamp,
  baseUrl,
  fetchImpl,
  timeoutMs,
}) {
  const command = BODY_COMMANDS[body];

  if (!command) {
    throw new Error(`Unsupported JPL body: ${body}`);
  }

  const params = new URLSearchParams({
    format: 'json',
    COMMAND: `'${command}'`,
    CENTER: "'500@399'",
    EPHEM_TYPE: "'VECTORS'",
    START_TIME: `'${formatHorizonsDate(timestamp)}'`,
    STOP_TIME: `'${formatHorizonsDate(addMinutes(timestamp, 1))}'`,
    STEP_SIZE: "'1 m'",
    OUT_UNITS: "'AU-D'",
    REF_PLANE: "'ECLIPTIC'",
    REF_SYSTEM: "'ICRF'",
    VEC_TABLE: "'2'",
  });

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    timeoutMs
  );

  try {
    const response = await fetchImpl(
      `${baseUrl}?${params.toString()}`,
      {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      }
    );

    if (!response || typeof response.ok !== 'boolean') {
      throw new Error(`JPL ${body} response is invalid.`);
    }

    if (!response.ok) {
      throw new Error(
        `JPL ${body} request failed with HTTP ${response.status}.`
      );
    }

    if (typeof response.json !== 'function') {
      throw new Error(
        `JPL ${body} response does not support JSON parsing.`
      );
    }

    const payload = await response.json();

    if (!payload || typeof payload.result !== 'string') {
      throw new Error(
        `JPL ${body} response has an invalid structure.`
      );
    }

    if (payload.error) {
      throw new Error(`JPL ${body} API error: ${payload.error}`);
    }

    const targetName =
      body === 'sun' ? 'Sun (10)' : 'Moon (301)';

    if (!payload.result.includes(targetName)) {
      throw new Error(
        `JPL response did not identify the expected ${body}.`
      );
    }

    return extractVector(payload.result);
  } finally {
    clearTimeout(timeout);
  }
}

function validateInput(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input)
  ) {
    throw new Error('A valid input object is required.');
  }

  if (typeof input.timestampUtc !== 'string') {
    throw new Error('A valid ISO timestampUtc is required.');
  }

  const isoTimestampWithTimezone =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

  if (!isoTimestampWithTimezone.test(input.timestampUtc)) {
    throw new Error(
      'timestampUtc must be an ISO timestamp with an explicit timezone.'
    );
  }

  const timestamp = new Date(input.timestampUtc);

  if (!Number.isFinite(timestamp.getTime())) {
    throw new Error('A valid timestampUtc is required.');
  }

  if (
    input.positionType &&
    input.positionType !== 'geocentric'
  ) {
    throw new Error(
      'JPL Horizons reference engine supports geocentric positions only.'
    );
  }

  return {
    ...input,
    timestampUtc: timestamp.toISOString(),
    positionType: 'geocentric',
    ayanamsa: null,
  };
}

function getSafeFailureInput(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input)
  ) {
    return {
      timestampUtc: SAFE_FAILURE_TIMESTAMP,
      positionType: 'geocentric',
      ayanamsa: null,
    };
  }

  const timestamp = new Date(input.timestampUtc);

  return {
    ...input,
    timestampUtc: Number.isFinite(timestamp.getTime())
      ? timestamp.toISOString()
      : SAFE_FAILURE_TIMESTAMP,
    positionType: 'geocentric',
    ayanamsa: null,
  };
}

function createFailedResult(input, error) {
  const result = createEmptyResult({
    engine: ENGINE_NAMES.JPL,
    version: API_VERSION,
    input: getSafeFailureInput(input),
  });

  result.metadata.sourceType = 'reference';
  result.status = RESULT_STATUS.FAILED;

  // createEmptyResult already initializes panchangIndices and events.
  // Preserve that complete contract structure.

  result.errors.push(
    error?.message || String(error || 'Unknown JPL error.')
  );

  return result;
}

export function createJplHorizonsEngine({
  enabled = true,
  baseUrl = DEFAULT_BASE_URL,
  timeoutMs = 30000,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (enabled && typeof fetchImpl !== 'function') {
    throw new Error(
      'A compatible fetch implementation is required.'
    );
  }

  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error('timeoutMs must be a positive finite number.');
  }

  return {
    name: ENGINE_NAMES.JPL,
    version: API_VERSION,
    role: 'reference',
    enabled,

    async calculate(input) {
      if (!enabled) {
        const result = createEmptyResult({
          engine: ENGINE_NAMES.JPL,
          version: API_VERSION,
          input: getSafeFailureInput(input),
        });

        result.metadata.sourceType = 'reference';
        result.status = RESULT_STATUS.NOT_AVAILABLE;

        result.warnings.push(
          'JPL Horizons reference engine is disabled.'
        );

        return result;
      }

      let validatedInput;

      try {
        validatedInput = validateInput(input);

        const timestamp = new Date(validatedInput.timestampUtc);

        const [sun, moon] = await Promise.all([
          requestBodyVector({
            body: 'sun',
            timestamp,
            baseUrl,
            fetchImpl,
            timeoutMs,
          }),

          requestBodyVector({
            body: 'moon',
            timestamp,
            baseUrl,
            fetchImpl,
            timeoutMs,
          }),
        ]);

        const result = createEmptyResult({
          engine: ENGINE_NAMES.JPL,
          version: API_VERSION,
          input: validatedInput,
        });

        result.metadata.sourceType = 'reference';
        result.input.positionType = 'geocentric';
        result.input.ayanamsa = null;

        result.positions.sun = sun;
        result.positions.moon = moon;

        // Keep the initialized empty Panchang and events structures.
        result.status = RESULT_STATUS.PARTIAL;

        result.warnings.push(
          'JPL Horizons supplies reference ephemeris positions only. Panchang indices, ayanamsa, rise/set events and boundary timings are not calculated by this engine.'
        );

        result.warnings.push(
          'Positions use the JPL ICRF ecliptic reference frame, not Lahiri sidereal coordinates. Do not directly compare their longitudes with sidereal engine outputs.'
        );

        return result;
      } catch (error) {
        return createFailedResult(
          validatedInput || input,
          error
        );
      }
    },
  };
}

export {
  normalizeLongitude,
  extractVector,
};
