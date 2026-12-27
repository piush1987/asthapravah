import {
  ASTRONOMY_STATUS,
  normalizeAstronomyRequest,
} from './astronomyContract.js';

import {
  PROVIDER_ROLES,
} from './astronomyProviderRegistry.js';

import {
  qualifyAstronomyResult,
} from './astronomyQualification.js';

function createAttempt({
  engine,
  status,
  errors = [],
}) {
  return Object.freeze({
    engine,
    status,
    errors: [...errors],
  });
}

function createFailure({
  status,
  attempts = [],
  errors = [],
}) {
  return {
    status,
    result: null,
    selectedEngine: null,
    attempts,
    errors: [...errors],
  };
}

function getErrorMessage(error) {
  return error instanceof Error
    ? error.message
    : String(error);
}

function isProviderCandidate(provider) {
  return (
    provider &&
    provider.enabled === true &&
    provider.role === PROVIDER_ROLES.PRODUCTION &&
    typeof provider.name === 'string' &&
    provider.name.trim().length > 0 &&
    typeof provider.calculate === 'function'
  );
}

function isResultObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function createOperationError(message, status) {
  const error = new Error(message);
  error.astronomyStatus = status;
  return error;
}

export function createAstronomyOrchestrator({
  registry,
} = {}) {
  if (
    !registry ||
    typeof registry.getCandidates !== 'function'
  ) {
    throw new TypeError(
      'A valid astronomy provider registry is required.'
    );
  }

  function normalizeRequest(request) {
    return normalizeAstronomyRequest(request);
  }

  function getProductionCandidates(normalizedRequest) {
    const candidates = registry.getCandidates({
      profile: normalizedRequest.profile,
      request: normalizedRequest,
      includeReference: false,
    });

    if (!Array.isArray(candidates)) {
      throw new TypeError(
        'Provider registry returned an invalid candidate list.'
      );
    }

    return candidates.filter(isProviderCandidate);
  }

  function getProviderCandidatesForRequest(
    provider,
    normalizedRequest
  ) {
    const candidates =
      getProductionCandidates(normalizedRequest);

    const matchingProvider = candidates.find(
      (candidate) => candidate.name === provider.name
    );

    if (!matchingProvider) {
      throw createOperationError(
        `Provider ${provider.name} does not support every requested capability for this operation.`,
        ASTRONOMY_STATUS.NOT_AVAILABLE
      );
    }

    return matchingProvider;
  }

  async function calculateWithProvider(
    provider,
    normalizedRequest
  ) {
    const eligibleProvider =
      getProviderCandidatesForRequest(
        provider,
        normalizedRequest
      );

    let engineResult;

    try {
      engineResult = await eligibleProvider.calculate(
        normalizedRequest
      );
    } catch (error) {
      throw createOperationError(
        `Provider ${provider.name} calculation failed: ${getErrorMessage(error)}`,
        ASTRONOMY_STATUS.FAILED
      );
    }

    if (!isResultObject(engineResult)) {
      throw createOperationError(
        `Provider ${provider.name} returned an invalid result object.`,
        ASTRONOMY_STATUS.FAILED
      );
    }

    if (
      engineResult.status === ASTRONOMY_STATUS.NOT_AVAILABLE
    ) {
      throw createOperationError(
        typeof engineResult.message === 'string' &&
        engineResult.message.trim()
          ? engineResult.message
          : `Provider ${provider.name} reported that the calculation is unavailable.`,
        ASTRONOMY_STATUS.NOT_AVAILABLE
      );
    }

    let qualification;

    try {
      qualification = qualifyAstronomyResult(
        engineResult,
        {
          expectedEngine: provider.name,
          expectedRequest: normalizedRequest,
        }
      );
   if (!qualification?.qualified) {
  console.error('[PROVIDER QUALIFICATION FAILED]', {
    provider: provider.name,
    errors: qualification?.errors ?? [],
  });
}
    } catch (error) {
      throw createOperationError(
        `Provider ${provider.name} result qualification failed: ${getErrorMessage(error)}`,
        ASTRONOMY_STATUS.FAILED
      );
    }

    if (
      !qualification ||
      qualification.qualified !== true ||
      !qualification.result
    ) {
      const errors = Array.isArray(qualification?.errors)
        ? qualification.errors
        : ['Provider result did not pass qualification.'];

      throw createOperationError(
        errors.join('; '),
        ASTRONOMY_STATUS.FAILED
      );
    }

    return qualification.result;
  }

  async function calculate(request) {
    let normalizedRequest;

    try {
      normalizedRequest = normalizeRequest(request);
    } catch (error) {
      return createFailure({
        status: ASTRONOMY_STATUS.FAILED,
        errors: [
          `Invalid astronomy request: ${getErrorMessage(error)}`,
        ],
      });
    }

    let productionCandidates;

    try {
      productionCandidates =
        getProductionCandidates(normalizedRequest);
    } catch (error) {
      return createFailure({
        status: ASTRONOMY_STATUS.FAILED,
        errors: [
          `Unable to select astronomy providers: ${getErrorMessage(error)}`,
        ],
      });
    }

    if (productionCandidates.length === 0) {
      return createFailure({
        status: ASTRONOMY_STATUS.NOT_AVAILABLE,
        errors: [
          `No enabled production provider supports profile ${normalizedRequest.profile} and all requested capabilities.`,
        ],
      });
    }

    const attempts = [];

    for (const provider of productionCandidates) {
      try {
        const result = await calculateWithProvider(
          provider,
          normalizedRequest
        );

        attempts.push(
          createAttempt({
            engine: provider.name,
            status: ASTRONOMY_STATUS.SUCCESS,
          })
        );

        return {
          status: ASTRONOMY_STATUS.SUCCESS,
          result,
          selectedEngine: provider.name,
          attempts,
          errors: [],
        };
      } catch (error) {
        attempts.push(
          createAttempt({
            engine: provider.name,
            status:
              error.astronomyStatus ||
              ASTRONOMY_STATUS.FAILED,
            errors: [getErrorMessage(error)],
          })
        );
      }
    }

    const allUnavailable =
      attempts.length > 0 &&
      attempts.every(
        (attempt) =>
          attempt.status === ASTRONOMY_STATUS.NOT_AVAILABLE
      );

    return createFailure({
      status: allUnavailable
        ? ASTRONOMY_STATUS.NOT_AVAILABLE
        : ASTRONOMY_STATUS.FAILED,
      attempts,
      errors: [
        allUnavailable
          ? 'All eligible production providers reported that the requested calculation is unavailable.'
          : 'All eligible production providers failed to return a fully qualified result.',
      ],
    });
  }

  /**
   * Executes a complete multi-request operation using one provider.
   *
   * If any request or the operation itself fails, the entire operation
   * is discarded and restarted with the next eligible production provider.
   *
   * The operation callback receives:
   * {
   *   engine: string,
   *   calculate: async (request) => qualified provider result
   * }
   */
  async function calculateOperation({
    request,
    execute,
  } = {}) {
    if (typeof execute !== 'function') {
      return createFailure({
        status: ASTRONOMY_STATUS.FAILED,
        errors: [
          'A valid operation execute callback is required.',
        ],
      });
    }

    let initialRequest;

    try {
      initialRequest = normalizeRequest(request);
    } catch (error) {
      return createFailure({
        status: ASTRONOMY_STATUS.FAILED,
        errors: [
          `Invalid astronomy operation request: ${getErrorMessage(error)}`,
        ],
      });
    }

    let productionCandidates;

    try {
      productionCandidates =
        getProductionCandidates(initialRequest);
    } catch (error) {
      return createFailure({
        status: ASTRONOMY_STATUS.FAILED,
        errors: [
          `Unable to select astronomy operation providers: ${getErrorMessage(error)}`,
        ],
      });
    }

    if (productionCandidates.length === 0) {
      return createFailure({
        status: ASTRONOMY_STATUS.NOT_AVAILABLE,
        errors: [
          `No enabled production provider supports profile ${initialRequest.profile} and all initial operation capabilities.`,
        ],
      });
    }

    const attempts = [];

    for (const provider of productionCandidates) {
      try {
        // This function is pinned to the current provider.
        // It never selects or falls back to another provider.
        const calculate = async (subRequest) => {
          let normalizedSubRequest;

          try {
            normalizedSubRequest =
              normalizeRequest(subRequest);
          } catch (error) {
            throw createOperationError(
              `Invalid sub-request in ${provider.name} operation: ${getErrorMessage(error)}`,
              ASTRONOMY_STATUS.FAILED
            );
          }

          return calculateWithProvider(
            provider,
            normalizedSubRequest
          );
        };

        // Every sub-calculation in this callback must use
        // the pinned calculate function above.
        const operationResult = await execute({
          engine: provider.name,
          calculate,
        });

        if (
          operationResult === null ||
          operationResult === undefined
        ) {
          throw createOperationError(
            `Provider ${provider.name} operation returned an empty result.`,
            ASTRONOMY_STATUS.FAILED
          );
        }

        attempts.push(
          createAttempt({
            engine: provider.name,
            status: ASTRONOMY_STATUS.SUCCESS,
          })
        );

        return {
          status: ASTRONOMY_STATUS.SUCCESS,
          result: operationResult,
          selectedEngine: provider.name,
          attempts,
          errors: [],
        };
      } catch (error) {
        // Discard the entire operation result.
        // No partial result from this provider is returned.
        attempts.push(
          createAttempt({
            engine: provider.name,
            status:
              error.astronomyStatus ||
              ASTRONOMY_STATUS.FAILED,
            errors: [
              `Complete operation failed: ${getErrorMessage(error)}`,
            ],
          })
        );
      }
    }

    const allUnavailable =
      attempts.length > 0 &&
      attempts.every(
        (attempt) =>
          attempt.status === ASTRONOMY_STATUS.NOT_AVAILABLE
      );

    return createFailure({
      status: allUnavailable
        ? ASTRONOMY_STATUS.NOT_AVAILABLE
        : ASTRONOMY_STATUS.FAILED,
      attempts,
      errors: [
        allUnavailable
          ? 'All eligible production providers reported that the complete operation is unavailable.'
          : 'All eligible production providers failed to complete the entire operation.',
      ],
    });
  }

  return Object.freeze({
    calculate,
    calculateOperation,
  });
}