
import {
  normalizeAstronomyRequest,
} from "./astronomyContract.js";

function stableSerialize(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }

  const keys = Object.keys(value).sort();

  return `{${keys
    .map(
      (key) =>
        `${JSON.stringify(key)}:${stableSerialize(value[key])}`
    )
    .join(",")}}`;
}

function cloneResult(result) {
  if (result === undefined) {
    return undefined;
  }

  if (typeof structuredClone === "function") {
    return structuredClone(result);
  }

  return JSON.parse(JSON.stringify(result));
}

/**
 * Shared Astronomy Calculation Gateway.
 *
 * Responsibilities:
 * - Normalize requests before identifying duplicates.
 * - Forward the exact normalized request to the orchestrator.
 * - Share in-flight calculations for identical normalized requests.
 * - Keep incompatible calculation requests independent.
 * - Never combine results from different providers.
 * - Never retain completed results as a cache.
 *
 * Provider selection, qualification and fallback remain
 * inside the existing Astronomy Orchestrator.
 */
export function createSharedAstronomyCalculation({
  orchestrator,
} = {}) {
  if (
    !orchestrator ||
    typeof orchestrator.calculate !== "function"
  ) {
    throw new TypeError(
      "SharedAstronomyCalculation requires an orchestrator with calculate()."
    );
  }

  const inFlightCalculations = new Map();

  function normalizeRequest(request) {
    return normalizeAstronomyRequest(request);
  }

  function createRequestKey(normalizedRequest) {
    return stableSerialize(normalizedRequest);
  }

  async function calculate(request) {
    if (
      !request ||
      typeof request !== "object" ||
      Array.isArray(request)
    ) {
      throw new TypeError(
        "Shared Astronomy Calculation requires a request object."
      );
    }

    // Normalize exactly once.
    // The same normalized request is used for both
    // deduplication and provider orchestration.
    const normalizedRequest =
      normalizeRequest(request);

    const requestKey =
      createRequestKey(normalizedRequest);

    let calculationPromise =
      inFlightCalculations.get(requestKey);

    if (!calculationPromise) {
      calculationPromise = Promise.resolve().then(
        () => orchestrator.calculate(normalizedRequest)
      );

      inFlightCalculations.set(
        requestKey,
        calculationPromise
      );
    }

    try {
      const result = await calculationPromise;

      // Each consumer receives an independent result object.
      return cloneResult(result);
    } finally {
      if (
        inFlightCalculations.get(requestKey) ===
        calculationPromise
      ) {
        inFlightCalculations.delete(requestKey);
      }
    }
  }

  return Object.freeze({
    calculate,

    getInFlightCount() {
      return inFlightCalculations.size;
    },
  });
}
