
import {
  ASTRONOMY_CONTRACT_VERSION,
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
  createEmptyAstronomyResult,
} from '../astronomyContract.js';

import {
  getPanchangEngineOrchestrator,
} from '../../engines/panchangEngineRegistry.js';

export const LEGACY_PANCHANG_PROVIDER_NAME =
  'legacy-panchang-provider';

const SUPPORTED_BODIES = new Set(['sun', 'moon']);

function createProviderError(message, code = 'LEGACY_PANCHANG_PROVIDER_ERROR') {
  const error = new Error(message);
  error.code = code;
  return error;
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function normalizePosition(position, positionType) {
  if (!isObject(position)) {
    return null;
  }

  if (!isFiniteNumber(position.longitude)) {
    return null;
  }

  if (!isFiniteNumber(position.latitude)) {
    return null;
  }

  const longitudeSpeed =
    position.longitudeSpeed ??
    position.longitude_speed ??
    null;

  return {
    ...position,
    longitude: position.longitude,
    latitude: position.latitude,
    distance: isFiniteNumber(position.distance)
      ? position.distance
      : null,
    longitudeSpeed: isFiniteNumber(longitudeSpeed)
      ? longitudeSpeed
      : null,
    coordinateSystem: 'sidereal',
    positionType,
    reference: 'Lahiri',
  };
}

function mapLegacyInput(request) {
  return {
    timestampUtc: request.timestampUtc,
    timezone: request.timezone,
    ayanamsa: request.ayanamsa,
    monthSystem: request.options?.monthSystem ?? 'purnimanta',
    positionType: request.positionType,
    location: request.location,
  };
}

function normalizeEvent(event) {
  if (event === null || event === undefined) {
    return null;
  }

  if (!isObject(event)) {
    return null;
  }

  return { ...event };
}

function mapLegacyResult({
  legacyResult,
  request,
  selectedEngine,
}) {
  const result = createEmptyAstronomyResult({
    engine: LEGACY_PANCHANG_PROVIDER_NAME,
    version: ASTRONOMY_CONTRACT_VERSION,
    request,
  });

  const positions = isObject(legacyResult.positions)
    ? legacyResult.positions
    : {};

  const legacyEvents = isObject(legacyResult.events)
    ? legacyResult.events
    : {};

  const accuracy = isObject(legacyResult.accuracy)
    ? legacyResult.accuracy
    : {};

  const legacyAyanamsa = isObject(legacyResult.ayanamsa)
    ? legacyResult.ayanamsa
    : {};

  const ayanamsaDegrees =
    accuracy.ayanamsaDegrees ??
    legacyAyanamsa.value ??
    null;

  const boundaries = Array.isArray(legacyEvents.boundaries)
    ? legacyEvents.boundaries.map((item) => (
        isObject(item) ? { ...item } : item
      ))
    : [];

  const calculationTimestampUtc = new Date().toISOString();

  result.contractVersion = ASTRONOMY_CONTRACT_VERSION;
  result.status = ASTRONOMY_STATUS.SUCCESS;

  result.metadata = {
    ...(isObject(result.metadata) ? result.metadata : {}),
    engine: LEGACY_PANCHANG_PROVIDER_NAME,
    version: ASTRONOMY_CONTRACT_VERSION,
    sourceType: 'calculation',
    calculationTimestampUtc,
    calculationEngine: selectedEngine,
  };

  result.positions = {
    ...(isObject(result.positions) ? result.positions : {}),
    sun: request.requestedBodies.includes('sun')
      ? normalizePosition(positions.sun, request.positionType)
      : null,
    moon: request.requestedBodies.includes('moon')
      ? normalizePosition(positions.moon, request.positionType)
      : null,
  };

  result.ayanamsa = {
    ...(isObject(result.ayanamsa) ? result.ayanamsa : {}),
    system: 'Lahiri',
    degrees: isFiniteNumber(ayanamsaDegrees)
      ? ayanamsaDegrees
      : null,
  };

  result.panchangIndices = {
    ...(isObject(legacyResult.panchangIndices)
      ? legacyResult.panchangIndices
      : {}),
  };

  result.events = {
    ...(isObject(result.events) ? result.events : {}),
    sunrise: normalizeEvent(legacyEvents.sunrise),
    sunset: normalizeEvent(legacyEvents.sunset),
    moonrise: normalizeEvent(legacyEvents.moonrise),
    moonset: normalizeEvent(legacyEvents.moonset),
    eventStatus: isObject(legacyEvents.eventStatus)
      ? { ...legacyEvents.eventStatus }
      : {},
    boundaries,
  };

  result.boundaries = boundaries;

  result.warnings = Array.isArray(legacyResult.warnings)
    ? [...legacyResult.warnings]
    : [];

  result.errors = [];

  return result;
}

export function createLegacyPanchangProvider({
  orchestrator = getPanchangEngineOrchestrator(),
  enabled = true,
  priority = 10,
} = {}) {
  if (
    !orchestrator ||
    typeof orchestrator.calculatePanchang !== 'function'
  ) {
    throw new TypeError(
      'A valid legacy Panchang orchestrator is required.'
    );
  }

  if (typeof enabled !== 'boolean') {
    throw new TypeError('enabled must be a boolean.');
  }

  if (!Number.isFinite(priority)) {
    throw new TypeError('priority must be a finite number.');
  }

  return Object.freeze({
    name: LEGACY_PANCHANG_PROVIDER_NAME,
    role: 'production',
    enabled,
    priority,

    capabilities: {
      profiles: [CALCULATION_PROFILES.PANCHANG],
    },

    async calculate(request) {
      if (!isObject(request)) {
        throw createProviderError('A valid astronomy request is required.');
      }

      if (request.profile !== CALCULATION_PROFILES.PANCHANG) {
        throw createProviderError(
          `Unsupported profile: ${request.profile}.`,
          'UNSUPPORTED_ASTRONOMY_PROFILE'
        );
      }

      if (request.positionType !== 'geocentric') {
        throw createProviderError(
          'Legacy Panchang provider supports geocentric requests only.',
          'UNSUPPORTED_POSITION_TYPE'
        );
      }

      if (
        !Array.isArray(request.requestedBodies) ||
        request.requestedBodies.length === 0 ||
        request.requestedBodies.some(
          (body) => !SUPPORTED_BODIES.has(body)
        )
      ) {
        throw createProviderError(
          'Legacy Panchang provider supports Sun and Moon positions only.',
          'UNSUPPORTED_REQUESTED_BODIES'
        );
      }

      const legacyResponse = await orchestrator.calculatePanchang(
        mapLegacyInput(request)
      );

      if (!isObject(legacyResponse)) {
        throw createProviderError(
          'Legacy orchestrator returned an invalid response.'
        );
      }

      if (legacyResponse.status === 'unavailable') {
        return {
          status: ASTRONOMY_STATUS.NOT_AVAILABLE,
          message:
            legacyResponse.message ??
            'Legacy Panchang engines are unavailable.',
        };
      }

      if (legacyResponse.status !== 'success') {
        throw createProviderError(
          legacyResponse.message ??
          'Legacy Panchang calculation failed.'
        );
      }

      if (!isObject(legacyResponse.result)) {
        throw createProviderError(
          'Legacy orchestrator reported success without a result.'
        );
      }

      if (
        typeof legacyResponse.engine !== 'string' ||
        legacyResponse.engine.trim() === ''
      ) {
        throw createProviderError(
          'Legacy orchestrator did not identify its selected engine.'
        );
      }

      return mapLegacyResult({
        legacyResult: legacyResponse.result,
        request,
        selectedEngine: legacyResponse.engine,
      });
    },
  });
}
