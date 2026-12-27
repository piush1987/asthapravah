
import {
  ENGINE_NAMES,
  RESULT_STATUS,
  normalizeEngineInput,
} from './engineContract.js';

import {
  qualifyEngineResult,
} from './engineQualification.js';

import {
  isProductionEngine,
} from './engineCapabilities.js';

export const PANCHANG_ENGINE_PRIORITY = Object.freeze([
  ENGINE_NAMES.SWISS,
  ENGINE_NAMES.EPHEMERA,
  ENGINE_NAMES.ASTRONOMY,
]);

const REFERENCE_ENGINE = ENGINE_NAMES.JPL;

function safeCallback(callback, value) {
  if (typeof callback !== 'function') return;

  try {
    callback(value);
  } catch {
    // Diagnostic callbacks must never interrupt Panchang calculation.
  }
}

function makeAttempt({
  engine,
  status,
  qualified,
  reasons = [],
  error = null,
}) {
  return {
    engine,
    status,
    qualified,
    reasons: [...reasons],
    error,
    attemptedAtUtc: new Date().toISOString(),
  };
}

function createUnavailableResult(attempts) {
  return {
    status: 'unavailable',
    engine: null,
    isFallback: false,
    result: null,
    diagnostics: {
      attempts,
      message: 'पंचांग की पूर्ण और सत्यापित गणना अभी उपलब्ध नहीं है। कृपया बाद में प्रयास करें।',
    },
  };
}

function validateEngineList(engines) {
  if (!Array.isArray(engines)) {
    throw new TypeError('engines must be an array.');
  }

  const seen = new Set();

  for (const engine of engines) {
    if (!engine || typeof engine !== 'object') {
      throw new TypeError('Each engine must be an object.');
    }

    if (typeof engine.name !== 'string' || !engine.name.trim()) {
      throw new TypeError('Every engine must have a valid name.');
    }

    if (seen.has(engine.name)) {
      throw new Error(`Duplicate engine registration: ${engine.name}`);
    }

    seen.add(engine.name);

    if (typeof engine.calculate !== 'function') {
      throw new TypeError(`${engine.name} must provide calculate(input).`);
    }
  }
}

function orderProductionEngines(engines, priority) {
  const priorityIndex = new Map(
    priority.map((name, index) => [name, index])
  );

  return engines
    .filter((engine) =>
      engine.enabled !== false &&
      isProductionEngine(engine.name) &&
      priorityIndex.has(engine.name)
    )
    .sort(
      (a, b) =>
        priorityIndex.get(a.name) - priorityIndex.get(b.name)
    );
}

function freezeAttemptSnapshot(attempt) {
  return Object.freeze({
    ...attempt,
    reasons: Object.freeze([...attempt.reasons]),
  });
}

export function createEngineOrchestrator({
  engines = [],
  priority = PANCHANG_ENGINE_PRIORITY,
  onAttempt = null,
} = {}) {
  validateEngineList(engines);

  if (!Array.isArray(priority) || priority.length === 0) {
    throw new TypeError('A non-empty production priority array is required.');
  }

  if (new Set(priority).size !== priority.length) {
    throw new Error('Production priority contains duplicate engine names.');
  }

  const allowedProductionNames = new Set(PANCHANG_ENGINE_PRIORITY);

  for (const name of priority) {
    if (!allowedProductionNames.has(name)) {
      throw new Error(`${name} is not an allowed production Panchang engine.`);
    }
  }

  const configuredEngines = [...engines];

  async function calculatePanchang(input) {
    let normalizedInput;

    try {
      normalizedInput = normalizeEngineInput(input);
    } catch (error) {
      return {
        status: 'invalid_input',
        engine: null,
        isFallback: false,
        result: null,
        diagnostics: {
          attempts: [],
          message: error instanceof Error ? error.message : String(error),
        },
      };
    }

    const candidates = orderProductionEngines(
      configuredEngines,
      priority
    );

    const attempts = [];

    if (candidates.length === 0) {
      return createUnavailableResult(attempts);
    }

    for (const engine of candidates) {
      let result;

      try {
        result = await engine.calculate(normalizedInput);
      } catch (error) {
        const attempt = makeAttempt({
          engine: engine.name,
          status: 'exception',
          qualified: false,
          error: error instanceof Error ? error.message : String(error),
        });

        attempts.push(attempt);
        safeCallback(onAttempt, freezeAttemptSnapshot(attempt));
        continue;
      }

      const qualification = qualifyEngineResult(result, {
        expectedEngine: engine.name,
        requestedInput: normalizedInput,
      });

      if (!qualification.qualified) {
        const attempt = makeAttempt({
          engine: engine.name,
          status: result?.status ?? 'invalid_result',
          qualified: false,
          reasons: qualification.reasons,
        });

        attempts.push(attempt);
        safeCallback(onAttempt, freezeAttemptSnapshot(attempt));
        continue;
      }

      const attempt = makeAttempt({
        engine: engine.name,
        status: RESULT_STATUS.SUCCESS,
        qualified: true,
      });

      attempts.push(attempt);
      safeCallback(onAttempt, freezeAttemptSnapshot(attempt));

      return {
        status: 'success',
        engine: engine.name,
        isFallback: attempts.length > 1,
        result,
        diagnostics: {
          attempts,
          selectedEngine: engine.name,
          priority: [...priority],
        },
      };
    }

    return createUnavailableResult(attempts);
  }

  return Object.freeze({
    calculatePanchang,
    getPriority: () => [...priority],
    getConfiguredEngineNames: () =>
      configuredEngines.map((engine) => engine.name),
  });
}

/**
 * JPL is deliberately separated from production orchestration.
 * This function returns a reference calculation only.
 * It never selects JPL as a production engine and never merges
 * reference values into a production result.
 */
export async function calculateReferenceComparison(
  referenceEngine,
  input
) {
  if (
    !referenceEngine ||
    referenceEngine.name !== REFERENCE_ENGINE ||
    typeof referenceEngine.calculate !== 'function'
  ) {
    throw new TypeError(
      'A JPLHorizons reference engine with calculate(input) is required.'
    );
  }

  const normalizedInput = normalizeEngineInput(input);
  const result = await referenceEngine.calculate(normalizedInput);

  if (result?.metadata?.engine !== REFERENCE_ENGINE) {
    throw new Error('The reference engine returned an unexpected engine identity.');
  }

  if (result?.metadata?.sourceType !== 'reference') {
    throw new Error('JPL reference result must have sourceType "reference".');
  }

  return {
    status: 'reference',
    engine: REFERENCE_ENGINE,
    result,
    productionEligible: false,
  };
}
