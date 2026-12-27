
import {
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
  COORDINATE_SYSTEMS,
  createEmptyAstronomyResult,
  normalizeAstronomyRequest,
} from './astronomyContract.js';

export const ASTRONOMY_ENGINE_PROVIDER_NAME =
  'LegacyPanchangEngineProvider';

const SUPPORTED_BODIES = new Set([
  'sun',
  'moon',
]);

function getErrorMessage(error) {
  return error instanceof Error
    ? error.message
    : String(error);
}

function createFailureResult({
  request,
  status,
  message,
  version = null,
}) {
  const result = createEmptyAstronomyResult({
    engine: ASTRONOMY_ENGINE_PROVIDER_NAME,
    version,
    request,
  });

  result.status = status;
  result.errors.push(message);

  return result;
}

function normalizeLegacyPosition(position, body, request) {
  if (!position || typeof position !== 'object') {
    throw new Error(
      `Legacy engine did not return ${body} position.`
    );
  }

  const longitude =
    position.siderealLongitude ??
    position.longitude;

  if (
    !Number.isFinite(longitude) ||
    longitude < 0 ||
    longitude >= 360
  ) {
    throw new Error(
      `Legacy ${body} sidereal longitude is invalid.`
    );
  }

  if (
    position.coordinateSystem !== undefined &&
    position.coordinateSystem !== COORDINATE_SYSTEMS.SIDEREAL
  ) {
    throw new Error(
      `Legacy ${body} position is not sidereal.`
    );
  }

  if (
    position.reference !== undefined &&
    position.reference !== request.ayanamsa
  ) {
    throw new Error(
      `Legacy ${body} position does not use ${request.ayanamsa}.`
    );
  }

  if (
    position.positionType !== undefined &&
    position.positionType !== request.positionType
  ) {
    throw new Error(
      `Legacy ${body} position type does not match the request.`
    );
  }

  const normalized = {
    longitude,
    siderealLongitude: longitude,
    coordinateSystem: COORDINATE_SYSTEMS.SIDEREAL,
    reference: request.ayanamsa,
    positionType: request.positionType,
  };

  const numericFields = [
    'latitude',
    'distance',
    'longitudeSpeed',
    'latitudeSpeed',
    'distanceSpeed',
  ];

  for (const field of numericFields) {
    if (position[field] === undefined) {
      continue;
    }

    if (!Number.isFinite(position[field])) {
      throw new Error(
        `Legacy ${body} ${field} is invalid.`
      );
    }

    normalized[field] = position[field];
  }

  return normalized;
}

function getAyanamsaDegrees(source) {
  const candidates = [
    source?.accuracy?.ayanamsaDegrees,
    source?.ayanamsa?.value,
    source?.ayanamsa?.degrees,
  ];

  return candidates.find(
    (value) =>
      Number.isFinite(value) &&
      value >= 0 &&
      value < 360
  ) ?? null;
}

function mapLegacyResult(legacyResult, request) {
  if (
    legacyResult?.status !== 'success' ||
    !legacyResult.result ||
    typeof legacyResult.result !== 'object'
  ) {
    throw new Error(
      'Legacy Engine Orchestrator did not return a successful result.'
    );
  }

  const source = legacyResult.result;

  if (
    source.metadata?.sourceType !== 'calculation'
  ) {
    throw new Error(
      'Reference-only results cannot be used for production calculations.'
    );
  }

  if (
    source.metadata?.engine !== legacyResult.engine
  ) {
    throw new Error(
      'Legacy orchestrator engine identity does not match its result.'
    );
  }

  const calculationTimestampUtc =
    source.metadata.calculationTimestampUtc;

  if (
    typeof calculationTimestampUtc !== 'string' ||
    !Number.isFinite(Date.parse(calculationTimestampUtc)) ||
    new Date(calculationTimestampUtc).toISOString() !==
      calculationTimestampUtc
  ) {
    throw new Error(
      'Legacy engine returned an invalid calculation timestamp.'
    );
  }

  const ayanamsaDegrees =
    getAyanamsaDegrees(source);

  if (ayanamsaDegrees === null) {
    throw new Error(
      'Legacy engine did not return a valid Lahiri ayanamsa value.'
    );
  }

  const positions = {};

  for (const body of request.requestedBodies) {
    positions[body] = normalizeLegacyPosition(
      source.positions?.[body],
      body,
      request
    );
  }

  const result = createEmptyAstronomyResult({
    engine: ASTRONOMY_ENGINE_PROVIDER_NAME,
    version: source.metadata.version ?? null,
    request,
  });

  result.status = ASTRONOMY_STATUS.SUCCESS;

  result.metadata.calculationTimestampUtc =
    calculationTimestampUtc;

  // Preserve the actual calculation engine separately.
  result.metadata.calculationEngine =
    legacyResult.engine;

  result.positions = positions;

  result.ayanamsa = {
    system: request.ayanamsa,
    degrees: ayanamsaDegrees,
  };

  // These fields are preserved from the one qualified
  // Legacy Engine result. No cross-engine merging occurs.
  result.panchangIndices = source.panchangIndices;
  result.events = source.events;
  result.accuracy = source.accuracy;

  result.warnings = [
    ...(Array.isArray(source.warnings)
      ? source.warnings
      : []),
  ];

  return result;
}

function getLegacyFailureStatus(legacyResult) {
  if (legacyResult?.status === 'invalid_input') {
    return ASTRONOMY_STATUS.FAILED;
  }

  const attempts = legacyResult?.diagnostics?.attempts;

  if (
    Array.isArray(attempts) &&
    attempts.length > 0
  ) {
    return ASTRONOMY_STATUS.FAILED;
  }

  return ASTRONOMY_STATUS.NOT_AVAILABLE;
}

/**
 * Adapts the existing Legacy Panchang Engine Orchestrator
 * to the Common Astronomy Provider Contract.
 *
 * It does not implement its own failover.
 * It does not select individual legacy engines.
 * It does not merge results from different engines.
 *
 * Legacy engine failover remains inside
 * createEngineOrchestrator().
 */
export function createAstronomyEngineProvider({
  engineOrchestrator,
} = {}) {
  if (
    !engineOrchestrator ||
    typeof engineOrchestrator.calculatePanchang !== 'function'
  ) {
    throw new TypeError(
      'A valid Legacy Engine Orchestrator is required.'
    );
  }

  async function calculate(input) {
    // Common Orchestrator normally supplies a normalized request.
    // Normalize again at this boundary to protect direct callers.
    const request = normalizeAstronomyRequest(input);

    if (
      request.profile !== CALCULATION_PROFILES.PANCHANG
    ) {
      return createFailureResult({
        request,
        status: ASTRONOMY_STATUS.NOT_AVAILABLE,
        message:
          `Legacy Panchang provider does not support ${request.profile}.`,
      });
    }

    const unsupportedBodies =
      request.requestedBodies.filter(
        (body) => !SUPPORTED_BODIES.has(body)
      );

    if (unsupportedBodies.length > 0) {
      return createFailureResult({
        request,
        status: ASTRONOMY_STATUS.NOT_AVAILABLE,
        message:
          `Legacy Panchang provider does not support: ${unsupportedBodies.join(', ')}.`,
      });
    }

    if (request.nodeMode !== null) {
      return createFailureResult({
        request,
        status: ASTRONOMY_STATUS.NOT_AVAILABLE,
        message:
          'Legacy Panchang engines do not declare a verified Rahu/Ketu node mode.',
      });
    }

    // The legacy engine orchestrator does not currently filter
    // its candidates by positionType. A geocentric engine could
    // otherwise be accepted for a topocentric request.
    if (request.positionType !== 'geocentric') {
      return createFailureResult({
        request,
        status: ASTRONOMY_STATUS.NOT_AVAILABLE,
        message:
          'Topocentric calculation is not enabled through the legacy provider until engine-level capability filtering is implemented.',
      });
    }

    let legacyResult;

    try {
      legacyResult =
        await engineOrchestrator.calculatePanchang({
          timestampUtc: request.timestampUtc,
          timezone: request.timezone,
          location: request.location,
          ayanamsa: request.ayanamsa,
          positionType: request.positionType,
          monthSystem:
            request.options.monthSystem ?? 'purnimanta',
        });
    } catch (error) {
      return createFailureResult({
        request,
        status: ASTRONOMY_STATUS.FAILED,
        message:
          `Legacy Engine Orchestrator failed: ${getErrorMessage(error)}`,
      });
    }

    if (legacyResult?.status !== 'success') {
      return createFailureResult({
        request,
        status: getLegacyFailureStatus(legacyResult),
        message:
          legacyResult?.diagnostics?.message ??
          'Legacy Panchang engines did not return a qualified result.',
      });
    }

    try {
      return mapLegacyResult(
        legacyResult,
        request
      );
    } catch (error) {
      return createFailureResult({
        request,
        status: ASTRONOMY_STATUS.FAILED,
        message:
          `Legacy result mapping failed: ${getErrorMessage(error)}`,
      });
    }
  }

  return Object.freeze({
    name: ASTRONOMY_ENGINE_PROVIDER_NAME,
    role: 'production',
    enabled: true,
    priority: 1,

    capabilities: Object.freeze({
      profiles: Object.freeze([
        CALCULATION_PROFILES.PANCHANG,
      ]),
    }),

    calculate,
  });
}
