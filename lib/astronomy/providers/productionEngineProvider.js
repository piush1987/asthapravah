
import {
  ASTRONOMY_CONTRACT_VERSION,
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
  createEmptyAstronomyResult,
  normalizeAstronomyRequest,
  validateAstronomyResult,
} from '../astronomyContract.js';

import {
  createSwissEphemerisEngine,
} from '../../engines/swissEphemerisEngine.js';

import {
  createEphemeraEngine,
} from '../../engines/ephemeraEngine.js';

import {
  createAstronomyEngineAdapter,
} from '../../engines/astronomyEngineAdapter.js';

const PROVIDERS = Object.freeze({
  SWISS: 'swiss-ephemeris-provider',
  EPHEMERA: 'ephemera-provider',
  ASTRONOMY: 'astronomy-engine-provider',
});

const PRIORITIES = Object.freeze({
  SWISS: 1,
  EPHEMERA: 2,
  ASTRONOMY: 3,
});

const SUPPORTED_PROFILES = Object.freeze(
  Object.values(CALCULATION_PROFILES)
);

const SUPPORTED_BODIES = Object.freeze([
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

const SUPPORTED_POSITION_TYPES = Object.freeze([
  'geocentric',
  'topocentric',
]);

function isObject(value) {
  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value);
}

function normalizeRequestedData(value) {
  let normalized;

  if (Array.isArray(value)) {
    normalized = Object.fromEntries(
      value
        .filter(
          (key) =>
            typeof key === 'string' &&
            key.trim().length > 0
        )
        .map((key) => [key.trim(), true])
    );
  } else if (isObject(value)) {
    normalized = { ...value };
  } else {
    return {};
  }

  // Bhadra is a legacy alias for both boundaries.
  const { bhadra, ...requestedData } = normalized;

  if (bhadra === true) {
    requestedData.bhadraStart = true;
    requestedData.bhadraEnd = true;
  }

  return requestedData;
}

function getRequestRequestedData(request) {
  const rootRequestedData = normalizeRequestedData(
    request?.requestedData
  );

  const optionRequestedData = normalizeRequestedData(
    request?.options?.requestedData
  );

  return {
    ...rootRequestedData,
    ...optionRequestedData,
  };
}

function normalizeBodies(request) {
  const scopeBodies =
    request.options?.executionScope?.requestedBodies;

  // Execution Scope is the single source of truth
  // for all scoped module requests.
  if (Array.isArray(scopeBodies)) {
    if (scopeBodies.length === 0) {
      throw new TypeError(
        'ProductionEngineProvider: execution scope has no requested bodies.'
      );
    }

    const invalidBodies = scopeBodies.filter(
      (body) =>
        typeof body !== 'string' ||
        !SUPPORTED_BODIES.includes(body)
    );

    if (invalidBodies.length > 0) {
      throw new TypeError(
        'ProductionEngineProvider: execution scope contains unsupported bodies.'
      );
    }

    return [...new Set(scopeBodies)];
  }

  // Backward compatibility for requests without Execution Scope.
  const requested = Array.isArray(request.requestedBodies)
    ? request.requestedBodies
    : [];

  const data = getRequestRequestedData(request);

  const requiresAllNine = [
    'allNinePlanetPositions',
    'allPlanetaryPositions',
    'completeBirthChart',
    'allPlanetaryAttributes',
    'angularRelationships',
    'planetaryAngularRelationships',
    'sunAngularSeparations',
    'planetarySeparations',
    'housePlacements',
    'janamKundali',
    'kundaliMilan',
    'shubhMuhurat',
  ].some((key) => data[key] === true);

  if (requiresAllNine) {
    return [...SUPPORTED_BODIES];
  }

  return requested.length > 0
    ? [...new Set(requested)]
    : ['sun', 'moon'];
}

function toLegacyInput(request) {
  const requestedData = getRequestRequestedData(request);
  const bodies = normalizeBodies(request);

  const executionScope =
    request.options?.executionScope ??
    request.executionScope ??
    null;

  const options = {
    ...(isObject(request.options) ? request.options : {}),
    requestedData,
    executionScope,
  };

  return {
    timestampUtc: request.timestampUtc,
    timezone: request.timezone,
    timeZone: request.timezone,
    location: request.location ?? null,
    ayanamsa: request.ayanamsa ?? 'Lahiri',
    positionType: request.positionType,
    nodeMode: request.nodeMode ?? 'true',

    // Keep the requested body scope explicit.
    bodies,
    requestedBodies: bodies,

    // Preserve request flags at both supported levels.
    requestedData,

    // Forward execution scope for engines using either contract.
    executionScope,
    options,
  };
}

function normalizeEngineStatus(status, result) {
  if (
    status === 'NOT_AVAILABLE' ||
    status === 'not_available' ||
    status === 'unavailable'
  ) {
    return ASTRONOMY_STATUS.NOT_AVAILABLE;
  }

  if (
    status === 'PARTIAL' ||
    status === 'partial'
  ) {
    return ASTRONOMY_STATUS.PARTIAL;
  }

  if (
    status === 'FAILED' ||
    status === 'failed' ||
    status === 'ERROR' ||
    status === 'error'
  ) {
    return ASTRONOMY_STATUS.FAILED;
  }

  if (
    status === 'SUCCESS' ||
    status === 'success'
  ) {
    return ASTRONOMY_STATUS.SUCCESS;
  }

  return result?.errors?.length
    ? ASTRONOMY_STATUS.PARTIAL
    : ASTRONOMY_STATUS.FAILED;
}

function normalizePosition(position, requestedPositionType) {
  if (!isObject(position)) {
    return position ?? null;
  }

  return {
    ...position,
    siderealLongitude:
      position.siderealLongitude ??
      (
        position.coordinateSystem === 'sidereal'
          ? position.longitude
          : null
      ),
    tropicalLongitude:
      position.tropicalLongitude ??
      (
        position.coordinateSystem === 'tropical'
          ? position.longitude
          : null
      ),
    longitudeSpeed:
      position.longitudeSpeed ??
      position.siderealLongitudeSpeed ??
      position.speed ??
      null,
    coordinateSystem:
      position.coordinateSystem ?? 'sidereal',
    positionType:
      position.positionType ?? requestedPositionType,
  };
}

function normalizePositions(positions, request) {
  const source = isObject(positions) ? positions : {};
  const normalized = {};

  const requestedBodies = Array.isArray(request.requestedBodies)
    ? request.requestedBodies
    : [];

  // Normalize only the bodies requested by this module.
  for (const body of requestedBodies) {
    normalized[body] = normalizePosition(
      source[body],
      request.positionType
    );
  }

  // Preserve non-planet positions such as Ascendant and MC.
  // Do not leak unrequested planetary positions into the result.
  for (const [key, value] of Object.entries(source)) {
    if (!SUPPORTED_BODIES.includes(key)) {
      normalized[key] = normalizePosition(
        value,
        request.positionType
      );
    }
  }

  return normalized;
}

function normalizeAyanamsa(ayanamsa, accuracy) {
  const source = isObject(ayanamsa) ? ayanamsa : {};

  const degrees =
    source.degrees ??
    source.value ??
    accuracy?.ayanamsaDegrees ??
    null;

  return {
    ...source,
    system: source.system ?? 'Lahiri',
    degrees,
  };
}



function createCommonResult({
  providerName,
  request,
  engineResult,
}) {
  if (!isObject(engineResult)) {
    return {
      status: ASTRONOMY_STATUS.NOT_AVAILABLE,
      message: `${providerName} returned no result.`,
    };
  }

  const result = createEmptyAstronomyResult({
    engine: providerName,
    version: ASTRONOMY_CONTRACT_VERSION,
    request,
  });

  const status = normalizeEngineStatus(
    engineResult.status,
    engineResult
  );

  if (
    status === ASTRONOMY_STATUS.NOT_AVAILABLE ||
    status === ASTRONOMY_STATUS.FAILED
  ) {
    return {
      status,
      message:
        engineResult.message ??
        engineResult.errors?.[0]?.message ??
        `${providerName} could not calculate this request.`,
    };
  }

  const now = new Date().toISOString();

  // Preserve explicitly supplied values, including null.
  const preferDefined = (...values) =>
    values.find((value) => value !== undefined);

  result.contractVersion = ASTRONOMY_CONTRACT_VERSION;
  result.status = status;
  result.request = request;

  result.metadata = {
    ...(isObject(result.metadata) ? result.metadata : {}),
    engine: providerName,
    version: ASTRONOMY_CONTRACT_VERSION,
    sourceType: 'calculation',
    calculationTimestampUtc: now,
    calculationEngine:
      engineResult.engine ??
      engineResult.metadata?.engine ??
      providerName,
    provider: providerName,
  };

  result.positions = normalizePositions(
    engineResult.positions,
    request
  );

  result.ayanamsa = normalizeAyanamsa(
    engineResult.ayanamsa,
    engineResult.accuracy
  );

  result.panchangIndices = {
    ...(isObject(engineResult.panchangIndices)
      ? engineResult.panchangIndices
      : {}),
  };

  result.planetaryData = {
    ...(isObject(engineResult.planetaryData)
      ? engineResult.planetaryData
      : {}),
  };

  // Special rule data: preserve nested and legacy top-level fields.
  const sourceSpecialRuleData = isObject(engineResult.specialRuleData)
    ? engineResult.specialRuleData
    : {};

  result.specialRuleData = {
    ...(isObject(result.specialRuleData)
      ? result.specialRuleData
      : {}),
    ...sourceSpecialRuleData,

    bhadraStart: preferDefined(
      sourceSpecialRuleData.bhadraStart,
      engineResult.bhadraStart,
      result.specialRuleData?.bhadraStart,
      null
    ),

    bhadraEnd: preferDefined(
      sourceSpecialRuleData.bhadraEnd,
      engineResult.bhadraEnd,
      result.specialRuleData?.bhadraEnd,
      null
    ),

    solarIngress: preferDefined(
      sourceSpecialRuleData.solarIngress,
      engineResult.solarIngress,
      result.specialRuleData?.solarIngress,
      null
    ),

    ingressTime: preferDefined(
      sourceSpecialRuleData.ingressTime,
      engineResult.ingressTime,
      result.specialRuleData?.ingressTime,
      null
    ),
  };

  result.chart = {
    ...(isObject(engineResult.chart)
      ? engineResult.chart
      : {}),
  };

  // Astronomical events: preserve nested and legacy top-level fields.
  const sourceEvents = isObject(engineResult.events)
    ? engineResult.events
    : {};

  const existingEvents = isObject(result.events)
    ? result.events
    : {};

  result.events = {
    ...existingEvents,
    ...sourceEvents,

    sunrise: preferDefined(
      sourceEvents.sunrise,
      engineResult.sunrise,
      existingEvents.sunrise,
      null
    ),

    sunset: preferDefined(
      sourceEvents.sunset,
      engineResult.sunset,
      existingEvents.sunset,
      null
    ),

    moonrise: preferDefined(
      sourceEvents.moonrise,
      engineResult.moonrise,
      existingEvents.moonrise,
      null
    ),

    moonset: preferDefined(
      sourceEvents.moonset,
      engineResult.moonset,
      existingEvents.moonset,
      null
    ),

    newMoon: preferDefined(
      sourceEvents.newMoon,
      engineResult.newMoon,
      existingEvents.newMoon,
      null
    ),

    fullMoon: preferDefined(
      sourceEvents.fullMoon,
      engineResult.fullMoon,
      existingEvents.fullMoon,
      null
    ),

    lunationEvents: Array.isArray(sourceEvents.lunationEvents)
      ? [...sourceEvents.lunationEvents]
      : Array.isArray(engineResult.lunationEvents)
        ? [...engineResult.lunationEvents]
        : Array.isArray(existingEvents.lunationEvents)
          ? [...existingEvents.lunationEvents]
          : [],

    fullMoonEvents: Array.isArray(sourceEvents.fullMoonEvents)
      ? [...sourceEvents.fullMoonEvents]
      : Array.isArray(engineResult.fullMoonEvents)
        ? [...engineResult.fullMoonEvents]
        : Array.isArray(existingEvents.fullMoonEvents)
          ? [...existingEvents.fullMoonEvents]
          : [],

    localDayBoundaries: Array.isArray(sourceEvents.localDayBoundaries)
      ? [...sourceEvents.localDayBoundaries]
      : Array.isArray(engineResult.localDayBoundaries)
        ? [...engineResult.localDayBoundaries]
        : Array.isArray(existingEvents.localDayBoundaries)
          ? [...existingEvents.localDayBoundaries]
          : [],

    boundaries: Array.isArray(sourceEvents.boundaries)
      ? [...sourceEvents.boundaries]
      : Array.isArray(engineResult.boundaries)
        ? [...engineResult.boundaries]
        : Array.isArray(existingEvents.boundaries)
          ? [...existingEvents.boundaries]
          : [],

    eventStatus: isObject(sourceEvents.eventStatus)
      ? { ...sourceEvents.eventStatus }
      : isObject(engineResult.eventStatus)
        ? { ...engineResult.eventStatus }
        : isObject(existingEvents.eventStatus)
          ? { ...existingEvents.eventStatus }
          : {},
  };

  // Preserve the legacy top-level boundaries alias.
  result.boundaries = [...result.events.boundaries];

  result.availableData = {
    ...(isObject(engineResult.availableData)
      ? engineResult.availableData
      : {}),
  };

  result.warnings = Array.isArray(engineResult.warnings)
    ? [...engineResult.warnings]
    : [];

  result.errors = Array.isArray(engineResult.errors)
    ? [...engineResult.errors]
    : [];

  // Preserve source-specific diagnostics without mixing providers.
  result.metadata.sourceMetadata = {
    engine: engineResult.engine ?? providerName,
    accuracy: engineResult.accuracy ?? null,
    capabilities: engineResult.capabilities ?? null,
  };

  const validation = validateAstronomyResult(result);

  if (validation !== true && validation?.valid === false) {
    result.status = ASTRONOMY_STATUS.PARTIAL;

    result.errors.push({
      code: 'COMMON_CONTRACT_VALIDATION_FAILED',
      message:
        'Normalized result failed Common Astronomy contract validation.',
      details: validation.errors ?? [],
    });
  }

  return result;
}



function createProductionProvider({
  name,
  priority,
  engine,
  enabled = true,
}) {
  if (!engine || typeof engine.calculate !== 'function') {
    throw new TypeError(
      `${name} requires an engine exposing calculate(input).`
    );
  }

  return Object.freeze({
    name,
    role: 'production',
    priority,
    enabled,

    capabilities: {
      profiles: [...SUPPORTED_PROFILES],
      positionTypes: [...SUPPORTED_POSITION_TYPES],
      bodies: [...SUPPORTED_BODIES],
    },

    async calculate(rawRequest) {
      const request = normalizeAstronomyRequest(rawRequest);

      if (!request || typeof request !== 'object') {
        throw new TypeError(
          `${name} received an invalid Common Astronomy request.`
        );
      }

      const input = toLegacyInput(request);
      const engineResult = await engine.calculate(input);

      return createCommonResult({
        providerName: name,
        request,
        engineResult,
      });
    },
  });
}

export function createSwissEphemerisProvider({
  engine = createSwissEphemerisEngine({ enabled: true }),
  enabled = true,
} = {}) {
  return createProductionProvider({
    name: PROVIDERS.SWISS,
    priority: PRIORITIES.SWISS,
    engine,
    enabled,
  });
}

export function createEphemeraProvider({
  engine = createEphemeraEngine(),
  enabled = true,
} = {}) {
  return createProductionProvider({
    name: PROVIDERS.EPHEMERA,
    priority: PRIORITIES.EPHEMERA,
    engine,
    enabled,
  });
}

export function createAstronomyEngineProvider({
  engine = createAstronomyEngineAdapter(),
  enabled = true,
} = {}) {
  return createProductionProvider({
    name: PROVIDERS.ASTRONOMY,
    priority: PRIORITIES.ASTRONOMY,
    engine,
    enabled,
  });
}

export function registerProductionAstronomyProviders(
  registry,
  {
    swiss = {},
    ephemera = {},
    astronomy = {},
  } = {}
) {
  if (!registry || typeof registry.register !== 'function') {
    throw new TypeError(
      'A valid Astronomy Provider Registry is required.'
    );
  }

  const registered = [
    registry.register(createSwissEphemerisProvider(swiss)),
    registry.register(createEphemeraProvider(ephemera)),
    registry.register(createAstronomyEngineProvider(astronomy)),
  ];

  return Object.freeze(registered);
}

export const PRODUCTION_ASTRONOMY_PROVIDER_ORDER =
  Object.freeze([
    PROVIDERS.SWISS,
    PROVIDERS.EPHEMERA,
    PROVIDERS.ASTRONOMY,
  ]);
