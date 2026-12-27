
import {
  ASTRONOMY_CONTRACT_VERSION,
  ASTRONOMY_STATUS,
  normalizeAstronomyRequest,
  validateAstronomyResult,
} from './astronomyContract.js';

// --------------------------------------------------
// Basic helpers
// --------------------------------------------------

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function hasValue(value) {
  if (value === null || value === undefined) return false;

  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'boolean') return true;
  if (Array.isArray(value)) return value.length > 0;
  if (isObject(value)) return Object.keys(value).length > 0;

  return false;
}

function sameValue(left, right) {
  if (Object.is(left, right)) return true;

  if (
    left === null ||
    right === null ||
    typeof left !== 'object' ||
    typeof right !== 'object'
  ) {
    return false;
  }

  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) =>
        sameValue(value, right[index])
      )
    );
  }

  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);

  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every((key) =>
      Object.prototype.hasOwnProperty.call(right, key) &&
      sameValue(left[key], right[key])
    )
  );
}

// --------------------------------------------------
// Position helpers
// --------------------------------------------------

const NINE_BODIES = Object.freeze([
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'rahu',
  'ketu',
]);

function getLongitude(position) {
  if (!isObject(position)) return null;

  return (
    position.siderealLongitude ??
    position.longitude ??
    null
  );
}

function hasPosition(position) {
  const longitude = getLongitude(position);

  return (
    isObject(position) &&
    Number.isFinite(longitude) &&
    longitude >= 0 &&
    longitude < 360
  );
}

function hasAllPositions(result, request) {
  return (
    Array.isArray(request.requestedBodies) &&
    request.requestedBodies.length > 0 &&
    request.requestedBodies.every((body) =>
      hasPosition(result.positions?.[body])
    )
  );
}

function hasAllNinePositions(result) {
  return NINE_BODIES.every((body) =>
    hasPosition(result.positions?.[body])
  );
}

function hasPlanetaryNumericField(result, request, field) {
  if (
    !Array.isArray(request.requestedBodies) ||
    request.requestedBodies.length === 0
  ) {
    return false;
  }

  return request.requestedBodies.every((body) => {
    const positionValue = result.positions?.[body]?.[field];

    if (Number.isFinite(positionValue)) return true;

    if (field === 'longitudeSpeed') {
      const speed = result.planetaryData?.speeds?.[body];

      if (Number.isFinite(speed)) return true;
      if (Number.isFinite(speed?.longitude)) return true;
      if (Number.isFinite(speed?.value)) return true;
    }

    return false;
  });
}

// --------------------------------------------------
// Request comparison
// --------------------------------------------------

function compareRequest(actual, expected) {
  const fields = [
    'contractVersion',
    'profile',
    'timestampUtc',
    'timezone',
    'ayanamsa',
    'coordinateSystem',
    'positionType',
    'nodeMode',
    'requestedBodies',
    'location',
    'options',
  ];

  if (!isObject(actual)) {
    return ['Provider result request must be an object.'];
  }

  const errors = [];

  for (const field of fields) {
    if (
      sameValue(
        actual[field] ?? null,
        expected[field] ?? null
      )
    ) {
      continue;
    }

    errors.push(
      field === 'options'
        ? 'The calculation options do not match the expected request.'
        : `Result request does not match expected field: ${field}.`
    );
  }

  return errors;
}

// --------------------------------------------------
// Timestamp helpers
// --------------------------------------------------

function isCanonicalUtcTimestamp(value) {
  if (typeof value !== 'string') return false;

  const parsed = Date.parse(value);

  return (
    Number.isFinite(parsed) &&
    new Date(parsed).toISOString() === value
  );
}

// --------------------------------------------------
// Requested data normalization
// --------------------------------------------------

function normalizeRequestedData(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value
        .filter(
          (key) =>
            typeof key === 'string' &&
            key.trim().length > 0
        )
        .map((key) => [key.trim(), true])
    );
  }

  if (isObject(value)) return value;

  return {};
}

function getRequestedData(request) {
  const scopedData =
    request?.options?.executionScope?.requestedData;

  const requestedData =
    scopedData ?? request?.options?.requestedData ?? {};

  return normalizeRequestedData(requestedData);
}

function isRequested(request, ...keys) {
  const requestedData = getRequestedData(request);

  return keys.some(
    (key) => requestedData[key] === true
  );
}

function isAvailable(result, ...keys) {
  const availableData = result.availableData;

  if (!isObject(availableData)) return false;

  return keys.some((key) => availableData[key] === true);
}

// --------------------------------------------------
// Event and boundary helpers
// --------------------------------------------------

function getBoundaries(result) {
  return Array.isArray(result.events?.boundaries)
    ? result.events.boundaries
    : [];
}

function getEventStatus(result, eventName) {
  const status = result.events?.eventStatus?.[eventName];

  if (typeof status === 'string') {
    return status;
  }

  return (
    status?.status ??
    result.events?.[eventName]?.status ??
    null
  );
}

function getEventTimestamp(event) {
  if (typeof event === 'string') {
    return event;
  }

  if (!isObject(event)) {
    return null;
  }

  return (
    event.utc ??
    event.timestampUtc ??
    event.time ??
    event.date ??
    event.value ??
    null
  );
}

function hasValidEventTimestamp(result, eventName) {
  const event = result.events?.[eventName];
  const status = getEventStatus(result, eventName);

  if (status !== null && status !== 'FOUND') {
    return false;
  }

  return isCanonicalUtcTimestamp(
    getEventTimestamp(event)
  );
}

function hasEventOrDocumentedNoEvent(result, eventName) {
  return (
    hasValidEventTimestamp(result, eventName) ||
    getEventStatus(result, eventName) === 'NO_EVENT'
  );
}

function hasValidSpecialRuleEvent(result, field) {
  const event = result.specialRuleData?.[field];

  if (!isObject(event)) {
    return false;
  }

  const status =
    event.status ??
    result.specialRuleData?.eventStatus?.[field];

  if (status !== 'FOUND') {
    return false;
  }

  return isCanonicalUtcTimestamp(
    getEventTimestamp(event)
  );
}

function hasValidLunationEvent(result, eventName) {
  const event = result.events?.[eventName];

  if (!isObject(event)) {
    return false;
  }

  const status =
    event.status ??
    getEventStatus(result, eventName);

  return (
    status === 'FOUND' &&
    isObject(event.next) &&
    isCanonicalUtcTimestamp(event.next.utc)
  );
}

function hasValidBoundary(result, type) {
  return getBoundaries(result).some((boundary) => (
    boundary?.type === type &&
    boundary?.found === true &&
    boundary?.status === 'FOUND' &&
    isCanonicalUtcTimestamp(boundary.utc)
  ));
}

function hasValidBoundaryCollection(result) {
  return getBoundaries(result).some((boundary) => (
    isObject(boundary) &&
    boundary.found === true &&
    boundary.status === 'FOUND' &&
    isCanonicalUtcTimestamp(boundary.utc)
  ));
}

// --------------------------------------------------
// Chart helpers
// --------------------------------------------------

function hasValidHouseCusps(result) {
  const cusps = result.chart?.houseCusps;

  return (
    Array.isArray(cusps) &&
    cusps.length === 12 &&
    cusps.every((value) =>
      Number.isFinite(value) &&
      value >= 0 &&
      value < 360
    )
  );
}

function hasAllHousePlacements(result) {
  const placements = result.chart?.housePlacements;

  return (
    isObject(placements) &&
    NINE_BODIES.every((body) =>
      Number.isInteger(placements[body]) &&
      placements[body] >= 1 &&
      placements[body] <= 12
    )
  );
}

function hasCompleteBirthChart(result) {
  return (
    hasAllNinePositions(result) &&
    hasPosition(result.chart?.ascendant) &&
    hasPosition(result.chart?.midheaven) &&
    hasValidHouseCusps(result) &&
    hasAllHousePlacements(result)
  );
}

// --------------------------------------------------
// Planetary data helpers
// --------------------------------------------------

function hasPlanetaryAspects(result) {
  return (
    Array.isArray(result.planetaryData?.aspects) &&
    result.planetaryData.aspects.length > 0
  );
}

function hasCombustionStatus(result) {
  const combustion = result.planetaryData?.combustion;

  return (
    isObject(combustion) &&
    Object.keys(combustion).length > 0
  );
}

function hasRetrogradeStatus(result, request) {
  const retrograde = result.planetaryData?.retrograde;

  if (
    !isObject(retrograde) ||
    !Array.isArray(request.requestedBodies) ||
    request.requestedBodies.length === 0
  ) {
    return false;
  }

  return request.requestedBodies.every((body) =>
    typeof retrograde[body] === 'boolean'
  );
}

// --------------------------------------------------
// Requested data qualification rules
// --------------------------------------------------

const REQUESTED_DATA_CHECKS = Object.freeze({
  sunPosition: (result) =>
    hasPosition(result.positions?.sun),

  moonPosition: (result) =>
    hasPosition(result.positions?.moon),

  tithi: (result) =>
    hasValue(result.panchangIndices?.tithi),

  karana: (result) =>
    hasValue(result.panchangIndices?.karana),

  nakshatra: (result) =>
    hasValue(result.panchangIndices?.nakshatra),

  yoga: (result) =>
    hasValue(result.panchangIndices?.yoga),

    sunrise: (result) =>
    hasValidEventTimestamp(result, 'sunrise'),

  sunset: (result) =>
    hasValidEventTimestamp(result, 'sunset'),

  moonrise: (result) =>
    hasEventOrDocumentedNoEvent(result, 'moonrise'),

  moonset: (result) =>
    hasEventOrDocumentedNoEvent(result, 'moonset'),

    bhadraStart: (result) =>
    hasValidSpecialRuleEvent(result, 'bhadraStart'),

  bhadraEnd: (result) =>
    hasValidSpecialRuleEvent(result, 'bhadraEnd'),

  solarIngress: (result) =>
    hasValidSpecialRuleEvent(result, 'solarIngress'),

  ingressTime: (result) =>
    hasValidSpecialRuleEvent(result, 'ingressTime'),

  tithiBoundaries: (result) =>
    hasValidBoundary(result, 'tithi'),

  karanaBoundaries: (result) =>
    hasValidBoundary(result, 'karana'),

  nakshatraBoundaries: (result) =>
    hasValidBoundary(result, 'nakshatra'),
    padaBoundaries: (result) =>
    hasValidBoundary(result, 'pada'),

  yogaBoundaries: (result) =>
    hasValidBoundary(result, 'yoga'),

  ayanamsa: (result) =>
    Number.isFinite(result.ayanamsa?.degrees) &&
    result.ayanamsa.degrees >= 0 &&
    result.ayanamsa.degrees < 360,

  planetaryPositions: (result, request) =>
    hasAllPositions(result, request),

  allNinePlanetPositions: (result) =>
    hasAllNinePositions(result),

  planetaryLatitude: (result, request) =>
    hasPlanetaryNumericField(result, request, 'latitude'),

  planetaryDistance: (result, request) =>
    hasPlanetaryNumericField(result, request, 'distance'),

  planetarySpeeds: (result, request) =>
    hasPlanetaryNumericField(result, request, 'longitudeSpeed'),

  planetarySpeed: (result, request) =>
    hasPlanetaryNumericField(result, request, 'longitudeSpeed'),

  retrogradeStatus: (result, request) =>
    hasRetrogradeStatus(result, request),

  planetaryAspects: (result) =>
    hasPlanetaryAspects(result),

  combustionStatus: (result) =>
    hasCombustionStatus(result),

  ascendant: (result) =>
    hasPosition(result.chart?.ascendant),

  midheaven: (result) =>
    hasPosition(result.chart?.midheaven),

  houseCusps: (result) =>
    hasValidHouseCusps(result),

  allTwelveHouses: (result) =>
    hasAllHousePlacements(result),

  nakshatraPada: (result) => (
    Number.isInteger(result.panchangIndices?.pada) &&
    result.panchangIndices.pada >= 0 &&
    result.panchangIndices.pada <= 107
  ),

    newMoon: (result) =>
    hasValidLunationEvent(result, 'newMoon'),

  fullMoon: (result) =>
    hasValidLunationEvent(result, 'fullMoon'),

  lunationEvents: (result) => (
    hasValidLunationEvent(result, 'newMoon') &&
    hasValidLunationEvent(result, 'fullMoon')
  ),

  // Backward compatibility for existing request names.
  newMoonEvents: (result) =>
    hasValidLunationEvent(result, 'newMoon'),

  fullMoonEvents: (result) =>
    hasValidLunationEvent(result, 'fullMoon'),

  localDayBoundaries: (result) =>
    isAvailable(result, 'localDayBoundaries') &&
    hasValidBoundaryCollection(result),

  timeWindowBoundaries: (result) =>
    isAvailable(result, 'timeWindowBoundaries') &&
    hasValidBoundaryCollection(result),

  completeBirthChart: (result) =>
    hasCompleteBirthChart(result),
});

// --------------------------------------------------
// Requested data validation
// --------------------------------------------------



function validateRequestedData(result, request) {
  const scopedData =
    request.options?.executionScope?.requestedData;

  const requestedData =
    scopedData ?? request.options?.requestedData;

  if (requestedData === undefined) {
    return [];
  }

  let requirements;

  // Backward compatibility: string-array requests.
  if (Array.isArray(requestedData)) {
    requirements = [];

    for (const key of requestedData) {
      if (
        typeof key !== 'string' ||
        !key.trim()
      ) {
        return [
          'Every requestedData requirement must be a non-empty string.',
        ];
      }

      const normalizedKey = key.trim();

      if (normalizedKey === 'bhadra') {
        requirements.push(
          'bhadraStart',
          'bhadraEnd'
        );
      } else {
        requirements.push(normalizedKey);
      }
    }
  } else if (isObject(requestedData)) {
    requirements = [];

    for (const [key, enabled] of Object.entries(requestedData)) {
      if (!key.trim() || typeof enabled !== 'boolean') {
        return [
          `Requested data flag "${key}" must be a boolean.`,
        ];
      }

      if (enabled === true) {
        if (key === 'bhadra') {
          requirements.push(
            'bhadraStart',
            'bhadraEnd'
          );
        } else {
          requirements.push(key);
        }
      }
    }
  } else {
    return [
      'Request requestedData must be a string array or a Boolean Object Map.',
    ];
  }

  const errors = [];
  const seen = new Set();

  for (const requirement of requirements) {
    if (
      typeof requirement !== 'string' ||
      !requirement.trim()
    ) {
      errors.push(
        'Every requestedData requirement must be a non-empty string.'
      );
      continue;
    }

    if (seen.has(requirement)) {
      errors.push(
        `Duplicate requestedData requirement: ${requirement}.`
      );
      continue;
    }

    seen.add(requirement);

    const check = REQUESTED_DATA_CHECKS[requirement];

    if (typeof check !== 'function') {
      errors.push(
        `No qualification rule exists for requested data: ${requirement}.`
      );
      continue;
    }


    try {
      if (!check(result, request)) {
        errors.push(
          `Provider result is missing required data: ${requirement}.`
        );
      }
    } catch {
      errors.push(
        `Unable to validate requested data: ${requirement}.`
      );
    }
  }

  return errors;
}


// --------------------------------------------------
// Main qualification function
// --------------------------------------------------

export function qualifyAstronomyResult(
  result,
  {
    expectedEngine,
    expectedRequest,
  } = {}
) {
  const errors = [];

  if (!isObject(result)) {
    return {
      qualified: false,
      result: null,
      engine: null,
      errors: ['Astronomy result must be an object.'],
    };
  }

  if (
    typeof expectedEngine !== 'string' ||
    !expectedEngine.trim()
  ) {
    errors.push('Expected provider name is required.');
  }

  if (!isObject(expectedRequest)) {
    errors.push('Expected request is required.');
  }

  if (errors.length > 0) {
    return {
      qualified: false,
      result: null,
      engine: null,
      errors,
    };
  }

  let normalizedExpectedRequest;

  try {
    normalizedExpectedRequest =
      normalizeAstronomyRequest(expectedRequest);
  } catch (error) {
    return {
      qualified: false,
      result: null,
      engine: null,
      errors: [
        `Expected request is invalid: ${
          error instanceof Error ? error.message : String(error)
        }`,
      ],
    };
  }

  // Contract version
  if (result.contractVersion !== ASTRONOMY_CONTRACT_VERSION) {
    errors.push('Invalid Astronomy Contract version.');
  }

  // Result status
  if (result.status !== ASTRONOMY_STATUS.SUCCESS) {
    errors.push(
      `Provider did not return SUCCESS. Received: ${String(result.status)}.`
    );
  }

  // Provider identity
  if (result.metadata?.engine !== expectedEngine) {
    errors.push(
      `Engine identity mismatch: expected ${expectedEngine}, received ${
        String(result.metadata?.engine)
      }.`
    );
  }

  // Source type
  if (result.metadata?.sourceType !== 'calculation') {
    errors.push(
      'Result sourceType must identify a calculation.'
    );
  }

  // Calculation timestamp
  if (
    !isCanonicalUtcTimestamp(
      result.metadata?.calculationTimestampUtc
    )
  ) {
    errors.push(
      'Result metadata.calculationTimestampUtc must be a canonical ISO UTC timestamp.'
    );
  }

  // Request matching
  errors.push(
    ...compareRequest(
      result.request,
      normalizedExpectedRequest
    )
  );

  // Common Astronomy Contract validation
  try {
    const validation = validateAstronomyResult(result);

    if (validation?.valid !== true) {
      errors.push(
        ...(validation?.errors ?? [
          'Astronomy Contract validation failed.',
        ])
      );
    }
  } catch (error) {
    errors.push(
      `Astronomy Contract validation error: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }

  // Requested data qualification
  errors.push(
    ...validateRequestedData(
      result,
      normalizedExpectedRequest
    )
  );

  const qualified = errors.length === 0;

  return {
    qualified,
    result: qualified ? result : null,
    engine: qualified ? expectedEngine : null,
    errors,
  };
}
