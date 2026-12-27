
export const ASTRONOMY_CONTRACT_VERSION = '1.0.0';

export const CALCULATION_PROFILES = Object.freeze({
  PANCHANG: 'PANCHANG',
  PLANETARY_POSITIONS: 'PLANETARY_POSITIONS',
  BIRTH_CHART: 'BIRTH_CHART',
  MUHURTA: 'MUHURTA',
});

export const ASTRONOMY_STATUS = Object.freeze({
  SUCCESS: 'success',
  PARTIAL: 'partial',
  FAILED: 'failed',
  NOT_AVAILABLE: 'not_available',
});

export const ASTRONOMY_BODIES = Object.freeze({
  SUN: 'sun',
  MOON: 'moon',
  MARS: 'mars',
  MERCURY: 'mercury',
  JUPITER: 'jupiter',
  VENUS: 'venus',
  SATURN: 'saturn',
  RAHU: 'rahu',
  KETU: 'ketu',
});

export const NODE_MODES = Object.freeze({
  MEAN: 'mean',
  TRUE: 'true',
});

export const COORDINATE_SYSTEMS = Object.freeze({
  SIDEREAL: 'sidereal',
  TROPICAL: 'tropical',
});

export const DEFAULT_ASTRONOMY_OPTIONS = Object.freeze({
  timezone: 'Asia/Kolkata',
  ayanamsa: 'Lahiri',
  coordinateSystem: COORDINATE_SYSTEMS.SIDEREAL,
  positionType: 'geocentric',
  nodeMode: null,
});

const VALID_PROFILES = new Set(
  Object.values(CALCULATION_PROFILES)
);

const VALID_STATUSES = new Set(
  Object.values(ASTRONOMY_STATUS)
);

const VALID_BODIES = new Set(
  Object.values(ASTRONOMY_BODIES)
);

const VALID_NODE_MODES = new Set(
  Object.values(NODE_MODES)
);

const VALID_POSITION_TYPES = new Set([
  'geocentric',
  'topocentric',
]);

const DEFAULT_PROFILE_BODIES = Object.freeze({
  [CALCULATION_PROFILES.PANCHANG]: [
    ASTRONOMY_BODIES.SUN,
    ASTRONOMY_BODIES.MOON,
  ],

  [CALCULATION_PROFILES.PLANETARY_POSITIONS]: [
    ASTRONOMY_BODIES.SUN,
    ASTRONOMY_BODIES.MOON,
    ASTRONOMY_BODIES.MARS,
    ASTRONOMY_BODIES.MERCURY,
    ASTRONOMY_BODIES.JUPITER,
    ASTRONOMY_BODIES.VENUS,
    ASTRONOMY_BODIES.SATURN,
    ASTRONOMY_BODIES.RAHU,
    ASTRONOMY_BODIES.KETU,
  ],

  [CALCULATION_PROFILES.BIRTH_CHART]: [
    ASTRONOMY_BODIES.SUN,
    ASTRONOMY_BODIES.MOON,
    ASTRONOMY_BODIES.MARS,
    ASTRONOMY_BODIES.MERCURY,
    ASTRONOMY_BODIES.JUPITER,
    ASTRONOMY_BODIES.VENUS,
    ASTRONOMY_BODIES.SATURN,
    ASTRONOMY_BODIES.RAHU,
    ASTRONOMY_BODIES.KETU,
  ],

  [CALCULATION_PROFILES.MUHURTA]: [
  ASTRONOMY_BODIES.SUN,
  ASTRONOMY_BODIES.MOON,
  ASTRONOMY_BODIES.MARS,
  ASTRONOMY_BODIES.MERCURY,
  ASTRONOMY_BODIES.JUPITER,
  ASTRONOMY_BODIES.VENUS,
  ASTRONOMY_BODIES.SATURN,
  ASTRONOMY_BODIES.RAHU,
  ASTRONOMY_BODIES.KETU,
],
});

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function normalizeTimestamp(value) {
  if (
    typeof value !== 'string' ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new TypeError(
      'timestampUtc must be a valid timestamp string.'
    );
  }

  return new Date(value).toISOString();
}

function validateTimezone(timezone) {
  if (
    typeof timezone !== 'string' ||
    !timezone.trim()
  ) {
    throw new TypeError(
      'A valid IANA timezone is required.'
    );
  }

  try {
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
    });
  } catch {
    throw new RangeError(
      `Invalid timezone: ${timezone}`
    );
  }

  return timezone;
}

function normalizeLocation(location, required) {
  if (location == null) {
    if (required) {
      throw new TypeError(
        'Observer location is required for this calculation.'
      );
    }

    return null;
  }

  if (!isObject(location)) {
    throw new TypeError(
      'location must be an object.'
    );
  }

  const {
    latitude,
    longitude,
    elevation = 0,
  } = location;

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new RangeError(
      'location.latitude must be between -90 and 90.'
    );
  }

  if (
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new RangeError(
      'location.longitude must be between -180 and 180.'
    );
  }

  if (
    !Number.isFinite(elevation) ||
    elevation < -500 ||
    elevation > 10000
  ) {
    throw new RangeError(
      'location.elevation must be between -500 and 10000.'
    );
  }

  return {
    latitude,
    longitude,
    elevation,
  };
}

function normalizeRequestedBodies(bodies, profile) {
  const requested =
    bodies ?? DEFAULT_PROFILE_BODIES[profile];

  if (
    !Array.isArray(requested) ||
    requested.length === 0
  ) {
    throw new TypeError(
      'requestedBodies must be a non-empty array.'
    );
  }

  const normalized = [...new Set(requested)];

  if (normalized.length !== requested.length) {
    throw new Error(
      'requestedBodies cannot contain duplicates.'
    );
  }

  for (const body of normalized) {
    if (!VALID_BODIES.has(body)) {
      throw new RangeError(
        `Unsupported astronomical body: ${body}`
      );
    }
  }

  return normalized;
}

function normalizeOptions(options) {
  if (options === undefined) {
    return {};
  }

  if (!isObject(options)) {
    throw new TypeError(
      'options must be a plain object.'
    );
  }

  return { ...options };
}

export function normalizeAstronomyRequest(
  request = {}
) {
  if (!isObject(request)) {
    throw new TypeError(
      'Astronomy request must be an object.'
    );
  }

  const profile = request.profile;

  if (!VALID_PROFILES.has(profile)) {
    throw new RangeError(
      `Unsupported calculation profile: ${profile}`
    );
  }

  const timestampUtc = normalizeTimestamp(
    request.timestampUtc
  );

  const timezone = validateTimezone(
    request.timezone ??
    DEFAULT_ASTRONOMY_OPTIONS.timezone
  );

  const ayanamsa =
    request.ayanamsa ??
    DEFAULT_ASTRONOMY_OPTIONS.ayanamsa;

  if (ayanamsa !== 'Lahiri') {
    throw new RangeError(
      'Only Lahiri ayanamsa is currently supported.'
    );
  }

  const coordinateSystem =
    request.coordinateSystem ??
    DEFAULT_ASTRONOMY_OPTIONS.coordinateSystem;

  if (
    coordinateSystem !==
    COORDINATE_SYSTEMS.SIDEREAL
  ) {
    throw new RangeError(
      'Only Lahiri Sidereal coordinates are currently supported.'
    );
  }

  const positionType =
    request.positionType ??
    DEFAULT_ASTRONOMY_OPTIONS.positionType;

  if (!VALID_POSITION_TYPES.has(positionType)) {
    throw new RangeError(
      `Unsupported position type: ${positionType}`
    );
  }

  const requestedBodies = normalizeRequestedBodies(
    request.requestedBodies,
    profile
  );

  const requiresLocation = [
    CALCULATION_PROFILES.PANCHANG,
    CALCULATION_PROFILES.BIRTH_CHART,
    CALCULATION_PROFILES.MUHURTA,
  ].includes(profile) ||
    positionType === 'topocentric';

  const location = normalizeLocation(
    request.location,
    requiresLocation
  );

  const needsNodes = requestedBodies.some(
    (body) =>
      body === ASTRONOMY_BODIES.RAHU ||
      body === ASTRONOMY_BODIES.KETU
  );

  const nodeMode =
    request.nodeMode ??
    DEFAULT_ASTRONOMY_OPTIONS.nodeMode;

  if (
    needsNodes &&
    !VALID_NODE_MODES.has(nodeMode)
  ) {
    throw new TypeError(
      'An explicit nodeMode (mean or true) is required when Rahu or Ketu is requested.'
    );
  }

  if (
    nodeMode !== null &&
    !VALID_NODE_MODES.has(nodeMode)
  ) {
    throw new RangeError(
      `Unsupported nodeMode: ${nodeMode}`
    );
  }

  if (
    !needsNodes &&
    nodeMode !== null &&
    !VALID_NODE_MODES.has(nodeMode)
  ) {
    throw new RangeError(
      `Unsupported nodeMode: ${nodeMode}`
    );
  }

  const options = normalizeOptions(request.options);

  return {
    contractVersion: ASTRONOMY_CONTRACT_VERSION,
    profile,
    timestampUtc,
    timezone,
    location,
    ayanamsa,
    coordinateSystem,
    positionType,
    requestedBodies,
    nodeMode,
    options,
  };
}


export function createEmptyAstronomyResult({
  engine,
  version = ASTRONOMY_CONTRACT_VERSION,
  request,
}) {
  const requestedBodies = Array.isArray(request?.requestedBodies)
    ? request.requestedBodies
    : [];

  const positions = Object.fromEntries(
    requestedBodies.map((body) => [body, null])
  );

  return {
    contractVersion: ASTRONOMY_CONTRACT_VERSION,

    metadata: {
      engine: engine ?? null,
      version,
      sourceType: 'calculation',
      calculationTimestampUtc: new Date().toISOString(),
    },

    request: request ?? null,

    status: ASTRONOMY_STATUS.FAILED,

    positions,

    ayanamsa: {
      system: request?.ayanamsa ?? 'Lahiri',
      degrees: null,
    },

    panchangIndices: {
      tithi: null,
      karana: null,
      nakshatra: null,
      pada: null,
      yoga: null,
    },

    chart: {
      houseSystem: null,
      ascendant: null,
      midheaven: null,
      houseCusps: [],
      tropicalHouseCusps: [],
      housePlacements: {},
    },

    planetaryData: {
      speeds: {},
      retrograde: {},
      aspects: [],
      angularRelationships: [],
      sunAngularSeparations: [],
      combustion: {},
    },

        events: {
  sunrise: null,
  sunset: null,
  moonrise: null,
  moonset: null,
  newMoon: null,
  fullMoon: null,
  newMoonEvents: [],
  lunationEvents: [],
  fullMoonEvents: [],
  localDayBoundaries: [],
  boundaries: [],
  eventStatus: {},
},

    specialRuleData: {
      bhadraStart: null,
      bhadraEnd: null,
      solarIngress: null,
      ingressTime: null,
    },

    accuracy: {},

    requestedData: {
  ...(Array.isArray(request?.options?.requestedData)
    ? Object.fromEntries(
        request.options.requestedData.map((key) => [key, true])
      )
    : request?.options?.requestedData ?? {}),

  ...(Array.isArray(
    request?.options?.executionScope?.requestedData
  )
    ? Object.fromEntries(
        request.options.executionScope.requestedData.map(
          (key) => [key, true]
        )
      )
    : request?.options?.executionScope?.requestedData ?? {}),
},

    availableData: {},

    warnings: [],
    errors: [],
  };
}


function validatePosition(position, body, request, errors) {
  if (!isObject(position)) {
    errors.push(
      `Successful result is missing ${body} position.`
    );
    return;
  }

  const longitude =
    position.siderealLongitude ??
    position.longitude;

  if (
    !Number.isFinite(longitude) ||
    longitude < 0 ||
    longitude >= 360
  ) {
    errors.push(
      `${body} longitude must be between 0 and 360 degrees.`
    );
  }

  if (
    position.coordinateSystem !==
    COORDINATE_SYSTEMS.SIDEREAL
  ) {
    errors.push(
      `${body} coordinateSystem must be sidereal.`
    );
  }

  if (position.reference !== request.ayanamsa) {
    errors.push(
      `${body} reference must be ${request.ayanamsa}.`
    );
  }

  if (position.positionType !== request.positionType) {
    errors.push(
      `${body} positionType must match the requested positionType.`
    );
  }

  const optionalNumericFields = [
    'latitude',
    'distance',
    'longitudeSpeed',
    'latitudeSpeed',
    'distanceSpeed',
  ];

  for (const field of optionalNumericFields) {
    if (
      position[field] !== undefined &&
      !Number.isFinite(position[field])
    ) {
      errors.push(
        `${body} ${field} must be finite when supplied.`
      );
    }
  }

  if (
    position.siderealLongitude !== undefined &&
    !Number.isFinite(position.siderealLongitude)
  ) {
    errors.push(
      `${body} siderealLongitude must be finite when supplied.`
    );
  }
}


export function validateAstronomyResult(result) {
  const errors = [];

  if (!isObject(result)) {
    return {
      valid: false,
      errors: ['Result must be an object.'],
    };
  }

  // Contract version
  if (result.contractVersion !== ASTRONOMY_CONTRACT_VERSION) {
    errors.push(
      `contractVersion must be ${ASTRONOMY_CONTRACT_VERSION}.`
    );
  }

  // Metadata
  if (!isObject(result.metadata)) {
    errors.push('metadata must be an object.');
  } else {
    if (
      typeof result.metadata.engine !== 'string' ||
      !result.metadata.engine.trim()
    ) {
      errors.push('metadata.engine is required.');
    }

    if (result.metadata.sourceType !== 'calculation') {
      errors.push(
        'Only calculation engines can provide production astronomy results.'
      );
    }

    if (
      typeof result.metadata.calculationTimestampUtc !== 'string' ||
      !Number.isFinite(Date.parse(result.metadata.calculationTimestampUtc))
    ) {
      errors.push(
        'metadata.calculationTimestampUtc must be a valid timestamp.'
      );
    }
  }

  // Status
  if (!VALID_STATUSES.has(result.status)) {
    errors.push('Invalid astronomy result status.');
  }

  // Request
  let request = null;

  try {
    request = normalizeAstronomyRequest(result.request);
  } catch (error) {
    errors.push(`Invalid request: ${error.message}`);
  }

  // Positions
  if (!isObject(result.positions)) {
    errors.push('positions must be an object.');
  } else if (request) {
    for (const body of request.requestedBodies) {
      if (result.status === ASTRONOMY_STATUS.SUCCESS) {
        validatePosition(
          result.positions[body],
          body,
          request,
          errors
        );
      }
    }
  }

  // Ayanamsa
  if (!isObject(result.ayanamsa)) {
    errors.push('ayanamsa must be an object.');
  } else {
    if (result.ayanamsa.system !== 'Lahiri') {
      errors.push('Result ayanamsa system must be Lahiri.');
    }

    if (
      result.ayanamsa.degrees !== null &&
      !Number.isFinite(result.ayanamsa.degrees)
    ) {
      errors.push('ayanamsa.degrees must be finite or null.');
    }

    if (
      result.status === ASTRONOMY_STATUS.SUCCESS &&
      (
        !Number.isFinite(result.ayanamsa.degrees) ||
        result.ayanamsa.degrees < 0 ||
        result.ayanamsa.degrees >= 360
      )
    ) {
      errors.push(
        'A successful result requires a valid Lahiri ayanamsa degree between 0 and 360.'
      );
    }
  }

  // Panchang indices
  if (!isObject(result.panchangIndices)) {
    errors.push('panchangIndices must be an object.');
  } else {
    for (const field of [
      'tithi',
      'karana',
      'nakshatra',
      'pada',
      'yoga',
    ]) {
      if (
        result.panchangIndices[field] !== null &&
        result.panchangIndices[field] !== undefined &&
        !isObject(result.panchangIndices[field]) &&
        !Number.isFinite(result.panchangIndices[field]) &&
        typeof result.panchangIndices[field] !== 'string'
      ) {
        errors.push(
          `panchangIndices.${field} must be an object, string, number, or null.`
        );
      }
    }
  }

  // Birth chart structure
  if (!isObject(result.chart)) {
    errors.push('chart must be an object.');
  } else {
    if (!Array.isArray(result.chart.houseCusps)) {
      errors.push('chart.houseCusps must be an array.');
    }

    if (!Array.isArray(result.chart.tropicalHouseCusps)) {
      errors.push('chart.tropicalHouseCusps must be an array.');
    }

    if (!isObject(result.chart.housePlacements)) {
      errors.push('chart.housePlacements must be an object.');
    }
  }

  // Planetary data
  if (!isObject(result.planetaryData)) {
    errors.push('planetaryData must be an object.');
  } else {
    for (const field of [
      'speeds',
      'retrograde',
      'combustion',
    ]) {
      if (!isObject(result.planetaryData[field])) {
        errors.push(`planetaryData.${field} must be an object.`);
      }
    }

    for (const field of [
      'aspects',
      'angularRelationships',
      'sunAngularSeparations',
    ]) {
      if (!Array.isArray(result.planetaryData[field])) {
        errors.push(`planetaryData.${field} must be an array.`);
      }
    }
  }

    // Astronomical events
  if (!isObject(result.events)) {
    errors.push('events must be an object.');
  } else {
    for (const field of [
  'boundaries',
  'newMoonEvents',
  'lunationEvents',
  'fullMoonEvents',
  'localDayBoundaries',
]) {
      if (!Array.isArray(result.events[field])) {
        errors.push(`events.${field} must be an array.`);
      }
    }

    if (!isObject(result.events.eventStatus)) {
      errors.push('events.eventStatus must be an object.');
    }
  }

  // Special rule data
  if (!isObject(result.specialRuleData)) {
    errors.push('specialRuleData must be an object.');
  } else {
    for (const field of [
      'bhadraStart',
      'bhadraEnd',
      'solarIngress',
      'ingressTime',
    ]) {
      if (
        result.specialRuleData[field] !== null &&
        !isObject(result.specialRuleData[field])
      ) {
        errors.push(
          `specialRuleData.${field} must be an object or null.`
        );
      }
    }
  }

  // Accuracy metadata
  if (!isObject(result.accuracy)) {
    errors.push('accuracy must be an object.');
  }

  // Requested and available data
  if (!isObject(result.requestedData)) {
    errors.push('requestedData must be an object.');
  }

  if (!isObject(result.availableData)) {
    errors.push('availableData must be an object.');
  }

  // Warnings and errors
  if (!Array.isArray(result.warnings)) {
    errors.push('warnings must be an array.');
  }

  if (!Array.isArray(result.errors)) {
    errors.push('errors must be an array.');
  }

  if (
    result.status === ASTRONOMY_STATUS.SUCCESS &&
    Array.isArray(result.errors) &&
    result.errors.length > 0
  ) {
    errors.push(
      'A successful result cannot contain errors.'
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
