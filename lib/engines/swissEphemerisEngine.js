
import {
  ENGINE_NAMES,
  RESULT_STATUS,
  POSITION_TYPES,
  ASTRONOMY_BODIES,
  SUN_SEPARATION_BODIES,
  createEmptyResult,
  normalizeEngineInput,
  validateEngineResult,
} from './engineContract.js';

import { access, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  getAstronomyModuleRequirements,
} from "../astronomy/astronomyModuleRequirements.js"

let swephPromise = null;
let calculationQueue = Promise.resolve();

const DEFAULT_EPHEMERIS_PATH = 'data/ephemeris/swiss';

const REQUIRED_EPHEMERIS_FILES = [
  'sepl_18.se1',
  'semo_18.se1',
];

const DEG = 360;
const NAKSHATRA_SPAN = 360 / 27;
const TITHI_SPAN = 12;
const KARANA_SPAN = 6;
const PADA_SPAN = NAKSHATRA_SPAN / 4;

const BOUNDARY_SCAN_MINUTES = 30;
const BOUNDARY_MAX_DAYS = 7;
const BOUNDARY_TOLERANCE_MS = 1000;
const LUNATION_SCAN_HOURS = 12;
const LUNATION_SEARCH_DAYS = 35;
const LUNATION_TOLERANCE_MS = 1000;

const SOLAR_INGRESS_SCAN_HOURS = 6;
const SOLAR_INGRESS_SEARCH_DAYS = 40;
const SOLAR_INGRESS_TOLERANCE_MS = 1000;
const SOLAR_SIGN_SPAN = 30;

const PLANET_CONSTANTS = Object.freeze({
  sun: 'SE_SUN',
  moon: 'SE_MOON',
  mercury: 'SE_MERCURY',
  venus: 'SE_VENUS',
  mars: 'SE_MARS',
  jupiter: 'SE_JUPITER',
  saturn: 'SE_SATURN',
});

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function normalizeDegrees(value) {
  return ((value % DEG) + DEG) % DEG;
}

function forwardDegrees(from, to) {
  return normalizeDegrees(to - from);
}

function assertFinite(value, name) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
}

function validateInput(input) {
  const normalized = normalizeEngineInput(input);

  if (!normalized.location) {
    // Geocentric planetary calculations do not require location.
    // Location-dependent calculations will report unavailable.
  }

  if (
    normalized.nodeMode !== 'mean' &&
    normalized.nodeMode !== 'true'
  ) {
    throw new RangeError('nodeMode must be mean or true.');
  }

  if (
    normalized.houseSystem !== undefined &&
    (
      typeof normalized.houseSystem !== 'string' ||
      normalized.houseSystem.length !== 1
    )
  ) {
    throw new RangeError(
      'houseSystem must be a single Swiss Ephemeris house-system code.'
    );
  }

  if (
    normalized.bodies &&
    normalized.bodies.some(
      (body) => !ASTRONOMY_BODIES.includes(body)
    )
  ) {
    throw new RangeError('Unsupported astronomy body requested.');
  }

  return normalized;
}

async function loadSwissModule() {
  if (!swephPromise) {
    swephPromise = import('sweph').catch((error) => {
      swephPromise = null;

      throw new Error(
        `Swiss Ephemeris native module could not be loaded: ${error.message}`
      );
    });
  }

  return swephPromise;
}

function enqueueCalculation(task) {
  const current = calculationQueue.then(task, task);

  calculationQueue = current.then(
    () => undefined,
    () => undefined
  );

  return current;
}

function getEphemerisPath(config = {}) {
  return path.resolve(
    process.cwd(),
    config.ephemerisPath || DEFAULT_EPHEMERIS_PATH
  );
}

async function validateEphemerisData(config = {}) {
  const ephemerisPath = getEphemerisPath(config);

  let directoryInfo;

  try {
    directoryInfo = await stat(ephemerisPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(
        `Swiss Ephemeris data directory does not exist: ${ephemerisPath}`
      );
    }

    throw new Error(
      `Swiss Ephemeris data directory cannot be accessed: ${error.message}`
    );
  }

  if (!directoryInfo.isDirectory()) {
    throw new Error(
      `Swiss Ephemeris data path is not a directory: ${ephemerisPath}`
    );
  }

  const missingFiles = [];

  for (const fileName of REQUIRED_EPHEMERIS_FILES) {
    const filePath = path.join(ephemerisPath, fileName);

    try {
      await access(filePath);

      const fileInfo = await stat(filePath);

      if (!fileInfo.isFile() || fileInfo.size === 0) {
        missingFiles.push(fileName);
      }
    } catch {
      missingFiles.push(fileName);
    }
  }

  if (missingFiles.length) {
    throw new Error(
      `Swiss Ephemeris data validation failed. Missing or invalid files: ${missingFiles.join(', ')}. Directory: ${ephemerisPath}`
    );
  }

  return ephemerisPath;
}

function getJulianDate(swe, timestampUtc) {
  const date = new Date(timestampUtc);

  const result = swe.utc_to_jd(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds() +
      date.getUTCMilliseconds() / 1000,
    swe.constants.SE_GREG_CAL
  );

  if (
    !result ||
    result.error ||
    !Array.isArray(result.data) ||
    !Number.isFinite(result.data[0]) ||
    !Number.isFinite(result.data[1])
  ) {
    throw new Error(
      `Swiss UTC to Julian date conversion failed: ${result?.error || 'Unknown error'}`
    );
  }

  return {
    jdEt: result.data[0],
    jdUt: result.data[1],
  };
}

function julianDateToIso(jdUt) {
  return new Date(
    (jdUt - 2440587.5) * 86400000
  ).toISOString();
}

function calculateAyanamsa(swe, jdUt) {
  const value = swe.get_ayanamsa_ut(jdUt);

  if (!Number.isFinite(value)) {
    throw new Error('Swiss Lahiri ayanamsa calculation failed.');
  }

  return value;
}



function calculateBody(
  swe,
  jdUt,
  body,
  flags,
  positionType = POSITION_TYPES.GEOCENTRIC,
  ayanamsa = null
) {
  const tropicalFlags =
    flags & ~swe.constants.SEFLG_SIDEREAL;

  const siderealFlags =
    ayanamsa === null
      ? tropicalFlags
      : tropicalFlags | swe.constants.SEFLG_SIDEREAL;

  const siderealRaw = swe.calc_ut(
    jdUt,
    body,
    siderealFlags
  );

  const tropicalRaw = swe.calc_ut(
    jdUt,
    body,
    tropicalFlags
  );

  function validateRaw(raw, label) {
    if (
      !raw ||
      !Number.isFinite(raw.flag) ||
      raw.flag < 0 ||
      !Array.isArray(raw.data) ||
      raw.data.length < 6 ||
      !raw.data.every(Number.isFinite)
    ) {
      throw new Error(
        `Swiss ${label} body calculation failed: ${
          raw?.error || 'Invalid calculation result'
        }`
      );
    }
  }

  validateRaw(siderealRaw, 'sidereal');
  validateRaw(tropicalRaw, 'tropical');

  const [
    siderealLongitude,
    siderealLatitude,
    siderealDistance,
    siderealLongitudeSpeed,
    siderealLatitudeSpeed,
    siderealDistanceSpeed,
  ] = siderealRaw.data;

  const [
    tropicalLongitude,
    tropicalLatitude,
    tropicalDistance,
    tropicalLongitudeSpeed,
    tropicalLatitudeSpeed,
    tropicalDistanceSpeed,
  ] = tropicalRaw.data;

  const primaryLongitudeSpeed =
    ayanamsa === null
      ? tropicalLongitudeSpeed
      : siderealLongitudeSpeed;

  return {
    longitude: normalizeDegrees(siderealLongitude),

    siderealLongitude:
      normalizeDegrees(siderealLongitude),

    tropicalLongitude:
      normalizeDegrees(tropicalLongitude),

    latitude: siderealLatitude,
    siderealLatitude,
    tropicalLatitude,

    distance: siderealDistance,
    distanceAu: siderealDistance,
    tropicalDistanceAu: tropicalDistance,

    longitudeSpeed: primaryLongitudeSpeed,
    speed: primaryLongitudeSpeed,

    siderealLongitudeSpeed,
    tropicalLongitudeSpeed,

    latitudeSpeed: siderealLatitudeSpeed,
    tropicalLatitudeSpeed,

    distanceSpeed: siderealDistanceSpeed,
    tropicalDistanceSpeed,

    retrograde: primaryLongitudeSpeed < 0,

    coordinateSystem:
      ayanamsa === null ? 'tropical' : 'sidereal',

    positionType,

    reference: ayanamsa === null ? null : 'Lahiri',
    ayanamsaDegrees: ayanamsa,

    source: 'Swiss Ephemeris',
  };
}


function calculateIndices(sunLongitude, moonLongitude) {
  const elongation = normalizeDegrees(
    moonLongitude - sunLongitude
  );

  const yogaLongitude = normalizeDegrees(
    sunLongitude + moonLongitude
  );

  return {
  tithi: Math.floor(elongation / TITHI_SPAN),
  karana: Math.floor(elongation / KARANA_SPAN),
  nakshatra: Math.floor(moonLongitude / NAKSHATRA_SPAN),
  pada: Math.floor(moonLongitude / PADA_SPAN),
  yoga: Math.floor(yogaLongitude / NAKSHATRA_SPAN),
};
}

function getModuleRequestedData(input) {
  const scope = getExecutionScope(input);

  if (!scope?.module) {
    return null;
  }

  const requirements = getAstronomyModuleRequirements(
    scope.module
  );

  const requiredData =
    requirements.astronomy.requiredData;

  return Object.fromEntries(
    requiredData.map((dataKey) => [dataKey, true])
  );
}



function getRequestedData(input) {
  const scope = getExecutionScope(input);

  const explicitRequested =
    input.requestedData ??
    input.options?.requestedData ??
    {};

  let requestedData = {};

  if (Array.isArray(explicitRequested)) {
    requestedData = Object.fromEntries(
      explicitRequested.map((key) => [key, true])
    );
  } else if (isObject(explicitRequested)) {
    requestedData = { ...explicitRequested };
  }

  // Execution Scope requestedData
  // must also be included in the effective request.
  const scopedRequestedData = scope?.requestedData;

  if (Array.isArray(scopedRequestedData)) {
    for (const key of scopedRequestedData) {
      requestedData[key] = true;
    }
  } else if (isObject(scopedRequestedData)) {
    requestedData = {
      ...requestedData,
      ...scopedRequestedData,
    };
  }

  // Module-required data always takes precedence.
  const moduleRequestedData = getModuleRequestedData(input);

  if (!moduleRequestedData) {
    return requestedData;
  }

  return {
    ...requestedData,
    ...moduleRequestedData,
  };
}


function requested(
  requestedData,
  keys,
  defaultValue = false
) {
  const hasExplicitRequest = keys.some((key) =>
    Object.prototype.hasOwnProperty.call(
      requestedData,
      key
    )
  );

  if (!hasExplicitRequest) {
    return defaultValue;
  }

  return keys.some(
    (key) => requestedData[key] === true
  );
}




function getExecutionScope(input = {}) {
  return (
    input.executionScope ??
    input.options?.executionScope ??
    null
  );
}

function hasExecutionScope(input = {}) {
  const scope = getExecutionScope(input);

  return Boolean(
    scope &&
    typeof scope === "object" &&
    !Array.isArray(scope) &&
    typeof scope.module === "string" &&
    scope.module.trim().length > 0 &&
    Array.isArray(scope.requestedBodies) &&
    scope.requestedBodies.length > 0 &&
    scope.requestedBodies.every((body) =>
      ASTRONOMY_BODIES.includes(body)
    )
  );
}

function getRequestedBodies(input, requestedData) {
  if (hasExecutionScope(input)) {
    const scope = getExecutionScope(input);

    return [
      ...new Set(
        scope.requestedBodies.filter((body) =>
          ASTRONOMY_BODIES.includes(body)
        )
      ),
    ];
  }

  const requiresAllBodies = requested(
    requestedData,
    [
      "allNinePlanetPositions",
      "allPlanetaryPositions",
      "planetaryPositions",
      "allPlanets",
      "completeBirthChart",
      "angularRelationships",
      "planetaryAngularRelationships",
      "allAngularRelationships",
      "sunAngularSeparations",
      "planetarySeparations",
      "housePlacements",
      "allPlanetaryAttributes",
    ]
  );

  if (requiresAllBodies) {
    return [...ASTRONOMY_BODIES];
  }

  if (Array.isArray(input.bodies) && input.bodies.length) {
    return [
      ...new Set(
        input.bodies.filter((body) =>
          ASTRONOMY_BODIES.includes(body)
        )
      ),
    ];
  }

  const bodies = [];

  for (const [name] of Object.entries(PLANET_CONSTANTS)) {
    if (
      requested(
        requestedData,
        [name, `${name}Position`],
        name === "sun" || name === "moon"
      )
    ) {
      bodies.push(name);
    }
  }

  if (
    requested(
      requestedData,
      ["rahu", "rahuPosition", "nodes", "lunarNodes"]
    )
  ) {
    bodies.push("rahu");
  }

  if (
    requested(
      requestedData,
      ["ketu", "ketuPosition", "nodes", "lunarNodes"]
    )
  ) {
    bodies.push("ketu");
  }

  return [...new Set(bodies)];
}


function calculateNode(
  swe,
  jdUt,
  flags,
  nodeMode,
  positionType,
  ayanamsa
) {
  const C = swe.constants;

  const nodeConstant =
    nodeMode === 'mean'
      ? C.SE_MEAN_NODE
      : C.SE_TRUE_NODE;

  if (typeof nodeConstant !== 'number') {
    throw new Error(
      `Swiss Ephemeris does not expose the ${nodeMode} node constant.`
    );
  }

  return calculateBody(
    swe,
    jdUt,
    nodeConstant,
    flags,
    positionType,
    ayanamsa
  );
}



function calculateHouseChart(
  swe,
  jdUt,
  input,
  flags,
  ayanamsa
) {
  if (!input.location) {
    throw new Error(
      'Location is required for Ascendant and house calculations.'
    );
  }

  if (typeof swe.houses_ex2 !== 'function') {
    throw new Error(
      'Swiss Ephemeris houses_ex2() is unavailable.'
    );
  }

  const houseSystem =
    input.houseSystem ??
    input.options?.houseSystem ??
    'P';

  const tropicalFlags =
    flags & ~swe.constants.SEFLG_SIDEREAL;

  const siderealFlags =
    ayanamsa === null
      ? tropicalFlags
      : tropicalFlags | swe.constants.SEFLG_SIDEREAL;

  const latitude = input.location.latitude;
  const longitude = input.location.longitude;

  const siderealRaw = swe.houses_ex2(
    jdUt,
    siderealFlags,
    latitude,
    longitude,
    houseSystem
  );

  const tropicalRaw = swe.houses_ex2(
    jdUt,
    tropicalFlags,
    latitude,
    longitude,
    houseSystem
  );

  function extractHouseData(raw, label) {
    if (
      !raw ||
      raw.error ||
      (raw.flag !== undefined &&
        (!Number.isFinite(raw.flag) || raw.flag < 0))
    ) {
      throw new Error(
        `Swiss ${label} house calculation failed: ${
          raw?.error || 'Unknown error'
        }`
      );
    }

    const data = raw.data ?? raw;
    const houses = data.houses;
    const points = data.points;

    if (
      !Array.isArray(houses) ||
      houses.length < 12 ||
      !Array.isArray(points) ||
      points.length < 2 ||
      !Number.isFinite(points[0]) ||
      !Number.isFinite(points[1]) ||
      houses.slice(0, 12).some(
        (cusp) => !Number.isFinite(cusp)
      )
    ) {
      throw new Error(
        `Swiss ${label} house calculation returned incomplete data.`
      );
    }

    return {
      ascendant: normalizeDegrees(points[0]),
      midheaven: normalizeDegrees(points[1]),
      cusps: houses
        .slice(0, 12)
        .map((cusp) => normalizeDegrees(cusp)),
    };
  }

  const sidereal = extractHouseData(
    siderealRaw,
    'sidereal'
  );

  const tropical = extractHouseData(
    tropicalRaw,
    'tropical'
  );

  const coordinateSystem =
    ayanamsa === null ? 'tropical' : 'sidereal';

  const reference =
    ayanamsa === null ? null : 'Lahiri';

  return {
    houseSystem,

    ascendant: {
      longitude: sidereal.ascendant,
      siderealLongitude: sidereal.ascendant,
      tropicalLongitude: tropical.ascendant,
      latitude: 0,
      coordinateSystem,
      positionType: 'topocentric',
      reference,
      source: 'Swiss Ephemeris houses_ex2',
    },

    midheaven: {
      longitude: sidereal.midheaven,
      siderealLongitude: sidereal.midheaven,
      tropicalLongitude: tropical.midheaven,
      latitude: 0,
      coordinateSystem,
      positionType: 'topocentric',
      reference,
      source: 'Swiss Ephemeris houses_ex2',
    },

    houseCusps: sidereal.cusps,

    tropicalHouseCusps: tropical.cusps,

    housePlacements: {},
  };
}


function getHousePlacement(longitude, cusps) {
  if (
    !Number.isFinite(longitude) ||
    !Array.isArray(cusps) ||
    cusps.length !== 12
  ) {
    return null;
  }

  const target = normalizeDegrees(longitude);

  for (let index = 0; index < 12; index += 1) {
    const start = cusps[index];
    const end = cusps[(index + 1) % 12];

    const span = forwardDegrees(start, end);
    const offset = forwardDegrees(start, target);

    if (offset < span || index === 11) {
      return index + 1;
    }
  }

  return null;
}

function getLocalDateParts(timestampUtc, timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestampUtc));

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}

function getTimezoneOffsetMilliseconds(date, timezone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, Number(part.value)])
  );

  const representedUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour,
    values.minute,
    values.second
  );

  return representedUtc - date.getTime();
}

function localMidnightToUtc(parts, timezone) {
  const target = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day
  );

  let guess = target;

  for (let index = 0; index < 5; index += 1) {
    const offset = getTimezoneOffsetMilliseconds(
      new Date(guess),
      timezone
    );

    const next = target - offset;

    if (next === guess) break;

    guess = next;
  }

  return new Date(guess);
}

function formatLocalBoundary(iso, timezone) {
  if (!iso) {
    return {
      localDate: null,
      localTime: null,
      localDateTime: null,
      timeZone: timezone,
    };
  }

  const date = new Date(iso);

  const localDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

  const localTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(date);

  return {
    localDate,
    localTime,
    localDateTime: `${localDate} ${localTime}`,
    timeZone: timezone,
  };
}

function calculateRiseSetEvent(
  swe,
  jdUt,
  body,
  eventFlag,
  geopos,
  C
) {
  try {
    const raw = swe.rise_trans(
      jdUt,
      body,
      null,
      C.SEFLG_SWIEPH,
      eventFlag,
      geopos,
      0,
      15
    );

    if (!raw) {
      return {
        status: 'CALCULATION_FAILED',
        value: null,
        reason: 'Swiss rise_trans returned no result.',
      };
    }

    if (raw.flag === -2) {
      return {
        status: 'NO_EVENT',
        value: null,
        reason: 'The object is circumpolar; this event does not occur.',
      };
    }

    if (raw.flag < 0) {
      return {
        status: 'CALCULATION_FAILED',
        value: null,
        reason: raw.error || `Swiss rise_trans error ${raw.flag}.`,
      };
    }

    const jd = Array.isArray(raw.data)
      ? raw.data[0]
      : raw.data;

    if (!Number.isFinite(jd)) {
      return {
        status: 'CALCULATION_FAILED',
        value: null,
        reason: 'Swiss rise_trans returned an invalid Julian date.',
      };
    }

    return {
      status: 'FOUND',
      value: julianDateToIso(jd),
      reason: null,
    };
  } catch (error) {
    return {
      status: 'CALCULATION_FAILED',
      value: null,
      reason: error.message,
    };
  }
}


function calculateDailyRiseSet(
  swe,
  input,
  C,
  requestedEvents = [
    'sunrise',
    'sunset',
    'moonrise',
    'moonset',
  ]
) {
  const allNames = [
    'sunrise',
    'sunset',
    'moonrise',
    'moonset',
  ];

  const selectedNames = [
    ...new Set(requestedEvents),
  ];

  const invalidNames = selectedNames.filter(
    (name) => !allNames.includes(name)
  );

  if (invalidNames.length > 0) {
    throw new Error(
      `Unsupported rise/set events: ${invalidNames.join(', ')}`
    );
  }

  const definitions = [
    ['sunrise', C.SE_SUN, C.SE_CALC_RISE],
    ['sunset', C.SE_SUN, C.SE_CALC_SET],
    ['moonrise', C.SE_MOON, C.SE_CALC_RISE],
    ['moonset', C.SE_MOON, C.SE_CALC_SET],
  ];

  const events = {
    sunrise: null,
    sunset: null,
    moonrise: null,
    moonset: null,
  };

  const eventStatus = {};
  const warnings = [];

  // Only requested events are initialized and calculated.
  for (const name of selectedNames) {
    eventStatus[name] = {
      status: 'NOT_CALCULATED',
      reason: 'This event was not calculated.',
    };
  }

  if (selectedNames.length === 0) {
    return {
      ...events,
      eventStatus,
      metadata: null,
      warnings,
    };
  }

  if (!input.location) {
    for (const name of selectedNames) {
      eventStatus[name] = {
        status: 'NOT_AVAILABLE',
        reason: 'Location is required for rise/set calculations.',
      };
    }

    return {
      ...events,
      eventStatus,
      metadata: null,
      warnings: [
        'Location is required for rise/set calculations.',
      ],
    };
  }

  const parts = getLocalDateParts(
    input.timestampUtc,
    input.timezone
  );

  const localStart = localMidnightToUtc(
    parts,
    input.timezone
  );

  const nextDate = new Date(
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day + 1
    )
  );

  const localEnd = localMidnightToUtc(
    {
      year: nextDate.getUTCFullYear(),
      month: nextDate.getUTCMonth() + 1,
      day: nextDate.getUTCDate(),
    },
    input.timezone
  );

  const startJd = getJulianDate(
    swe,
    localStart.toISOString()
  ).jdUt;

  const geopos = [
    input.location.longitude,
    input.location.latitude,
    input.location.elevation ?? 0,
  ];

  swe.set_topo(...geopos);

  for (const [name, body, flag] of definitions) {
    if (!selectedNames.includes(name)) {
      continue;
    }

    const event = calculateRiseSetEvent(
      swe,
      startJd,
      body,
      flag,
      geopos,
      C
    );

    if (event.status !== 'FOUND') {
      eventStatus[name] = {
        status: event.status,
        reason: event.reason,
      };

      if (event.reason) {
        warnings.push(`${name}: ${event.reason}`);
      }

      continue;
    }

    const eventDate = new Date(event.value);

    if (
      !Number.isFinite(eventDate.getTime()) ||
      eventDate < localStart ||
      eventDate >= localEnd
    ) {
      eventStatus[name] = {
        status: 'NO_EVENT',
        reason: 'Event falls outside the requested local day.',
      };

      continue;
    }

    events[name] = event.value;

    eventStatus[name] = {
      status: 'FOUND',
      reason: null,
    };
  }

  return {
    ...events,
    eventStatus,
    metadata: {
      source: 'Swiss Ephemeris',
      coordinateSystem: 'topocentric',
      timezone: input.timezone,
      localDate: [
        parts.year,
        String(parts.month).padStart(2, '0'),
        String(parts.day).padStart(2, '0'),
      ].join('-'),
      localDayStartUtc: localStart.toISOString(),
      localDayEndUtc: localEnd.toISOString(),
      elevationMeters: input.location.elevation ?? 0,
    },
    warnings,
  };
}


function getBoundaryAngle(swe, jdUt, type, C) {
  const flags =
    C.SEFLG_SWIEPH |
    C.SEFLG_SIDEREAL |
    C.SEFLG_SPEED;

  // Explicitly calculate Lahiri ayanamsa.
  // calculateBody requires this value to activate
  // actual sidereal calculations.
  const ayanamsa = calculateAyanamsa(swe, jdUt);

  function getBoundaryBody(body) {
    return calculateBody(
      swe,
      jdUt,
      body,
      flags,
      POSITION_TYPES.GEOCENTRIC,
      ayanamsa
    );
  }

  if (type === 'tithi' || type === 'karana') {
    const sun = getBoundaryBody(C.SE_SUN);
    const moon = getBoundaryBody(C.SE_MOON);

    return normalizeDegrees(
      moon.longitude - sun.longitude
    );
  }

  if (type === 'nakshatra' || type === 'pada') {
    const moon = getBoundaryBody(C.SE_MOON);

    return moon.longitude;
  }

  if (type === 'yoga') {
    const sun = getBoundaryBody(C.SE_SUN);
    const moon = getBoundaryBody(C.SE_MOON);

    return normalizeDegrees(
      sun.longitude + moon.longitude
    );
  }

  throw new Error(`Unsupported boundary type: ${type}`);
}


function getBoundaryDefinition(type) {
  const definitions = {
    tithi: { span: TITHI_SPAN, count: 30 },
    karana: { span: KARANA_SPAN, count: 60 },
    nakshatra: { span: NAKSHATRA_SPAN, count: 27 },
    pada: { span: PADA_SPAN, count: 108 },
    yoga: { span: NAKSHATRA_SPAN, count: 27 },
  };

  return definitions[type];
}



function calculateOneBoundary(
  swe,
  startJd,
  type,
  timezone,
  C
) {
  try {
    const definition = getBoundaryDefinition(type);

    const startAngle = getBoundaryAngle(
      swe,
      startJd,
      type,
      C
    );

    const currentIndex = Math.floor(
      startAngle / definition.span
    );

    const targetAngle = normalizeDegrees(
      (currentIndex + 1) * definition.span
    );

    let targetDistance = forwardDegrees(
      startAngle,
      targetAngle
    );

    if (targetDistance < 1e-8) {
      targetDistance = definition.span;
    }

    const startTimeMs =
      (startJd - 2440587.5) * 86400000;

    const maxTimeMs =
      startTimeMs + BOUNDARY_MAX_DAYS * 86400000;

    const scanStepMs =
      BOUNDARY_SCAN_MINUTES * 60 * 1000;

    let previousTimeMs = startTimeMs;
    let previousAngle = startAngle;
    let accumulatedDegrees = 0;

    let bracketStart = null;
    let bracketEnd = null;

    for (
      let timeMs = startTimeMs + scanStepMs;
      timeMs <= maxTimeMs;
      timeMs += scanStepMs
    ) {
      const jd = 2440587.5 + timeMs / 86400000;

      const angle = getBoundaryAngle(
        swe,
        jd,
        type,
        C
      );

      accumulatedDegrees += forwardDegrees(
        previousAngle,
        angle
      );

      if (accumulatedDegrees + 1e-8 >= targetDistance) {
        bracketStart = previousTimeMs;
        bracketEnd = timeMs;
        break;
      }

      previousTimeMs = timeMs;
      previousAngle = angle;
    }

    if (bracketStart === null) {
      return {
        type,
        status: 'NOT_FOUND_WITHIN_SEARCH_WINDOW',
        reason: `No ${type} boundary found within ${BOUNDARY_MAX_DAYS} days.`,
        found: false,
        targetIndex:
          (currentIndex + 1) % definition.count,
        targetAngleDegrees: targetAngle,
        utc: null,
        ...formatLocalBoundary(null, timezone),
        accuracyToleranceMs: BOUNDARY_TOLERANCE_MS,
        remaining: null,
      };
    }

    let low = bracketStart;
    let high = bracketEnd;

    for (let iteration = 0; iteration < 40; iteration += 1) {
      if (high - low <= BOUNDARY_TOLERANCE_MS) {
        break;
      }

      const middle = (low + high) / 2;
      const jd = 2440587.5 + middle / 86400000;

      const angle = getBoundaryAngle(
        swe,
        jd,
        type,
        C
      );

      const distance = forwardDegrees(
        startAngle,
        angle
      );

      if (distance >= targetDistance) {
        high = middle;
      } else {
        low = middle;
      }
    }

    const utc = new Date(high).toISOString();

    return {
      type,
      status: 'FOUND',
      reason: null,
      found: true,
      targetIndex:
        (currentIndex + 1) % definition.count,
      targetAngleDegrees: targetAngle,
      utc,
      ...formatLocalBoundary(utc, timezone),
      accuracyToleranceMs: BOUNDARY_TOLERANCE_MS,
      remaining: Math.max(
        0,
        Math.round(high - startTimeMs)
      ),
    };
  } catch (error) {
    return {
      type,
      status: 'CALCULATION_FAILED',
      reason: error.message,
      found: false,
      targetIndex: null,
      targetAngleDegrees: null,
      utc: null,
      ...formatLocalBoundary(null, timezone),
      accuracyToleranceMs: BOUNDARY_TOLERANCE_MS,
      remaining: null,
    };
  }
}


const VISHTI_KARANA_INDICES = Object.freeze([
  7, 14, 21, 28, 35, 42, 49, 56,
]);

function isVishtiKarana(index) {
  return VISHTI_KARANA_INDICES.includes(index);
}

function findKaranaBoundaryAtIndex(
  swe,
  referenceTimeMs,
  targetIndex,
  direction,
  timezone,
  C
) {
  if (
    !Number.isFinite(referenceTimeMs) ||
    !Number.isInteger(targetIndex) ||
    targetIndex < 0 ||
    targetIndex > 59 ||
    ![-1, 1].includes(direction)
  ) {
    throw new TypeError(
      'Invalid Karana boundary search parameters.'
    );
  }

  const referenceJd =
    2440587.5 + referenceTimeMs / 86400000;

  const referenceAngle = getBoundaryAngle(
    swe,
    referenceJd,
    'karana',
    C
  );

  const targetAngle = normalizeDegrees(
    targetIndex * KARANA_SPAN
  );

  const targetDistance =
    direction === 1
      ? forwardDegrees(referenceAngle, targetAngle)
      : forwardDegrees(targetAngle, referenceAngle);




  if (targetDistance < 1e-7) {
    const utc = new Date(referenceTimeMs).toISOString();

    return {
      status: 'FOUND',
      utc,
      ...formatLocalBoundary(utc, timezone),
      targetIndex,
      reason: null,
    };
  }

  const scanStepMs =
    BOUNDARY_SCAN_MINUTES * 60 * 1000;

  const maxSearchMs =
    BOUNDARY_MAX_DAYS * 86400000;

  let previousTimeMs = referenceTimeMs;
  let bracketStart = null;
  let bracketEnd = null;
  let lastSearchState = null;

  for (
    let elapsed = scanStepMs;
    elapsed <= maxSearchMs;
    elapsed += scanStepMs
  ) {
    const currentTimeMs =
      referenceTimeMs + direction * elapsed;

    const currentJd =
      2440587.5 + currentTimeMs / 86400000;

    const currentAngle = getBoundaryAngle(
      swe,
      currentJd,
      'karana',
      C
    );

    const progress =
  direction === 1
    ? forwardDegrees(referenceAngle, currentAngle)
    : forwardDegrees(currentAngle, referenceAngle);

    lastSearchState = {
  elapsedHours: elapsed / 3600000,
  currentAngle,
  progress,
  targetDistance,
};



if (elapsed % (6 * 60 * 60 * 1000) === 0) {

}

if (progress + 1e-8 >= targetDistance) {
  bracketStart = Math.min(
    previousTimeMs,
    currentTimeMs
  );

  bracketEnd = Math.max(
    previousTimeMs,
    currentTimeMs
  );



  break;
}

previousTimeMs = currentTimeMs;
  }

  if (bracketStart === null) {
  console.error('[KARANA BOUNDARY SEARCH FAILED]', {
    targetIndex,
    direction,
    referenceAngle,
    targetAngle,
    targetDistance,
    maxSearchDays: BOUNDARY_MAX_DAYS,
    lastSearchState,
  });

  return {
    status: 'NOT_FOUND_WITHIN_SEARCH_WINDOW',
    utc: null,
    ...formatLocalBoundary(null, timezone),
    targetIndex,
    reason:
      `Karana boundary ${targetIndex} was not found within ${BOUNDARY_MAX_DAYS} days.`,
  };
}

  let low = bracketStart;
  let high = bracketEnd;

  for (let iteration = 0; iteration < 40; iteration += 1) {
    if (high - low <= BOUNDARY_TOLERANCE_MS) {
      break;
    }

    const middle = (low + high) / 2;

    const middleJd =
      2440587.5 + middle / 86400000;

    const middleAngle = getBoundaryAngle(
      swe,
      middleJd,
      'karana',
      C
    );

    const progress =
      direction === 1
        ? forwardDegrees(referenceAngle, middleAngle)
        : forwardDegrees(middleAngle, referenceAngle);

    if (direction === 1) {
      if (progress >= targetDistance) {
        high = middle;
      } else {
        low = middle;
      }
    } else {
      if (progress >= targetDistance) {
        low = middle;
      } else {
        high = middle;
      }
    }
  }

  const boundaryTimeMs =
    direction === 1 ? high : low;

  const utc = new Date(boundaryTimeMs).toISOString();


  return {
    status: 'FOUND',
    utc,
    ...formatLocalBoundary(utc, timezone),
    targetIndex,
    reason: null,
    accuracyToleranceMs: BOUNDARY_TOLERANCE_MS,
  };
}





function calculateBhadraInterval(
  swe,
  input,
  jdUt,
  C
) {
  const createFailureResult = (error) => {
    const failureReason =
      error instanceof Error
        ? error.message
        : String(error);

    const failure = {
      status: "CALCULATION_FAILED",
      utc: null,
      reason: failureReason,
    };

    return {
      bhadraStart: { ...failure },
      bhadraEnd: { ...failure },

      metadata: {
        source: "Swiss Ephemeris",
        coordinateSystem: "geocentric-sidereal",
        calculationStatus: "CALCULATION_FAILED",
        referenceTimestampUtc: input?.timestampUtc ?? null,
        failureReason,
      },
    };
  };

  try {
    // ----------------------------------------------
    // Validate calculation input
    // ----------------------------------------------

    if (
      !Number.isFinite(jdUt) ||
      typeof input?.timezone !== "string" ||
      input.timezone.trim().length === 0
    ) {
      throw new Error(
        "Invalid Julian Date or timezone for Bhadra calculation."
      );
    }

    if (
      !Number.isFinite(KARANA_SPAN) ||
      KARANA_SPAN <= 0
    ) {
      throw new Error(
        "Invalid Karana angular span."
      );
    }

    const referenceTimeMs =
      (jdUt - 2440587.5) * 86400000;

    if (!Number.isFinite(referenceTimeMs)) {
      throw new Error(
        "Invalid reference timestamp for Bhadra calculation."
      );
    }

    // ----------------------------------------------
    // Determine current Karana
    // ----------------------------------------------

    const referenceAngle = getBoundaryAngle(
      swe,
      jdUt,
      "karana",
      C
    );

    if (
      !Number.isFinite(referenceAngle) ||
      referenceAngle < 0 ||
      referenceAngle >= 360
    ) {
      throw new Error(
        `Invalid geocentric Karana angle: ${referenceAngle}.`
      );
    }

    const currentKaranaIndex = Math.floor(
      referenceAngle / KARANA_SPAN
    );

    console.log("[BHADRA TRACE]", {
  inputTimestampUtc: input.timestampUtc,
  referenceTimeMs,
  referenceTimeISO: new Date(referenceTimeMs).toISOString(),
  currentKaranaIndex,
});

    if (
      !Number.isInteger(currentKaranaIndex) ||
      currentKaranaIndex < 0 ||
      currentKaranaIndex >= 60
    ) {
      throw new Error(
        `Invalid current Karana index: ${currentKaranaIndex}.`
      );
    }

    // ----------------------------------------------
    // Find the next/current Vishti Karana start
    // ----------------------------------------------

    let vishtiStartIndex = null;
    let startBoundary = null;

    if (isVishtiKarana(currentKaranaIndex)) {
      vishtiStartIndex = currentKaranaIndex;

      startBoundary = findKaranaBoundaryAtIndex(
        swe,
        referenceTimeMs,
        vishtiStartIndex,
        -1,
        input.timezone,
        C
      );
    } else {
      for (let step = 1; step <= 60; step += 1) {
        const candidateIndex =
          (currentKaranaIndex + step) % 60;

        if (isVishtiKarana(candidateIndex)) {
          vishtiStartIndex = candidateIndex;
          break;
        }
      }

      if (vishtiStartIndex === null) {
        throw new Error(
          "The next Vishti Karana index could not be determined."
        );
      }

      startBoundary = findKaranaBoundaryAtIndex(
        swe,
        referenceTimeMs,
        vishtiStartIndex,
        1,
        input.timezone,
        C
      );
    }

    // ----------------------------------------------
    // Validate Bhadra start
    // ----------------------------------------------

    if (
      !startBoundary ||
      startBoundary.status !== "FOUND" ||
      typeof startBoundary.utc !== "string"
    ) {
      throw new Error(
        startBoundary?.reason ||
        "Bhadra start boundary could not be calculated."
      );
    }

    const startTimeMs = Date.parse(
      startBoundary.utc
    );

    if (
      !Number.isFinite(startTimeMs) ||
      new Date(startTimeMs).toISOString() !==
        startBoundary.utc
    ) {
      throw new Error(
        "Bhadra start boundary contains an invalid UTC timestamp."
      );
    }

    // ----------------------------------------------
    // Find the end of the same Vishti Karana
    // ----------------------------------------------

    const endIndex =
      (vishtiStartIndex + 1) % 60;

    const endBoundary = findKaranaBoundaryAtIndex(
      swe,
      startTimeMs,
      endIndex,
      1,
      input.timezone,
      C
    );

    // ----------------------------------------------
    // Validate Bhadra end
    // ----------------------------------------------

    if (
      !endBoundary ||
      endBoundary.status !== "FOUND" ||
      typeof endBoundary.utc !== "string"
    ) {
      throw new Error(
        endBoundary?.reason ||
        "Bhadra end boundary could not be calculated."
      );
    }

    const endTimeMs = Date.parse(
      endBoundary.utc
    );

    if (
      !Number.isFinite(endTimeMs) ||
      new Date(endTimeMs).toISOString() !==
        endBoundary.utc
    ) {
      throw new Error(
        "Bhadra end boundary contains an invalid UTC timestamp."
      );
    }

    if (endTimeMs <= startTimeMs) {
      throw new Error(
        "Bhadra end must occur after Bhadra start."
      );
    }

    // ----------------------------------------------
    // Return complete Bhadra interval
    // ----------------------------------------------

    return {
      bhadraStart: {
        status: "FOUND",
        utc: startBoundary.utc,
        localDate: startBoundary.localDate,
        localTime: startBoundary.localTime,
        localDateTime: startBoundary.localDateTime,
        timeZone: input.timezone,
        karanaIndex: vishtiStartIndex,
      },

      bhadraEnd: {
        status: "FOUND",
        utc: endBoundary.utc,
        localDate: endBoundary.localDate,
        localTime: endBoundary.localTime,
        localDateTime: endBoundary.localDateTime,
        timeZone: input.timezone,
        karanaIndex: endIndex,
      },

      metadata: {
        source: "Swiss Ephemeris",
        coordinateSystem: "geocentric-sidereal",

        calculationMethod:
          "Vishti Karana boundaries determined from geocentric sidereal Sun-Moon elongation using numerical root finding.",

        referenceTimestampUtc: input.timestampUtc,
        currentKaranaIndex,
        vishtiKaranaIndex: vishtiStartIndex,

        accuracyToleranceMs:
          BOUNDARY_TOLERANCE_MS,

        calculationStatus: "SUCCESS",
      },
    };
  } catch (error) {
    const failureResult =
      createFailureResult(error);

    console.error(
      "[BHADRA CALCULATION ERROR]",
      error?.stack || error?.message || error
    );

    return failureResult;
  }
}




function calculateSolarIngress(
  swe,
  input,
  jdUt,
  C
) {
  try {
    if (
      !Number.isFinite(jdUt) ||
      !input.timezone ||
      typeof input.timezone !== 'string'
    ) {
      throw new Error(
        'Valid Julian Date UT and timezone are required for solar ingress.'
      );
    }

    const ayanamsa = calculateAyanamsa(swe, jdUt);

    const getSiderealSunLongitude = (timeMs) => {
      const currentJd =
        2440587.5 + timeMs / 86400000;

      const sun = calculateBody(
        swe,
        currentJd,
        C.SE_SUN,
        C.SEFLG_SWIEPH |
          C.SEFLG_SIDEREAL |
          C.SEFLG_SPEED,
        POSITION_TYPES.GEOCENTRIC,
        calculateAyanamsa(swe, currentJd)
      );

      if (
        !sun ||
        !Number.isFinite(sun.siderealLongitude)
      ) {
        throw new Error(
          'Swiss Ephemeris returned an invalid sidereal Sun longitude.'
        );
      }

      return normalizeDegrees(
        sun.siderealLongitude
      );
    };

    const startTimeMs =
      (jdUt - 2440587.5) * 86400000;

    const startLongitude =
      getSiderealSunLongitude(startTimeMs);

    const currentSignIndex = Math.floor(
      startLongitude / SOLAR_SIGN_SPAN
    );

    const nextSignIndex =
      (currentSignIndex + 1) % 12;

    const targetLongitude =
      normalizeDegrees(
        nextSignIndex * SOLAR_SIGN_SPAN
      );

    let targetDistance = forwardDegrees(
      startLongitude,
      targetLongitude
    );

    if (targetDistance < 1e-8) {
      targetDistance = SOLAR_SIGN_SPAN;
    }

    const scanStepMs =
      SOLAR_INGRESS_SCAN_HOURS * 3600000;

    const maxTimeMs =
      startTimeMs +
      SOLAR_INGRESS_SEARCH_DAYS * 86400000;

    let previousTimeMs = startTimeMs;

    let bracketStart = null;
    let bracketEnd = null;

    for (
      let timeMs = startTimeMs + scanStepMs;
      timeMs <= maxTimeMs;
      timeMs += scanStepMs
    ) {
      const longitude =
        getSiderealSunLongitude(timeMs);

      const progress = forwardDegrees(
        startLongitude,
        longitude
      );

      if (progress + 1e-8 >= targetDistance) {
        bracketStart = previousTimeMs;
        bracketEnd = timeMs;
        break;
      }

      previousTimeMs = timeMs;
    }

    if (
      bracketStart === null ||
      bracketEnd === null
    ) {
      throw new Error(
        `Solar ingress was not found within ${SOLAR_INGRESS_SEARCH_DAYS} days.`
      );
    }

    let low = bracketStart;
    let high = bracketEnd;

    for (
      let iteration = 0;
      iteration < 50;
      iteration += 1
    ) {
      if (
        high - low <= SOLAR_INGRESS_TOLERANCE_MS
      ) {
        break;
      }

      const middle = (low + high) / 2;

      const longitude =
        getSiderealSunLongitude(middle);

      const progress = forwardDegrees(
        startLongitude,
        longitude
      );

      if (progress >= targetDistance) {
        high = middle;
      } else {
        low = middle;
      }
    }

    const utc = new Date(high).toISOString();

    const ingressEvent = {
      status: 'FOUND',
      utc,
      localDate: formatLocalBoundary(
        utc,
        input.timezone
      ).localDate,
      localTime: formatLocalBoundary(
        utc,
        input.timezone
      ).localTime,
      localDateTime: formatLocalBoundary(
        utc,
        input.timezone
      ).localDateTime,
      timeZone: input.timezone,
      fromSignIndex: currentSignIndex,
      toSignIndex: nextSignIndex,
      targetLongitudeDegrees: targetLongitude,
      coordinateSystem: 'geocentric-sidereal',
      reference: 'Lahiri',
      source: 'Swiss Ephemeris',
      accuracyToleranceMs:
        SOLAR_INGRESS_TOLERANCE_MS,
      reason: null,
    };

    return {
      solarIngress: { ...ingressEvent },

      ingressTime: {
        status: 'FOUND',
        utc,
        localDate: ingressEvent.localDate,
        localTime: ingressEvent.localTime,
        localDateTime: ingressEvent.localDateTime,
        timeZone: input.timezone,
        reason: null,
      },

      metadata: {
        source: 'Swiss Ephemeris',
        coordinateSystem: 'geocentric-sidereal',
        reference: 'Lahiri',
        referenceTimestampUtc: input.timestampUtc,
        currentSignIndex,
        nextSignIndex,
        targetLongitudeDegrees: targetLongitude,
        calculationMethod:
          'Sidereal geocentric solar longitude crossing the next 30-degree zodiac boundary using numerical root finding.',
        accuracyToleranceMs:
          SOLAR_INGRESS_TOLERANCE_MS,
      },
    };
  } catch (error) {
    const failure = {
      status: 'CALCULATION_FAILED',
      utc: null,
      reason: error.message,
      ...formatLocalBoundary(null, input.timezone),
    };

    return {
      solarIngress: { ...failure },
      ingressTime: { ...failure },

      metadata: {
        source: 'Swiss Ephemeris',
        coordinateSystem: 'geocentric-sidereal',
        reference: 'Lahiri',
        referenceTimestampUtc: input.timestampUtc,
      },
    };
  }
}

function calculateBoundaries(
  swe,
  input,
  jdUt,
  C,
  requestedTypes = [
    'tithi',
    'karana',
    'nakshatra',
    'pada',
    'yoga',
  ]
) {
  const allowedTypes = [
    'tithi',
    'karana',
    'nakshatra',
    'pada',
    'yoga',
  ];

  const uniqueTypes = [
    ...new Set(requestedTypes),
  ];

  const invalidTypes = uniqueTypes.filter(
    (type) => !allowedTypes.includes(type)
  );

  if (invalidTypes.length > 0) {
    throw new Error(
      `Unsupported Panchang boundary types: ${invalidTypes.join(', ')}`
    );
  }

  return uniqueTypes.map((type) =>
    calculateOneBoundary(
      swe,
      jdUt,
      type,
      input.timezone,
      C
    )
  );
}

function signedAngularDifference(angle, target) {
  return ((angle - target + 540) % 360) - 180;
}



function calculateElongation(swe, jdUt, C) {
  const tropicalFlags =
    C.SEFLG_SWIEPH |
    C.SEFLG_SPEED;

  const sun = swe.calc_ut(
    jdUt,
    C.SE_SUN,
    tropicalFlags
  );

  const moon = swe.calc_ut(
    jdUt,
    C.SE_MOON,
    tropicalFlags
  );

  function validateResult(result, bodyName) {
    if (
      !result ||
      !Number.isFinite(result.flag) ||
      result.flag < 0 ||
      !Array.isArray(result.data) ||
      result.data.length < 6 ||
      !result.data.every(Number.isFinite)
    ) {
      throw new Error(
        `Swiss tropical ${bodyName} calculation failed: ${
          result?.error || 'Invalid calculation result'
        }`
      );
    }
  }

  validateResult(sun, 'Sun');
  validateResult(moon, 'Moon');

  const sunLongitude = normalizeDegrees(sun.data[0]);
  const moonLongitude = normalizeDegrees(moon.data[0]);

  return normalizeDegrees(
    moonLongitude - sunLongitude
  );
}




function findLunationBoundary(
  swe,
  startTimeMs,
  targetAngle,
  timezone,
  C
) {
  if (
    !Number.isFinite(startTimeMs) ||
    ![0, 180].includes(targetAngle)
  ) {
    throw new TypeError(
      'Invalid lunation search timestamp or target angle.'
    );
  }

  if (
    !Number.isFinite(LUNATION_SCAN_HOURS) ||
    LUNATION_SCAN_HOURS <= 0 ||
    !Number.isFinite(LUNATION_SEARCH_DAYS) ||
    LUNATION_SEARCH_DAYS <= 0 ||
    !Number.isFinite(LUNATION_TOLERANCE_MS) ||
    LUNATION_TOLERANCE_MS <= 0
  ) {
    throw new Error(
      'Invalid Swiss Ephemeris lunation search configuration.'
    );
  }

  const scanStepMs =
    LUNATION_SCAN_HOURS * 3600000;

  const searchWindowMs =
    LUNATION_SEARCH_DAYS * 86400000;

  const searchStart =
    startTimeMs - searchWindowMs;

  const searchEnd =
    startTimeMs + searchWindowMs;

  function getElongationAt(timeMs) {
    const jdUt =
      2440587.5 + timeMs / 86400000;

    return calculateElongation(
      swe,
      jdUt,
      C
    );
  }

  let previousTime = searchStart;

  let previousDifference =
    signedAngularDifference(
      getElongationAt(previousTime),
      targetAngle
    );

  const candidates = [];

  for (
    let currentTime = searchStart + scanStepMs;
    currentTime <= searchEnd;
    currentTime += scanStepMs
  ) {
    const currentDifference =
      signedAngularDifference(
        getElongationAt(currentTime),
        targetAngle
      );

    // Detect the negative-to-positive crossing
    // corresponding to conjunction or opposition.
    if (
      previousDifference <= 0 &&
      currentDifference >= 0 &&
      currentDifference - previousDifference < 180
    ) {
      let low = previousTime;
      let high = currentTime;

      for (
        let iteration = 0;
        iteration < 60;
        iteration += 1
      ) {
        if (
          high - low <= LUNATION_TOLERANCE_MS
        ) {
          break;
        }

        const middle = (low + high) / 2;

        const middleDifference =
          signedAngularDifference(
            getElongationAt(middle),
            targetAngle
          );

        if (middleDifference >= 0) {
          high = middle;
        } else {
          low = middle;
        }
      }

      const eventTime = Math.round(
        (low + high) / 2
      );

      if (
        !candidates.some(
          (candidate) =>
            Math.abs(candidate - eventTime) <=
            LUNATION_TOLERANCE_MS
        )
      ) {
        candidates.push(eventTime);
      }
    }

    previousTime = currentTime;
    previousDifference = currentDifference;
  }

  const previousEvent = candidates
    .filter((time) => time <= startTimeMs)
    .sort((a, b) => b - a)[0] ?? null;

  const nextEvent = candidates
    .filter((time) => time > startTimeMs)
    .sort((a, b) => a - b)[0] ?? null;

  function formatEvent(time) {
    if (time === null) {
      return null;
    }

    const utc = new Date(time).toISOString();

    return {
      utc,
      ...formatLocalBoundary(utc, timezone),
      targetAngleDegrees: targetAngle,
      accuracyToleranceMs: LUNATION_TOLERANCE_MS,
      coordinateSystem: 'geocentric-tropical',
      source: 'Swiss Ephemeris',
    };
  }

  const previous = formatEvent(previousEvent);
  const next = formatEvent(nextEvent);

  return {
    status: next !== null
      ? 'FOUND'
      : 'NOT_FOUND',

    previous,
    next,

    reason: next === null
      ? `No upcoming ${targetAngle === 0 ? 'new moon' : 'full moon'} found within the search window.`
      : null,
  };
}

function calculateLunationEvents(
  swe,
  input,
  jdUt,
  C
) {
  if (!Number.isFinite(jdUt)) {
    throw new TypeError(
      'A valid Julian Date UT is required for lunation calculations.'
    );
  }

  // Use the same Julian Date UT as the reference
  // timestamp for both event searches.
  const referenceTimeMs =
    (jdUt - 2440587.5) * 86400000;

  const newMoon = findLunationBoundary(
    swe,
    referenceTimeMs,
    0,
    input.timezone,
    C
  );

  const fullMoon = findLunationBoundary(
    swe,
    referenceTimeMs,
    180,
    input.timezone,
    C
  );

  return {
    newMoon,
    fullMoon,

    metadata: {
      source: 'Swiss Ephemeris',
      coordinateSystem: 'geocentric-tropical',
      reference: null,
      timestampUtc: new Date(
        referenceTimeMs
      ).toISOString(),
      julianDateUt: jdUt,

      calculationMethod:
        'Geocentric tropical Sun-Moon angular separation with numerical root finding.',

      accuracyToleranceMs:
        LUNATION_TOLERANCE_MS,

      searchWindowDays:
        LUNATION_SEARCH_DAYS,
    },

    eventStatus: {
      newMoon: {
        status: newMoon.status,
        reason: newMoon.reason,
      },

      fullMoon: {
        status: fullMoon.status,
        reason: fullMoon.reason,
      },
    },
  };
}

function createFailedResult(input, error) {
  // Keep a valid normalized input in the contract result.
  // Invalid input itself must not cause this error handler to throw.
  let safeInput;

  try {
    safeInput = normalizeEngineInput({
      ...input,
      ayanamsa: 'Lahiri',
      positionType:
        input?.positionType === POSITION_TYPES.TOPOCENTRIC
          ? POSITION_TYPES.TOPOCENTRIC
          : POSITION_TYPES.GEOCENTRIC,
    });
  } catch {
    safeInput = {
      timestampUtc: new Date().toISOString(),
      timezone: 'UTC',
      location: null,
      ayanamsa: 'Lahiri',
      monthSystem: 'purnimanta',
      positionType: POSITION_TYPES.GEOCENTRIC,
      nodeMode: 'true',
    };
  }

  const result = createEmptyResult({
    engine: ENGINE_NAMES.SWISS,
    version: '2.10.4',
    input: safeInput,
  });

  result.status = RESULT_STATUS.FAILED;

  result.errors.push(
    error instanceof Error
      ? error.message
      : String(error)
  );

  return result;
}


async function performCalculation(input, config) {
  const ephemerisPath = await validateEphemerisData(config);
  const swe = await loadSwissModule();
  const C = swe.constants;



  if (
    !C ||
    typeof C.SE_SIDM_LAHIRI !== 'number' ||
    typeof C.SEFLG_SWIEPH !== 'number' ||
    typeof C.SEFLG_SIDEREAL !== 'number' ||
    typeof C.SEFLG_SPEED !== 'number'
  ) {
    throw new Error(
      'Required Swiss Ephemeris constants are unavailable.'
    );
  }

  const isTopocentric =
    input.positionType === POSITION_TYPES.TOPOCENTRIC;

  if (
    isTopocentric &&
    typeof C.SEFLG_TOPOCTR !== 'number'
  ) {
    throw new Error(
      'Swiss Ephemeris topocentric calculations are unavailable.'
    );
  }

  if (isTopocentric && !input.location) {
    throw new Error(
      'Topocentric calculations require a location.'
    );
  }

  swe.set_ephe_path(ephemerisPath);
  swe.set_sid_mode(C.SE_SIDM_LAHIRI, 0, 0);

  const { jdUt } = getJulianDate(
    swe,
    input.timestampUtc
  );

  const ayanamsa = calculateAyanamsa(swe, jdUt);

  const geocentricFlags =
    C.SEFLG_SWIEPH |
    C.SEFLG_SIDEREAL |
    C.SEFLG_SPEED;

  const positionFlags = isTopocentric
    ? geocentricFlags | C.SEFLG_TOPOCTR
    : geocentricFlags;

  if (isTopocentric) {
    swe.set_topo(
      input.location.longitude,
      input.location.latitude,
      input.location.elevation ?? 0
    );
  }

  const executionScope = getExecutionScope(input);

if (
  executionScope !== null &&
  !hasExecutionScope(input)
) {
  throw new Error(
    "Invalid Swiss Ephemeris execution scope: module and requestedBodies must be valid, and requestedBodies must contain only supported astronomy bodies."
  );
}

if (executionScope !== null) {
  const moduleRequirements =
    getAstronomyModuleRequirements(
      executionScope.module
    );

  const requiredBodies =
    moduleRequirements.astronomy.requiredBodies;

  const requestedBodies =
    executionScope.requestedBodies;

  const requiredBodySet = new Set(requiredBodies);
  const requestedBodySet = new Set(requestedBodies);

  const hasExactBodyMatch =
    requiredBodySet.size === requestedBodySet.size &&
    [...requiredBodySet].every((body) =>
      requestedBodySet.has(body)
    );

  if (!hasExactBodyMatch) {
    throw new Error(
      `Invalid execution scope for ${executionScope.module}: requestedBodies must exactly match the module requirements.`
    );
  }
}

const scoped = hasExecutionScope(input);

const requestedData = getRequestedData(input);

const bodies = getRequestedBodies(
  input,
  requestedData
);

const hasExplicitRequestedData =
  input.requestedData !== undefined ||
  input.options?.requestedData !== undefined;

const legacyDefault =
  !scoped && !hasExplicitRequestedData;
  const result = createEmptyResult({
    engine: ENGINE_NAMES.SWISS,
    version: '2.10.4',
    input: {
      ...input,
      ayanamsa: 'Lahiri',
    },
  });

  result.requestedData = requestedData;

  result.ayanamsa = {
    system: 'Lahiri',
    value: ayanamsa,
  };

  result.accuracy = {
    reference: 'Swiss Ephemeris',
    maximumErrorArcseconds: null,
    ayanamsaDegrees: ayanamsa,
  };

  // --------------------------------------------------
  // Requested chart position calculation
  // --------------------------------------------------

  const calculatePosition = (body) => {
    if (body === "rahu") {
  return calculateNode(
    swe,
    jdUt,
    geocentricFlags,
    input.nodeMode,
    POSITION_TYPES.GEOCENTRIC,
    ayanamsa
  );
}

if (body === "ketu") {
  const rahu = result.positions.rahu ??
    calculateNode(
      swe,
      jdUt,
      geocentricFlags,
      input.nodeMode,
      POSITION_TYPES.GEOCENTRIC,
      ayanamsa
    );

  return {
    ...rahu,

    longitude: normalizeDegrees(
      rahu.longitude + 180
    ),

    siderealLongitude: normalizeDegrees(
      rahu.siderealLongitude + 180
    ),

    tropicalLongitude: normalizeDegrees(
      rahu.tropicalLongitude + 180
    ),

    latitude: -rahu.latitude,
    siderealLatitude: -rahu.siderealLatitude,
    tropicalLatitude: -rahu.tropicalLatitude,

    latitudeSpeed: -rahu.latitudeSpeed,
    siderealLatitudeSpeed: -rahu.siderealLatitudeSpeed,
    tropicalLatitudeSpeed: -rahu.tropicalLatitudeSpeed,

    derivedFrom: "Rahu + 180 degrees",
  };
}

    const constantName = PLANET_CONSTANTS[body];
    const constant = C[constantName];

    if (typeof constant !== 'number') {
      throw new Error(
        `Swiss Ephemeris constant ${constantName} is unavailable.`
      );
    }

    return calculateBody(
      swe,
      jdUt,
      constant,
      positionFlags,
      input.positionType,
      ayanamsa
    );
  };

  // --------------------------------------------------
  // Independent geocentric positions
  // --------------------------------------------------

  const geocentricPositions = {};

  const calculateGeocentricPosition = (body) => {
    if (geocentricPositions[body]) {
      return geocentricPositions[body];
    }

    if (body === 'rahu') {
      geocentricPositions.rahu = calculateNode(
        swe,
        jdUt,
        geocentricFlags,
        input.nodeMode,
        POSITION_TYPES.GEOCENTRIC,
        ayanamsa
      );

      return geocentricPositions.rahu;
    }

    if (body === 'ketu') {
      const rahu =
        calculateGeocentricPosition('rahu');

      geocentricPositions.ketu = {
        ...rahu,

        longitude: normalizeDegrees(
          rahu.longitude + 180
        ),

        siderealLongitude: normalizeDegrees(
          rahu.siderealLongitude + 180
        ),

        tropicalLongitude: normalizeDegrees(
          rahu.tropicalLongitude + 180
        ),

        latitude: -rahu.latitude,
        siderealLatitude: -rahu.siderealLatitude,
        tropicalLatitude: -rahu.tropicalLatitude,

        longitudeSpeed: rahu.longitudeSpeed,
        siderealLongitudeSpeed:
          rahu.siderealLongitudeSpeed,
        tropicalLongitudeSpeed:
          rahu.tropicalLongitudeSpeed,

        latitudeSpeed: -rahu.latitudeSpeed,
        siderealLatitudeSpeed:
          -rahu.siderealLatitudeSpeed,
        tropicalLatitudeSpeed:
          -rahu.tropicalLatitudeSpeed,

        speed: rahu.speed,

        distance: rahu.distance,
        distanceAu: rahu.distanceAu,
        tropicalDistanceAu:
          rahu.tropicalDistanceAu,

        distanceSpeed: rahu.distanceSpeed,
        tropicalDistanceSpeed:
          rahu.tropicalDistanceSpeed,

        retrograde: rahu.retrograde,

        derivedFrom: 'Rahu + 180 degrees',
      };

      return geocentricPositions.ketu;
    }

    const constantName = PLANET_CONSTANTS[body];
    const constant = C[constantName];

    if (typeof constant !== 'number') {
      throw new Error(
        `Swiss Ephemeris constant ${constantName} is unavailable.`
      );
    }

    geocentricPositions[body] = calculateBody(
      swe,
      jdUt,
      constant,
      geocentricFlags,
      POSITION_TYPES.GEOCENTRIC,
      ayanamsa
    );

    return geocentricPositions[body];
  };

  // --------------------------------------------------
  // Requested planetary positions
  // --------------------------------------------------

  for (const body of bodies) {
    result.positions[body] = calculatePosition(body);

    result.planetaryData.speeds[body] =
      result.positions[body].longitudeSpeed;

    result.planetaryData.retrograde[body] =
      result.positions[body].retrograde;
  }


  // --------------------------------------------------
  // Sun angular separations: 8 geocentric measurements
  // Calculated only when requested (legacy default preserved)
  // --------------------------------------------------

      const needsSunSeparations = requested(
    requestedData,
    [
      'sunAngularSeparations',
      'planetarySeparations',
    ],
    legacyDefault
  );

    if (needsSunSeparations) {
    const uniqueSunSeparationBodies = [
      ...new Set(SUN_SEPARATION_BODIES),
    ];

    if (
      SUN_SEPARATION_BODIES.length !== 8 ||
      uniqueSunSeparationBodies.length !== 8 ||
      uniqueSunSeparationBodies.includes('sun') ||
      uniqueSunSeparationBodies.some(
        (body) => !ASTRONOMY_BODIES.includes(body)
      )
    ) {
      throw new Error(
        'Sun angular separations require exactly eight unique non-Sun astronomy bodies.'
      );
    }

    const geocentricSun =
      calculateGeocentricPosition('sun');

    if (
      !geocentricSun ||
      !Number.isFinite(geocentricSun.siderealLongitude) ||
      !Number.isFinite(geocentricSun.tropicalLongitude)
    ) {
      throw new Error(
        'Invalid geocentric longitude for Sun angular separations.'
      );
    }

    const minimumAngularSeparation = (
      longitude1,
      longitude2
    ) => {
      const difference =
        Math.abs(longitude1 - longitude2) % 360;

      return Math.min(difference, 360 - difference);
    };

    const sunAngularSeparations = [];

    for (const body of uniqueSunSeparationBodies) {
      const position =
        calculateGeocentricPosition(body);

      if (
        !position ||
        !Number.isFinite(position.siderealLongitude) ||
        !Number.isFinite(position.tropicalLongitude)
      ) {
        throw new Error(
          `Invalid geocentric longitude for Sun separation body: ${body}.`
        );
      }

      sunAngularSeparations.push({
        body,

        siderealSeparationDegrees:
          minimumAngularSeparation(
            geocentricSun.siderealLongitude,
            position.siderealLongitude
          ),

        tropicalSeparationDegrees:
          minimumAngularSeparation(
            geocentricSun.tropicalLongitude,
            position.tropicalLongitude
          ),

        coordinateSystem: 'geocentric',
        positionType: POSITION_TYPES.GEOCENTRIC,
      });
    }

    if (
      sunAngularSeparations.length !== 8 ||
      new Set(
        sunAngularSeparations.map(({ body }) => body)
      ).size !== 8
    ) {
      throw new Error(
        'Sun angular separation validation failed. Expected eight unique measurements.'
      );
    }

    result.planetaryData.sunAngularSeparations =
      sunAngularSeparations;

    result.availableData.sunAngularSeparations = true;
  }
  // --------------------------------------------------
  // Angular relationships: 36 unique geocentric pairs
  // Calculated only when requested
  // --------------------------------------------------

 const needsAngularRelationships = requested(
  requestedData,
  [
    "angularRelationships",
    "planetaryAngularRelationships",
    "allAngularRelationships",
  ],
  legacyDefault
);

const needsGeocentricRelationships =
  needsAngularRelationships || needsSunSeparations;

  if (needsAngularRelationships) {
    const uniqueBodies = [...new Set(ASTRONOMY_BODIES)];

    if (
      ASTRONOMY_BODIES.length !== 9 ||
      uniqueBodies.length !== 9 ||
      !uniqueBodies.includes('sun')
    ) {
      throw new Error(
        'Angular relationships require exactly nine unique bodies, including the Sun.'
      );
    }

    const angularPositions = {};

    for (const body of uniqueBodies) {
      const position =
        calculateGeocentricPosition(body);

      if (
        !position ||
        !Number.isFinite(position.siderealLongitude) ||
        !Number.isFinite(position.tropicalLongitude)
      ) {
        throw new Error(
          `Invalid geocentric longitude for ${body}.`
        );
      }

      angularPositions[body] = position;
    }

    const signedAngularDifference = (
      longitude1,
      longitude2
    ) => {
      return (
        ((longitude2 - longitude1 + 540) % 360) - 180
      );
    };

    const angularRelationships = [];

    for (let i = 0; i < uniqueBodies.length; i++) {
      for (let j = i + 1; j < uniqueBodies.length; j++) {
        const body1 = uniqueBodies[i];
        const body2 = uniqueBodies[j];

        const position1 = angularPositions[body1];
        const position2 = angularPositions[body2];

        const siderealDifference =
          signedAngularDifference(
            position1.siderealLongitude,
            position2.siderealLongitude
          );

        const tropicalDifference =
          signedAngularDifference(
            position1.tropicalLongitude,
            position2.tropicalLongitude
          );

        angularRelationships.push({
          body1,
          body2,

          sidereal: {
            signedDifferenceDegrees:
              siderealDifference,

            separationDegrees:
              Math.abs(siderealDifference),
          },

          tropical: {
            signedDifferenceDegrees:
              tropicalDifference,

            separationDegrees:
              Math.abs(tropicalDifference),
          },

          coordinateSystem: 'geocentric',
          positionType: POSITION_TYPES.GEOCENTRIC,
        });
      }
    }

    const expectedPairCount =
      (uniqueBodies.length * (uniqueBodies.length - 1)) / 2;

    const actualPairs = new Set(
      angularRelationships.map(
        ({ body1, body2 }) => `${body1}:${body2}`
      )
    );

    if (
      angularRelationships.length !== 36 ||
      angularRelationships.length !== expectedPairCount ||
      actualPairs.size !== 36
    ) {
      throw new Error(
        `Angular relationship validation failed. Expected 36 unique pairs, received ${angularRelationships.length}.`
      );
    }

    result.planetaryData.angularRelationships =
      angularRelationships;

    result.availableData.angularRelationships = true;
  }

  // --------------------------------------------------
  // Panchang calculations: always geocentric
  // --------------------------------------------------

  const needsPanchangIndices = requested(
  requestedData,
  [
    "tithi",
    "karana",
    "nakshatra",
    "nakshatraPada",
    "pada",
    "yoga",
    "panchangIndices",
  ],
  legacyDefault
);

const needsPanchang = needsPanchangIndices;

    const needsLunationEvents = requested(
    requestedData,
    [
      'newMoon',
      'fullMoon',
      'newMoonEvents',
      'fullMoonEvents',
      'lunationEvents',
      'amavasya',
      'purnima',
      'newFullMoon',
      'calendarEvents',
    ],
    legacyDefault
  );


  const needsBhadra = requested(
    requestedData,
    [
      'bhadraStart',
      'bhadraEnd',
      'bhadra',
    ],
    legacyDefault
  );


  if (needsPanchang) {
    const sun = calculateBody(
      swe,
      jdUt,
      C.SE_SUN,
      geocentricFlags,
      POSITION_TYPES.GEOCENTRIC,
      ayanamsa
    );

    const moon = calculateBody(
      swe,
      jdUt,
      C.SE_MOON,
      geocentricFlags,
      POSITION_TYPES.GEOCENTRIC,
      ayanamsa
    );

 const panchangIndexDefinitions = {
  tithi: {
    aliases: [],
    sourceKey: "tithi",
  },
  karana: {
    aliases: [],
    sourceKey: "karana",
  },
  nakshatra: {
    aliases: [],
    sourceKey: "nakshatra",
  },
  pada: {
    aliases: ["nakshatraPada"],
    sourceKey: "pada",
  },
  yoga: {
    aliases: [],
    sourceKey: "yoga",
  },
};

const requestedPanchangIndices = Object.entries(
  panchangIndexDefinitions
)
  .filter(([indexName, definition]) =>
    requested(
      requestedData,
      [
        indexName,
        ...definition.aliases,
        "panchangIndices",
      ],
      legacyDefault
    )
  )
  .map(([indexName]) => indexName);

if (requestedPanchangIndices.length > 0) {
  const calculatedIndices = calculateIndices(
    sun.siderealLongitude,
    moon.siderealLongitude
  );

  result.panchangIndices = Object.fromEntries(
    requestedPanchangIndices.map((indexName) => {
      const sourceKey =
        panchangIndexDefinitions[indexName].sourceKey;

      return [
        indexName,
        calculatedIndices[sourceKey],
      ];
    })
  );
}

    result.availableData.panchangIndices = true;
    result.availableData.geocentricSunMoon = true;
  }

  // --------------------------------------------------
  // Bhadra / Vishti Karana interval
  // --------------------------------------------------

  if (needsBhadra) {
    const bhadra = calculateBhadraInterval(
      swe,
      input,
      jdUt,
      C
    );

    result.specialRuleData.bhadraStart =
      bhadra.bhadraStart;

    result.specialRuleData.bhadraEnd =
      bhadra.bhadraEnd;

    result.specialRuleData.bhadraMetadata =
      bhadra.metadata;

    result.availableData.bhadraStart =
      bhadra.bhadraStart.status === 'FOUND';

    result.availableData.bhadraEnd =
      bhadra.bhadraEnd.status === 'FOUND';

        if (
      !result.availableData.bhadraStart ||
      !result.availableData.bhadraEnd
    ) {
      result.warnings.push(
        'Bhadra interval could not be completely calculated by Swiss Ephemeris.'
      );
    }
  }

  // --------------------------------------------------
  // Sidereal Solar Ingress
  // --------------------------------------------------

  const needsSolarIngress = requested(
    requestedData,
    [
      'solarIngress',
      'ingressTime',
    ]
  );

  if (needsSolarIngress) {
    const solarIngress = calculateSolarIngress(
      swe,
      input,
      jdUt,
      C
    );

    result.specialRuleData.solarIngress =
      solarIngress.solarIngress;

    result.specialRuleData.ingressTime =
      solarIngress.ingressTime;

    result.specialRuleData.solarIngressMetadata =
      solarIngress.metadata;

    result.availableData.solarIngress =
      solarIngress.solarIngress.status === 'FOUND';

    result.availableData.ingressTime =
      solarIngress.ingressTime.status === 'FOUND';

    if (
      !result.availableData.solarIngress ||
      !result.availableData.ingressTime
    ) {
      result.warnings.push(
        'Solar ingress could not be completely calculated by Swiss Ephemeris.'
      );
    }
  }

  // --------------------------------------------------
  // House chart and all nine geocentric placements
  // --------------------------------------------------

  const needsHouseChart = requested(
  requestedData,
  [
    'ascendant',
    'midheaven',
    'houseCusps',
    'allHouses',
    'allTwelveHouses',
    'housePlacements',
    'completeBirthChart',
  ],
  legacyDefault
);

  if (needsHouseChart) {
    const chart = calculateHouseChart(
      swe,
      jdUt,
      input,
      geocentricFlags,
      ayanamsa
    );

    result.chart = chart;

    result.positions.ascendant = chart.ascendant;
    result.positions.midheaven = chart.midheaven;

    result.availableData.ascendant =
      chart.ascendant !== null;

    result.availableData.midheaven =
      chart.midheaven !== null;

    const validHouseCusps =
      Array.isArray(chart.houseCusps) &&
      chart.houseCusps.length === 12 &&
      chart.houseCusps.every(Number.isFinite);

    result.availableData.houseCusps =
      validHouseCusps;

    result.chart.housePlacements = {};

    if (validHouseCusps) {
     for (const body of ASTRONOMY_BODIES) {
  const position =
    isTopocentric &&
    result.positions[body]
      ? result.positions[body]
      : calculateGeocentricPosition(body);

  const house = getHousePlacement(
    position.siderealLongitude,
    chart.houseCusps
  );

  result.chart.housePlacements[body] = house;
}
    }

    result.availableData.housePlacements =
      validHouseCusps &&
      ASTRONOMY_BODIES.length === 9 &&
      ASTRONOMY_BODIES.every((body) => {
        const house =
          result.chart.housePlacements[body];

        return (
          Number.isInteger(house) &&
          house >= 1 &&
          house <= 12
        );
      });
  }

    // --------------------------------------------------
  // Sunrise, sunset, moonrise and moonset
  // --------------------------------------------------

  const riseSetNames = [
    'sunrise',
    'sunset',
    'moonrise',
    'moonset',
  ];

  const requestedRiseSetEvents = riseSetNames.filter(
    (name) =>
      requested(
        requestedData,
        [
          name,
          'riseSet',
          'localDayBoundaries',
        ],
        legacyDefault
      )
  );

  if (requestedRiseSetEvents.length > 0) {
    const riseSet = calculateDailyRiseSet(
      swe,
      input,
      C,
      requestedRiseSetEvents
    );

    result.events.sunrise = riseSet.sunrise;
    result.events.sunset = riseSet.sunset;
    result.events.moonrise = riseSet.moonrise;
    result.events.moonset = riseSet.moonset;
    result.events.eventStatus = riseSet.eventStatus;
    result.events.localDayBoundaries = riseSet.metadata
  ? [riseSet.metadata]
  : [];

    result.warnings.push(...riseSet.warnings);

        result.availableData.riseSet =
      Boolean(input.location) &&
      requestedRiseSetEvents.every(
        (name) =>
          riseSet.eventStatus[name]?.status === 'FOUND' ||
          riseSet.eventStatus[name]?.status === 'NO_EVENT'
      );
      result.availableData.localDayBoundaries =
  result.events.localDayBoundaries.length > 0;
  }


  // --------------------------------------------------

  const boundaryDefinitions = {
    tithi: [
      'tithiBoundaries',
      'tithiBoundary',
    ],
    karana: [
      'karanaBoundaries',
      'karanaBoundary',
    ],
    nakshatra: [
      'nakshatraBoundaries',
      'nakshatraBoundary',
    ],
    pada: [
    'padaBoundaries',
  'padaBoundary',
    ],
    yoga: [
      'yogaBoundaries',
      'yogaBoundary',
    ],
  };

  const requestedBoundaryTypes = Object.entries(
    boundaryDefinitions
  )
    .filter(([type, aliases]) =>
      requested(
        requestedData,
        [
          ...aliases,
          'boundaries',
        ],
        legacyDefault
      )
    )
    .map(([type]) => type);

  if (requestedBoundaryTypes.length > 0) {
    result.events.boundaries = calculateBoundaries(
      swe,
      input,
      jdUt,
      C,
      requestedBoundaryTypes
    );

    result.availableData.boundaries = true;

    if (
      result.events.boundaries.some(
        (boundary) => !boundary.found
      )
    ) {
      result.warnings.push(
        'One or more Panchang boundaries could not be found within the configured search window.'
      );
    }
  }
  // --------------------------------------------------
  // New Moon and Full Moon events
  // --------------------------------------------------

  if (needsLunationEvents) {
    const lunation = calculateLunationEvents(
      swe,
      input,
      jdUt,
      C
    );

    result.events.newMoon = lunation.newMoon;
    result.events.fullMoon = lunation.fullMoon;
    const newMoonEvents = [
  lunation.newMoon?.previous,
  lunation.newMoon?.next,
].filter(Boolean);

const fullMoonEvents = [
  lunation.fullMoon?.previous,
  lunation.fullMoon?.next,
].filter(Boolean);

result.events.lunationEvents = [
  ...newMoonEvents,
  ...fullMoonEvents,
].sort(
  (a, b) => Date.parse(a.utc) - Date.parse(b.utc)
);

result.events.fullMoonEvents = fullMoonEvents;

    result.events.eventStatus = {
      ...(result.events.eventStatus || {}),
      ...lunation.eventStatus,
    };

    result.events.lunationMetadata =
      lunation.metadata;

    result.availableData.newMoon =
      lunation.newMoon.next !== null;

    result.availableData.fullMoon =
      lunation.fullMoon.next !== null;

    result.availableData.lunationEvents =
  result.events.lunationEvents.length > 0;

result.availableData.fullMoonEvents =
  result.events.fullMoonEvents.length > 0;

    if (!result.availableData.lunationEvents) {
      result.warnings.push(
        'One or more upcoming lunation events could not be calculated.'
      );
    }
  }

  // --------------------------------------------------
  // Final availability and metadata
  // --------------------------------------------------

  result.availableData.positions =
    bodies.length > 0;

  result.availableData.ayanamsa = true;

  result.warnings.push(
    'Swiss Ephemeris native calculations use process-wide settings and are serialized.'
  );

  result.warnings.push(
    'Panchang indices and boundaries use geocentric sidereal positions.'
  );

  result.warnings.push(
    'Rahu uses the selected mean/true lunar node. Ketu is calculated as the opposite node.'
  );

  if (isTopocentric) {
    result.warnings.push(
      'Requested planetary positions are topocentric. Panchang indices, boundaries, angular relationships and house placements use geocentric positions.'
    );
  }

  if (needsHouseChart) {
    result.warnings.push(
      'House cusps and chart angles use the requested Swiss Ephemeris house system. Classical planetary house placements use the requested position type; Rahu and Ketu always use geocentric positions.'
    );
  }

  const bhadraCalculationFailed =
  needsBhadra &&
  (
    result.specialRuleData?.bhadraStart?.status ===
      'CALCULATION_FAILED' ||
    result.specialRuleData?.bhadraEnd?.status ===
      'CALCULATION_FAILED'
  );

result.status = bhadraCalculationFailed
  ? RESULT_STATUS.PARTIAL
  : RESULT_STATUS.SUCCESS;

  const validation = validateEngineResult(result);

  if (!validation.valid) {
    throw new Error(
      `Swiss result contract validation failed: ${validation.errors.join('; ')}`
    );
  }

  return result;
}


export function createSwissEphemerisEngine(config = {}) {
  const enabled = config.enabled === true;

  return {
    name: ENGINE_NAMES.SWISS,
    enabled,

    async calculate(input) {
      if (!enabled) {
        const result = createEmptyResult({
          engine: ENGINE_NAMES.SWISS,
          input,
        });

        result.status = RESULT_STATUS.NOT_AVAILABLE;
        result.metadata.reason =
          'Swiss Ephemeris engine is disabled.';

        return result;
      }

      try {
        const validatedInput = validateInput(input);

        return await enqueueCalculation(
          () => performCalculation(
            validatedInput,
            config
          )
        );
      } catch (error) {
        return createFailedResult(input, error);
      }
    },
  };
}

export async function calculateSwissEphemeris(
  input,
  config = {}
) {
  const engine = createSwissEphemerisEngine({
    ...config,
    enabled: true,
  });

  return engine.calculate(input);
}
