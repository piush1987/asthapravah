
import {
  createSwissEphemerisEngine,
} from "./swissEphemerisEngine.js";

import {
  createEphemeraEngine,
} from "./ephemeraEngine.js";

import {
  createAstronomyEngineAdapter,
} from "./astronomyEngineAdapter.js";

import {
  createEngineOrchestrator,
  PANCHANG_ENGINE_PRIORITY,
} from "./engineOrchestrator.js";

let orchestratorInstance = null;

/**
 * Creates the three production Panchang engines.
 *
 * Fixed priority:
 * 1. Swiss Ephemeris
 * 2. Ephemera
 * 3. Astronomy Engine
 *
 * JPL Horizons is deliberately excluded.
 */
export function createPanchangEngineRegistry({
  onAttempt = null,
} = {}) {
  const engines = [
    createSwissEphemerisEngine({
      enabled: true,
      ephemerisPath: "data/ephemeris/swiss",
    }),
    createEphemeraEngine(),
    createAstronomyEngineAdapter(),
  ];

  return createEngineOrchestrator({
    engines,
    priority: PANCHANG_ENGINE_PRIORITY,
    onAttempt,
  });
}

/**
 * Reuses one orchestrator instance during the server process.
 */
export function getPanchangEngineOrchestrator(options = {}) {
  if (!orchestratorInstance) {
    orchestratorInstance = createPanchangEngineRegistry(options);
  }

  return orchestratorInstance;
}
