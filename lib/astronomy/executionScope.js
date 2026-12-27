import {
  getAstronomyModuleRequirements,
} from "./astronomyModuleRequirements.js";

const PLANET_BODIES = Object.freeze([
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

const LIGHT_BODIES = Object.freeze([
  "sun",
  "moon",
]);

const MODULE_POSITION_TYPES = Object.freeze({
  dailyPanchang: "geocentric",
  hinduCalendar: "geocentric",
  vratFestivals: "geocentric",
  shubhMuhurta: "geocentric",
  janamKundali: "topocentric",
  kundaliMilan: "topocentric",
});

const MODULE_ALIASES = Object.freeze({
  panchang: "dailyPanchang",
  calendar: "hinduCalendar",
  vrat: "vratFestivals",
  festivals: "vratFestivals",
  muhurat: "shubhMuhurta",
  kundali: "janamKundali",
  matchmaking: "kundaliMilan",
});

const ALL_NINE_REQUEST_KEYS = Object.freeze([
  "allNinePlanetPositions",
  "allPlanetaryPositions",
  "allPlanets",
  "housePlacements",
  "allTwelveHouses",
  "completeBirthChart",
]);

function normalizeModuleName(request) {
  const rawModule =
    request?.options?.module ?? request?.module;

  if (
    typeof rawModule !== "string" ||
    !rawModule.trim()
  ) {
    throw new Error(
      "ExecutionScope: request.options.module is required."
    );
  }

  const normalized = rawModule.trim();
  const alias = MODULE_ALIASES[normalized.toLowerCase()];

  return alias ?? normalized;
}

function normalizeBodies(
  value,
  label = "requestedBodies"
) {
  if (value === undefined || value === null) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw new TypeError(
      `ExecutionScope: ${label} must be an array.`
    );
  }

  const normalized = [];

  for (const body of value) {
    if (
      typeof body !== "string" ||
      !body.trim()
    ) {
      throw new TypeError(
        `ExecutionScope: invalid body in ${label}.`
      );
    }

    const name = body.trim().toLowerCase();

    if (!PLANET_BODIES.includes(name)) {
      throw new TypeError(
        `ExecutionScope: unsupported body "${name}" in ${label}.`
      );
    }

    normalized.push(name);
  }

  return [...new Set(normalized)];
}

function normalizeRequestedFlags(value, label) {
  if (value === undefined || value === null) {
    return {};
  }

  if (Array.isArray(value)) {
    const flags = {};

    for (const key of value) {
      if (
        typeof key !== "string" ||
        !key.trim()
      ) {
        throw new TypeError(
          `ExecutionScope: invalid ${label} entry.`
        );
      }

      flags[key.trim()] = true;
    }

    return flags;
  }

  if (
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError(
      `ExecutionScope: ${label} must be an array or plain object.`
    );
  }

  const flags = {};

  for (const [key, enabled] of Object.entries(value)) {
    if (!key.trim() || typeof enabled !== "boolean") {
      throw new TypeError(
        `ExecutionScope: ${label}.${key} must be boolean.`
      );
    }

    if (enabled === true) {
      flags[key] = true;
    }
  }

  return flags;
}

function getRequirementFlags(value, label, moduleName) {
  if (value === undefined || value === null) {
    return {};
  }

  if (!Array.isArray(value)) {
    throw new TypeError(
      `ExecutionScope: ${label} must be an array for "${moduleName}".`
    );
  }

  const flags = {};

  for (const key of value) {
    if (
      typeof key !== "string" ||
      !key.trim()
    ) {
      throw new TypeError(
        `ExecutionScope: invalid ${label} entry for "${moduleName}".`
      );
    }

    flags[key.trim()] = true;
  }

  return flags;
}

function mergeFlags(...sources) {
  const merged = {};

  for (const source of sources) {
    for (const [key, enabled] of Object.entries(source)) {
      if (enabled === true) {
        merged[key] = true;
      }
    }
  }

  return merged;
}

function hasAllNinePlanetRequest(requestedData) {
  return ALL_NINE_REQUEST_KEYS.some(
    (key) => requestedData[key] === true
  );
}

function getRequiredBodies(moduleName) {
  const requirements =
    getAstronomyModuleRequirements(moduleName);

  const requiredBodies =
    requirements?.astronomy?.requiredBodies;

  if (
    !Array.isArray(requiredBodies) ||
    requiredBodies.length === 0
  ) {
    throw new TypeError(
      `ExecutionScope: requiredBodies are missing for module "${moduleName}".`
    );
  }

  const normalized = normalizeBodies(
    requiredBodies,
    "astronomy.requiredBodies"
  );

  if (normalized.length !== new Set(requiredBodies).size) {
    throw new TypeError(
      `ExecutionScope: duplicate or invalid required body for "${moduleName}".`
    );
  }

  return normalized;
}

function hasAllNineBodies(bodies) {
  return PLANET_BODIES.every(
    (body) => bodies.includes(body)
  );
}

export function createExecutionScope(request) {
  if (
    !request ||
    typeof request !== "object" ||
    Array.isArray(request)
  ) {
    throw new TypeError(
      "ExecutionScope: valid request object is required."
    );
  }

  const moduleName = normalizeModuleName(request);

  if (!Object.hasOwn(MODULE_POSITION_TYPES, moduleName)) {
    throw new RangeError(
      `ExecutionScope: unsupported module "${moduleName}".`
    );
  }

  const requirements =
    getAstronomyModuleRequirements(moduleName);

  if (
    !requirements ||
    typeof requirements !== "object"
  ) {
    throw new TypeError(
      `ExecutionScope: requirements are unavailable for "${moduleName}".`
    );
  }

  const requiredBodies = getRequiredBodies(moduleName);

  // Mandatory bodies plus explicitly requested bodies.
  const explicitlyRequestedBodies = [
    ...normalizeBodies(
      request.requestedBodies,
      "requestedBodies"
    ),
    ...normalizeBodies(
      request.options?.requestedBodies,
      "options.requestedBodies"
    ),
  ];

  const combinedRequestedBodies = [
    ...new Set([
      ...requiredBodies,
      ...explicitlyRequestedBodies,
    ]),
  ];

  // Astronomy requirements only.
  const requiredData = getRequirementFlags(
    requirements.astronomy?.requiredData,
    "astronomy.requiredData",
    moduleName
  );

  const explicitRequestedData = mergeFlags(
    normalizeRequestedFlags(
      request.requestedData,
      "requestedData"
    ),
    normalizeRequestedFlags(
      request.options?.requestedData,
      "options.requestedData"
    )
  );

  const requestedData = mergeFlags(
    requiredData,
    explicitRequestedData
  );

  // Calendar, religious and domain rules remain separate.
  const requiredRules = getRequirementFlags(
    requirements.rules?.requiredData,
    "rules.requiredData",
    moduleName
  );

  const explicitRequestedRules = mergeFlags(
    normalizeRequestedFlags(
      request.requestedRules,
      "requestedRules"
    ),
    normalizeRequestedFlags(
      request.options?.requestedRules,
      "options.requestedRules"
    )
  );

  const requestedRules = mergeFlags(
    requiredRules,
    explicitRequestedRules
  );

  // All-nine execution is based on the complete scope.
  const requiresAllNine =
    hasAllNineBodies(combinedRequestedBodies) ||
    hasAllNinePlanetRequest(requestedData);

  const requestedBodies = requiresAllNine
    ? [...PLANET_BODIES]
    : combinedRequestedBodies;

  // Position type is a module policy.
  const positionType = MODULE_POSITION_TYPES[moduleName];

  const scopeId =
    `SCOPE_${moduleName
      .replace(/([a-z])([A-Z])/g, "$1_$2")
      .toUpperCase()}`;

  return Object.freeze({
    id: scopeId,
    module: moduleName,

    requiredBodies: Object.freeze([
      ...requiredBodies,
    ]),

    requestedBodies: Object.freeze([
      ...requestedBodies,
    ]),

    requestedData: Object.freeze({
      ...requestedData,
    }),

    requestedRules: Object.freeze({
      ...requestedRules,
    }),

    positionType,
    requiresAllNine,
    isLightweight: !requiresAllNine,
  });
}

export function getExecutionScopeDefinitions() {
  return Object.freeze({
    modules: Object.freeze(
      Object.keys(MODULE_POSITION_TYPES)
    ),
    planetBodies: PLANET_BODIES,
    lightBodies: LIGHT_BODIES,
  });
}