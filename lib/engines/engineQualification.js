
import {
  ENGINE_NAMES,
  ENGINE_CONTRACT_VERSION,
  RESULT_STATUS,
  normalizeEngineInput,
  validateEngineResult,
} from './engineContract.js';

export const QUALIFICATION_STATUS = Object.freeze({
  QUALIFIED: 'QUALIFIED',
  REJECTED: 'REJECTED',
});


const REQUIRED_BOUNDARIES = Object.freeze([
  'tithi',
  'karana',
  'nakshatra',
  'pada',
  'yoga',
]);

const REQUIRED_EVENTS = ['sunrise', 'sunset', 'moonrise', 'moonset'];

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidTimestamp(value) {
  return (
    typeof value === 'string' &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}

function sameNumber(a, b) {
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-9;
}

function compareInput(actual, expected, reasons) {
  let normalizedActual;

  try {
    normalizedActual = normalizeEngineInput(actual);
  } catch (error) {
    reasons.push(`Returned input is invalid: ${error.message}`);
    return;
  }

  if (normalizedActual.timestampUtc !== expected.timestampUtc) {
    reasons.push('Engine result timestamp does not match the requested timestamp.');
  }

  if (normalizedActual.timezone !== expected.timezone) {
    reasons.push('Engine result timezone does not match the requested timezone.');
  }

  if (normalizedActual.ayanamsa !== expected.ayanamsa) {
    reasons.push('Engine result ayanamsa does not match the requested ayanamsa.');
  }

  if (normalizedActual.monthSystem !== expected.monthSystem) {
    reasons.push('Engine result monthSystem does not match the requested monthSystem.');
  }

  if (normalizedActual.positionType !== expected.positionType) {
    reasons.push('Engine result positionType does not match the requested positionType.');
  }

  const a = normalizedActual.location;
  const b = expected.location;

  if (Boolean(a) !== Boolean(b)) {
    reasons.push('Engine result location does not match the requested location.');
  } else if (a && b) {
    if (
      !sameNumber(a.latitude, b.latitude) ||
      !sameNumber(a.longitude, b.longitude) ||
      !sameNumber(a.elevation, b.elevation)
    ) {
      reasons.push('Engine result coordinates do not match the requested location.');
    }
  }
}

function validatePosition(position, name, reasons) {
  if (!isObject(position)) {
    reasons.push(`${name} position is missing.`);
    return;
  }

  const longitude = position.siderealLongitude ?? position.longitude;

  if (!Number.isFinite(longitude) || longitude < 0 || longitude >= 360) {
    reasons.push(`${name} sidereal longitude is invalid.`);
  }

  if (
    position.coordinateSystem !== undefined &&
    position.coordinateSystem !== 'sidereal'
  ) {
    reasons.push(`${name} coordinateSystem must be sidereal.`);
  }

  if (
    position.reference !== undefined &&
    position.reference !== 'Lahiri'
  ) {
    reasons.push(`${name} position reference must be Lahiri.`);
  }

  if (
    position.latitude !== undefined &&
    !Number.isFinite(position.latitude)
  ) {
    reasons.push(`${name} latitude must be finite when supplied.`);
  }
}

function validateIndices(indices, reasons) {
  const ranges = {
  tithi: [0, 29],
  karana: [0, 59],
  nakshatra: [0, 26],
  pada: [0, 107],
  yoga: [0, 26],
};

  if (!isObject(indices)) {
    reasons.push('Panchang indices are missing.');
    return;
  }

  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = indices[key];

    if (!Number.isInteger(value) || value < min || value > max) {
      reasons.push(`${key} index must be an integer between ${min} and ${max}.`);
    }
  }
}

function validateBoundaries(
  boundaries,
  reasons,
  engineName
) {
  if (!Array.isArray(boundaries)) {
    reasons.push('Panchang boundaries must be an array.');
    return;
  }

 const requiredBoundaries = REQUIRED_BOUNDARIES;

  if (boundaries.length !== requiredBoundaries.length) {
  reasons.push(
    'Exactly five Panchang boundaries are required.'
  );
}

  for (const type of requiredBoundaries) {
    const matches = boundaries.filter(
      (item) => item?.type === type
    );

    if (matches.length !== 1) {
      reasons.push(
        `Exactly one ${type} boundary is required.`
      );
      continue;
    }

    const boundary = matches[0];

    if (
      boundary.found !== true ||
      boundary.status !== 'FOUND' ||
      !isValidTimestamp(boundary.utc)
    ) {
      reasons.push(
        `${type} boundary is missing, invalid, or not FOUND.`
      );
    }
  }
}

function validateEvents(events, reasons) {
  if (!isObject(events) || !isObject(events.eventStatus)) {
    reasons.push('Rise/set events or eventStatus are missing.');
    return;
  }

  for (const name of REQUIRED_EVENTS) {
    const event = events.eventStatus[name];
    const timestamp = events[name];

    if (!isObject(event)) {
      reasons.push(`${name} event status is missing.`);
      continue;
    }

    if (event.status === 'FOUND') {
      if (!isValidTimestamp(timestamp)) {
        reasons.push(`${name} is marked FOUND but has no valid UTC timestamp.`);
      }
      continue;
    }

    if (name === 'moonrise' || name === 'moonset') {
      if (
        event.status === 'NO_EVENT' &&
        typeof event.reason === 'string' &&
        event.reason.trim()
      ) {
        if (timestamp !== null) {
          reasons.push(`${name} must have a null timestamp when status is NO_EVENT.`);
        }
        continue;
      }
    }

    reasons.push(`${name} must be FOUND${name.startsWith('moon') ? ' or a documented NO_EVENT' : ''}.`);
  }
}

function validateAyanamsa(result, reasons) {
  if (result.input?.ayanamsa !== 'Lahiri') {
    reasons.push('Only Lahiri ayanamsa can qualify.');
  }

  if (
    !Number.isFinite(result.accuracy?.ayanamsaDegrees) ||
    result.accuracy.ayanamsaDegrees < 0 ||
    result.accuracy.ayanamsaDegrees > 60
  ) {
    reasons.push('A valid finite Lahiri ayanamsa value is required.');
  }

  if (
    result.ayanamsa &&
    result.ayanamsa.system !== undefined &&
    result.ayanamsa.system !== 'Lahiri'
  ) {
    reasons.push('Result ayanamsa system must be Lahiri.');
  }
}

export function qualifyEngineResult(result, options = {}) {
  const reasons = [];

  if (!isObject(result)) {
    return {
      status: QUALIFICATION_STATUS.REJECTED,
      qualified: false,
      reasons: ['Engine returned no result object.'],
    };
  }

  const expectedEngine = options.expectedEngine ?? null;

  if (result.status !== RESULT_STATUS.SUCCESS) {
    reasons.push(`Result status is ${String(result.status)}; only SUCCESS is accepted.`);
  }

  if (result.contractVersion !== ENGINE_CONTRACT_VERSION) {
    reasons.push(`Unsupported contract version: ${String(result.contractVersion)}.`);
  }

  if (result.metadata?.sourceType === 'reference') {
    reasons.push('Reference-only engines cannot qualify for production.');
  }

  if (expectedEngine && result.metadata?.engine !== expectedEngine) {
    reasons.push('Returned engine identity does not match the configured engine.');
  }

  if (result.metadata?.engine === ENGINE_NAMES.JPL) {
    reasons.push('JPL Horizons is reference-only.');
  }

  const contract = validateEngineResult(result);

  if (!contract.valid) {
    reasons.push(...contract.errors.map((error) => `Contract: ${error}`));
  }

  let expectedInput;

  try {
    expectedInput = normalizeEngineInput(options.requestedInput ?? result.input);
  } catch (error) {
    reasons.push(`Requested input is invalid: ${error.message}`);
  }

  if (expectedInput) {
    compareInput(result.input, expectedInput, reasons);
  }

  if (!isObject(result.input?.location)) {
    reasons.push('A valid observer location is required for complete Panchang qualification.');
  }

  validatePosition(result.positions?.sun, 'Sun', reasons);
  validatePosition(result.positions?.moon, 'Moon', reasons);
  validateIndices(result.panchangIndices, reasons);
  validateAyanamsa(result, reasons);
  validateEvents(result.events, reasons);
  validateBoundaries(result.events?.boundaries,reasons,result.metadata?.engine);

  const qualified = reasons.length === 0;

  return {
    status: qualified
      ? QUALIFICATION_STATUS.QUALIFIED
      : QUALIFICATION_STATUS.REJECTED,
    qualified,
    reasons,
    engine: result.metadata?.engine ?? null,
    contractVersion: result.contractVersion ?? null,
  };
}
