
import test from "node:test";
import assert from "node:assert/strict";

import {
  ASTRONOMY_MODULE_REQUIREMENTS,
} from "../../lib/astronomy/astronomyModuleRequirements.js";

import {
  validateAstronomyModuleRequest,
} from "../../lib/astronomy/astronomyRequestValidation.js";

const LOCATION = {
  latitude: 26.45,
  longitude: 82.55,
  elevation: 100,
};

function createValidRequest(moduleName, requirements) {
  const request = {
    profile: requirements.profile,
    timestampUtc: "2026-12-11T06:00:00.000Z",
    timezone: "Asia/Kolkata",
    ayanamsa: "Lahiri",
    coordinateSystem: "sidereal",
    positionType: "geocentric",
    requestedBodies: [
      ...requirements.astronomy.requiredBodies,
    ],
    nodeMode: requirements.astronomy.requiredBodies.some(
      (body) => body === "rahu" || body === "ketu"
    )
      ? "true"
      : null,
    location: { ...LOCATION },
    options: {
      module: moduleName,
      requestedData: Object.fromEntries(
        requirements.astronomy.requiredData.map(
          (field) => [field, true]
        )
      ),
      requestedRules: Object.fromEntries(
        (requirements.rules?.requiredData ?? []).map(
          (field) => [field, true]
        )
      ),
    },
  };

  if (moduleName === "shubhMuhurta") {
    request.timeWindow = {
      startUtc: "2026-12-11T06:00:00.000Z",
      endUtc: "2026-12-11T12:00:00.000Z",
    };
    request.muhurtaType = "marriage";
  }

  return request;
}

test("All six modules accept correctly separated Astronomy and Rules requests", () => {
  for (const [moduleName, requirements] of Object.entries(
    ASTRONOMY_MODULE_REQUIREMENTS
  )) {
    const request = createValidRequest(
      moduleName,
      requirements
    );

    const result = validateAstronomyModuleRequest(
      moduleName,
      request
    );

    assert.equal(
      result.valid,
      true,
      `${moduleName}: ${result.errors.join("; ")}`
    );
  }
});

test("Validator rejects a missing required rule", () => {
  for (const [moduleName, requirements] of Object.entries(
    ASTRONOMY_MODULE_REQUIREMENTS
  )) {
    const requiredRules =
      requirements.rules?.requiredData ?? [];

    if (requiredRules.length === 0) continue;

    const request = createValidRequest(
      moduleName,
      requirements
    );

    const missingRule = requiredRules[0];

    delete request.options.requestedRules[missingRule];

    const result = validateAstronomyModuleRequest(
      moduleName,
      request
    );

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(`Missing requested rule: ${missingRule}`)
      ),
      `${moduleName} did not reject missing rule: ${missingRule}`
    );
  }
});

test("Validator rejects a rule incorrectly declared as Astronomy data", () => {
  for (const [moduleName, requirements] of Object.entries(
    ASTRONOMY_MODULE_REQUIREMENTS
  )) {
    const requiredRules =
      requirements.rules?.requiredData ?? [];

    if (requiredRules.length === 0) continue;

    const request = createValidRequest(
      moduleName,
      requirements
    );

    const ruleField = requiredRules[0];

    request.options.requestedData[ruleField] = true;

    const result = validateAstronomyModuleRequest(
      moduleName,
      request
    );

    assert.equal(result.valid, false);

    assert.ok(
      result.errors.some((error) =>
        error.includes(
          `Rule field must not be in options.requestedData: ${ruleField}`
        )
      ),
      `${moduleName} did not reject misplaced rule: ${ruleField}`
    );
  }
});
