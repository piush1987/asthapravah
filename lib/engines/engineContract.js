
export const ENGINE_CONTRACT_VERSION = '1.1.0';

export const ENGINE_NAMES = Object.freeze({
  ASTRONOMY: 'AstronomyEngine',
  EPHEMERA: 'Ephemera',
  SWISS: 'SwissEphemeris',
  JPL: 'JPLHorizons',
});

export const RESULT_STATUS = Object.freeze({
  SUCCESS: 'success',
  PARTIAL: 'partial',
  FAILED: 'failed',
  NOT_AVAILABLE: 'not_available',
});

export const POSITION_TYPES = Object.freeze({
  GEOCENTRIC: 'geocentric',
  TOPOCENTRIC: 'topocentric',
});

export const DEFAULT_ENGINE_INPUT = Object.freeze({
  timezone: 'UTC',
  ayanamsa: 'Lahiri',
  monthSystem: 'purnimanta',
  positionType: POSITION_TYPES.GEOCENTRIC,
});

export const ASTRONOMY_BODIES = Object.freeze([
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'rahu',
  'ketu',
]);

export const SUN_SEPARATION_BODIES = Object.freeze([
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'rahu',
  'ketu',
]);

const VALID_STATUSES = new Set(Object.values(RESULT_STATUS));
const VALID_POSITION_TYPES = new Set(Object.values(POSITION_TYPES));
const VALID_ENGINES = new Set(Object.values(ENGINE_NAMES));

const POSITION_KEYS = Object.freeze([
  ...ASTRONOMY_BODIES,
  'ascendant',
  'midheaven',
]);

const PANCHANG_INDEX_KEYS = Object.freeze([
  'tithi',
  'karana',
  'nakshatra',
  'pada',
  'yoga',
]);

const VALID_NODE_MODES = new Set(['mean', 'true']);

const HOUSE_PLACEMENT_KEYS = ASTRONOMY_BODIES;

const ANGULAR_RELATIONSHIP_COUNT =
  (ASTRONOMY_BODIES.length * (ASTRONOMY_BODIES.length - 1)) / 2;

const REQUEST_ALIASES = Object.freeze({
  angularRelationships: [
    'angularRelationships',
    'planetaryAngularRelationships',
    'allAngularRelationships',
    'allPlanetaryAttributes',
  ],
  sunAngularSeparations: [
    'sunAngularSeparations',
    'planetarySeparations',
    'allPlanetaryAttributes',
  ],
  housePlacements: [
    'housePlacements',
    'allHouses',
    'completeBirthChart',
  ],
  houseCusps: [
    'houseCusps',
    'allHouses',
    'housePlacements',
    'completeBirthChart',
  ],
  ascendant: [
    'ascendant',
    'completeBirthChart',
  ],
  midheaven: [
    'midheaven',
    'completeBirthChart',
  ],
  allPlanetaryPositions: [
    'allNinePlanetPositions',
    'completeBirthChart',
    'planetaryPositions',
    'allPlanets',
    'allPlanetaryAttributes',
  ],
});

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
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
      'timezone must be a valid IANA timezone.'
    );
  }

  try {
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
    });
  } catch {
    throw new RangeError(`Invalid timezone: ${timezone}`);
  }

  return timezone;
}

function normalizeLocation(location) {
  if (location == null) {
    return null;
  }

  if (!isObject(location)) {
    throw new TypeError('location must be an object.');
  }

  const { latitude, longitude } = location;
  const elevation = location.elevation ?? 0;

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

  return { latitude, longitude, elevation };
}

export function normalizeEngineInput(input = {}) {
  if (!isObject(input)) {
    throw new TypeError('Engine input must be an object.');
  }

  const timestampUtc = normalizeTimestamp(input.timestampUtc);

  const timezone = validateTimezone(
    input.timezone ?? DEFAULT_ENGINE_INPUT.timezone
  );

  const ayanamsa = hasOwn(input, 'ayanamsa')
    ? input.ayanamsa
    : DEFAULT_ENGINE_INPUT.ayanamsa;

  if (ayanamsa !== null && ayanamsa !== 'Lahiri') {
    throw new RangeError(
      'Only Lahiri ayanamsa or null is supported.'
    );
  }

  const monthSystem =
    input.monthSystem ?? DEFAULT_ENGINE_INPUT.monthSystem;

  if (!['purnimanta', 'amanta'].includes(monthSystem)) {
    throw new RangeError(
      'monthSystem must be purnimanta or amanta.'
    );
  }

  const positionType =
    input.positionType ?? DEFAULT_ENGINE_INPUT.positionType;

  if (!VALID_POSITION_TYPES.has(positionType)) {
    throw new RangeError(
      `Unsupported positionType: ${positionType}`
    );
  }

  const location = normalizeLocation(input.location);

  if (
    positionType === POSITION_TYPES.TOPOCENTRIC &&
    !location
  ) {
    throw new TypeError(
      'Topocentric calculations require a location.'
    );
  }

  if (
    input.nodeMode !== undefined &&
    !VALID_NODE_MODES.has(input.nodeMode)
  ) {
    throw new RangeError(
      'nodeMode must be mean or true.'
    );
  }

  if (
    input.requestedData !== undefined &&
    !isObject(input.requestedData) &&
    !Array.isArray(input.requestedData)
  ) {
    throw new TypeError(
      'requestedData must be an object or an array.'
    );
  }

  if (
    input.bodies !== undefined &&
    (
      !Array.isArray(input.bodies) ||
      input.bodies.some(
        (body) =>
          typeof body !== 'string' ||
          !ASTRONOMY_BODIES.includes(body)
      )
    )
  ) {
    throw new TypeError(
      'bodies must contain supported astronomy body names.'
    );
  }

  return {
    ...input,
    timestampUtc,
    timezone,
    location,
    ayanamsa,
    monthSystem,
    positionType,
    nodeMode: input.nodeMode ?? 'true',
  };
}

function createEmptyPositions() {
  return Object.fromEntries(
    POSITION_KEYS.map((key) => [key, null])
  );
}

export function createEmptyResult({
  engine,
  version = '1.0.0',
  input,
} = {}) {
  if (
    typeof engine !== 'string' ||
    !engine.trim() ||
    input === undefined ||
    input === null
  ) {
    throw new TypeError('engine and input are required.');
  }

  if (!isObject(input)) {
    throw new TypeError('Engine input must be an object.');
  }

  if (
    typeof version !== 'string' ||
    !version.trim()
  ) {
    throw new TypeError(
      'Engine version must be a non-empty string.'
    );
  }

  const normalizedInput = normalizeEngineInput(input);

  return {
    contractVersion: ENGINE_CONTRACT_VERSION,

    metadata: {
      engine,
      version,
      sourceType:
        engine === ENGINE_NAMES.JPL
          ? 'reference'
          : 'calculation',
      calculationTimestampUtc: new Date().toISOString(),
    },

    input: normalizedInput,

    status: RESULT_STATUS.FAILED,

    positions: createEmptyPositions(),

    ayanamsa: {
      system: normalizedInput.ayanamsa,
      value: null,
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
      boundaries: [],
      eventStatus: {},
      localDayBoundaries: null,
    },

    specialRuleData: {
  bhadraStart: null,
  bhadraEnd: null,
  solarIngress: null,
  ingressTime: null,
},

    accuracy: {
      reference: null,
      maximumErrorArcseconds: null,
      ayanamsaDegrees: null,
    },

    requestedData: {},
    availableData: {},

    warnings: [],
    errors: [],
  };
}

function validateInput(input, errors) {
  if (!isObject(input)) {
    errors.push('Missing or invalid input object.');
    return;
  }

  if (
    typeof input.timestampUtc !== 'string' ||
    !Number.isFinite(Date.parse(input.timestampUtc))
  ) {
    errors.push('Missing or invalid input timestampUtc.');
  }

  if (
    typeof input.timezone !== 'string' ||
    !input.timezone.trim()
  ) {
    errors.push('Missing or invalid input timezone.');
  } else {
    try {
      validateTimezone(input.timezone);
    } catch {
      errors.push('Missing or invalid input timezone.');
    }
  }

  if (!VALID_POSITION_TYPES.has(input.positionType)) {
    errors.push('Invalid input positionType.');
  }

  if (
    input.ayanamsa !== null &&
    input.ayanamsa !== 'Lahiri'
  ) {
    errors.push('Invalid input ayanamsa.');
  }

  if (
    input.monthSystem !== 'purnimanta' &&
    input.monthSystem !== 'amanta'
  ) {
    errors.push('Invalid input monthSystem.');
  }

  if (
    input.nodeMode !== undefined &&
    !VALID_NODE_MODES.has(input.nodeMode)
  ) {
    errors.push('Invalid input nodeMode.');
  }

  if (input.location != null) {
    if (!isObject(input.location)) {
      errors.push('Invalid input location.');
    } else {
      const { latitude, longitude, elevation } =
        input.location;

      if (
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90
      ) {
        errors.push('Invalid input location latitude.');
      }

      if (
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        errors.push('Invalid input location longitude.');
      }

      if (
        elevation !== undefined &&
        (
          !Number.isFinite(elevation) ||
          elevation < -500 ||
          elevation > 10000
        )
      ) {
        errors.push('Invalid input location elevation.');
      }
    }
  }

  if (
    input.positionType === POSITION_TYPES.TOPOCENTRIC &&
    (
      !isObject(input.location) ||
      !Number.isFinite(input.location.latitude) ||
      input.location.latitude < -90 ||
      input.location.latitude > 90 ||
      !Number.isFinite(input.location.longitude) ||
      input.location.longitude < -180 ||
      input.location.longitude > 180
    )
  ) {
    errors.push(
      'Topocentric calculations require a valid location.'
    );
  }

  if (
    input.requestedData !== undefined &&
    !isObject(input.requestedData) &&
    !Array.isArray(input.requestedData)
  ) {
    errors.push('Invalid input requestedData.');
  }

  if (
    input.bodies !== undefined &&
    (
      !Array.isArray(input.bodies) ||
      input.bodies.some(
        (body) =>
          typeof body !== 'string' ||
          !ASTRONOMY_BODIES.includes(body)
      )
    )
  ) {
    errors.push('Invalid input bodies.');
  }
}

function validatePositions(positions, errors) {
  if (!isObject(positions)) {
    errors.push('Missing or invalid positions object.');
    return;
  }

  for (const key of POSITION_KEYS) {
    const position = positions[key];

    if (position === null || position === undefined) {
      continue;
    }

    if (!isObject(position)) {
      errors.push(`Invalid position object for ${key}.`);
      continue;
    }

    const longitudeFields = [
      'longitude',
      'siderealLongitude',
      'tropicalLongitude',
    ];

    for (const field of longitudeFields) {
      const value = position[field];

      if (
        value !== undefined &&
        value !== null &&
        (
          !Number.isFinite(value) ||
          value < 0 ||
          value >= 360
        )
      ) {
        errors.push(
          `Invalid position ${field} for ${key}.`
        );
      }
    }

    const latitudeFields = [
      'latitude',
      'siderealLatitude',
      'tropicalLatitude',
    ];

    for (const field of latitudeFields) {
      const value = position[field];

      if (
        value !== undefined &&
        value !== null &&
        (
          !Number.isFinite(value) ||
          value < -90 ||
          value > 90
        )
      ) {
        errors.push(
          `Invalid position ${field} for ${key}.`
        );
      }
    }

    const numericFields = [
      'distance',
      'speed',
      'siderealSpeed',
      'tropicalSpeed',
      'rightAscension',
      'declination',
    ];

    for (const field of numericFields) {
      const value = position[field];

      if (
        value !== undefined &&
        value !== null &&
        !Number.isFinite(value)
      ) {
        errors.push(
          `Invalid position ${field} for ${key}.`
        );
      }
    }

    if (
      position.distance !== undefined &&
      position.distance !== null &&
      position.distance < 0
    ) {
      errors.push(
        `Invalid distance for ${key}; distance cannot be negative.`
      );
    }

    if (
      position.positionType !== undefined &&
      !VALID_POSITION_TYPES.has(position.positionType)
    ) {
      errors.push(
        `Invalid positionType for ${key}.`
      );
    }
  }
}

function validatePanchangIndices(indices, errors) {
  if (!isObject(indices)) {
    errors.push('Missing or invalid panchangIndices object.');
    return;
  }

  const ranges = {
    tithi: [0, 29],
    karana: [0, 59],
    nakshatra: [0, 26],
    pada: [0, 107],
    yoga: [0, 26],
  };

  for (const key of PANCHANG_INDEX_KEYS) {
    const value = indices[key];
    const [min, max] = ranges[key];

    if (value === null || value === undefined) {
      continue;
    }

    if (
      !Number.isInteger(value) ||
      value < min ||
      value > max
    ) {
      errors.push(
        `panchangIndices.${key} must be an integer between ${min} and ${max}, or null.`
      );
    }
  }
}

function validateChartPoint(point, name, errors) {
  if (point === null || point === undefined) return;

  if (!isObject(point)) {
    errors.push(`chart.${name} must be an object or null.`);
    return;
  }

  for (const field of [
    'longitude',
    'siderealLongitude',
    'tropicalLongitude',
  ]) {
    const value = point[field];

    if (
      value !== undefined &&
      value !== null &&
      (
        !Number.isFinite(value) ||
        value < 0 ||
        value >= 360
      )
    ) {
      errors.push(
        `chart.${name}.${field} must be between 0 and less than 360 degrees.`
      );
    }
  }

  for (const field of ['latitude']) {
    const value = point[field];

    if (
      value !== undefined &&
      value !== null &&
      (
        !Number.isFinite(value) ||
        value < -90 ||
        value > 90
      )
    ) {
      errors.push(
        `chart.${name}.${field} must be between -90 and 90 degrees.`
      );
    }
  }
}

function validateHouseCusps(cusps, field, errors, required) {
  if (!Array.isArray(cusps)) {
    errors.push(`chart.${field} must be an array.`);
    return false;
  }

  if (required && cusps.length !== 12) {
    errors.push(`chart.${field} must contain exactly 12 cusps.`);
  }

  for (const [index, cusp] of cusps.entries()) {
    if (
      !Number.isFinite(cusp) ||
      cusp < 0 ||
      cusp >= 360
    ) {
      errors.push(
        `chart.${field}[${index}] must be a finite longitude from 0 to less than 360 degrees.`
      );
    }
  }

  return !required || cusps.length === 12;
}

function validateHousePlacements(
  placements,
  errors,
  required
) {
  if (!isObject(placements)) {
    errors.push('chart.housePlacements must be an object.');
    return;
  }

  for (const [body, house] of Object.entries(placements)) {
    if (!HOUSE_PLACEMENT_KEYS.includes(body)) {
      errors.push(
        `Invalid body in chart.housePlacements: ${body}.`
      );
      continue;
    }

    if (
      !Number.isInteger(house) ||
      house < 1 ||
      house > 12
    ) {
      errors.push(
        `chart.housePlacements.${body} must be an integer from 1 to 12.`
      );
    }
  }

  if (required) {
    if (Object.keys(placements).length !== HOUSE_PLACEMENT_KEYS.length) {
      errors.push(
        'chart.housePlacements must contain exactly nine planetary placements.'
      );
    }

    for (const body of HOUSE_PLACEMENT_KEYS) {
      if (!hasOwn(placements, body)) {
        errors.push(
          `Missing house placement for ${body}.`
        );
      }
    }
  }
}

function validateChart(chart, errors, requirements = {}) {
  if (chart === undefined) return;

  if (!isObject(chart)) {
    errors.push('chart must be an object.');
    return;
  }

  validateChartPoint(chart.ascendant, 'ascendant', errors);
  validateChartPoint(chart.midheaven, 'midheaven', errors);

  if (
    requirements.ascendant &&
    (chart.ascendant === null || chart.ascendant === undefined)
  ) {
    errors.push('chart.ascendant is required.');
  }

  if (
    requirements.midheaven &&
    (chart.midheaven === null || chart.midheaven === undefined)
  ) {
    errors.push('chart.midheaven is required.');
  }


  const siderealRequired = Boolean(requirements.houseCusps);
  const tropicalRequired = Boolean(requirements.houseCusps);

  if (chart.houseCusps !== undefined) {
    validateHouseCusps(
      chart.houseCusps,
      'houseCusps',
      errors,
      siderealRequired
    );
  } else if (siderealRequired) {
    errors.push('chart.houseCusps is required.');
  }

  if (chart.tropicalHouseCusps !== undefined) {
    validateHouseCusps(
      chart.tropicalHouseCusps,
      'tropicalHouseCusps',
      errors,
      tropicalRequired
    );
  } else if (tropicalRequired) {
    errors.push('chart.tropicalHouseCusps is required.');
  }

  if (chart.housePlacements !== undefined) {
    validateHousePlacements(
      chart.housePlacements,
      errors,
      Boolean(requirements.housePlacements)
    );
  } else if (requirements.housePlacements) {
    errors.push('chart.housePlacements is required.');
  }

  if (
    chart.houseSystem !== undefined &&
    chart.houseSystem !== null &&
    (
      typeof chart.houseSystem !== 'string' ||
      !chart.houseSystem.trim()
    )
  ) {
    errors.push('chart.houseSystem must be a non-empty string or null.');
  }
}

function getRequestedData(result) {
  const direct = result.requestedData;

  if (Array.isArray(direct)) {
    return Object.fromEntries(
      direct.map((key) => [key, true])
    );
  }

  if (isObject(direct)) return direct;

  const inputRequested = result.input?.requestedData;

  if (Array.isArray(inputRequested)) {
    return Object.fromEntries(
      inputRequested.map((key) => [key, true])
    );
  }

  if (isObject(inputRequested)) return inputRequested;

  const optionsRequested = result.input?.options?.requestedData;

  if (Array.isArray(optionsRequested)) {
    return Object.fromEntries(
      optionsRequested.map((key) => [key, true])
    );
  }

  return isObject(optionsRequested) ? optionsRequested : {};
}

function isRequested(result, requestKey) {
  const requestedData = getRequestedData(result);
  const aliases = REQUEST_ALIASES[requestKey] ?? [requestKey];

  return aliases.some((key) => requestedData[key] === true);
}

function isAvailable(result, key) {
  return (
    isObject(result.availableData) &&
    result.availableData[key] === true
  );
}

function shouldRequireSwissData(result, requestKey, availableKey) {
  const isSwiss = result.metadata?.engine === ENGINE_NAMES.SWISS;

  return (
    isAvailable(result, availableKey) ||
    (
      isSwiss &&
      result.status === RESULT_STATUS.SUCCESS &&
      isRequested(result, requestKey)
    )
  );
}

function validateAngularRelationshipAngle(
  value,
  field,
  index,
  errors,
  minimum,
  maximum
) {
  if (
    !Number.isFinite(value) ||
    value < minimum ||
    value > maximum
  ) {
    errors.push(
      `angularRelationships[${index}].${field} must be between ${minimum} and ${maximum} degrees.`
    );
  }
}

function validateAngularRelationships(
  relationships,
  errors,
  required
) {
  if (!Array.isArray(relationships)) {
    errors.push(
      'planetaryData.angularRelationships must be an array.'
    );
    return;
  }

  if (
    required &&
    relationships.length !== ANGULAR_RELATIONSHIP_COUNT
  ) {
    errors.push(
      'planetaryData.angularRelationships must contain exactly 36 entries.'
    );
  }

  const seenPairs = new Set();

  for (const [index, item] of relationships.entries()) {
    if (!isObject(item)) {
      errors.push(
        `angularRelationships[${index}] must be an object.`
      );
      continue;
    }

    const { body1, body2 } = item;

    if (
      !ASTRONOMY_BODIES.includes(body1) ||
      !ASTRONOMY_BODIES.includes(body2)
    ) {
      errors.push(
        `Invalid body pair in angularRelationships[${index}].`
      );
      continue;
    }

    if (body1 === body2) {
      errors.push(
        `angularRelationships[${index}] cannot compare a body with itself.`
      );
      continue;
    }

    const pairKey = [body1, body2].sort().join(':');

    if (seenPairs.has(pairKey)) {
      errors.push(
        `Duplicate angular relationship pair: ${pairKey}.`
      );
    } else {
      seenPairs.add(pairKey);
    }

    for (const system of ['sidereal', 'tropical']) {
      const values = item[system];

      if (!isObject(values)) {
        errors.push(
          `angularRelationships[${index}].${system} must be an object.`
        );
        continue;
      }

      validateAngularRelationshipAngle(
        values.signedDifferenceDegrees,
        `${system}.signedDifferenceDegrees`,
        index,
        errors,
        -180,
        180
      );

      validateAngularRelationshipAngle(
        values.separationDegrees,
        `${system}.separationDegrees`,
        index,
        errors,
        0,
        180
      );
    }

    if (item.coordinateSystem !== 'geocentric') {
      errors.push(
        `angularRelationships[${index}].coordinateSystem must be geocentric.`
      );
    }

    if (item.positionType !== POSITION_TYPES.GEOCENTRIC) {
      errors.push(
        `angularRelationships[${index}].positionType must be geocentric.`
      );
    }
  }

  if (required) {
    for (let first = 0; first < ASTRONOMY_BODIES.length; first += 1) {
      for (
        let second = first + 1;
        second < ASTRONOMY_BODIES.length;
        second += 1
      ) {
        const pairKey = [
          ASTRONOMY_BODIES[first],
          ASTRONOMY_BODIES[second],
        ].sort().join(':');

        if (!seenPairs.has(pairKey)) {
          errors.push(
            `Missing angular relationship pair: ${pairKey}.`
          );
        }
      }
    }
  }
}

function validateSunAngularSeparations(
  separations,
  errors,
  required
) {
  if (!Array.isArray(separations)) {
    errors.push(
      'planetaryData.sunAngularSeparations must be an array.'
    );
    return;
  }

  if (
    required &&
    separations.length !== SUN_SEPARATION_BODIES.length
  ) {
    errors.push(
      'planetaryData.sunAngularSeparations must contain exactly eight entries.'
    );
  }

  const seenBodies = new Set();

  for (const [index, item] of separations.entries()) {
    if (!isObject(item)) {
      errors.push(
        `sunAngularSeparations[${index}] must be an object.`
      );
      continue;
    }

    if (!SUN_SEPARATION_BODIES.includes(item.body)) {
      errors.push(
        `Invalid body in sunAngularSeparations[${index}].`
      );
    } else if (seenBodies.has(item.body)) {
      errors.push(
        `Duplicate body in sunAngularSeparations: ${item.body}.`
      );
    } else {
      seenBodies.add(item.body);
    }

    for (const field of [
      'siderealSeparationDegrees',
      'tropicalSeparationDegrees',
    ]) {
      const value = item[field];

      if (
        !Number.isFinite(value) ||
        value < 0 ||
        value > 180
      ) {
        errors.push(
          `sunAngularSeparations[${index}].${field} must be between 0 and 180 degrees.`
        );
      }
    }

    if (item.coordinateSystem !== 'geocentric') {
      errors.push(
        `sunAngularSeparations[${index}].coordinateSystem must be geocentric.`
      );
    }

    if (item.positionType !== POSITION_TYPES.GEOCENTRIC) {
      errors.push(
        `sunAngularSeparations[${index}].positionType must be geocentric.`
      );
    }
  }

  if (required) {
    for (const body of SUN_SEPARATION_BODIES) {
      if (!seenBodies.has(body)) {
        errors.push(
          `Missing Sun angular separation for ${body}.`
        );
      }
    }
  }
}

function validatePlanetaryData(data, errors, requirements = {}) {
  if (data === undefined) return;

  if (!isObject(data)) {
    errors.push('planetaryData must be an object.');
    return;
  }

  if (
    data.aspects !== undefined &&
    !Array.isArray(data.aspects)
  ) {
    errors.push('planetaryData.aspects must be an array.');
  }

  for (const key of [
    'speeds',
    'retrograde',
    'combustion',
  ]) {
    if (
      data[key] !== undefined &&
      !isObject(data[key])
    ) {
      errors.push(`planetaryData.${key} must be an object.`);
    }
  }

  if (data.angularRelationships !== undefined) {
    validateAngularRelationships(
      data.angularRelationships,
      errors,
      Boolean(requirements.angularRelationships)
    );
  } else if (requirements.angularRelationships) {
    errors.push(
      'planetaryData.angularRelationships is required.'
    );
  }

  if (data.sunAngularSeparations !== undefined) {
    validateSunAngularSeparations(
      data.sunAngularSeparations,
      errors,
      Boolean(requirements.sunAngularSeparations)
    );
  } else if (requirements.sunAngularSeparations) {
    errors.push(
      'planetaryData.sunAngularSeparations is required.'
    );
  }
}

function validateAvailableData(availableData, errors) {
  if (availableData === undefined) return;

  if (!isObject(availableData)) {
    errors.push('availableData must be an object.');
    return;
  }

  for (const [key, value] of Object.entries(availableData)) {
    if (typeof value !== 'boolean') {
      errors.push(
        `availableData.${key} must be a boolean.`
      );
    }
  }
}

function validateRequestedData(requestedData, errors) {
  if (requestedData === undefined) return;

  if (
    !isObject(requestedData) &&
    !Array.isArray(requestedData)
  ) {
    errors.push('requestedData must be an object or an array.');
    return;
  }

  if (Array.isArray(requestedData)) {
    for (const item of requestedData) {
      if (typeof item !== 'string' || !item.trim()) {
        errors.push(
          'requestedData array entries must be non-empty strings.'
        );
      }
    }
    return;
  }

  for (const [key, value] of Object.entries(requestedData)) {
    if (typeof value !== 'boolean') {
      errors.push(
        `requestedData.${key} must be a boolean.`
      );
    }
  }
}

function validateEvents(events, errors) {
  if (!isObject(events)) {
    errors.push('Missing or invalid events object.');
    return;
  }

  if (!Array.isArray(events.boundaries)) {
    errors.push('Invalid events.boundaries array.');
  }

  if (
    events.eventStatus !== undefined &&
    !isObject(events.eventStatus)
  ) {
    errors.push('events.eventStatus must be an object.');
  }
}


function validateSpecialRuleTimestamp(value, field, errors) {
  if (value === null || value === undefined) {
    return null;
  }

  if (!isObject(value)) {
    errors.push(`specialRuleData.${field} must be an object or null.`);
    return null;
  }

  if (
    typeof value.status !== 'string' ||
    !value.status.trim()
  ) {
    errors.push(
      `specialRuleData.${field}.status must be a non-empty string.`
    );
    return null;
  }

  if (value.status === 'FOUND') {
    if (
      typeof value.utc !== 'string' ||
      !Number.isFinite(Date.parse(value.utc))
    ) {
      errors.push(
        `specialRuleData.${field}.utc must be a valid timestamp when status is FOUND.`
      );
      return null;
    }

    return Date.parse(value.utc);
  }

  if (
    value.utc !== null &&
    value.utc !== undefined &&
    (
      typeof value.utc !== 'string' ||
      !Number.isFinite(Date.parse(value.utc))
    )
  ) {
    errors.push(
      `specialRuleData.${field}.utc must be a valid timestamp or null.`
    );
  }

  return null;
}


function validateSpecialRuleData(result, errors) {
  const data = result.specialRuleData;

  if (!isObject(data)) {
    errors.push('specialRuleData must be an object.');
    return;
  }

  const start = validateSpecialRuleTimestamp(
    data.bhadraStart,
    'bhadraStart',
    errors
  );

  const end = validateSpecialRuleTimestamp(
    data.bhadraEnd,
    'bhadraEnd',
    errors
  );

  const startStatus = data.bhadraStart?.status;
  const endStatus = data.bhadraEnd?.status;

  const validStatuses = [
    'FOUND',
    'NOT_AVAILABLE',
  ];

  const requested = getRequestedData(result);

  const bhadraRequested =
    requested.bhadraStart === true ||
    requested.bhadraEnd === true ||
    requested.bhadra === true;

  if (
    bhadraRequested &&
    result.status === RESULT_STATUS.SUCCESS
  ) {
    for (const [field, status] of [
      ['bhadraStart', startStatus],
      ['bhadraEnd', endStatus],
    ]) {
      if (!validStatuses.includes(status)) {
        errors.push(
          `Requested ${field} must have FOUND or NOT_AVAILABLE status.`
        );
      }
    }

    if (
      validStatuses.includes(startStatus) &&
      validStatuses.includes(endStatus) &&
      startStatus !== endStatus
    ) {
      errors.push(
        'Bhadra start and end must have matching availability status.'
      );
    }

    if (
      startStatus === 'FOUND' &&
      result.availableData?.bhadraStart !== true
    ) {
      errors.push(
        'availableData.bhadraStart must be true when Bhadra start is FOUND.'
      );
    }

    if (
      endStatus === 'FOUND' &&
      result.availableData?.bhadraEnd !== true
    ) {
      errors.push(
        'availableData.bhadraEnd must be true when Bhadra end is FOUND.'
      );
    }
  }

  if (
    start !== null &&
    end !== null &&
    start >= end
  ) {
    errors.push(
      'specialRuleData.bhadraStart must be earlier than bhadraEnd.'
    );
  }
}


function validateResultStatus(result, errors) {
  if (!VALID_STATUSES.has(result.status)) {
    errors.push('Invalid result status.');
    return;
  }

  if (
    result.status === RESULT_STATUS.SUCCESS &&
    Array.isArray(result.errors) &&
    result.errors.length > 0
  ) {
    errors.push(
      'Successful result cannot contain errors.'
    );
  }

  if (
    result.status === RESULT_STATUS.NOT_AVAILABLE &&
    result.metadata?.sourceType === 'calculation' &&
    Array.isArray(result.errors) &&
    result.errors.length === 0 &&
    !result.metadata?.reason
  ) {
    // A calculation engine may be unavailable without a calculation error.
    // The status itself is sufficient; metadata.reason is recommended.
  }
}


function getValidationRequirements(result) {
  const successful = result.status === RESULT_STATUS.SUCCESS;

  const requested = (key) =>
    successful && isRequested(result, key);

  return {
    angularRelationships:
      isAvailable(result, 'angularRelationships') ||
      requested('angularRelationships'),

    sunAngularSeparations:
      isAvailable(result, 'sunAngularSeparations') ||
      requested('sunAngularSeparations'),

    housePlacements:
      isAvailable(result, 'housePlacements') ||
      requested('housePlacements'),

    houseCusps:
      isAvailable(result, 'houseCusps') ||
      requested('houseCusps') ||
      requested('housePlacements'),

    ascendant:
      isAvailable(result, 'ascendant') ||
      requested('ascendant'),

    midheaven:
      isAvailable(result, 'midheaven') ||
      requested('midheaven'),
  };
}


export function validateEngineResult(result) {
  const errors = [];

  if (!isObject(result)) {
    return {
      valid: false,
      errors: ['Result must be an object.'],
    };
  }

  if (result.contractVersion !== ENGINE_CONTRACT_VERSION) {
    errors.push('Invalid contract version.');
  }

  if (!isObject(result.metadata)) {
    errors.push('metadata must be an object.');
  } else {
    if (!VALID_ENGINES.has(result.metadata.engine)) {
      errors.push('Missing or invalid engine name.');
    }

    if (
      result.metadata.sourceType !== 'calculation' &&
      result.metadata.sourceType !== 'reference'
    ) {
      errors.push(
        'metadata.sourceType must be calculation or reference.'
      );
    }

    if (
      typeof result.metadata.version !== 'string' ||
      !result.metadata.version.trim()
    ) {
      errors.push('Invalid engine version.');
    }

    if (
      typeof result.metadata.calculationTimestampUtc !== 'string' ||
      !Number.isFinite(
        Date.parse(result.metadata.calculationTimestampUtc)
      )
    ) {
      errors.push('Invalid calculation timestamp.');
    }
  }

  validateResultStatus(result, errors);
  validateInput(result.input, errors);
  validatePositions(result.positions, errors);
  validatePanchangIndices(result.panchangIndices, errors);

  validateRequestedData(result.requestedData, errors);
  validateAvailableData(result.availableData, errors);

  const requirements = getValidationRequirements(result);

  validateChart(result.chart, errors, requirements);

validatePlanetaryData(
  result.planetaryData,
  errors,
  requirements
);

  validateEvents(result.events, errors);
  validateSpecialRuleData(result, errors);

  if (!isObject(result.accuracy)) {
    errors.push('accuracy must be an object.');
  }

  if (!Array.isArray(result.warnings)) {
    errors.push('Warnings must be an array.');
  }

  if (!Array.isArray(result.errors)) {
    errors.push('Errors must be an array.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
