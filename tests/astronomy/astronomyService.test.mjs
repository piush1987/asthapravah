
import assert from "node:assert/strict";

import {
  CALCULATION_PROFILES,
} from "../../lib/astronomy/astronomyContract.js";

import {
  createAstronomyService,
  ASTRONOMY_MODULES,
} from "../../lib/astronomy/astronomyService.js";

import {
  validateAstronomyModuleRequest,
} from "../../lib/astronomy/astronomyRequestValidation.js";

// --------------------------------------------------
// Test orchestrator
// --------------------------------------------------

const receivedRequests = [];
const atomicOperations = [];

const fakeOrchestrator = {
  async calculate(request) {
    receivedRequests.push(structuredClone(request));

    return {
      status: "inspection_only",
      receivedRequest: structuredClone(request),
    };
  },

  async calculateOperation({ request, execute }) {
    assert.ok(request, "Atomic operation request missing");

    assert.equal(
      typeof execute,
      "function",
      "Atomic operation execute callback missing"
    );

    const pinnedEngine = "fake-pinned-engine";

    const operation = {
      request: structuredClone(request),
      engine: pinnedEngine,
      calculations: [],
    };

    atomicOperations.push(operation);

    return execute({
      engine: pinnedEngine,

      calculate: async (calculationRequest) => {
        operation.calculations.push({
          engine: pinnedEngine,
          request: structuredClone(calculationRequest),
        });

        return this.calculate(calculationRequest);
      },
    });
  },
};
// --------------------------------------------------
// Test locations
// --------------------------------------------------

const locationA = {
  latitude: 26.45,
  longitude: 82.55,
  elevation: 100,
  name: "Ambedkar Nagar, Uttar Pradesh, India",
};

const locationB = {
  latitude: 25.32,
  longitude: 83.01,
  elevation: 80,
  name: "Varanasi, Uttar Pradesh, India",
};

const commonDate = {
  timestampUtc: "2026-12-11T06:00:00.000Z",
  timezone: "Asia/Kolkata",
  location: locationA,
};

const personA = {
  birthTimestampUtc: "1990-05-15T04:30:00.000Z",
  timezone: "Asia/Kolkata",
  localDate: "1990-05-15",
  localTime: "10:00",
  location: locationA,
};

const personB = {
  birthTimestampUtc: "1992-08-20T07:15:00.000Z",
  timezone: "Asia/Kolkata",
  localDate: "1992-08-20",
  localTime: "12:45",
  location: locationB,
};

// --------------------------------------------------
// Assertion helpers
// --------------------------------------------------

function check(condition, message) {
  assert.ok(condition, message);
}

function checkBaseRequest(
  request,
  expectedProfile,
  expectedModule
) {
  check(request, `${expectedModule}: Request missing`);

  assert.equal(request.profile, expectedProfile);
  assert.equal(request.timezone, "Asia/Kolkata");
  assert.equal(request.ayanamsa, "Lahiri");
  assert.equal(request.coordinateSystem, "sidereal");

  check(
    Number.isFinite(request.location?.latitude),
    `${expectedModule}: latitude missing`
  );

  check(
    Number.isFinite(request.location?.longitude),
    `${expectedModule}: longitude missing`
  );

  check(
    Number.isFinite(request.location?.elevation),
    `${expectedModule}: elevation missing`
  );

  check(
    request.timestampUtc,
    `${expectedModule}: timestampUtc missing`
  );

  check(
    Array.isArray(request.requestedBodies),
    `${expectedModule}: requestedBodies missing`
  );

  check(
    request.options?.module === expectedModule,
    `${expectedModule}: module identification missing`
  );
}

function checkRequestedData(request, fields, moduleName) {
  for (const field of fields) {
    check(
      request.options?.requestedData?.[field] === true,
      `${moduleName}: requestedData.${field} missing`
    );
  }
}

// --------------------------------------------------
// Main test
// --------------------------------------------------

async function run() {
  console.log(
    "\nASTHAPRAVAH — SERVICE INPUT GENERATION TEST\n"
  );

  // 1. Daily Panchang
  await service.calculateDailyPanchang(commonDate);

  // 2. Hindu Calendar
  await service.calculateHinduCalendar({
    ...commonDate,
    monthSystem: "purnimanta",
  });

  // 3. Vrat & Festivals
  await service.calculateVratFestivals(commonDate);

  // 4. Shubh Muhurat
  await service.calculateShubhMuhurta({
    ...commonDate,

    timeWindow: {
      startUtc: "2026-12-11T00:00:00.000Z",
      endUtc: "2026-12-12T00:00:00.000Z",
    },

    muhurtaType: "general",
    nodeMode: "true",
    rules: {},
  });

  // 5. Janam Kundali
  await service.calculateJanamKundali({
    person: personA,
    nodeMode: "true",
    houseSystem: null,
    dashaSystem: null,
  });

  // 6. Kundali Milan — two separate birth requests
  await service.calculateKundaliMilan({
    personA,
    personB,
    nodeMode: "true",
    houseSystem: null,
    dashaSystem: null,
    matchingMethod: "ashtakoota",
    includeManglikAnalysis: true,
  });

  // ------------------------------------------------
  // Verify request count
  // ------------------------------------------------

  assert.equal(
    receivedRequests.length,
    7,
    "Expected 7 requests: 5 single requests + 2 Kundali Milan requests"
  );

// ------------------------------------------------
// Kundali Milan atomic provider checks
// ------------------------------------------------

assert.equal(
  atomicOperations.length,
  1,
  "Kundali Milan must execute as one atomic operation"
);

const milanOperation = atomicOperations[0];

assert.equal(
  milanOperation.calculations.length,
  2,
  "Kundali Milan must calculate both birth charts"
);

assert.equal(
  milanOperation.calculations[0].engine,
  milanOperation.calculations[1].engine,
  "Kundali Milan must use the same pinned provider for both charts"
);

assert.equal(
  milanOperation.calculations[0].engine,
  milanOperation.engine,
  "Person A calculation must use the operation's pinned provider"
);

assert.equal(
  milanOperation.calculations[1].engine,
  milanOperation.engine,
  "Person B calculation must use the operation's pinned provider"
);

  const [
    panchang,
    calendar,
    vrat,
    muhurta,
    kundali,
    milanA,
    milanB,
  ] = receivedRequests;

  // ------------------------------------------------
  // Profile checks
  // ------------------------------------------------

  const profiles = {
    panchang: panchang.profile,
    calendar: calendar.profile,
    vrat: vrat.profile,
    muhurta: muhurta.profile,
    kundali: kundali.profile,
    milanA: milanA.profile,
    milanB: milanB.profile,
  };

  assert.equal(
    panchang.profile,
    CALCULATION_PROFILES.PANCHANG
  );

  assert.equal(
    calendar.profile,
    CALCULATION_PROFILES.PANCHANG
  );

  assert.equal(
    vrat.profile,
    CALCULATION_PROFILES.PANCHANG
  );

  assert.equal(
    muhurta.profile,
    CALCULATION_PROFILES.MUHURTA
  );

  assert.equal(
    kundali.profile,
    CALCULATION_PROFILES.BIRTH_CHART
  );

  assert.equal(
    milanA.profile,
    CALCULATION_PROFILES.BIRTH_CHART
  );

  assert.equal(
    milanB.profile,
    CALCULATION_PROFILES.BIRTH_CHART
  );

  // ------------------------------------------------
  // Base request checks
  // ------------------------------------------------

  checkBaseRequest(
    panchang,
    CALCULATION_PROFILES.PANCHANG,
    ASTRONOMY_MODULES.DAILY_PANCHANG
  );

  checkBaseRequest(
    calendar,
    CALCULATION_PROFILES.PANCHANG,
    ASTRONOMY_MODULES.HINDU_CALENDAR
  );

  checkBaseRequest(
    vrat,
    CALCULATION_PROFILES.PANCHANG,
    ASTRONOMY_MODULES.VRAT_FESTIVALS
  );

  checkBaseRequest(
    muhurta,
    CALCULATION_PROFILES.MUHURTA,
    ASTRONOMY_MODULES.SHUBH_MUHURAT
  );

  checkBaseRequest(
    kundali,
    CALCULATION_PROFILES.BIRTH_CHART,
    ASTRONOMY_MODULES.JANAM_KUNDALI
  );

  checkBaseRequest(
    milanA,
    CALCULATION_PROFILES.BIRTH_CHART,
    ASTRONOMY_MODULES.KUNDALI_MILAN
  );

  checkBaseRequest(
    milanB,
    CALCULATION_PROFILES.BIRTH_CHART,
    ASTRONOMY_MODULES.KUNDALI_MILAN
  );

  // ------------------------------------------------
  // Location-specific Kundali Milan checks
  // ------------------------------------------------

  assert.equal(
    kundali.location.latitude,
    locationA.latitude
  );

  assert.equal(
    milanA.location.latitude,
    locationA.latitude
  );

  assert.equal(
    milanB.location.latitude,
    locationB.latitude
  );

  assert.equal(
    milanA.timestampUtc,
    personA.birthTimestampUtc
  );

  assert.equal(
    milanB.timestampUtc,
    personB.birthTimestampUtc
  );

  // ------------------------------------------------
  // Node mode checks
  // ------------------------------------------------

  assert.equal(muhurta.nodeMode, "true");
  assert.equal(kundali.nodeMode, "true");
  assert.equal(milanA.nodeMode, "true");
  assert.equal(milanB.nodeMode, "true");

  // ------------------------------------------------
  // Requirements validation
  // ------------------------------------------------

  console.log("\nMODULE REQUIREMENTS VALIDATION");
  console.log("------------------------------");

  const validationCases = [
    ["dailyPanchang", panchang],
    ["hinduCalendar", calendar],
    ["vratFestivals", vrat],
    ["shubhMuhurta", muhurta],
    ["janamKundali", kundali],
    ["kundaliMilan", milanA],
    ["kundaliMilan", milanB],
  ];

  let validationFailed = false;

  for (const [moduleName, request] of validationCases) {
    const result = validateAstronomyModuleRequest(
      moduleName,
      request
    );

    console.log(
      `\n${moduleName}: ${result.valid ? "PASSED" : "FAILED"}`
    );

    if (!result.valid) {
      validationFailed = true;

      for (const error of result.errors) {
        console.error(`  - ${error}`);
      }
    }
  }

  assert.equal(
    validationFailed,
    false,
    "One or more Service Layer requests failed module requirements validation."
  );

  // ------------------------------------------------
  // Input completeness report
  // ------------------------------------------------

  const report = [
    ["Daily Panchang", panchang],
    ["Hindu Calendar", calendar],
    ["Vrat & Festivals", vrat],
    ["Shubh Muhurat", muhurta],
    ["Janam Kundali", kundali],
    ["Kundali Milan — Person A", milanA],
    ["Kundali Milan — Person B", milanB],
  ];

  console.log("\nREQUEST INPUT REPORT");
  console.log("--------------------");

  for (const [name, request] of report) {
    console.log(`\n${name}`);
    console.log(`Profile: ${request.profile}`);

    console.log(
      `Bodies: ${request.requestedBodies.join(", ")}`
    );

    console.log(
      `Position type: ${request.positionType}`
    );

    console.log(
      `Node mode: ${request.nodeMode ?? "not required"}`
    );

    console.log(
      `Location: ${request.location.latitude}, ${request.location.longitude}`
    );

    console.log(
      `Requested data: ${
        Object.keys(request.options.requestedData)
          .filter(
            (key) => request.options.requestedData[key] === true
          )
          .join(", ")
      }`
    );

    console.log("Input generation: PASSED");
  }

  // ------------------------------------------------
  // Final summary
  // ------------------------------------------------

  console.log("\nPROFILE SUMMARY");
  console.log(profiles);

  console.log("\nTOTAL REQUESTS:", receivedRequests.length);

  console.log(
    "\nALL INPUT GENERATION ASSERTIONS: PASSED"
  );

  console.log(
    "\nALL SEVEN MODULE REQUIREMENTS VALIDATIONS: PASSED"
  );

  console.log(
    "\nNOTE: The fake orchestrator captures Service Layer requests. " +
    "This test does not verify real provider calculations or production application wiring."
  );
}

run().catch((error) => {
  console.error("\nSERVICE INPUT / VALIDATION TEST FAILED");
  console.error(error);
  process.exitCode = 1;
});
