
import {
  ASTRONOMY_CONTRACT_VERSION,
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
  createEmptyAstronomyResult,
} from '../astronomyContract.js';


import {
  createSwissEphemerisEngine,
} from '../../engines/swissEphemerisEngine.js';

export const SWISS_EPHEMERIS_PROVIDER_NAME = 'SwissEphemeris';

const ALL_BODIES = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'rahu',
  'ketu',
];

const PROFILES = Object.values(CALCULATION_PROFILES);

const SUPPORTED_REQUESTED_DATA = Object.freeze({
  sunPosition: true,
  moonPosition: true,
  planetaryPositions: true,
  allNinePlanetPositions: true,
  planetaryLatitude: true,
  planetaryDistance: true,
  planetarySpeeds: true,
  planetarySpeed: true,
  retrogradeStatus: true,
  tithi: true,
  karana: true,
  nakshatra: true,
  nakshatraPada: true,
  yoga: true,
  sunrise: true,
  sunset: true,
  moonrise: true,
  moonset: true,
  tithiBoundaries: true,
  karanaBoundaries: true,
  nakshatraBoundaries: true,
  padaBoundaries: true,
  yogaBoundaries: true,
  ayanamsa: true,
  angularRelationships: true,
  allAngularRelationships: true,
  planetaryAngularRelationships: true,
  sunAngularSeparations: true,
  planetarySeparations: true,
  ascendant: true,
  midheaven: true,
  houseCusps: true,
  housePlacements: true,
  completeBirthChart: true,
  allHouses: true,
   newMoon: true,
  newMoonEvents: true,
  fullMoon: true,
  fullMoonEvents: true,
  lunationEvents: true,
  localDayBoundaries: true,
  planetaryAspects: true,
combustionStatus: true,
 bhadra: true,
  bhadraStart: true,
  bhadraEnd: true,
  solarIngress: true,
  ingressTime: true,
});

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function finiteOrNull(value) {
  return Number.isFinite(value) ? value : null;
}

function normalizePosition(position, positionType) {
  if (!isObject(position)) {
    return null;
  }

  const siderealLongitude =
    finiteOrNull(position.siderealLongitude) ??
    finiteOrNull(position.longitude);

  if (siderealLongitude === null) {
    return null;
  }

  return {
    ...position,

    longitude: siderealLongitude,
    siderealLongitude,

    latitude: finiteOrNull(
      position.siderealLatitude ?? position.latitude
    ),

    distance: finiteOrNull(
      position.distanceAu ?? position.distance
    ),

    longitudeSpeed: finiteOrNull(
      position.siderealLongitudeSpeed ??
      position.longitudeSpeed ??
      position.speed
    ),

    latitudeSpeed: finiteOrNull(
      position.siderealLatitudeSpeed ??
      position.latitudeSpeed
    ),

    distanceSpeed: finiteOrNull(
      position.distanceSpeed
    ),

    coordinateSystem: 'sidereal',
    positionType,
    reference: 'Lahiri',
  };
}

function normalizeChartPoint(point, positionType) {
  return normalizePosition(point, positionType);
}

function normalizeBooleanMap(value) {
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

  if (!isObject(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value).filter(
      ([, enabled]) => typeof enabled === 'boolean'
    )
  );
}


function mapRequestedData(request) {
  const requestedData = {
    ...normalizeBooleanMap(request.requestedData),
    ...normalizeBooleanMap(request.options?.requestedData),

    // Top-level Execution Scope
    ...normalizeBooleanMap(
      request.executionScope?.requestedData
    ),

    // Options Execution Scope fallback
    ...normalizeBooleanMap(
      request.options?.executionScope?.requestedData
    ),
  };

  if (requestedData.bhadra === true) {
    requestedData.bhadraStart = true;
    requestedData.bhadraEnd = true;
  }

  delete requestedData.bhadra;

  return requestedData;
}


function mapEngineInput(request) {
  return {
    timestampUtc: request.timestampUtc,
    timezone: request.timezone,
    location: request.location,
    ayanamsa: request.ayanamsa,
    monthSystem:
      request.options?.monthSystem ?? 'purnimanta',
    positionType: request.positionType,
        nodeMode: request.nodeMode ?? 'true',
    executionScope:
      request.executionScope ??
      request.options?.executionScope,
    bodies: [...request.requestedBodies],
    requestedData: mapRequestedData(request),
  };
}

function normalizeEvent(event) {
  if (typeof event === 'string') {
    return event.trim().length > 0 ? event : null;
  }

  return isObject(event) ? { ...event } : null;
}


function mapSwissResult(raw, request) {
  const result = createEmptyAstronomyResult({
    engine: SWISS_EPHEMERIS_PROVIDER_NAME,
    version: raw.metadata?.version ?? 'unknown',
    request,
  });

  const rawPositions = isObject(raw.positions)
    ? raw.positions
    : {};

  const rawChart = isObject(raw.chart)
    ? raw.chart
    : {};

  const rawPlanetaryData = isObject(raw.planetaryData)
    ? raw.planetaryData
    : {};

  const rawEvents = isObject(raw.events)
    ? raw.events
    : {};

  const rawAccuracy = isObject(raw.accuracy)
    ? raw.accuracy
    : {};

  const rawAvailable = isObject(raw.availableData)
    ? raw.availableData
    : {};

  const rawSpecialRuleData = isObject(raw.specialRuleData)
    ? raw.specialRuleData
    : {};

  result.contractVersion = ASTRONOMY_CONTRACT_VERSION;

  result.metadata = {
    engine: SWISS_EPHEMERIS_PROVIDER_NAME,
    version: raw.metadata?.version ?? 'unknown',
    sourceType: 'calculation',
    calculationTimestampUtc:
      raw.metadata?.calculationTimestampUtc ??
      new Date().toISOString(),
    sourceEngine: raw.metadata?.engine ?? 'SwissEphemeris',
  };

  result.status =
    raw.status === ASTRONOMY_STATUS.SUCCESS
      ? ASTRONOMY_STATUS.SUCCESS
      : raw.status === ASTRONOMY_STATUS.NOT_AVAILABLE
        ? ASTRONOMY_STATUS.NOT_AVAILABLE
        : raw.status === ASTRONOMY_STATUS.PARTIAL
          ? ASTRONOMY_STATUS.PARTIAL
          : ASTRONOMY_STATUS.FAILED;

  result.positions = {
    ...result.positions,
  };

  for (const body of request.requestedBodies) {
    result.positions[body] = normalizePosition(
      rawPositions[body],
      request.positionType
    );
  }

  result.ayanamsa = {
    system: 'Lahiri',
    degrees: finiteOrNull(
      rawAccuracy.ayanamsaDegrees ??
      raw.ayanamsa?.value
    ),
  };

  result.panchangIndices = {
    tithi: raw.panchangIndices?.tithi ?? null,
    karana: raw.panchangIndices?.karana ?? null,
    nakshatra: raw.panchangIndices?.nakshatra ?? null,
    pada: raw.panchangIndices?.pada ?? null,
    yoga: raw.panchangIndices?.yoga ?? null,
  };

  result.chart = {
    houseSystem: rawChart.houseSystem ?? null,

    ascendant: normalizeChartPoint(
      rawChart.ascendant ?? rawPositions.ascendant,
      request.positionType
    ),

    midheaven: normalizeChartPoint(
      rawChart.midheaven ?? rawPositions.midheaven,
      request.positionType
    ),

    houseCusps: Array.isArray(rawChart.houseCusps)
      ? [...rawChart.houseCusps]
      : [],

    tropicalHouseCusps: Array.isArray(
      rawChart.tropicalHouseCusps
    )
      ? [...rawChart.tropicalHouseCusps]
      : [],

    housePlacements: isObject(rawChart.housePlacements)
      ? { ...rawChart.housePlacements }
      : {},
  };

  result.planetaryData = {
    speeds: isObject(rawPlanetaryData.speeds)
      ? { ...rawPlanetaryData.speeds }
      : {},

    retrograde: isObject(rawPlanetaryData.retrograde)
      ? { ...rawPlanetaryData.retrograde }
      : {},

    aspects: Array.isArray(rawPlanetaryData.aspects)
      ? [...rawPlanetaryData.aspects]
      : [],

    angularRelationships: Array.isArray(
      rawPlanetaryData.angularRelationships
    )
      ? [...rawPlanetaryData.angularRelationships]
      : [],

    sunAngularSeparations: Array.isArray(
      rawPlanetaryData.sunAngularSeparations
    )
      ? [...rawPlanetaryData.sunAngularSeparations]
      : [],

    combustion: isObject(rawPlanetaryData.combustion)
      ? { ...rawPlanetaryData.combustion }
      : {},
  };

   result.events = {
    sunrise: normalizeEvent(rawEvents.sunrise),
    sunset: normalizeEvent(rawEvents.sunset),
    moonrise: normalizeEvent(rawEvents.moonrise),
    moonset: normalizeEvent(rawEvents.moonset),

    newMoon: normalizeEvent(rawEvents.newMoon),
        newMoonEvents: (
      Array.isArray(rawEvents.newMoonEvents)
        ? rawEvents.newMoonEvents
        : [
            rawEvents.newMoon?.previous,
            rawEvents.newMoon?.next,
          ].filter(Boolean)
    ).map(normalizeEvent),

    fullMoon: normalizeEvent(rawEvents.fullMoon),

    lunationEvents: Array.isArray(rawEvents.lunationEvents)
      ? rawEvents.lunationEvents.map(normalizeEvent)
      : [],

    fullMoonEvents: Array.isArray(rawEvents.fullMoonEvents)
      ? rawEvents.fullMoonEvents.map(normalizeEvent)
      : [],

    boundaries: Array.isArray(rawEvents.boundaries)
      ? rawEvents.boundaries.map((item) =>
          isObject(item) ? { ...item } : item
        )
      : [],

    eventStatus: isObject(rawEvents.eventStatus)
      ? { ...rawEvents.eventStatus }
      : {},

    localDayBoundaries: Array.isArray(
      rawEvents.localDayBoundaries
    )
      ? rawEvents.localDayBoundaries.map((item) =>
          isObject(item) ? { ...item } : item
        )
      : [],
  };

  result.specialRuleData = {
    bhadraStart: isObject(rawSpecialRuleData.bhadraStart)
      ? { ...rawSpecialRuleData.bhadraStart }
      : null,

    bhadraEnd: isObject(rawSpecialRuleData.bhadraEnd)
      ? { ...rawSpecialRuleData.bhadraEnd }
      : null,

    solarIngress: rawSpecialRuleData.solarIngress ?? null,
    ingressTime: rawSpecialRuleData.ingressTime ?? null,
  };

  result.accuracy = {
    reference: rawAccuracy.reference ?? 'Swiss Ephemeris',

    maximumErrorArcseconds: finiteOrNull(
      rawAccuracy.maximumErrorArcseconds
    ),

    ayanamsaDegrees: result.ayanamsa.degrees,
  };

   result.availableData = {
    positions: rawAvailable.positions === true,
    ayanamsa: rawAvailable.ayanamsa === true,
    panchangIndices: rawAvailable.panchangIndices === true,
    ascendant: rawAvailable.ascendant === true,
    midheaven: rawAvailable.midheaven === true,
    houseCusps: rawAvailable.houseCusps === true,
    housePlacements: rawAvailable.housePlacements === true,

    angularRelationships:
      rawAvailable.angularRelationships === true,

    sunAngularSeparations:
      rawAvailable.sunAngularSeparations === true,

    boundaries: rawAvailable.boundaries === true,
    riseSet: rawAvailable.riseSet === true,

    newMoon: rawAvailable.newMoon === true,
    newMoonEvents: result.events.newMoonEvents.length > 0,
    fullMoon: rawAvailable.fullMoon === true,
    fullMoonEvents: rawAvailable.fullMoonEvents === true,
    lunationEvents: rawAvailable.lunationEvents === true,

    localDayBoundaries:
      rawAvailable.localDayBoundaries === true,

    // Bhadra availability must reflect the calculated result.
    bhadraStart:
      rawAvailable.bhadraStart === true ||
      result.specialRuleData.bhadraStart?.status === 'FOUND',

    bhadraEnd:
      rawAvailable.bhadraEnd === true ||
      result.specialRuleData.bhadraEnd?.status === 'FOUND',

    solarIngress:
  rawAvailable.solarIngress === true ||
  result.specialRuleData.solarIngress?.status === 'FOUND',

ingressTime:
  rawAvailable.ingressTime === true ||
  result.specialRuleData.ingressTime?.status === 'FOUND',
  };

  result.warnings = Array.isArray(raw.warnings)
    ? [...raw.warnings]
    : [];

  result.errors = Array.isArray(raw.errors)
    ? [...raw.errors]
    : [];

  return result;
}


export function createSwissEphemerisProvider({
  engine,
  config = {},
  enabled = config.enabled !== false,
  priority = 10,
} = {}) {
  if (!Number.isFinite(priority) || priority < 0) {
    throw new TypeError(
      'Swiss provider priority must be a non-negative number.'
    );
  }

  const swissEngine =
    engine ?? createSwissEphemerisEngine({
      ...config,
      enabled,
    });

  if (
    !swissEngine ||
    typeof swissEngine.calculate !== 'function'
  ) {
    throw new TypeError(
      'A valid Swiss Ephemeris engine is required.'
    );
  }

  return Object.freeze({
    name: SWISS_EPHEMERIS_PROVIDER_NAME,
    role: 'production',
    enabled: enabled && swissEngine.enabled === true,
    priority,

    capabilities: {
      profiles: [...PROFILES],
      positionTypes: ['geocentric', 'topocentric'],
      bodies: [...ALL_BODIES],
      requestedData: SUPPORTED_REQUESTED_DATA,
    },

    async calculate(request) {
      if (!isObject(request)) {
        throw new TypeError(
          'A valid Common Astronomy request is required.'
        );
      }

      const raw = await swissEngine.calculate(
        mapEngineInput(request)
      );

      if (!isObject(raw)) {
        throw new Error(
          'Swiss Ephemeris returned an invalid result.'
        );
      }

      if (raw.status === ASTRONOMY_STATUS.NOT_AVAILABLE) {
        return {
          status: ASTRONOMY_STATUS.NOT_AVAILABLE,
          message:
            raw.metadata?.reason ??
            'Swiss Ephemeris is unavailable.',
        };
      }

      if (
        raw.status !== ASTRONOMY_STATUS.SUCCESS &&
        raw.status !== ASTRONOMY_STATUS.PARTIAL
      ) {
        throw new Error(
          raw.errors?.join('; ') ||
          'Swiss Ephemeris calculation failed.'
        );
      }

      return mapSwissResult(raw, request);
    },
  });
}
