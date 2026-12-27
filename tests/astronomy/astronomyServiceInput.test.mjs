
import {
  CALCULATION_PROFILES,
} from "../../lib/astronomy/astronomyContract.js";
import assert from "node:assert/strict";

import {
  createAstronomyService,
  ASTRONOMY_MODULES,
} from "../../lib/astronomy/astronomyService.js";

const receivedRequests = [];

const fakeOrchestrator = {
  async calculate(request) {
    receivedRequests.push(structuredClone(request));

    return {
      status: "inspection_only",
      receivedRequest: structuredClone(request),
    };
  },
};

const service = createAstronomyService({
  orchestrator: fakeOrchestrator,
});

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

function check(condition, message) {
  assert.ok(condition, message);
}

function checkBaseRequest(request, expectedProfile, expectedModule) {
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

async function run() {
  console.log("\nASTHAPRAVAH — SERVICE INPUT GENERATION TEST\n");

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

  assert.equal(
    receivedRequests.length,
    7,
    "Expected 7 requests: 5 single requests + 2 Kundali Milan requests"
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

  const profiles = {
    panchang: panchang.profile,
    calendar: calendar.profile,
    vrat: vrat.profile,
    muhurta: muhurta.profile,
    kundali: kundali.profile,
    milanA: milanA.profile,
    milanB: milanB.profile,
  };

  // Profile checks — canonical contract values
assert.equal(panchang.profile, CALCULATION_PROFILES.PANCHANG);
assert.equal(calendar.profile, CALCULATION_PROFILES.PANCHANG);
assert.equal(vrat.profile, CALCULATION_PROFILES.PANCHANG);
assert.equal(muhurta.profile, CALCULATION_PROFILES.MUHURTA);
assert.equal(kundali.profile, CALCULATION_PROFILES.BIRTH_CHART);
assert.equal(milanA.profile, CALCULATION_PROFILES.BIRTH_CHART);
assert.equal(milanB.profile, CALCULATION_PROFILES.BIRTH_CHART);


  // 1. Daily Panchang input checks
  checkBaseRequest(
    panchang,
    CALCULATION_PROFILES.PANCHANG,
    ASTRONOMY_MODULES.DAILY_PANCHANG
  );

  // 2. Hindu Calendar input checks
  checkBaseRequest(
    calendar,
    CALCULATION_PROFILES.PANCHANG,
    ASTRONOMY_MODULES.HINDU_CALENDAR
  );

  // 3. Vrat & Festivals input checks
  checkBaseRequest(
    vrat,
    CALCULATION_PROFILES.PANCHANG,
    ASTRONOMY_MODULES.VRAT_FESTIVALS
  );

  // 4. Shubh Muhurat input checks
  checkBaseRequest(
    muhurta,
    CALCULATION_PROFILES.MUHURTA,
    ASTRONOMY_MODULES.SHUBH_MUHURAT
  );

  // 5. Janam Kundali input checks
  checkBaseRequest(
    kundali,
    CALCULATION_PROFILES.BIRTH_CHART,
    ASTRONOMY_MODULES.JANAM_KUNDALI
  );

  // 6. Kundali Milan — Person A
  checkBaseRequest(
    milanA,
    CALCULATION_PROFILES.BIRTH_CHART,
    ASTRONOMY_MODULES.KUNDALI_MILAN
  );

  // 7. Kundali Milan — Person B
  checkBaseRequest(
    milanB,
    CALCULATION_PROFILES.BIRTH_CHART,
    ASTRONOMY_MODULES.KUNDALI_MILAN
  );


  // Input completeness report
  const report = [
    ["Daily Panchang", panchang],
    ["Hindu Calendar", calendar],
    ["Vrat & Festivals", vrat],
    ["Shubh Muhurat", muhurta],
    ["Janam Kundali", kundali],
    ["Kundali Milan — Person A", milanA],
    ["Kundali Milan — Person B", milanB],
  ];

  console.log("REQUEST INPUT REPORT");
  console.log("--------------------");

  for (const [name, request] of report) {
    console.log(`\n${name}`);
    console.log(`Profile: ${request.profile}`);
    console.log(`Bodies: ${request.requestedBodies.join(", ")}`);
    console.log(`Position type: ${request.positionType}`);
    console.log(`Node mode: ${request.nodeMode ?? "not required"}`);
    console.log(`Location: ${request.location.latitude}, ${request.location.longitude}`);
    console.log(`Requested data: ${Object.keys(request.options.requestedData).filter(
      (key) => request.options.requestedData[key]
    ).join(", ")}`);
    console.log("Input generation: PASSED");
    console.log(
  "Requested rules:",
  Object.keys(request.options.requestedRules ?? {}).join(", ") || "none"
);
  }

  console.log("\nPROFILE SUMMARY");
  console.log(profiles);

  console.log("\nTOTAL REQUESTS:", receivedRequests.length);
  console.log("ALL INPUT GENERATION ASSERTIONS: PASSED");
  console.log(
    "\nNOTE: This test checks Service Layer request construction only. " +
    "It does not verify engine calculations or provider support."
  );
}

run().catch((error) => {
  console.error("\nINPUT GENERATION TEST FAILED");
  console.error(error);
  process.exitCode = 1;
});
