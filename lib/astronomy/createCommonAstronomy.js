
import {
  createAstronomyProviderRegistry,
} from "./astronomyProviderRegistry.js";

import {
  createAstronomyOrchestrator,
} from "./astronomyOrchestrator.js";

import {
  createAstronomyService,
} from "./astronomyService.js";

import {
  createSwissEphemerisProvider,
} from "./providers/swissEphemerisProvider.js";

import {
  createEphemeraProvider,
} from "./providers/ephemeraProvider.js";

import {
  createAstronomyEngineProvider,
} from "./providers/astronomyEngineProvider.js";

import {
  createAstroEngineDecorator,
} from "./astroEngineDecorator.js";

import {
  createUnifiedPanchangEventService,
} from "./UnifiedPanchangEventService.js";

import {
  getAstronomyModuleRequirements,
} from "./astronomyModuleRequirements.js";

let commonAstronomyInstance = null;

const CANONICAL_PANCHANG_MODULE = "dailyPanchang";

const SHARED_EVENT_MODULES = Object.freeze([
  "hinduCalendar",
  "vratFestivals",
]);

/**
 * Produces a deterministic representation of JSON-compatible
 * request options so equivalent astronomy requests share a cache.
 */
function stableSerialize(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }

  const keys = Object.keys(value)
    .filter((key) => value[key] !== undefined)
    .sort();

  return `{${keys
    .map(
      (key) =>
        `${JSON.stringify(key)}:${stableSerialize(value[key])}`
    )
    .join(",")}}`;
}

/**
 * Converts requirement arrays or flag objects into
 * a normalized enabled-flag object.
 */
function normalizeRequirementFlags(value, label) {
  if (value === undefined || value === null) {
    return {};
  }

  const flags = {};

  if (Array.isArray(value)) {
    for (const key of value) {
      if (
        typeof key !== "string" ||
        !key.trim()
      ) {
        throw new TypeError(
          `Common Astronomy: invalid ${label} requirement.`
        );
      }

      flags[key.trim()] = true;
    }

    return flags;
  }

  if (
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    throw new TypeError(
      `Common Astronomy: ${label} must be an array or object.`
    );
  }

  for (const [key, enabled] of Object.entries(value)) {
    if (typeof enabled !== "boolean") {
      throw new TypeError(
        `Common Astronomy: ${label}.${key} must be boolean.`
      );
    }

    if (enabled) {
      flags[key] = true;
    }
  }

  return flags;
}

/**
 * Merges astronomy data or rule requirements.
 */
function mergeRequirementFlags(...sources) {
  const merged = {};

  for (const source of sources) {
    Object.assign(
      merged,
      normalizeRequirementFlags(
        source,
        "requested requirements"
      )
    );
  }

  return merged;
}

/**
 * Merges required planetary bodies without duplicates.
 */
function mergeRequiredBodies(...sources) {
  const merged = [];

  for (const source of sources) {
    if (source === undefined || source === null) {
      continue;
    }

    if (!Array.isArray(source)) {
      throw new TypeError(
        "Common Astronomy: requestedBodies must be an array."
      );
    }

    for (const body of source) {
      if (
        typeof body !== "string" ||
        !body.trim()
      ) {
        throw new TypeError(
          "Common Astronomy: invalid requested planetary body."
        );
      }

      const normalized = body.trim().toLowerCase();

      if (!merged.includes(normalized)) {
        merged.push(normalized);
      }
    }
  }

  return merged;
}

/**
 * Identifies the event module requesting a canonical
 * Panchang calculation.
 */
function normalizeEventModuleName(options) {
  const moduleName =
    options.moduleName ?? options.module;

  if (typeof moduleName !== "string") {
    return null;
  }

  const normalized = moduleName.trim();

  const aliases = {
    calendar: "hinduCalendar",
    vrat: "vratFestivals",
    festivals: "vratFestivals",
  };

  return aliases[normalized.toLowerCase()] ?? normalized;
}

/**
 * Builds one canonical Panchang request for Calendar
 * and Vrat/Festivals.
 *
 * Both modules contribute their requirements to the same
 * request. Their event datasets and event-service caches
 * remain independent.
 */
function createCanonicalPanchangOptions(options = {}) {
  const requestingModule =
    normalizeEventModuleName(options);

  if (!SHARED_EVENT_MODULES.includes(requestingModule)) {
    return options;
  }

  const moduleRequirements =
    SHARED_EVENT_MODULES.map((moduleName) => {
      const requirements =
        getAstronomyModuleRequirements(moduleName);

      if (
        !requirements ||
        typeof requirements !== "object"
      ) {
        throw new Error(
          `Common Astronomy: requirements unavailable for "${moduleName}".`
        );
      }

      return requirements;
    });

  const requiredData = moduleRequirements.map(
    (requirements) =>
      requirements.astronomy?.requiredData ?? []
  );

  const requiredRules = moduleRequirements.map(
    (requirements) =>
      requirements.rules?.requiredData ?? []
  );

  const requiredBodies = moduleRequirements.map(
    (requirements) =>
      requirements.astronomy?.requiredBodies ?? []
  );

  const requestedData = mergeRequirementFlags(
    ...requiredData,
    options.requestedData
  );

  const requestedRules = mergeRequirementFlags(
    ...requiredRules,
    options.requestedRules
  );

  const requestedBodies = mergeRequiredBodies(
    ...requiredBodies,
    options.requestedBodies
  );

  return {
    ...options,

    // Calendar and Vrat/Festivals use Panchang as
    // their common astronomical calculation identity.
    module: CANONICAL_PANCHANG_MODULE,
    moduleName: CANONICAL_PANCHANG_MODULE,

    // Both modules always receive the complete union.
    requestedData,
    requestedRules,
    requestedBodies,
  };
}

export function createCommonAstronomy({
  onAttempt,
  eventServiceOptions = null,
} = {}) {
  const registry = createAstronomyProviderRegistry();

  // Production provider priority must not change.
  registry.register(createSwissEphemerisProvider());
  registry.register(createEphemeraProvider());
  registry.register(createAstronomyEngineProvider());

  // Keep the existing fail-safe orchestrator untouched.
  const orchestrator = createAstronomyOrchestrator({
    registry,
    onAttempt,
  });

  // All astronomy calculations must pass through this decorator.
  const scopedOrchestrator = createAstroEngineDecorator({
    orchestrator,
  });

  const service = createAstronomyService({
    orchestrator: scopedOrchestrator,
  });

  // Equivalent canonical requests share one calculation.
  const sharedPanchangResults = new Map();

  async function calculateSharedPanchang(
    date,
    calculationLocation,
    options = {}
  ) {
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      throw new TypeError(
        "Shared Panchang date must use YYYY-MM-DD format."
      );
    }

    if (
      !calculationLocation ||
      typeof calculationLocation !== "object"
    ) {
      throw new TypeError(
        "Shared Panchang calculation location is required."
      );
    }

    if (
      !options ||
      typeof options !== "object" ||
      Array.isArray(options)
    ) {
      throw new TypeError(
        "Shared Panchang options must be an object."
      );
    }

    const latitude = Number(
      calculationLocation.latitude ??
      calculationLocation.lat
    );

    const longitude = Number(
      calculationLocation.longitude ??
      calculationLocation.lon
    );

    const elevation = Number(
      calculationLocation.elevation ?? 0
    );

    const timezone =
      options.timezone ??
      calculationLocation.timezone ??
      "Asia/Kolkata";

    const calculationMonthSystem =
      options.monthSystem === "amanta"
        ? "amanta"
        : "purnimanta";

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      !Number.isFinite(elevation)
    ) {
      throw new RangeError(
        "Invalid location for shared Panchang calculation."
      );
    }

    // First build the complete canonical request.
    const canonicalOptions =
      createCanonicalPanchangOptions(options);

    const normalizedOptions = {
      ...canonicalOptions,
      timezone,
      monthSystem: calculationMonthSystem,
    };

    // Calendar and Vrat/Festivals now produce the same
    // request key for the same date and location.
    const requestKey =
      stableSerialize(normalizedOptions);

    const cacheKey = [
      date,
      latitude,
      longitude,
      elevation,
      timezone,
      calculationMonthSystem,
      requestKey,
    ].join("|");

    const existing =
      sharedPanchangResults.get(cacheKey);

    if (existing) {
      return existing;
    }

    const calculationPromise = (async () => {
      try {
        // Lazy import avoids circular module initialization.
        const { getPanchang } =
          await import("../panchang.js");

        // The same canonical request is used for calculation.
        const result = await getPanchang(
          date,
          {
            ...calculationLocation,
            latitude,
            longitude,
            elevation,
            timezone,
          },
          normalizedOptions
        );

        if (
          !result ||
          typeof result !== "object" ||
          result.date !== date ||
          !result.calculation?.selectedEngine
        ) {
          throw new Error(
            `Shared Panchang calculation returned an invalid result for ${date}.`
          );
        }

        return result;
      } catch (error) {
        // Never retain failed or incomplete calculations.
        sharedPanchangResults.delete(cacheKey);
        throw error;
      }
    })();

    // Store the promise immediately so concurrent callers
    // with the same canonical request share one calculation.
    sharedPanchangResults.set(
      cacheKey,
      calculationPromise
    );

    try {
      const result = await calculationPromise;

      // Replace the promise with the completed result.
      sharedPanchangResults.set(cacheKey, result);

      return result;
    } catch (error) {
      sharedPanchangResults.delete(cacheKey);
      throw error;
    }
  }

  let eventService = null;

  function getEventService(options = {}) {
    if (!eventService) {
      eventService = createUnifiedPanchangEventService({
        ...options,
        astronomyService: service,
        calculateSharedPanchang,
      });
    }

    return eventService;
  }

  // Preserve eager initialization when options are explicitly supplied.
  if (eventServiceOptions) {
    getEventService(eventServiceOptions);
  }

  return Object.freeze({
    registry,
    orchestrator,
    scopedOrchestrator,
    service,

    calculateSharedPanchang,

    get eventService() {
      return eventService;
    },

    getEventService,

    // Retain the existing service API for other modules.
    calculate: service.calculateForModule,
  });
}

export function getCommonAstronomy(options = {}) {
  if (!commonAstronomyInstance) {
    commonAstronomyInstance =
      createCommonAstronomy(options);
  }

  return commonAstronomyInstance;
}

export function getUnifiedPanchangEventService(options = {}) {
  const common = getCommonAstronomy();

  return common.getEventService(options);
}

export function resetCommonAstronomyForTests() {
  commonAstronomyInstance = null;
}
