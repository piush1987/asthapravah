
/**
 * AsthaPravah - Common Astronomy Data Layer
 *
 * One shared data contract and one internal builder.
 * Six API-specific public builders.
 *
 * All data must come from one selected production engine.
 * Never merge results from different engines.
 *
 * Coordinate systems:
 * - Geocentric: planetary calculations and angular relationships.
 * - Topocentric: observer-based positions and house placements.
 *
 * Optional datasets are calculated only when requested.
 */

export const COMMON_ASTRONOMY_DATA_VERSION = '2.0.0';

export const COMMON_ASTRONOMY_BODIES = Object.freeze([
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

const SUN = 'sun';
const EPSILON = 1e-9;
const ALL_BODIES = COMMON_ASTRONOMY_BODIES;

const PANCHANG_BOUNDARIES = Object.freeze([
  'tithi',
  'nakshatra',
  'yoga',
  'karana',
]);

const PANCHANG_EVENTS = Object.freeze([
  'sunrise',
  'sunset',
  'moonrise',
  'moonset',
]);

const LUNATION_EVENTS = Object.freeze([
  'newMoon',
  'fullMoon',
]);

const SPECIAL_ASTRONOMY_EVENTS = Object.freeze([
  'bhadraStart',
  'bhadraEnd',
  'localDayBoundaries',
  'solarIngress',
  'ingressTime',
]);

const API_REQUIREMENTS = Object.freeze({
  panchang: {
    geocentricBodies: ['sun', 'moon'],
    topocentricBodies: [],
    events: [...PANCHANG_EVENTS],
    boundaries: [...PANCHANG_BOUNDARIES],
    lunations: [...LUNATION_EVENTS],
  },

  hinduCalendar: {
    geocentricBodies: ['sun', 'moon'],
    topocentricBodies: [],
    events: ['sunrise', 'sunset'],
    boundaries: ['tithi'],
    lunations: [...LUNATION_EVENTS],
  },

  vratFestivals: {
  geocentricBodies: ['sun', 'moon'],
  topocentricBodies: [],
  events: ['sunrise', 'sunset'],
  boundaries: ['tithi'],
  lunations: [],
  specialEvents: [
    'bhadraStart',
    'bhadraEnd',
    'localDayBoundaries',
    'solarIngress',
    'ingressTime',
  ],
},

  muhurta: {
    geocentricBodies: [...ALL_BODIES],
    topocentricBodies: [],
    events: [],
    boundaries: [],
    lunations: [],
    angularRelationships: true,
    sunAngularSeparations: true,
  },

  janamKundali: {
    geocentricBodies: [],
    topocentricBodies: [...ALL_BODIES],
    events: [],
    boundaries: [],
    lunations: [],
    housePlacements: true,
  },

  kundaliMilan: {
    geocentricBodies: [],
    topocentricBodies: [...ALL_BODIES],
    events: [],
    boundaries: [],
    lunations: [],
  },
});

function isObject(value) {
  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value);
}

function normalizeDegrees(value) {
  if (!Number.isFinite(value)) {
    throw new TypeError('Longitude must be a finite number.');
  }

  const normalized = ((value % 360) + 360) % 360;

  return Object.is(normalized, -0) ? 0 : normalized;
}

function getLongitude(position, label) {
  if (!isObject(position)) {
    throw new TypeError(`${label} position must be an object.`);
  }

  const value =
    position.siderealLongitude ??
    position.longitude;

  if (!Number.isFinite(value)) {
    throw new TypeError(
      `${label} must contain a finite sidereal longitude.`
    );
  }

  if (
    position.coordinateSystem !== undefined &&
    position.coordinateSystem !== 'sidereal'
  ) {
    throw new TypeError(
      `${label} must use sidereal coordinates.`
    );
  }

  return normalizeDegrees(value);
}

function shortestAngularSeparation(a, b) {
  const delta = normalizeDegrees(b - a);

  return Math.min(delta, 360 - delta);
}

function signedAngularDelta(a, b) {
  const delta = normalizeDegrees(b - a);

  return delta > 180 ? delta - 360 : delta;
}

function normalizeBodyList(bodies, label) {
  if (!Array.isArray(bodies)) {
    throw new TypeError(`${label} must be an array.`);
  }

  const unique = [...new Set(bodies)];

  const invalid = unique.filter(
    (body) => !ALL_BODIES.includes(body)
  );

  if (invalid.length) {
    throw new TypeError(
      `Unsupported ${label}: ${invalid.join(', ')}.`
    );
  }

  return unique;
}

function normalizeStringList(values, allowed, label) {
  if (!Array.isArray(values)) {
    throw new TypeError(`${label} must be an array.`);
  }

  const unique = [...new Set(values)];

  const invalid = unique.filter(
    (value) => !allowed.includes(value)
  );

  if (invalid.length) {
    throw new TypeError(
      `Unsupported ${label}: ${invalid.join(', ')}.`
    );
  }

  return unique;
}

function normalizePositionSet(
  positions,
  label,
  requiredBodies = []
) {
  if (!isObject(positions)) {
    throw new TypeError(
      `${label} positions must be an object keyed by body.`
    );
  }

  const normalized = {};
  const missing = [];

  for (const body of requiredBodies) {
    if (
      !Object.prototype.hasOwnProperty.call(positions, body) ||
      positions[body] == null
    ) {
      missing.push(body);
      continue;
    }

    normalized[body] = {
      ...positions[body],
      siderealLongitude: getLongitude(
        positions[body],
        `${label}.${body}`
      ),
    };
  }

  // Additional supported positions are preserved when valid.
  // Invalid unrequested positions do not invalidate this request.
  for (const body of ALL_BODIES) {
    if (
      normalized[body] ||
      positions[body] == null
    ) {
      continue;
    }

    try {
      normalized[body] = {
        ...positions[body],
        siderealLongitude: getLongitude(
          positions[body],
          `${label}.${body}`
        ),
      };
    } catch {
      // Ignore invalid optional positions.
    }
  }

  return {
    positions: normalized,
    missing,
  };
}

function normalizeHouseCusps(houseCusps) {
  if (
    !Array.isArray(houseCusps) ||
    houseCusps.length !== 12
  ) {
    throw new TypeError(
      'Exactly 12 house cusps are required.'
    );
  }

  const cusps = houseCusps.map((cusp, index) => {
    const value = typeof cusp === 'number'
      ? cusp
      : cusp?.siderealLongitude ?? cusp?.longitude;

    if (!Number.isFinite(value)) {
      throw new TypeError(
        `House cusp ${index + 1} must contain a finite longitude.`
      );
    }

    if (
      typeof cusp === 'object' &&
      cusp !== null &&
      cusp.coordinateSystem !== undefined &&
      cusp.coordinateSystem !== 'sidereal'
    ) {
      throw new TypeError(
        `House cusp ${index + 1} must use sidereal coordinates.`
      );
    }

    return normalizeDegrees(value);
  });

  const arcs = cusps.map((cusp, index) => {
    const next = cusps[(index + 1) % 12];
    const arc = normalizeDegrees(next - cusp);

    if (arc <= EPSILON) {
      throw new RangeError(
        `House cusps ${index + 1} and ${
          ((index + 1) % 12) + 1
        } are duplicate or invalid.`
      );
    }

    return arc;
  });

  const total = arcs.reduce((sum, arc) => sum + arc, 0);

  if (Math.abs(total - 360) > 1e-6) {
    throw new RangeError(
      'House cusps must form one complete 360-degree zodiac cycle.'
    );
  }

  return cusps;
}

function findHouse(longitude, cusps) {
  const target = normalizeDegrees(longitude);

  for (let index = 0; index < 12; index += 1) {
    const start = cusps[index];

    const arc = normalizeDegrees(
      cusps[(index + 1) % 12] - start
    );

    const offset = normalizeDegrees(target - start);

    // A planet exactly on a cusp belongs to the next house.
    if (Math.abs(offset - arc) <= EPSILON) {
      return ((index + 1) % 12) + 1;
    }

    if (offset < arc) {
      return index + 1;
    }
  }

  throw new Error(
    'Unable to assign planetary longitude to a house.'
  );
}

function buildAngularRelationships(positions) {
  const relationships = [];

  for (let i = 0; i < ALL_BODIES.length; i += 1) {
    const bodyA = ALL_BODIES[i];
    const longitudeA = positions[bodyA].siderealLongitude;

    for (let j = i + 1; j < ALL_BODIES.length; j += 1) {
      const bodyB = ALL_BODIES[j];
      const longitudeB = positions[bodyB].siderealLongitude;

      relationships.push({
        bodyA,
        bodyB,
        longitudeA,
        longitudeB,
        separationDegrees:
          shortestAngularSeparation(longitudeA, longitudeB),
        signedDeltaDegrees:
          signedAngularDelta(longitudeA, longitudeB),
        coordinateSystem: 'sidereal',
        positionType: 'geocentric',
      });
    }
  }

  return relationships;
}

function buildSunAngularSeparations(positions) {
  const sunLongitude =
    positions[SUN].siderealLongitude;

  return ALL_BODIES
    .filter((body) => body !== SUN)
    .map((body) => {
      const bodyLongitude =
        positions[body].siderealLongitude;

      return {
        body,
        sunLongitude,
        bodyLongitude,
        separationDegrees:
          shortestAngularSeparation(
            sunLongitude,
            bodyLongitude
          ),
        signedDeltaDegrees:
          signedAngularDelta(
            sunLongitude,
            bodyLongitude
          ),
        coordinateSystem: 'sidereal',
        positionType: 'geocentric',
      };
    });
}

function buildHousePlacements(positions, cusps) {
  const placements = {};

  for (const body of ALL_BODIES) {
    const longitude =
      positions[body].siderealLongitude;

    placements[body] = {
      house: findHouse(longitude, cusps),
      longitude,
      positionType: 'topocentric',
      coordinateSystem: 'sidereal',
    };
  }

  return placements;
}

/**
 * Event presence check.
 *
 * Supports provider event representations such as:
 * - Date
 * - ISO date string
 * - Unix timestamp
 * - Object containing date, time, timestamp or instant
 *
 * The original event value is preserved.
 */
function isPresentEvent(value) {
  if (value instanceof Date) {
    return Number.isFinite(value.getTime());
  }

  if (
    typeof value === 'string' ||
    typeof value === 'number'
  ) {
    return value !== '' &&
      value !== null &&
      Number.isFinite(
        typeof value === 'number'
          ? value
          : Date.parse(value)
      );
  }

  if (!isObject(value)) {
    return false;
  }

  const candidates = [
    value.timestamp,
    value.timestampUtc,
    value.date,
    value.dateTime,
    value.datetime,
    value.time,
    value.instant,
  ];

  return candidates.some((candidate) => {
    if (candidate instanceof Date) {
      return Number.isFinite(candidate.getTime());
    }

    if (typeof candidate === 'number') {
      return Number.isFinite(candidate);
    }

    return typeof candidate === 'string' &&
      candidate.trim() !== '' &&
      Number.isFinite(Date.parse(candidate));
  });
}

function normalizeEvents(events) {
  if (events === undefined || events === null) {
    return {};
  }

  if (!isObject(events)) {
    throw new TypeError(
      'Astronomy events must be an object.'
    );
  }

  return { ...events };
}

function normalizeBoundaries(boundaries) {
  if (boundaries === undefined || boundaries === null) {
    return {};
  }

  if (!isObject(boundaries)) {
    throw new TypeError(
      'Astronomy boundaries must be an object.'
    );
  }

  return { ...boundaries };
}

function normalizeLunations(lunations, events) {
  if (lunations === undefined || lunations === null) {
    return {};
  }

  if (!isObject(lunations)) {
    throw new TypeError(
      'Lunation events must be an object.'
    );
  }

  return { ...lunations };
}

function normalizeSpecialEvents(specialEvents, events) {
  const source = specialEvents ?? events?.specialEvents;

  if (source === undefined || source === null) {
    return {};
  }

  if (!isObject(source)) {
    throw new TypeError(
      'Special astronomy events must be an object.'
    );
  }

  return { ...source };
}

function getSpecialEvent(specialEvents, events, name) {
  return specialEvents[name] ??
    events[name] ??
    null;
}

function isPresentSpecialEvent(value) {
  if (Array.isArray(value)) {
    return value.length > 0 &&
      value.every((item) => isPresentSpecialEvent(item));
  }

  if (value instanceof Date) {
    return Number.isFinite(value.getTime());
  }

  if (
    typeof value === 'string' ||
    typeof value === 'number'
  ) {
    return value !== '' &&
      Number.isFinite(
        typeof value === 'number'
          ? value
          : Date.parse(value)
      );
  }

  if (!isObject(value)) {
    return false;
  }

  if (value.status !== undefined) {
    if (value.status !== 'FOUND') {
      return false;
    }

    return (
      isPresentSpecialEvent(value.value) ||
      isPresentSpecialEvent(value.data) ||
      isPresentSpecialEvent(value.start) ||
      isPresentSpecialEvent(value.end) ||
      isPresentSpecialEvent(value.timestamp) ||
      isPresentSpecialEvent(value.timestampUtc) ||
      isPresentSpecialEvent(value.dateTime) ||
      isPresentSpecialEvent(value.time) ||
      isPresentSpecialEvent(value.instant)
    );
  }

  return Object.values(value).some(
    (item) => isPresentSpecialEvent(item)
  );
}

function getBoundaryEvent(boundaries, type) {
  return boundaries[type] ??
    boundaries[`${type}Boundary`] ??
    null;
}

function getLunationEvent(lunations, events, type) {
  return lunations[type] ??
    events[type] ??
    null;
}

function validateEventRequirements(
  events,
  boundaries,
  lunations,
  specialEvents,
  requested
) {
  const errors = [];

  for (const eventName of requested.events) {
    if (!isPresentEvent(events[eventName])) {
      errors.push(
        `Missing or invalid astronomical event: ${eventName}.`
      );
    }
  }

  for (const boundaryName of requested.boundaries) {
    const boundary = getBoundaryEvent(
      boundaries,
      boundaryName
    );

    const hasBoundary = Array.isArray(boundary)
      ? boundary.length > 0
      : isPresentEvent(boundary) ||
        (
          isObject(boundary) &&
          Object.values(boundary).some(isPresentEvent)
        );

    if (!hasBoundary) {
      errors.push(
        `Missing or invalid astronomical boundary: ${boundaryName}.`
      );
    }
  }

  for (const lunationName of requested.lunations) {
    const event = getLunationEvent(
      lunations,
      events,
      lunationName
    );

    if (!isPresentEvent(event)) {
      errors.push(
        `Missing or invalid lunation event: ${lunationName}.`
      );
    }
  }

  for (const eventName of requested.specialEvents) {
    const event = getSpecialEvent(
      specialEvents,
      events,
      eventName
    );

    if (!isPresentSpecialEvent(event)) {
      errors.push(
        `Missing or invalid special astronomical event: ${eventName}.`
      );
    }
  }

  return errors;
}

function normalizeRequested(input, profile) {
  const source = input.requested ?? {};

  return {
    angularRelationships:
      source.angularRelationships === true ||
      profile.angularRelationships === true,

    sunAngularSeparations:
      source.sunAngularSeparations === true ||
      profile.sunAngularSeparations === true,

    housePlacements:
      source.housePlacements === true ||
      profile.housePlacements === true,

    events: normalizeStringList(
      source.events ?? profile.events ?? [],
      [...PANCHANG_EVENTS],
      'requested.events'
    ),

    boundaries: normalizeStringList(
      source.boundaries ?? profile.boundaries ?? [],
      [...PANCHANG_BOUNDARIES],
      'requested.boundaries'
    ),

    lunations: normalizeStringList(
      source.lunations ?? profile.lunations ?? [],
      [...LUNATION_EVENTS],
      'requested.lunations'
    ),

    specialEvents: normalizeStringList(
      source.specialEvents ?? profile.specialEvents ?? [],
      [...SPECIAL_ASTRONOMY_EVENTS],
      'requested.specialEvents'
    ),
  };
}

/**
 * Internal shared builder.
 *
 * API-specific functions below configure requirements and use
 * this single implementation.
 */
function buildInternalCommonAstronomyData(
  input = {},
  options = {},
  profile = {}
) {
  if (!isObject(input)) {
    throw new TypeError(
      'Common Astronomy input must be an object.'
    );
  }

  const strict = options.strict === true;

  const engine =
    typeof input.engine === 'string' &&
    input.engine.trim()
      ? input.engine.trim()
      : null;

  const requested = normalizeRequested(input, profile);

  const requiredGeocentricBodies = normalizeBodyList(
    [
      ...(profile.geocentricBodies ?? []),
      ...(input.requiredBodies ?? []),
    ],
    'required geocentric bodies'
  );

  const requiredTopocentricBodies = normalizeBodyList(
    [
      ...(profile.topocentricBodies ?? []),
      ...(input.requiredTopocentricBodies ?? []),
    ],
    'required topocentric bodies'
  );

  if (
    requested.angularRelationships ||
    requested.sunAngularSeparations
  ) {
    for (const body of ALL_BODIES) {
      if (!requiredGeocentricBodies.includes(body)) {
        requiredGeocentricBodies.push(body);
      }
    }
  }

  if (requested.housePlacements) {
    for (const body of ALL_BODIES) {
      if (!requiredTopocentricBodies.includes(body)) {
        requiredTopocentricBodies.push(body);
      }
    }
  }

  const geo = normalizePositionSet(
    input.geocentricPositions ?? {},
    'geocentric',
    requiredGeocentricBodies
  );

  const topo = normalizePositionSet(
    input.topocentricPositions ?? {},
    'topocentric',
    requiredTopocentricBodies
  );

  const errors = [];
  const warnings = [];

  if (!engine) {
    errors.push(
      'A selected engine identifier is required.'
    );
  }

  if (geo.missing.length) {
    errors.push(
      `Missing required geocentric positions: ${geo.missing.join(', ')}.`
    );
  }

  if (topo.missing.length) {
    errors.push(
      `Missing required topocentric positions: ${topo.missing.join(', ')}.`
    );
  }

  let relationships = [];
  let sunSeparations = [];

  if (requested.angularRelationships) {
    if (ALL_BODIES.every((body) => geo.positions[body])) {
      relationships =
        buildAngularRelationships(geo.positions);
    } else {
      errors.push(
        'All nine geocentric positions are required for angular relationships.'
      );
    }
  }

  if (requested.sunAngularSeparations) {
    if (ALL_BODIES.every((body) => geo.positions[body])) {
      sunSeparations =
        buildSunAngularSeparations(geo.positions);
    } else {
      errors.push(
        'All nine geocentric positions are required for Sun angular separations.'
      );
    }
  }

  let normalizedCusps = [];
  let housePlacements = {};

  if (requested.housePlacements) {
    if (
      typeof input.houseSystem !== 'string' ||
      !input.houseSystem.trim()
    ) {
      errors.push(
        'houseSystem is required for house placements.'
      );
    }

    try {
      normalizedCusps =
        normalizeHouseCusps(input.houseCusps);
    } catch (error) {
      errors.push(error.message);
    }

    if (
      ALL_BODIES.every((body) => topo.positions[body]) &&
      normalizedCusps.length === 12
    ) {
      housePlacements =
        buildHousePlacements(
          topo.positions,
          normalizedCusps
        );
    }
  }

  let events = {};
let boundaries = {};
let lunations = {};
let specialEvents = {};

  try {
    events = normalizeEvents(input.events);
    boundaries = normalizeBoundaries(
      input.boundaries ?? input.events?.boundaries
    );
    lunations = normalizeLunations(
      input.lunations,
      events
    );
    specialEvents = normalizeSpecialEvents(
  input.specialEvents,
  input.events
);
  } catch (error) {
    errors.push(error.message);
  }

  errors.push(
  ...validateEventRequirements(
    events,
    boundaries,
    lunations,
    specialEvents,
    requested
  )
);
  const complete = errors.length === 0;

  const result = {
    version: COMMON_ASTRONOMY_DATA_VERSION,

    module: options.module ?? 'common',

    status: complete
      ? 'complete'
      : 'incomplete',

    source: {
      engine,
      engineResultsMerged: false,
    },

    coordinateSystems: {
      geocentric: {
        coordinateSystem: 'sidereal',
        positions: geo.positions,
        missingBodies: geo.missing,
      },

      topocentric: {
        coordinateSystem: 'sidereal',
        positions: topo.positions,
        missingBodies: topo.missing,
      },
    },

    planetaryData: {
      angularRelationships: relationships,
      sunAngularSeparations: sunSeparations,
    },

    events,
boundaries,
lunations,
specialEvents,
    chart: {
      houseSystem: requested.housePlacements
        ? input.houseSystem ?? null
        : null,

      houseCusps: normalizedCusps,
      housePlacements,
    },

    completeness: {
      requiredGeocentricBodies,
      requiredTopocentricBodies,

      specialEvents: requested.specialEvents.filter(
  (name) => isPresentSpecialEvent(
    getSpecialEvent(specialEvents, events, name)
  )
).length,

expectedSpecialEvents: requested.specialEvents.length,

      geocentricPositions:
        requiredGeocentricBodies.length - geo.missing.length,

      expectedGeocentricPositions:
        requiredGeocentricBodies.length,

      topocentricPositions:
        requiredTopocentricBodies.length - topo.missing.length,

      expectedTopocentricPositions:
        requiredTopocentricBodies.length,

      angularRelationships: relationships.length,
      expectedAngularRelationships:
        requested.angularRelationships ? 36 : null,

      sunAngularSeparations: sunSeparations.length,
      expectedSunAngularSeparations:
        requested.sunAngularSeparations ? 8 : null,

      houseCusps: normalizedCusps.length,
      expectedHouseCusps:
        requested.housePlacements ? 12 : null,

      housePlacements: Object.keys(housePlacements).length,
      expectedHousePlacements:
        requested.housePlacements ? 9 : null,

      events: requested.events.filter(
        (name) => isPresentEvent(events[name])
      ).length,

      expectedEvents: requested.events.length,

      boundaries: requested.boundaries.filter(
        (name) => {
          const boundary = getBoundaryEvent(
            boundaries,
            name
          );

          return Array.isArray(boundary)
            ? boundary.length > 0
            : isPresentEvent(boundary) ||
              (
                isObject(boundary) &&
                Object.values(boundary).some(isPresentEvent)
              );
        }
      ).length,

      expectedBoundaries: requested.boundaries.length,

      lunations: requested.lunations.filter(
        (name) => isPresentEvent(
          getLunationEvent(lunations, events, name)
        )
      ).length,

      expectedLunations: requested.lunations.length,
    },

    requested,
    warnings,
    errors,
  };

  if (strict && !complete) {
    const error = new Error(
      `Common Astronomy Data is incomplete: ${errors.join(' ')}`
    );

    error.code = 'COMMON_ASTRONOMY_DATA_INCOMPLETE';
    error.details = result;

    throw error;
  }

  return result;
}

/**
 * API 1: Daily Panchang
 *
 * Requires Sun/Moon geocentric positions and the requested
 * sunrise, sunset, moonrise, moonset, boundaries and lunations.
 */
export function buildPanchangAstronomyData(
  input = {},
  options = {}
) {
  return buildInternalCommonAstronomyData(
    input,
    { ...options, module: 'panchang' },
    API_REQUIREMENTS.panchang
  );
}

/**
 * API 2: Hindu Calendar
 */
export function buildHinduCalendarAstronomyData(
  input = {},
  options = {}
) {
  return buildInternalCommonAstronomyData(
    input,
    { ...options, module: 'hinduCalendar' },
    API_REQUIREMENTS.hinduCalendar
  );
}

/**
 * API 3: Vrat and Festivals
 */
export function buildVratFestivalAstronomyData(
  input = {},
  options = {}
) {
  return buildInternalCommonAstronomyData(
    input,
    { ...options, module: 'vratFestivals' },
    API_REQUIREMENTS.vratFestivals
  );
}

/**
 * API 4: Shubh Muhurta
 *
 * Requires nine geocentric planetary positions,
 * 36 angular relationships and 8 Sun separations.
 */
export function buildMuhurtaAstronomyData(
  input = {},
  options = {}
) {
  return buildInternalCommonAstronomyData(
    input,
    { ...options, module: 'muhurta' },
    API_REQUIREMENTS.muhurta
  );
}

/**
 * API 5: Janam Kundali
 *
 * Requires nine topocentric positions and house placements.
 */
export function buildJanamKundaliAstronomyData(
  input = {},
  options = {}
) {
  return buildInternalCommonAstronomyData(
    input,
    { ...options, module: 'janamKundali' },
    API_REQUIREMENTS.janamKundali
  );
}

/**
 * API 6: Kundali Milan
 *
 * Builds one person's astronomical data per call.
 * Call separately for person A and person B.
 * Do not combine their positions into one chart.
 */
export function buildKundaliMilanAstronomyData(
  input = {},
  options = {}
) {
  return buildInternalCommonAstronomyData(
    input,
    { ...options, module: 'kundaliMilan' },
    API_REQUIREMENTS.kundaliMilan
  );
}

/**
 * Backward-compatible generic builder.
 *
 * New API code should use its dedicated builder above.
 */
export function buildCommonAstronomyData(
  input = {},
  options = {}
) {
  const profile = {
    geocentricBodies: input.requiredBodies ?? [],
    topocentricBodies:
      input.requiredTopocentricBodies ?? [],
  };

  return buildInternalCommonAstronomyData(
    input,
    options,
    profile
  );
}

/**
 * Validate Common Astronomy data against the consumer's
 * explicit requirements.
 */
export function validateCommonAstronomyData(
  data,
  requirements = {}
) {
  const errors = [];

  if (!isObject(data)) {
    return {
      valid: false,
      errors: ['Common Astronomy data must be an object.'],
    };
  }

  if (
    data.version !== COMMON_ASTRONOMY_DATA_VERSION
  ) {
    errors.push(
      `version must be ${COMMON_ASTRONOMY_DATA_VERSION}.`
    );
  }

  if (
    !isObject(data.source) ||
    typeof data.source.engine !== 'string' ||
    !data.source.engine.trim()
  ) {
    errors.push(
      'A single selected source engine is required.'
    );
  }

  if (data.source?.engineResultsMerged !== false) {
    errors.push(
      'Engine results must not be merged.'
    );
  }

  let geoRequired = [];
  let topoRequired = [];

  try {
    geoRequired = normalizeBodyList(
      requirements.geocentricBodies ??
        requirements.requiredBodies ??
        [],
      'geocentricBodies'
    );

    topoRequired = normalizeBodyList(
      requirements.topocentricBodies ?? [],
      'topocentricBodies'
    );

    if (
      requirements.angularRelationships === true ||
      requirements.sunAngularSeparations === true
    ) {
      for (const body of ALL_BODIES) {
        if (!geoRequired.includes(body)) {
          geoRequired.push(body);
        }
      }
    }

    if (requirements.housePlacements === true) {
      for (const body of ALL_BODIES) {
        if (!topoRequired.includes(body)) {
          topoRequired.push(body);
        }
      }
    }
  } catch (error) {
    errors.push(error.message);
  }

  const geoPositions =
    data.coordinateSystems?.geocentric?.positions;

  const topoPositions =
    data.coordinateSystems?.topocentric?.positions;

  for (const body of geoRequired) {
    try {
      getLongitude(
        geoPositions?.[body],
        `geocentric.${body}`
      );
    } catch {
      errors.push(
        `Missing or invalid geocentric position: ${body}.`
      );
    }
  }

  for (const body of topoRequired) {
    try {
      getLongitude(
        topoPositions?.[body],
        `topocentric.${body}`
      );
    } catch {
      errors.push(
        `Missing or invalid topocentric position: ${body}.`
      );
    }
  }

  const requireRelationships =
    requirements.angularRelationships === true;

  const relationships =
    data.planetaryData?.angularRelationships;

  if (requireRelationships) {
    if (
      !Array.isArray(relationships) ||
      relationships.length !== 36
    ) {
      errors.push(
        'Exactly 36 angular relationships are required.'
      );
    } else {
      const seen = new Set();

      for (const item of relationships) {
        if (
          !isObject(item) ||
          !ALL_BODIES.includes(item.bodyA) ||
          !ALL_BODIES.includes(item.bodyB) ||
          item.bodyA === item.bodyB ||
          !Number.isFinite(item.longitudeA) ||
          !Number.isFinite(item.longitudeB) ||
          !Number.isFinite(item.separationDegrees) ||
          item.separationDegrees < 0 ||
          item.separationDegrees > 180 ||
          !Number.isFinite(item.signedDeltaDegrees) ||
          item.signedDeltaDegrees < -180 ||
          item.signedDeltaDegrees > 180 ||
          item.positionType !== 'geocentric' ||
          item.coordinateSystem !== 'sidereal'
        ) {
          errors.push(
            'Invalid angular relationship entry.'
          );
          break;
        }

        const pair = [
          item.bodyA,
          item.bodyB,
        ].sort().join(':');

        if (seen.has(pair)) {
          errors.push(
            `Duplicate angular relationship: ${pair}.`
          );
          break;
        }

        const expectedSeparation =
          shortestAngularSeparation(
            item.longitudeA,
            item.longitudeB
          );

        const expectedDelta =
          signedAngularDelta(
            item.longitudeA,
            item.longitudeB
          );

        if (
          Math.abs(
            expectedSeparation - item.separationDegrees
          ) > 1e-7 ||
          Math.abs(
            expectedDelta - item.signedDeltaDegrees
          ) > 1e-7
        ) {
          errors.push(
            `Angular relationship calculation mismatch: ${pair}.`
          );
          break;
        }

        seen.add(pair);
      }

      if (seen.size !== 36) {
        errors.push(
          'Angular relationship set is incomplete.'
        );
      }
    }
  }

  const requireSunSeparations =
    requirements.sunAngularSeparations === true;

  const sunSeparations =
    data.planetaryData?.sunAngularSeparations;

  if (requireSunSeparations) {
    if (
      !Array.isArray(sunSeparations) ||
      sunSeparations.length !== 8
    ) {
      errors.push(
        'Exactly 8 Sun angular separations are required.'
      );
    } else {
      const seen = new Set();

      for (const item of sunSeparations) {
        if (
          !isObject(item) ||
          item.body === SUN ||
          !ALL_BODIES.includes(item.body) ||
          !Number.isFinite(item.sunLongitude) ||
          !Number.isFinite(item.bodyLongitude) ||
          !Number.isFinite(item.separationDegrees) ||
          item.separationDegrees < 0 ||
          item.separationDegrees > 180 ||
          !Number.isFinite(item.signedDeltaDegrees) ||
          item.signedDeltaDegrees < -180 ||
          item.signedDeltaDegrees > 180 ||
          item.positionType !== 'geocentric' ||
          item.coordinateSystem !== 'sidereal' ||
          seen.has(item.body)
        ) {
          errors.push(
            'Invalid or duplicate Sun angular separation entry.'
          );
          break;
        }

        const expectedSeparation =
          shortestAngularSeparation(
            item.sunLongitude,
            item.bodyLongitude
          );

        const expectedDelta =
          signedAngularDelta(
            item.sunLongitude,
            item.bodyLongitude
          );

        if (
          Math.abs(
            expectedSeparation - item.separationDegrees
          ) > 1e-7 ||
          Math.abs(
            expectedDelta - item.signedDeltaDegrees
          ) > 1e-7
        ) {
          errors.push(
            `Sun angular separation calculation mismatch: ${item.body}.`
          );
          break;
        }

        seen.add(item.body);
      }

      const expectedBodies =
        ALL_BODIES.filter((body) => body !== SUN);

      if (
        seen.size !== 8 ||
        expectedBodies.some((body) => !seen.has(body))
      ) {
        errors.push(
          'Sun angular separation set is incomplete.'
        );
      }
    }
  }

  if (requirements.housePlacements === true) {
    try {
      normalizeHouseCusps(data.chart?.houseCusps);
    } catch (error) {
      errors.push(
        `Invalid house cusps: ${error.message}`
      );
    }

    const placements = data.chart?.housePlacements;

    if (!isObject(placements)) {
      errors.push(
        'chart.housePlacements must be an object.'
      );
    } else {
      for (const body of ALL_BODIES) {
        const placement = placements[body];

        if (
          !isObject(placement) ||
          !Number.isInteger(placement.house) ||
          placement.house < 1 ||
          placement.house > 12 ||
          !Number.isFinite(placement.longitude) ||
          placement.positionType !== 'topocentric' ||
          placement.coordinateSystem !== 'sidereal'
        ) {
          errors.push(
            `Missing or invalid house placement: ${body}.`
          );
          continue;
        }

        try {
          const expectedHouse = findHouse(
            placement.longitude,
            data.chart.houseCusps
          );

          if (expectedHouse !== placement.house) {
            errors.push(
              `House placement mismatch: ${body}.`
            );
          }
        } catch {
          errors.push(
            `Unable to verify house placement: ${body}.`
          );
        }
      }
    }
  }

  if (requirements.events) {
    try {
      const requiredEvents = normalizeStringList(
        requirements.events,
        [...PANCHANG_EVENTS],
        'events'
      );

      for (const name of requiredEvents) {
        if (!isPresentEvent(data.events?.[name])) {
          errors.push(
            `Missing or invalid event: ${name}.`
          );
        }
      }
    } catch (error) {
      errors.push(error.message);
    }
  }

  if (requirements.specialEvents) {
  try {
    const requiredSpecialEvents = normalizeStringList(
      requirements.specialEvents,
      [...SPECIAL_ASTRONOMY_EVENTS],
      'specialEvents'
    );

    for (const name of requiredSpecialEvents) {
      const event = getSpecialEvent(
        data.specialEvents ?? {},
        data.events ?? {},
        name
      );

      if (!isPresentSpecialEvent(event)) {
        errors.push(
          `Missing or invalid special event: ${name}.`
        );
      }
    }
  } catch (error) {
    errors.push(error.message);
  }
}

  if (requirements.boundaries) {
    try {
      const requiredBoundaries = normalizeStringList(
        requirements.boundaries,
        [...PANCHANG_BOUNDARIES],
        'boundaries'
      );

      for (const name of requiredBoundaries) {
        const boundary = getBoundaryEvent(
          data.boundaries,
          name
        );

        const valid = Array.isArray(boundary)
          ? boundary.length > 0
          : isPresentEvent(boundary) ||
            (
              isObject(boundary) &&
              Object.values(boundary).some(isPresentEvent)
            );

        if (!valid) {
          errors.push(
            `Missing or invalid boundary: ${name}.`
          );
        }
      }
    } catch (error) {
      errors.push(error.message);
    }
  }

  if (requirements.lunations) {
    try {
      const requiredLunations = normalizeStringList(
        requirements.lunations,
        [...LUNATION_EVENTS],
        'lunations'
      );

      for (const name of requiredLunations) {
        const event = getLunationEvent(
          data.lunations,
          data.events,
          name
        );

        if (!isPresentEvent(event)) {
          errors.push(
            `Missing or invalid lunation: ${name}.`
          );
        }
      }
    } catch (error) {
      errors.push(error.message);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export default buildCommonAstronomyData;
