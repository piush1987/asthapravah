
import { ENGINE_NAMES } from './engineContract.js';

export const CAPABILITY_STATUS = Object.freeze({
  SUPPORTED: 'supported',
  PLANNED: 'planned',
  REFERENCE: 'reference',
  NOT_VERIFIED: 'not_verified',
  NOT_SUPPORTED: 'not_supported',
});

export const ENGINE_ROLE = Object.freeze({
  CALCULATION: 'calculation',
  REFERENCE: 'reference',
});

const registry = {
  [ENGINE_NAMES.SWISS]: {
    name: ENGINE_NAMES.SWISS,
    role: ENGINE_ROLE.CALCULATION,
    productionEligible: true,
    priority: 1,
    positionTypes: ['geocentric', 'topocentric'],
    capabilities: {
      sunPosition: CAPABILITY_STATUS.SUPPORTED,
      moonPosition: CAPABILITY_STATUS.SUPPORTED,
      lahiriAyanamsa: CAPABILITY_STATUS.SUPPORTED,
      tithi: CAPABILITY_STATUS.SUPPORTED,
      karana: CAPABILITY_STATUS.SUPPORTED,
      nakshatra: CAPABILITY_STATUS.SUPPORTED,
      yoga: CAPABILITY_STATUS.SUPPORTED,
      tithiBoundary: CAPABILITY_STATUS.SUPPORTED,
      karanaBoundary: CAPABILITY_STATUS.SUPPORTED,
      nakshatraBoundary: CAPABILITY_STATUS.SUPPORTED,
      yogaBoundary: CAPABILITY_STATUS.SUPPORTED,
      sunrise: CAPABILITY_STATUS.SUPPORTED,
      sunset: CAPABILITY_STATUS.SUPPORTED,
      moonrise: CAPABILITY_STATUS.SUPPORTED,
      moonset: CAPABILITY_STATUS.SUPPORTED,
    },
    notes: [
      'Uses Swiss Ephemeris native calculations.',
      'Requires valid Swiss ephemeris data files.',
      'Panchang indices and boundaries are calculated geocentrically.',
      'Topocentric mode applies to returned Sun and Moon positions.',
      'Native calculations are serialized because of process-wide settings.',
    ],
  },

  [ENGINE_NAMES.EPHEMERA]: {
    name: ENGINE_NAMES.EPHEMERA,
    role: ENGINE_ROLE.CALCULATION,
    productionEligible: true,
    priority: 2,
    positionTypes: ['geocentric'],
    capabilities: {
      sunPosition: CAPABILITY_STATUS.SUPPORTED,
      moonPosition: CAPABILITY_STATUS.SUPPORTED,
      lahiriAyanamsa: CAPABILITY_STATUS.SUPPORTED,
      tithi: CAPABILITY_STATUS.SUPPORTED,
      karana: CAPABILITY_STATUS.SUPPORTED,
      nakshatra: CAPABILITY_STATUS.SUPPORTED,
      yoga: CAPABILITY_STATUS.SUPPORTED,
      tithiBoundary: CAPABILITY_STATUS.SUPPORTED,
      karanaBoundary: CAPABILITY_STATUS.SUPPORTED,
      nakshatraBoundary: CAPABILITY_STATUS.SUPPORTED,
      yogaBoundary: CAPABILITY_STATUS.SUPPORTED,
      sunrise: CAPABILITY_STATUS.SUPPORTED,
      sunset: CAPABILITY_STATUS.SUPPORTED,
      moonrise: CAPABILITY_STATUS.SUPPORTED,
      moonset: CAPABILITY_STATUS.SUPPORTED,
    },
    notes: [
      'Uses Ephemera for apparent geocentric Sun and Moon positions.',
      'Uses Lahiri ayanamsa.',
      'Rise/set events require observer location.',
      'A complete result requires all four boundaries and valid daily events.',
      'Some astronomy calculations may share Ephemera-based dependencies; independence must not be assumed solely from the engine name.',
    ],
  },

  [ENGINE_NAMES.ASTRONOMY]: {
    name: ENGINE_NAMES.ASTRONOMY,
    role: ENGINE_ROLE.CALCULATION,
    productionEligible: true,
    priority: 3,
    positionTypes: ['geocentric'],
    capabilities: {
      sunPosition: CAPABILITY_STATUS.SUPPORTED,
      moonPosition: CAPABILITY_STATUS.SUPPORTED,
      lahiriAyanamsa: CAPABILITY_STATUS.SUPPORTED,
      tithi: CAPABILITY_STATUS.SUPPORTED,
      karana: CAPABILITY_STATUS.SUPPORTED,
      nakshatra: CAPABILITY_STATUS.SUPPORTED,
      yoga: CAPABILITY_STATUS.SUPPORTED,
      tithiBoundary: CAPABILITY_STATUS.SUPPORTED,
      karanaBoundary: CAPABILITY_STATUS.SUPPORTED,
      nakshatraBoundary: CAPABILITY_STATUS.SUPPORTED,
      yogaBoundary: CAPABILITY_STATUS.SUPPORTED,
      sunrise: CAPABILITY_STATUS.SUPPORTED,
      sunset: CAPABILITY_STATUS.SUPPORTED,
      moonrise: CAPABILITY_STATUS.SUPPORTED,
      moonset: CAPABILITY_STATUS.SUPPORTED,
    },
    notes: [
      'Integrates the existing Sun/Moon, Tithi, Nakshatra, Yoga/Karana and rise/set modules.',
      'Uses Lahiri ayanamsa.',
      'The adapter must pass complete-result qualification before production selection.',
    ],
  },

  [ENGINE_NAMES.JPL]: {
    name: ENGINE_NAMES.JPL,
    role: ENGINE_ROLE.REFERENCE,
    productionEligible: false,
    priority: null,
    positionTypes: ['reference'],
    capabilities: {
      sunPosition: CAPABILITY_STATUS.REFERENCE,
      moonPosition: CAPABILITY_STATUS.REFERENCE,
      lahiriAyanamsa: CAPABILITY_STATUS.NOT_VERIFIED,
      tithi: CAPABILITY_STATUS.PLANNED,
      karana: CAPABILITY_STATUS.PLANNED,
      nakshatra: CAPABILITY_STATUS.PLANNED,
      yoga: CAPABILITY_STATUS.PLANNED,
      tithiBoundary: CAPABILITY_STATUS.PLANNED,
      karanaBoundary: CAPABILITY_STATUS.PLANNED,
      nakshatraBoundary: CAPABILITY_STATUS.PLANNED,
      yogaBoundary: CAPABILITY_STATUS.PLANNED,
      sunrise: CAPABILITY_STATUS.NOT_VERIFIED,
      sunset: CAPABILITY_STATUS.NOT_VERIFIED,
      moonrise: CAPABILITY_STATUS.NOT_VERIFIED,
      moonset: CAPABILITY_STATUS.NOT_VERIFIED,
    },
    notes: [
      'Reference-only source for independent astronomical comparison.',
      'Never participates in production fallback.',
      'JPL values must never be merged into a production engine result.',
    ],
  },
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function getEngineCapabilities(engineName) {
  const engine = registry[engineName];
  return engine ? clone(engine) : null;
}

export function getRegisteredEngines() {
  return Object.keys(registry).map((name) => clone(registry[name]));
}

export function hasCapability(engineName, capability) {
  return (
    registry[engineName]?.capabilities?.[capability] ===
    CAPABILITY_STATUS.SUPPORTED
  );
}

export function getCapabilityStatus(engineName, capability) {
  return registry[engineName]?.capabilities?.[capability] ?? null;
}

export function isProductionEngine(engineName) {
  return registry[engineName]?.productionEligible === true;
}
