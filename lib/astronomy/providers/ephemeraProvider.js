
import {
  ASTRONOMY_CONTRACT_VERSION,
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
  createEmptyAstronomyResult,
} from '../astronomyContract.js';

import {
  createEphemeraEngine,
} from '../../engines/ephemeraEngine.js';

export const EPHEMERA_PROVIDER_NAME = 'Ephemera';

const PROVIDER_PRIORITY = 20;

const BODIES = Object.freeze([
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

const POSITION_TYPES = Object.freeze([
  'geocentric',
  'topocentric',
]);

// These are the requestedData keys actually recognized by
// the Ephemera engine's calculation/completeness logic.
const SUPPORTED_REQUESTED_DATA = Object.freeze({
  allNinePlanetPositions: true,
  allPlanetaryPositions: true,
  planetaryPositions: true,
  allPlanets: true,
  completeBirthChart: true,
  allPlanetaryAttributes: true,
  planetarySpeeds: true,
  planetarySpeed: true,
  retrogradeStatus: true,
  planetaryLatitude: true,
  planetaryDistance: true,

  ascendant: true,
  lagna: true,
  midheaven: true,
  mc: true,
  houseCusps: true,
  allTwelveHouses: true,
  allTwelveHouseCusps: true,
  allHouses: true,
  housePlacements: true,
  janamKundali: true,
  kundaliMilan: true,
  shubhMuhurat: true,

  angularRelationships: true,
  planetaryAngularRelationships: true,
  allAngularRelationships: true,
  planetaryAspects: true,
  aspects: true,

  sunAngularSeparations: true,
  planetarySeparations: true,
  combustion: true,
  combustionStatus: true,

  newMoon: true,
  newMoonEvents: true,
  fullMoon: true,
  fullMoonEvents: true,

  dailyPanchang: true,
  panchang: true,
  riseSet: true,
  sunrise: true,
  sunset: true,
  moonrise: true,
  moonset: true,

  localDayBoundaries: true,
});

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function isFiniteNumber(value) {
  return (
    typeof value === 'number' &&
    Number.isFinite(value)
  );
}

function copyArray(value) {
  return Array.isArray(value) ? [...value] : [];
}

function copyObject(value) {
  return isObject(value) ? { ...value } : {};
}

function normalizeEngineStatus(status) {
  switch (String(status ?? '').toLowerCase()) {
    case 'success':
      return ASTRONOMY_STATUS.SUCCESS;

    case 'partial':
      return ASTRONOMY_STATUS.PARTIAL;

    case 'not_available':
    case 'not available':
      return ASTRONOMY_STATUS.NOT_AVAILABLE;

    case 'failed':
    case 'failure':
      return ASTRONOMY_STATUS.FAILED;

    default:
      return ASTRONOMY_STATUS.PARTIAL;
  }
}

function normalizePosition(position, positionType) {
  if (!isObject(position)) {
    return null;
  }

  const siderealLongitude =
    position.siderealLongitude ??
    position.longitude;

  if (
    !isFiniteNumber(siderealLongitude) ||
    siderealLongitude < 0 ||
    siderealLongitude >= 360
  ) {
    return null;
  }

  const normalized = {
    longitude: siderealLongitude,
    siderealLongitude,
    coordinateSystem: 'sidereal',
    positionType,
    reference: 'Lahiri',
  };

  const optionalNumericMappings = {
    tropicalLongitude: position.tropicalLongitude,
    latitude: position.latitude,
    distance:
      position.distance ??
      position.distanceAu,
    longitudeSpeed:
      position.siderealSpeed ??
      position.longitudeSpeed,
    latitudeSpeed: position.latitudeSpeed,
    distanceSpeed: position.distanceSpeed,
    tropicalSpeed: position.tropicalSpeed,
    siderealSpeed: position.siderealSpeed,
  };

  for (const [key, value] of Object.entries(optionalNumericMappings)) {
    if (isFiniteNumber(value)) {
      normalized[key] = value;
    }
  }

  return normalized;
}

function mapEngineInput(request) {
  const requestedData = {
    ...copyObject(request.options?.requestedData),
  };

  // The Ephemera engine calculates all nine positions only
  // when one of its all-planet request flags is enabled.
  const needsAllNinePositions =
    request.requestedBodies?.some(
      (body) => body !== 'sun' && body !== 'moon'
    ) ?? false;

  if (needsAllNinePositions) {
    requestedData.allNinePlanetPositions = true;
  }

  return {
    timestampUtc: request.timestampUtc,
    timezone: request.timezone,
    location: request.location,
    ayanamsa: request.ayanamsa,
    monthSystem:
      request.options?.monthSystem ?? 'purnimanta',
    positionType: request.positionType,
    nodeMode: request.nodeMode ?? 'true',
    requestedData,
    bodies: request.requestedBodies ?? [],
    includeBoundaries:
      request.options?.includeBoundaries ?? true,
    searchLimitDays:
      request.options?.searchLimitDays,
    searchStepMinutes:
      request.options?.searchStepMinutes,
    toleranceMs:
      request.options?.toleranceMs,
  };
}

function mapAvailability(raw, result, rawPositions) {
  const source = copyObject(raw.availableData);
  const capabilities = copyObject(raw.capabilities);

  const capabilitySupported = (key) =>
    capabilities[key] === 'supported';

  const hasPosition = (body) =>
    isObject(rawPositions[body]) &&
    isFiniteNumber(
      rawPositions[body].siderealLongitude ??
      rawPositions[body].longitude
    );

  const allNinePositionsAvailable =
    BODIES.every(hasPosition);

  const chart = isObject(raw.chart) ? raw.chart : {};
  const panchangIndices = result.panchangIndices ?? {};

  const riseSet = isObject(raw.events?.riseSet)
    ? raw.events.riseSet
    : {};

  return {
    ...source,

    sunPosition:
      source.sunPosition === true ||
      hasPosition('sun'),

    moonPosition:
      source.moonPosition === true ||
      hasPosition('moon'),

    ayanamsa:
      source.ayanamsa === true ||
      isFiniteNumber(raw.ayanamsa?.value),

    panchangIndices:
      source.panchangIndices === true ||
      Object.values(panchangIndices).every(Number.isInteger),

    allNinePlanetPositions:
      source.allNinePlanetPositions === true ||
      allNinePositionsAvailable,

    planetaryPositions:
      source.planetaryPositions === true ||
      allNinePositionsAvailable,

    ascendant:
      source.ascendant === true ||
      capabilitySupported('ascendant') ||
      isObject(chart.ascendant),

    midheaven:
      source.midheaven === true ||
      capabilitySupported('midheaven') ||
      isObject(chart.midheaven),

    houses:
      source.houses === true ||
      capabilitySupported('houses') ||
      (
        Array.isArray(chart.houseCusps) &&
        chart.houseCusps.length === 12
      ),

    houseCusps:
      source.houseCusps === true ||
      (
        Array.isArray(chart.houseCusps) &&
        chart.houseCusps.length === 12
      ),

    housePlacements:
      source.housePlacements === true ||
      (
        isObject(chart.housePlacements) &&
        BODIES.every(
          (body) =>
            Number.isInteger(chart.housePlacements[body])
        )
      ),

    angularRelationships:
      source.angularRelationships === true ||
      capabilitySupported('angularRelationships'),

    sunAngularSeparations:
      source.sunAngularSeparations === true ||
      capabilitySupported('sunAngularSeparations'),

    combustion:
      source.combustion === true ||
      capabilitySupported('combustion'),

    newMoonEvents:
      source.newMoonEvents === true ||
      capabilitySupported('newMoonEvents'),

    fullMoonEvents:
      source.fullMoonEvents === true ||
      capabilitySupported('fullMoonEvents'),

    sunrise:
      source.sunrise === true ||
      capabilitySupported('sunrise') ||
      isObject(raw.events?.sunrise),

    sunset:
      source.sunset === true ||
      capabilitySupported('sunset') ||
      isObject(raw.events?.sunset),

    moonrise:
      source.moonrise === true ||
      capabilitySupported('moonrise') ||
      isObject(raw.events?.moonrise),

    moonset:
      source.moonset === true ||
      capabilitySupported('moonset') ||
      isObject(raw.events?.moonset),

    riseSet:
      source.riseSet === true ||
      riseSet.available === true,
  };
}

function mapEphemeraResult({ raw, request }) {
  const result = createEmptyAstronomyResult({
    engine: EPHEMERA_PROVIDER_NAME,
    version: ASTRONOMY_CONTRACT_VERSION,
    request,
  });

  const rawPositions = isObject(raw.positions)
    ? raw.positions
    : {};

  const rawGeocentricPositions =
    isObject(raw.geocentricPositions)
      ? raw.geocentricPositions
      : {};

  const rawChart = isObject(raw.chart)
    ? raw.chart
    : {};

  const rawPlanetaryData =
    isObject(raw.planetaryData)
      ? raw.planetaryData
      : {};

  const rawEvents = isObject(raw.events)
    ? raw.events
    : {};

  const rawIndices = isObject(raw.derivedIndices)
    ? raw.derivedIndices
    : {};

  const rawPanchang = isObject(raw.panchang)
    ? raw.panchang
    : {};

  const rawAyanamsa = isObject(raw.ayanamsa)
    ? raw.ayanamsa
    : {};

  // Metadata
  result.metadata = {
    ...result.metadata,
    engine: EPHEMERA_PROVIDER_NAME,
    version: ASTRONOMY_CONTRACT_VERSION,
    sourceType: 'calculation',
    calculationEngine: raw.engine ?? EPHEMERA_PROVIDER_NAME,
    engineRole: raw.engineRole ?? 'independent',
  };

  // Status
  result.status = normalizeEngineStatus(raw.status);

  if (result.status === ASTRONOMY_STATUS.NOT_AVAILABLE) {
    result.message =
      raw.message ??
      raw.metadata?.reason ??
      'Ephemera calculation is unavailable.';

    return result;
  }

  if (result.status === ASTRONOMY_STATUS.FAILED) {
    result.errors = Array.isArray(raw.errors) && raw.errors.length
      ? [...raw.errors]
      : [
          raw.metadata?.reason ??
          'Ephemera calculation failed.',
        ];

    return result;
  }

  // Ayanamsa
  result.ayanamsa = {
    system: rawAyanamsa.system ?? 'Lahiri',
    degrees: isFiniteNumber(rawAyanamsa.value)
      ? rawAyanamsa.value
      : null,
  };

  result.accuracy = {
    reference: raw.accuracy?.reference ?? null,
    maximumErrorArcseconds:
      raw.accuracy?.maximumErrorArcseconds ?? null,
    ayanamsaDegrees:
      isFiniteNumber(rawAyanamsa.value)
        ? rawAyanamsa.value
        : null,
  };

  // Requested planetary positions.
  result.positions = {};

  for (const body of request.requestedBodies ?? []) {
    result.positions[body] = normalizePosition(
      rawPositions[body],
      request.positionType
    );
  }

  // Preserve geocentric measurements separately.
  // Never substitute topocentric chart positions here.
  result.geocentricPositions = {};

  for (const body of BODIES) {
    const position = normalizePosition(
      rawGeocentricPositions[body],
      'geocentric'
    );

    if (position) {
      result.geocentricPositions[body] = position;
    }
  }

  // Panchang indices and details.
  const pada = rawPanchang.nakshatra?.pada;

  result.panchangIndices = {
    tithi: rawIndices.tithi ?? null,
    karana: rawIndices.karana ?? null,
    nakshatra: rawIndices.nakshatra ?? null,
       pada:
      Number.isInteger(pada) && pada >= 1 && pada <= 4
        ? pada
        : null,
    yoga: rawIndices.yoga ?? null,
  };

  result.panchang = {
    tithi: rawPanchang.tithi ?? null,
    karana: rawPanchang.karana ?? null,
    nakshatra: rawPanchang.nakshatra ?? null,
    yoga: rawPanchang.yoga ?? null,
  };

  // Birth chart and house data.
  result.chart = {
    houseSystem: rawChart.houseSystem ?? null,
    ascendant: rawChart.ascendant ?? null,
    midheaven: rawChart.midheaven ?? null,
    houseCusps: copyArray(rawChart.houseCusps),
    tropicalHouseCusps:
      copyArray(rawChart.tropicalHouseCusps),
    housePlacements:
      copyObject(rawChart.housePlacements),
  };

  result.ascendant = rawChart.ascendant ?? null;
  result.midheaven = rawChart.midheaven ?? null;
  result.houseCusps = result.chart.houseCusps;
  result.housePlacements = result.chart.housePlacements;

  // Planetary relationships and geocentric-derived data.
  result.planetaryData = {
    speeds: {},
    retrograde: {},

    aspects: copyArray(rawPlanetaryData.aspects),

    angularRelationships:
      copyArray(rawPlanetaryData.angularRelationships),

    sunAngularSeparations:
      copyArray(rawPlanetaryData.sunAngularSeparations),

    combustion:
      copyObject(rawPlanetaryData.combustion),
  };

  for (const constBody of BODIES) {
    const position = rawGeocentricPositions[constBody];

    if (!isObject(position)) {
      continue;
    }

    const speed =
      position.siderealSpeed ??
      position.longitudeSpeed;

    if (isFiniteNumber(speed)) {
      result.planetaryData.speeds[constBody] = speed;
      result.planetaryData.retrograde[constBody] =
        speed < 0;
    }
  }

  // Astronomical events.
  const riseSet = isObject(rawEvents.riseSet)
    ? rawEvents.riseSet
    : {};

  result.events = {
    sunrise: rawEvents.sunrise ?? null,
    sunset: rawEvents.sunset ?? null,
    moonrise: rawEvents.moonrise ?? null,
    moonset: rawEvents.moonset ?? null,
    newMoon: rawEvents.newMoon ?? null,
    fullMoon: rawEvents.fullMoon ?? null,

    boundaries: copyArray(rawEvents.boundaries),

    eventStatus: copyObject(riseSet.eventStatus),
  };

  // Availability must be based on the engine's actual output.
  result.availableData = mapAvailability(
    raw,
    result,
    rawPositions
  );

  result.requestedData = {
    ...copyObject(
      raw.requestedData ??
      request.options?.requestedData
    ),
  };

  result.warnings = copyArray(raw.warnings);
  result.errors = copyArray(raw.errors);

  return result;
}

export function createEphemeraProvider({
  engine,
  config = {},
  enabled,
  priority = PROVIDER_PRIORITY,
} = {}) {
  const ephemeraEngine =
    engine ?? createEphemeraEngine();

  if (
    !ephemeraEngine ||
    typeof ephemeraEngine.calculate !== 'function'
  ) {
    throw new TypeError(
      'A valid Ephemera engine with calculate(input) is required.'
    );
  }

  const isEnabled =
    enabled ??
    config.enabled ??
    true;

  return {
    name: EPHEMERA_PROVIDER_NAME,
    role: 'production',
    enabled: isEnabled,
    priority,

    capabilities: {
      profiles: [
        CALCULATION_PROFILES.PANCHANG,
        CALCULATION_PROFILES.PLANETARY_POSITIONS,
        CALCULATION_PROFILES.BIRTH_CHART,
        CALCULATION_PROFILES.MUHURTA,
      ],

      positionTypes: POSITION_TYPES,
      bodies: BODIES,
      requestedData: SUPPORTED_REQUESTED_DATA,
    },

    async calculate(request) {
      if (!isEnabled) {
        return {
          status: ASTRONOMY_STATUS.NOT_AVAILABLE,
          message: 'Ephemera provider is disabled.',
        };
      }

      const engineInput = mapEngineInput(request);

      const raw = await ephemeraEngine.calculate(
        engineInput
      );

      if (!isObject(raw)) {
        throw new TypeError(
          'Ephemera engine returned an invalid result.'
        );
      }

      const status = normalizeEngineStatus(raw.status);

      if (status === ASTRONOMY_STATUS.NOT_AVAILABLE) {
        return {
          status: ASTRONOMY_STATUS.NOT_AVAILABLE,
          message:
            raw.message ??
            raw.metadata?.reason ??
            'Ephemera engine reported NOT_AVAILABLE.',
        };
      }

      if (status === ASTRONOMY_STATUS.FAILED) {
        throw new Error(
          Array.isArray(raw.errors) && raw.errors.length
            ? raw.errors.join(' ')
            : raw.metadata?.reason ??
              'Ephemera engine calculation failed.'
        );
      }

      return mapEphemeraResult({
        raw,
        request,
      });
    },
  };
}
