
import {
  ASTRONOMY_MODULE_REQUIREMENTS,
} from "./astronomyModuleRequirements.js";

/**
 * AsthaPravah Astronomy Request Validation
 *
 * Validates Service Layer requests before they reach
 * the Common Astronomy Orchestrator.
 *
 * This validates requested inputs and declarations.
 * It does not claim that a calculation engine supports
 * or can successfully calculate the requested data.
 */

const hasValue = (value) =>
  value !== undefined &&
  value !== null &&
  value !== "";

function getPathValue(object, path) {
  return path.split(".").reduce(
    (current, key) => current?.[key],
    object
  );
}

function addError(errors, message) {
  errors.push(message);
}

function validateRequestObject(request, errors) {
  if (
    !request ||
    typeof request !== "object" ||
    Array.isArray(request)
  ) {
    addError(errors, "Request must be a valid object.");
    return false;
  }

  return true;
}

function validateProfile(requirements, request, errors) {
  if (request.profile !== requirements.profile) {
    addError(
      errors,
      `Profile mismatch: expected ${requirements.profile}, received ${request.profile}`
    );
  }
}

function validateModuleIdentity(moduleName, request, errors) {
  const actualModule = request.options?.module;

  if (actualModule !== moduleName) {
    addError(
      errors,
      `Module mismatch: expected ${moduleName}, received ${actualModule ?? "missing"}`
    );
  }
}

function validateRequiredInputs(requirements, request, errors) {
  for (const path of requirements.requiredInput ?? []) {
    if (!hasValue(getPathValue(request, path))) {
      addError(
        errors,
        `Missing required input: ${path}`
      );
    }
  }
}

function validateLocation(request, errors) {
  const location = request.location;

  if (!location || typeof location !== "object") {
    addError(errors, "Location object is missing.");
    return;
  }

  const latitude = location.latitude;
  const longitude = location.longitude;
  const elevation = location.elevation;

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    addError(errors, "Invalid location latitude.");
  }

  if (
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    addError(errors, "Invalid location longitude.");
  }

  if (
    elevation !== undefined &&
    (!Number.isFinite(elevation) ||
      elevation < -500 ||
      elevation > 10000)
  ) {
    addError(errors, "Invalid location elevation.");
  }
}

function validateRequestedBodies(requirements, request, errors) {
  const requiredBodies =
    requirements.astronomy.requiredBodies ?? [];

  const actualBodies =
    request.requestedBodies ?? [];

  if (!Array.isArray(actualBodies)) {
    addError(errors, "requestedBodies must be an array.");
    return;
  }

  for (const body of requiredBodies) {
    if (!actualBodies.includes(body)) {
      addError(
        errors,
        `Missing requested astronomical body: ${body}`
      );
    }
  }
}

function validateRequestedData(requirements, request, errors) {
  const requiredData =
    requirements.astronomy.requiredData ?? [];


const actualData = request.options?.requestedData;

for (const item of requiredData) {
  const hasData = Array.isArray(actualData)
    ? actualData.includes(item)
    : actualData !== null &&
      typeof actualData === "object" &&
      actualData[item] === true;

  if (!hasData) {
    addError(
      errors,
      `Missing requested astronomical data: ${item}`
    );
  }
}

}


function validateRequestedRules(
  requirements,
  request,
  errors
) {
  const requiredRules =
    requirements.rules?.requiredData ?? [];

  const actualRules =
    request.options?.requestedRules;

  if (
    !actualRules ||
    typeof actualRules !== "object" ||
    Array.isArray(actualRules)
  ) {
    addError(
      errors,
      "options.requestedRules is missing or invalid."
    );
    return;
  }

  for (const field of requiredRules) {
    if (actualRules[field] !== true) {
      addError(
        errors,
        `Missing requested rule: ${field}`
      );
    }
  }

  // Reject rule fields accidentally declared as astronomy data.
  const astronomyFields =
    request.options?.requestedData ?? {};

  for (const field of requiredRules) {
    if (astronomyFields[field] === true) {
      addError(
        errors,
        `Rule field must not be in options.requestedData: ${field}`
      );
    }
  }
}


function validateAstronomyOptions(request, requirements, errors) {
  if (request.ayanamsa !== "Lahiri") {
    addError(errors, "Ayanamsa must be Lahiri.");
  }

  if (request.coordinateSystem !== "sidereal") {
    addError(
      errors,
      "Coordinate system must be sidereal."
    );
  }

  const needsNodes =
    requirements.astronomy.requiredBodies.includes("rahu") ||
    requirements.astronomy.requiredBodies.includes("ketu");

  if (needsNodes) {
    if (
      request.nodeMode !== "mean" &&
      request.nodeMode !== "true"
    ) {
      addError(
        errors,
        "Rahu/Ketu calculation requires explicit nodeMode: mean or true."
      );
    }
  }
}

function validateTimestamp(request, errors) {
  if (!hasValue(request.timestampUtc)) {
    addError(errors, "timestampUtc is required.");
    return;
  }

  const timestamp = new Date(request.timestampUtc);

  if (Number.isNaN(timestamp.getTime())) {
    addError(errors, "timestampUtc is not a valid timestamp.");
    return;
  }

  if (!/^\d{4}-\d{2}-\d{2}T/.test(request.timestampUtc)) {
    addError(
      errors,
      "timestampUtc must use an ISO date-time format."
    );
  }
}

function validateTimezone(request, errors) {
  if (!hasValue(request.timezone)) {
    addError(errors, "timezone is required.");
    return;
  }

  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: request.timezone,
    });
  } catch {
    addError(
      errors,
      `Invalid IANA timezone: ${request.timezone}`
    );
  }
}

/**
 * Validate one Service Layer request against
 * the central module requirements.
 */
export function validateAstronomyModuleRequest(
  moduleName,
  request
) {
  const errors = [];

  const requirements =
    ASTRONOMY_MODULE_REQUIREMENTS[moduleName];

  if (!requirements) {
    return {
      valid: false,
      module: moduleName,
      errors: [
        `Unknown astronomy module: ${moduleName}`,
      ],
    };
  }

  if (!validateRequestObject(request, errors)) {
    return {
      valid: false,
      module: moduleName,
      errors,
    };
  }

  validateProfile(requirements, request, errors);

  validateModuleIdentity(moduleName, request, errors);

  validateTimestamp(request, errors);

  validateTimezone(request, errors);

  validateRequiredInputs(
    requirements,
    request,
    errors
  );

  validateLocation(request, errors);

  validateRequestedBodies(
    requirements,
    request,
    errors
  );

  validateRequestedData(
    requirements,
    request,
    errors
  );

  validateRequestedRules(
    requirements,
    request,
    errors
  );

  validateAstronomyOptions(
    request,
    requirements,
    errors
  );

  return {
    valid: errors.length === 0,
    module: moduleName,
    profile: requirements.profile,
    errors,
  };
}

/**
 * Throws an error when a module request is invalid.
 * Returns the original request when valid.
 */
export function assertValidAstronomyModuleRequest(
  moduleName,
  request
) {
  const result = validateAstronomyModuleRequest(
    moduleName,
    request
  );

  if (!result.valid) {
    const error = new Error(
      [
        `Invalid astronomy request for module: ${moduleName}`,
        ...result.errors.map(
          (message) => `- ${message}`
        ),
      ].join("\n")
    );

    error.name =
      "AstronomyModuleRequestValidationError";

    error.validation = result;

    throw error;
  }

  return request;
}
