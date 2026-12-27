
import {
  CALCULATION_PROFILES,
} from "./astronomyContract.js";

export const PROVIDER_ROLES = Object.freeze({
  PRODUCTION: "production",
  REFERENCE: "reference",
});

const PROFILE_NAMES = Object.freeze(
  Object.values(CALCULATION_PROFILES)
);

const POSITION_TYPES = Object.freeze([
  "geocentric",
  "topocentric",
]);

const ASTRONOMY_BODIES = Object.freeze([
  "sun",
  "moon",
  "mars",
  "mercury",
  "jupiter",
  "venus",
  "saturn",
  "rahu",
  "ketu",
]);

// ==================================================
// VALIDATION HELPERS
// ==================================================

function isPlainObject(value) {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return (
    prototype === Object.prototype ||
    prototype === null
  );
}

function validateStringArray(value, field, errors) {
  if (!Array.isArray(value)) {
    errors.push(
      `Provider capabilities.${field} must be an array.`
    );
    return;
  }

  if (
    value.some(
      (item) =>
        typeof item !== "string" ||
        item.trim().length === 0
    )
  ) {
    errors.push(
      `Provider capabilities.${field} must contain non-empty strings only.`
    );
    return;
  }

  if (new Set(value).size !== value.length) {
    errors.push(
      `Provider capabilities.${field} must not contain duplicates.`
    );
  }
}

function validateBooleanObjectMap(value, field, errors) {
  if (!isPlainObject(value)) {
    errors.push(
      `Provider capabilities.${field} must be a Boolean Object Map.`
    );
    return;
  }

  for (const [key, enabled] of Object.entries(value)) {
    if (!key.trim()) {
      errors.push(
        `Provider capabilities.${field} contains an empty key.`
      );
    }

    if (typeof enabled !== "boolean") {
      errors.push(
        `Provider capabilities.${field}.${key} must be boolean.`
      );
    }
  }
}

function normalizeBooleanObjectMap(value = {}) {
  if (!isPlainObject(value)) {
    return null;
  }

  return Object.freeze({
    ...value,
  });
}

// ==================================================
// PROVIDER VALIDATION
// ==================================================

function validateProvider(provider) {
  const errors = [];

  if (!isPlainObject(provider)) {
    return ["Provider must be an object."];
  }

  if (
    typeof provider.name !== "string" ||
    !provider.name.trim()
  ) {
    errors.push("Provider name is required.");
  }

  if (typeof provider.calculate !== "function") {
    errors.push(
      "Provider must expose a calculate(request) function."
    );
  }

  if (
    !Object.values(PROVIDER_ROLES).includes(provider.role)
  ) {
    errors.push(
      "Provider role must be production or reference."
    );
  }

  const capabilities = provider.capabilities;

  if (!isPlainObject(capabilities)) {
    errors.push(
      "Provider capabilities must be an object."
    );
  } else {
    validateStringArray(
      capabilities.profiles,
      "profiles",
      errors
    );

    if (Array.isArray(capabilities.profiles)) {
      if (capabilities.profiles.length === 0) {
        errors.push(
          "Provider must declare at least one supported profile."
        );
      }

      for (const profile of capabilities.profiles) {
        if (!PROFILE_NAMES.includes(profile)) {
          errors.push(
            `Unsupported calculation profile: ${profile}.`
          );
        }
      }
    }

    for (const field of ["positionTypes", "bodies"]) {
      if (capabilities[field] !== undefined) {
        validateStringArray(
          capabilities[field],
          field,
          errors
        );
      }
    }

    if (capabilities.requestedData !== undefined) {
      validateBooleanObjectMap(
        capabilities.requestedData,
        "requestedData",
        errors
      );
    }

    if (Array.isArray(capabilities.positionTypes)) {
      for (const positionType of capabilities.positionTypes) {
        if (!POSITION_TYPES.includes(positionType)) {
          errors.push(
            `Unsupported provider position type: ${positionType}.`
          );
        }
      }
    }

    if (Array.isArray(capabilities.bodies)) {
      for (const body of capabilities.bodies) {
        if (!ASTRONOMY_BODIES.includes(body)) {
          errors.push(
            `Unsupported astronomy body: ${body}.`
          );
        }
      }
    }
  }

  if (
    provider.priority !== undefined &&
    (
      !Number.isFinite(provider.priority) ||
      provider.priority < 0
    )
  ) {
    errors.push(
      "Provider priority must be a non-negative number."
    );
  }

  if (
    provider.enabled !== undefined &&
    typeof provider.enabled !== "boolean"
  ) {
    errors.push(
      "Provider enabled must be a boolean."
    );
  }

  return errors;
}

// ==================================================
// PROVIDER NORMALIZATION
// ==================================================

function normalizeProvider(provider) {
  const source = provider.capabilities;

  const capabilities = {
    profiles: Object.freeze([
      ...new Set(source.profiles),
    ]),
  };

  for (const field of ["positionTypes", "bodies"]) {
    if (source[field] !== undefined) {
      capabilities[field] = Object.freeze([
        ...new Set(source[field]),
      ]);
    }
  }

  if (source.requestedData !== undefined) {
    capabilities.requestedData =
      normalizeBooleanObjectMap(source.requestedData);
  }

  return Object.freeze({
    name: provider.name.trim(),
    calculate: provider.calculate,
    role: provider.role,
    priority: provider.priority ?? 100,
    enabled: provider.enabled ?? true,
    capabilities: Object.freeze(capabilities),
  });
}

// ==================================================
// REQUEST DATA EXTRACTION
// ==================================================


function getRequestedData(request) {
  if (!request) {
    return {};
  }

  // ExecutionScope is authoritative when present.
  const scopedData =
    request.options?.executionScope?.requestedData;

  const requestedData =
    scopedData ?? request.options?.requestedData ?? {};

  // Legacy string-array compatibility.
  if (Array.isArray(requestedData)) {
    if (
      requestedData.some(
        (field) =>
          typeof field !== "string" ||
          !field.trim()
      )
    ) {
      throw new TypeError(
        "ProviderRegistry: requestedData array must contain non-empty strings."
      );
    }

    if (new Set(requestedData).size !== requestedData.length) {
      throw new TypeError(
        "ProviderRegistry: requestedData array must not contain duplicates."
      );
    }

    return Object.freeze(
      Object.fromEntries(
        requestedData.map((field) => [field, true])
      )
    );
  }

  if (!isPlainObject(requestedData)) {
    throw new TypeError(
      "ProviderRegistry: request requestedData must be a Boolean Object Map or string array."
    );
  }

  for (const [key, enabled] of Object.entries(requestedData)) {
    if (!key.trim() || typeof enabled !== "boolean") {
      throw new TypeError(
        `ProviderRegistry: requestedData.${key} must be boolean.`
      );
    }
  }

  return requestedData;
}


// ==================================================
// CAPABILITY COVERAGE
// ==================================================

function getCapabilityCoverage(providerCapabilities, request) {
  const requestedData = getRequestedData(request);

  const requestedFields = Object.entries(requestedData)
    .filter(([, enabled]) => enabled === true)
    .map(([field]) => field);

  const supportedData =
    providerCapabilities.requestedData;

  const supportedFields = [];
  const missingFields = [];

  for (const field of requestedFields) {
    if (
      isPlainObject(supportedData) &&
      supportedData[field] === true
    ) {
      supportedFields.push(field);
    } else {
      missingFields.push(field);
    }
  }

  const requestedCount = requestedFields.length;
  const supportedCount = supportedFields.length;

  return Object.freeze({
    requestedCount,
    supportedCount,

    missingCount: missingFields.length,

    coverageRatio:
      requestedCount === 0
        ? 1
        : supportedCount / requestedCount,

    complete:
      missingFields.length === 0,

    supportedFields: Object.freeze([
      ...supportedFields,
    ]),

    missingFields: Object.freeze([
      ...missingFields,
    ]),
  });
}

// ==================================================
// REQUEST ELIGIBILITY
// ==================================================

function supportsRequest(provider, request) {
  if (!request) {
    return true;
  }

  const capabilities = provider.capabilities;

  // Position types are strict.
  // Geocentric and topocentric are never interchangeable.
  if (
    capabilities.positionTypes &&
    !capabilities.positionTypes.includes(
      request.positionType
    )
  ) {
    return false;
  }

  const requestedBodies =
    request.requestedBodies ?? [];

  if (!Array.isArray(requestedBodies)) {
    return false;
  }

  if (
    requestedBodies.some(
      (body) =>
        typeof body !== "string" ||
        !ASTRONOMY_BODIES.includes(body)
    )
  ) {
    return false;
  }

  if (
    capabilities.bodies &&
    requestedBodies.some(
      (body) => !capabilities.bodies.includes(body)
    )
  ) {
    return false;
  }

  // Every requestedData field enabled by the effective
  // request scope is a required provider capability.
  // Partial coverage is not sufficient for eligibility.
  const coverage = getCapabilityCoverage(
    capabilities,
    request
  );

  if (!coverage.complete) {
    return false;
  }

  return true;
}

// ==================================================
// REGISTRY
// ==================================================

export function createAstronomyProviderRegistry() {
  const providers = new Map();

  function register(provider) {
    const errors = validateProvider(provider);

    if (errors.length > 0) {
      throw new TypeError(
        `Invalid astronomy provider: ${errors.join(" ")}`
      );
    }

    const normalized = normalizeProvider(provider);

    if (providers.has(normalized.name)) {
      throw new Error(
        `Astronomy provider already registered: ${normalized.name}`
      );
    }

    providers.set(normalized.name, normalized);

    return normalized;
  }

  function unregister(providerName) {
    if (
      typeof providerName !== "string" ||
      !providerName.trim()
    ) {
      return false;
    }

    return providers.delete(providerName.trim());
  }

  function getProvider(providerName) {
    if (typeof providerName !== "string") {
      return null;
    }

    return providers.get(providerName.trim()) ?? null;
  }

  function listProviders({
    includeDisabled = false,
    includeReference = true,
  } = {}) {
    return [...providers.values()]
      .filter((provider) => {
        if (!includeDisabled && !provider.enabled) {
          return false;
        }

        if (
          !includeReference &&
          provider.role === PROVIDER_ROLES.REFERENCE
        ) {
          return false;
        }

        return true;
      })
      .sort(
        (a, b) =>
          a.priority - b.priority ||
          a.name.localeCompare(b.name)
      );
  }

  function getCandidates({
    profile,
    request,
    includeReference = false,
  } = {}) {
    if (!PROFILE_NAMES.includes(profile)) {
      throw new TypeError(
        `Unsupported calculation profile: ${profile}`
      );
    }

    // Validate requestedData before candidate selection,
    // even when no provider is ultimately eligible.
    getRequestedData(request);

    const eligibleProviders = listProviders({
      includeDisabled: false,
      includeReference,
    }).filter((provider) => {
      if (!provider.capabilities.profiles.includes(profile)) {
        return false;
      }

      if (
        provider.role === PROVIDER_ROLES.REFERENCE &&
        !includeReference
      ) {
        return false;
      }

      return supportsRequest(provider, request);
    });

    // All candidates have complete requestedData coverage.
    // Priority is therefore the deterministic tie-breaker.
    const rankedProviders = eligibleProviders
      .map((provider) => ({
        provider,

        coverage: getCapabilityCoverage(
          provider.capabilities,
          request
        ),
      }))
      .sort((a, b) => {
        if (
          a.coverage.coverageRatio !==
          b.coverage.coverageRatio
        ) {
          return (
            b.coverage.coverageRatio -
            a.coverage.coverageRatio
          );
        }

        return (
          a.provider.priority - b.provider.priority ||
          a.provider.name.localeCompare(b.provider.name)
        );
      });

    return rankedProviders.map(
      ({ provider }) => provider
    );
  }

  /**
   * Diagnostic view for eligible providers.
   * Ineligible providers are excluded from this list.
   */
  function getCandidateDiagnostics({
    profile,
    request,
    includeReference = false,
  } = {}) {
    const candidates = getCandidates({
      profile,
      request,
      includeReference,
    });

    return candidates.map((provider) => {
      const coverage = getCapabilityCoverage(
        provider.capabilities,
        request
      );

      return Object.freeze({
        name: provider.name,
        role: provider.role,
        priority: provider.priority,

        requestedCount: coverage.requestedCount,
        supportedCount: coverage.supportedCount,
        missingCount: coverage.missingCount,

        coverageRatio: coverage.coverageRatio,
        complete: coverage.complete,

        supportedFields: coverage.supportedFields,
        missingFields: coverage.missingFields,
      });
    });
  }

  return Object.freeze({
    register,
    unregister,
    getProvider,
    listProviders,
    getCandidates,
    getCandidateDiagnostics,
  });
}
