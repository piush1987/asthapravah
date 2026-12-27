
import test, { before } from "node:test";
import assert from "node:assert/strict";

import {
  createAstronomyEngineAdapter,
} from "../../lib/engines/astronomyEngineAdapter.js";

const adapter = createAstronomyEngineAdapter();

const TEST_DATE = "2024-04-08T12:00:00.000Z";

const TEST_LOCATION = {
  latitude: 26.4,
  longitude: 82.5,
  elevation: 100,
};

const TEST_TIMEZONE = "Asia/Kolkata";

const BODIES = [
  "sun",
  "moon",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
  "rahu",
  "ketu",
];

let geoResult;
let topoResult;
let geoError;
let topoError;

function calculateInput(positionType) {
  return {
    timestampUtc: TEST_DATE,
    timezone: TEST_TIMEZONE,
    location: TEST_LOCATION,
    ayanamsa: "Lahiri",
    monthSystem: "purnimanta",
    positionType,
    nodeMode: "true",
    requestedData: {
      allPlanetaryPositions: true,
      angularRelationships: true,
      sunAngularSeparations: true,
      housePlacements: true,
      houseCusps: true,
      ascendant: true,
      midheaven: true,
      aspects: true,
      combustion: true,
    },
    bodies: BODIES,
  };
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function assertLongitude(value, label) {
  assert.ok(
    isFiniteNumber(value),
    `${label} must be a finite number. Received: ${value}`
  );

  assert.ok(
    value >= 0 && value < 360,
    `${label} must be in [0, 360). Received: ${value}`
  );
}

function assertSeparation(value, label) {
  assert.ok(
    isFiniteNumber(value),
    `${label} must be a finite number.`
  );

  assert.ok(
    value >= 0 && value <= 180,
    `${label} must be between 0 and 180 degrees.`
  );
}

function assertCalculationAvailable(result, label) {
  assert.ok(result, `${label}: no result returned.`);
  assert.ok(
    result.status !== "failed",
    `${label}: engine returned failed status.`
  );
}

before(async () => {
  try {
    geoResult = await adapter.calculate(
      calculateInput("geocentric")
    );
  } catch (error) {
    geoError = error;
  }

  try {
    topoResult = await adapter.calculate(
      calculateInput("topocentric")
    );
  } catch (error) {
    topoError = error;
  }
});

/* -------------------------------------------------------------------------- */
/* TEST 1: Engine execution                                                    */
/* -------------------------------------------------------------------------- */

test("01 - Geocentric calculation executes", () => {
  assert.ifError(geoError);
  assertCalculationAvailable(
    geoResult,
    "Geocentric calculation"
  );
});

test("02 - Topocentric calculation executes", () => {
  assert.ifError(topoError);
  assertCalculationAvailable(
    topoResult,
    "Topocentric calculation"
  );
});

/* -------------------------------------------------------------------------- */
/* TEST 2: Nine planetary positions                                            */
/* -------------------------------------------------------------------------- */

test("03 - All nine geocentric planetary positions exist", () => {
  assert.ifError(geoError);
  assertCalculationAvailable(geoResult, "Planetary positions");

  for (const body of BODIES) {
    const position = geoResult.positions?.[body];

    assert.ok(position, `${body} position is missing.`);

    assertLongitude(
      position.longitude,
      `${body} sidereal longitude`
    );

    assertLongitude(
      position.tropicalLongitude,
      `${body} tropical longitude`
    );

    assert.ok(
      isFiniteNumber(position.latitude),
      `${body} latitude is missing or invalid.`
    );
  }
});

test("04 - All nine topocentric chart positions exist", () => {
  assert.ifError(topoError);
  assertCalculationAvailable(topoResult, "Topocentric positions");

  for (const body of BODIES) {
    const position = topoResult.positions?.[body];

    assert.ok(position, `${body} topocentric position is missing.`);

    assertLongitude(
      position.longitude,
      `${body} topocentric longitude`
    );
  }

  for (const body of [
    "sun",
    "moon",
    "mercury",
    "venus",
    "mars",
    "jupiter",
    "saturn",
  ]) {
    assert.equal(
      topoResult.positions[body].positionType,
      "topocentric",
      `${body} must be marked topocentric.`
    );
  }

  // Lunar nodes are orbital reference points and remain geocentric.
  assert.equal(
    topoResult.positions.rahu.positionType,
    "geocentric"
  );

  assert.equal(
    topoResult.positions.ketu.positionType,
    "geocentric"
  );
});

/* -------------------------------------------------------------------------- */
/* TEST 3: Planetary speeds and retrograde                                     */
/* -------------------------------------------------------------------------- */

test("05 - All nine bodies have valid speed data", () => {
  assert.ifError(geoError);
  assertCalculationAvailable(geoResult, "Planetary speed");

  for (const body of BODIES) {
    const speed = geoResult.planetaryData?.speeds?.[body];

    assert.ok(
      speed,
      `${body} speed data is missing.`
    );

    const value =
      typeof speed === "number"
        ? speed
        : speed.sidereal ?? speed.tropical;

    assert.ok(
      isFiniteNumber(value),
      `${body} speed is missing or invalid.`
    );
  }
});

test("06 - Retrograde status exists for all nine bodies", () => {
  assert.ifError(geoError);

  for (const body of BODIES) {
    const retrograde =
      geoResult.planetaryData?.retrograde?.[body];

    assert.notEqual(
      retrograde,
      undefined,
      `${body} retrograde status is missing.`
    );

    assert.notEqual(
      retrograde,
      null,
      `${body} retrograde status is null.`
    );

    assert.equal(
      typeof retrograde,
      "boolean",
      `${body} retrograde status must be boolean.`
    );
  }
});

/* -------------------------------------------------------------------------- */
/* TEST 4: All 36 angular relationships                                        */
/* -------------------------------------------------------------------------- */

test("07 - Exactly 36 unique angular relationships exist", () => {
  assert.ifError(geoError);

  const relationships =
    geoResult.planetaryData?.angularRelationships;

  assert.ok(Array.isArray(relationships));
  assert.equal(
    relationships.length,
    36,
    "Exactly 36 relationships are required."
  );

  const pairs = new Set();

  for (const item of relationships) {
    assert.ok(BODIES.includes(item.body1));
    assert.ok(BODIES.includes(item.body2));
    assert.notEqual(item.body1, item.body2);

    const pair = [item.body1, item.body2].sort().join(":");

    assert.ok(
      !pairs.has(pair),
      `Duplicate relationship: ${pair}`
    );

    pairs.add(pair);

    assertSeparation(
      item.sidereal?.separationDegrees,
      `${pair} sidereal separation`
    );

    assertSeparation(
      item.tropical?.separationDegrees,
      `${pair} tropical separation`
    );

    assert.ok(
      isFiniteNumber(
        item.sidereal?.signedDifferenceDegrees
      ),
      `${pair} sidereal signed difference missing.`
    );

    assert.ok(
      isFiniteNumber(
        item.tropical?.signedDifferenceDegrees
      ),
      `${pair} tropical signed difference missing.`
    );

    assert.equal(
      item.coordinateSystem,
      "geocentric"
    );

    assert.equal(
      item.positionType,
      "geocentric"
    );
  }

  assert.equal(pairs.size, 36);
});

/* -------------------------------------------------------------------------- */
/* TEST 5: Eight Sun angular separations                                       */
/* -------------------------------------------------------------------------- */

test("08 - Eight Sun-to-body separations exist", () => {
  assert.ifError(geoError);

  const separations =
    geoResult.planetaryData?.sunAngularSeparations;

  assert.ok(Array.isArray(separations));
  assert.equal(separations.length, 8);

  const expected = BODIES.filter(
    (body) => body !== "sun"
  );

  const actual = separations.map((item) => item.body);

  assert.deepEqual(
    [...actual].sort(),
    [...expected].sort()
  );

  for (const item of separations) {
    assertSeparation(
      item.siderealSeparationDegrees,
      `${item.body} sidereal Sun separation`
    );

    assertSeparation(
      item.tropicalSeparationDegrees,
      `${item.body} tropical Sun separation`
    );

    assert.equal(item.coordinateSystem, "geocentric");
    assert.equal(item.positionType, "geocentric");
  }
});

/* -------------------------------------------------------------------------- */
/* TEST 6: Geocentric data must remain geocentric in topocentric requests       */
/* -------------------------------------------------------------------------- */

test("09 - Topocentric request preserves geocentric relationships", () => {
  assert.ifError(geoError);
  assert.ifError(topoError);

  const geo = geoResult.planetaryData.angularRelationships;
  const topo = topoResult.planetaryData.angularRelationships;

  assert.equal(geo.length, 36);
  assert.equal(topo.length, 36);

  for (let index = 0; index < 36; index += 1) {
    assert.equal(
      topo[index].body1,
      geo[index].body1
    );

    assert.equal(
      topo[index].body2,
      geo[index].body2
    );

    assert.ok(
      Math.abs(
        topo[index].sidereal.separationDegrees -
        geo[index].sidereal.separationDegrees
      ) < 1e-9,
      "Geocentric relationships changed in topocentric mode."
    );
  }
});

/* -------------------------------------------------------------------------- */
/* TEST 7: Ascendant and MC                                                     */
/* -------------------------------------------------------------------------- */

test("10 - Ascendant and Midheaven are calculated", () => {
  assert.ifError(geoError);

  const ascendant = geoResult.chart?.ascendant;
  const midheaven = geoResult.chart?.midheaven;

  assert.ok(ascendant, "Ascendant is missing.");
  assert.ok(midheaven, "Midheaven is missing.");

  assertLongitude(
    ascendant.longitude,
    "Ascendant longitude"
  );

  assertLongitude(
    midheaven.longitude,
    "Midheaven longitude"
  );

  assertLongitude(
    ascendant.tropicalLongitude,
    "Tropical Ascendant"
  );

  assertLongitude(
    midheaven.tropicalLongitude,
    "Tropical Midheaven"
  );
});

/* -------------------------------------------------------------------------- */
/* TEST 8: Twelve house cusps and nine placements                               */
/* -------------------------------------------------------------------------- */

test("11 - Exactly 12 house cusps exist", () => {
  assert.ifError(geoError);

  const cusps = geoResult.chart?.houseCusps;
  const tropicalCusps =
    geoResult.chart?.tropicalHouseCusps;

  assert.ok(Array.isArray(cusps));
  assert.ok(Array.isArray(tropicalCusps));

  assert.equal(cusps.length, 12);
  assert.equal(tropicalCusps.length, 12);

  cusps.forEach((value, index) => {
    assertLongitude(value, `Sidereal house cusp ${index + 1}`);
  });

  tropicalCusps.forEach((value, index) => {
    assertLongitude(value, `Tropical house cusp ${index + 1}`);
  });
});

test("12 - All nine planets have house placements", () => {
  assert.ifError(geoError);

  const placements =
    geoResult.chart?.housePlacements;

  assert.ok(placements);

  assert.deepEqual(
    Object.keys(placements).sort(),
    [...BODIES].sort()
  );

  for (const body of BODIES) {
    assert.ok(
      Number.isInteger(placements[body]),
      `${body} house placement must be an integer.`
    );

    assert.ok(
      placements[body] >= 1 && placements[body] <= 12,
      `${body} house must be between 1 and 12.`
    );
  }
});

/* -------------------------------------------------------------------------- */
/* TEST 9: Panchang indices and boundaries                                     */
/* -------------------------------------------------------------------------- */

test("13 - Panchang indices are valid", () => {
  assert.ifError(geoError);

  const indices = geoResult.panchangIndices;

  assert.ok(Number.isInteger(indices.tithi));
  assert.ok(indices.tithi >= 0 && indices.tithi <= 29);

  assert.ok(Number.isInteger(indices.karana));
  assert.ok(indices.karana >= 0 && indices.karana <= 59);

  assert.ok(Number.isInteger(indices.nakshatra));
  assert.ok(indices.nakshatra >= 0 && indices.nakshatra <= 26);

  assert.ok(Number.isInteger(indices.yoga));
  assert.ok(indices.yoga >= 0 && indices.yoga <= 26);

  assert.ok(Number.isInteger(geoResult.panchang?.nakshatra?.pada));
  assert.ok(
    geoResult.panchang.nakshatra.pada >= 1 &&
    geoResult.panchang.nakshatra.pada <= 4
  );
});


test("14 - All four Panchang boundaries and Nakshatra Pada boundary exist", () => {
  assert.ifError(geoError);

  const boundaries = geoResult.events?.boundaries;

  assert.ok(Array.isArray(boundaries));

  // Four primary Panchang boundaries + one Nakshatra Pada boundary.
  assert.equal(boundaries.length, 5);

  const required = [
    "tithi",
    "karana",
    "nakshatra",
    "yoga",
    "pada",
  ];

  for (const type of required) {
    const boundary = boundaries.find(
      (item) => item.type === type
    );

    assert.ok(boundary, `${type} boundary is missing.`);
    assert.equal(boundary.found, true);
    assert.equal(boundary.status, "FOUND");

    assert.ok(
      !Number.isNaN(new Date(boundary.utc).getTime()),
      `${type} boundary UTC is invalid.`
    );
  }
});


/* -------------------------------------------------------------------------- */
/* TEST 10: Rise and set                                                       */
/* -------------------------------------------------------------------------- */

test("15 - Sunrise and Sunset are valid timestamps", () => {
  assert.ifError(geoError);

  for (const event of ["sunrise", "sunset"]) {
    const value = geoResult.events?.[event];

    assert.ok(
      typeof value === "string",
      `${event} is missing.`
    );

    assert.ok(
      !Number.isNaN(new Date(value).getTime()),
      `${event} timestamp is invalid.`
    );
  }
});

test("16 - Moonrise and Moonset have valid event statuses", () => {
  assert.ifError(geoError);

  for (const event of ["moonrise", "moonset"]) {
    const status =
      geoResult.events?.eventStatus?.[event]?.status;

    assert.ok(
      ["FOUND", "NO_EVENT"].includes(status),
      `${event} has invalid status: ${status}`
    );

    if (status === "FOUND") {
      assert.ok(
        !Number.isNaN(
          new Date(geoResult.events[event]).getTime()
        ),
        `${event} timestamp is invalid.`
      );
    }
  }
});

/* -------------------------------------------------------------------------- */
/* TEST 11: New Moon and Full Moon                                             */
/* -------------------------------------------------------------------------- */

test("17 - New Moon and Full Moon events exist", () => {
  assert.ifError(geoError);

  const phases = geoResult.events?.lunarPhases;

  assert.ok(phases, "Lunar phase data is missing.");

  for (const name of [
    "previousNewMoon",
    "nextNewMoon",
    "previousFullMoon",
    "nextFullMoon",
  ]) {
    const event = phases[name];

    assert.ok(event, `${name} is missing.`);
    assert.equal(event.status, "FOUND");

    assert.ok(
      !Number.isNaN(new Date(event.utc).getTime()),
      `${name} timestamp is invalid.`
    );
  }
});

/* -------------------------------------------------------------------------- */
/* TEST 12: Aspects and combustion                                             */
/* -------------------------------------------------------------------------- */

test("18 - Aspect data has valid structure", () => {
  assert.ifError(geoError);

  const aspects = geoResult.planetaryData?.aspects;

  assert.ok(Array.isArray(aspects));

  for (const aspect of aspects) {
    assert.ok(BODIES.includes(aspect.body1));
    assert.ok(BODIES.includes(aspect.body2));

    assert.ok(
      isFiniteNumber(aspect.separationDegrees)
    );

    assert.ok(
      isFiniteNumber(aspect.orbDegrees)
    );
  }
});

test("19 - Combustion data exists for five classical planets", () => {
  assert.ifError(geoError);

  const combustion =
    geoResult.planetaryData?.combustion;

  for (const body of [
    "mercury",
    "venus",
    "mars",
    "jupiter",
    "saturn",
  ]) {
    assert.ok(
      combustion?.[body],
      `${body} combustion data is missing.`
    );

    assert.equal(
      typeof combustion[body].combust,
      "boolean",
      `${body} combustion result must be boolean.`
    );

    assert.ok(
      isFiniteNumber(
        combustion[body].separationDegrees
      )
    );
  }
});

/* -------------------------------------------------------------------------- */
/* TEST 13: Contract and overall qualification                                 */
/* -------------------------------------------------------------------------- */

test("20 - Engine result preserves requested input", () => {
  assert.ifError(geoError);

  assert.equal(
    geoResult.input.timestampUtc,
    TEST_DATE
  );

  assert.equal(
    geoResult.input.timezone,
    TEST_TIMEZONE
  );

  assert.equal(
    geoResult.input.positionType,
    "geocentric"
  );

  assert.equal(
    geoResult.input.nodeMode,
    "true"
  );

  assert.ok(geoResult.requestedData);
  assert.ok(geoResult.availableData);
});

test("21 - Complete calculation must qualify as success", () => {
  assert.ifError(geoError);

  assert.equal(
    geoResult.status,
    "success",
    [
      "Astronomy Engine did not pass complete qualification.",
      `Status: ${geoResult.status}`,
      `Errors: ${JSON.stringify(geoResult.errors, null, 2)}`,
    ].join("\n")
  );
});



/* -------------------------------------------------------------------------- */
/* TEST 14: Selective execution                                                */
/* -------------------------------------------------------------------------- */

test("22 - Daily Panchang calculates only its requested geocentric data", async () => {
  const result = await adapter.calculate({
    timestampUtc: TEST_DATE,
    timezone: TEST_TIMEZONE,
    location: TEST_LOCATION,
    ayanamsa: "Lahiri",
    positionType: "geocentric",

    executionScope: {
      id: "test-daily-panchang",
      module: "dailyPanchang",
      requestedBodies: ["sun", "moon"],
      positionType: "geocentric",
      requiresAllNine: false,
      isLightweight: true,
    },

    requestedData: {
      sunPosition: true,
      moonPosition: true,
      tithi: true,
      karana: true,
      nakshatra: true,
      yoga: true,
      sunrise: true,
      sunset: true,
      moonrise: true,
      moonset: true,
      tithiBoundaries: true,
      karanaBoundaries: true,
      nakshatraBoundaries: true,
      yogaBoundaries: true,
      ayanamsa: true,
    },

    bodies: ["sun", "moon"],
  });

  assertCalculationAvailable(result, "Daily Panchang");

  assert.ok(result.positions.sun);
  assert.ok(result.positions.moon);

  for (const body of BODIES.filter(
    (body) => !["sun", "moon"].includes(body)
  )) {
    assert.equal(
      result.positions[body],
      null,
      `${body} must not be calculated for Daily Panchang.`
    );
  }

  for (const capability of [
    "planetaryPositions",
    "planetarySpeeds",
    "retrograde",
    "angularRelationships",
    "sunAngularSeparations",
    "aspects",
    "combustion",
    "ascendant",
    "midheaven",
    "houseCusps",
    "housePlacements",
  ]) {
    assert.equal(
      result.capabilities[capability],
      "not_calculated",
      `${capability} must remain uncalculated for Daily Panchang.`
    );
  }
});

test("23 - Janam Kundali calculates all nine topocentric chart positions without Panchang calculations", async () => {
  const result = await adapter.calculate({
    timestampUtc: TEST_DATE,
    timezone: TEST_TIMEZONE,
    location: TEST_LOCATION,
    ayanamsa: "Lahiri",

    executionScope: {
      id: "test-janam-kundali",
      module: "janamKundali",
      requestedBodies: BODIES,
      positionType: "topocentric",
      requiresAllNine: true,
      isLightweight: false,
    },

    requestedData: {
      allNinePlanetPositions: true,
      planetaryLatitude: true,
      planetaryDistance: true,
      planetarySpeed: true,
      retrogradeStatus: true,
      ayanamsa: true,
      ascendant: true,
      midheaven: true,
      houseCusps: true,
      allTwelveHouses: true,
    },

    bodies: BODIES,
  });

  assertCalculationAvailable(result, "Janam Kundali");

  for (const body of BODIES) {
    assert.ok(
      result.positions[body],
      `${body} chart position is missing.`
    );
  }

  for (const body of [
    "sun",
    "moon",
    "mercury",
    "venus",
    "mars",
    "jupiter",
    "saturn",
  ]) {
    assert.equal(
      result.positions[body].positionType,
      "topocentric",
      `${body} must have a topocentric chart position.`
    );
  }

  assert.equal(result.positions.rahu.positionType, "geocentric");
  assert.equal(result.positions.ketu.positionType, "geocentric");

  for (const capability of [
    "tithi",
    "karana",
    "nakshatra",
    "nakshatraPada",
    "yoga",
    "tithiBoundary",
    "karanaBoundary",
    "nakshatraBoundary",
    "padaBoundary",
    "yogaBoundary",
    "sunriseSunset",
    "moonriseMoonset",
    "newMoonFullMoon",
  ]) {
    assert.equal(
      result.capabilities[capability],
      "not_calculated",
      `${capability} must remain uncalculated for Janam Kundali.`
    );
  }
});
