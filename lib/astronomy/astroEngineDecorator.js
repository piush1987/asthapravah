import {
  createExecutionScope,
} from "./executionScope.js";

import {
  createSharedAstronomyCalculation,
} from "./sharedAstronomyCalculation.js";

/**
 * Applies the module execution scope and forwards calculations
 * through the shared astronomy calculation gateway.
 *
 * Normal calculations use the shared gateway.
 * Atomic operations use the orchestrator's pinned-provider
 * calculation path so that sub-calculations cannot share
 * results across separate operations.
 *
 * Provider selection, qualification and fallback remain
 * inside the existing orchestrator.
 */
export function createAstroEngineDecorator({
  orchestrator,
} = {}) {
  if (
    !orchestrator ||
    typeof orchestrator.calculate !== "function"
  ) {
    throw new Error(
      "AstroEngineDecorator: a valid orchestrator with calculate() is required."
    );
  }

  const sharedCalculation =
    createSharedAstronomyCalculation({
      orchestrator,
    });

  /**
   * Creates a request containing the execution scope
   * generated for its own module and requested data.
   */
  function createScopedRequest(request) {
    if (
      !request ||
      typeof request !== "object" ||
      Array.isArray(request)
    ) {
      throw new TypeError(
        "AstroEngineDecorator: request must be an object."
      );
    }

    const scope = createExecutionScope(request);

    const originalOptions = request.options ?? {};

    const executionScope = Object.freeze({
      id: scope.id,
      module: scope.module,

      requiredBodies: [
        ...scope.requiredBodies,
      ],

      requestedBodies: [
        ...scope.requestedBodies,
      ],

      requestedData: Object.freeze({
        ...scope.requestedData,
      }),

      requestedRules: Object.freeze({
        ...scope.requestedRules,
      }),

      positionType: scope.positionType,
      requiresAllNine: scope.requiresAllNine,
      isLightweight: scope.isLightweight,
    });

    return {
      ...request,

      requestedBodies: [
        ...scope.requestedBodies,
      ],

      positionType: scope.positionType,

      options: {
        ...originalOptions,

        module: scope.module,

        requestedData: {
          ...scope.requestedData,
        },

        requestedRules: {
          ...scope.requestedRules,
        },

        executionScope,
      },
    };
  }

  /**
   * Normal calculation:
   * preserves the existing shared gateway behavior.
   */
  async function calculate(request) {
    const scopedRequest =
      createScopedRequest(request);

    return sharedCalculation.calculate(
      scopedRequest
    );
  }

  /**
   * Atomic operation:
   * the orchestrator selects one provider for the complete
   * operation and pins every sub-calculation to that provider.
   *
   * Each sub-request receives its own execution scope.
   * The pinned calculate function is called directly rather
   * than through sharedCalculation, avoiding cross-operation
   * in-flight result sharing.
   */
  async function calculateOperation({
    request,
    execute,
  } = {}) {
    if (
      typeof orchestrator.calculateOperation !==
      "function"
    ) {
      throw new Error(
        "AstroEngineDecorator: orchestrator.calculateOperation() is required for atomic operations."
      );
    }

    if (
      !request ||
      typeof request !== "object" ||
      Array.isArray(request)
    ) {
      throw new TypeError(
        "AstroEngineDecorator: operation request must be an object."
      );
    }

    if (typeof execute !== "function") {
      throw new TypeError(
        "AstroEngineDecorator: operation execute must be a function."
      );
    }

    const scopedInitialRequest =
      createScopedRequest(request);

    return orchestrator.calculateOperation({
      request: scopedInitialRequest,

      execute: async ({
        engine,
        calculate: pinnedCalculate,
      }) => {
        if (typeof pinnedCalculate !== "function") {
          throw new TypeError(
            "AstroEngineDecorator: orchestrator did not provide a valid pinned calculate() function."
          );
        }

        return execute({
          engine,

          calculate: async (subRequest) => {
            const scopedSubRequest =
              createScopedRequest(subRequest);

            return pinnedCalculate(
              scopedSubRequest
            );
          },
        });
      },
    });
  }

  return Object.freeze({
    calculate,
    calculateOperation,

    getInFlightCount() {
      return sharedCalculation.getInFlightCount();
    },
  });
}