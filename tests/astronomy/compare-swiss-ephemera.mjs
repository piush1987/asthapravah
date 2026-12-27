
import { calculateSwissEphemeris } from "../../lib/engines/swissEphemerisEngine.js";
import { createEphemeraEngine } from "../../lib/engines/ephemeraEngine.js";
import assert from "node:assert/strict";

const dates = [
  "2020-01-15T00:00:00.000Z",
  "2024-04-08T18:00:00.000Z",
  "2026-12-10T12:00:00.000Z",
  "2030-06-21T06:00:00.000Z",
  "2050-03-20T12:00:00.000Z",
];

const location = {
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
};

const ephemeraEngine = createEphemeraEngine({ enabled: true });

const signedDifference = (a, b) =>
  ((a - b + 540) % 360) - 180;

const arcseconds = (a, b) =>
  signedDifference(a, b) * 3600;

const seconds = (a, b) => {
  if (!a || !b) return null;
  return (new Date(a).getTime() - new Date(b).getTime()) / 1000;
};

function comparePosition(swiss, ephemera, body) {
  const a = swiss.positions?.[body];
  const b = ephemera.positions?.[body];

  if (!a || !b) return null;

  const longitudeA = a.longitude ?? a.siderealLongitude;
  const longitudeB = b.siderealLongitude ?? b.longitude;

  return arcseconds(longitudeB, longitudeA);
}

function compareBoundary(swiss, ephemera, type) {
  const a = swiss.events?.boundaries?.find(x => x.type === type);
  const b = ephemera.events?.boundaries?.find(x => x.type === type);

  return seconds(b?.utc, a?.utc);
}

const debugInput = {
  timestampUtc: "2026-12-10T12:00:00.000Z",
  timezone: "Asia/Kolkata",
  location,
  positionType: "geocentric",
  ayanamsa: "Lahiri",
};

const debugSwiss = await calculateSwissEphemeris(debugInput);
const debugEphemera = await ephemeraEngine.calculate(debugInput);

for (const type of ["nakshatra", "yoga"]) {
  console.log(`\n========== ${type.toUpperCase()} BOUNDARIES ==========`);

  console.log("SWISS:");
  console.dir(
    debugSwiss.events?.boundaries?.filter(x => x.type === type),
    { depth: null }
  );

  console.log("EPHEMERA:");
  console.dir(
    debugEphemera.events?.boundaries?.filter(x => x.type === type),
    { depth: null }
  );
}

const rows = [];

for (const timestampUtc of dates) {
  const input = {
    timestampUtc,
    timezone: "Asia/Kolkata",
    location,
    positionType: "geocentric",
    ayanamsa: "Lahiri",
  };

  console.log("\nVALIDATING:", timestampUtc);

  const swiss = await calculateSwissEphemeris(input);
  const ephemera = await ephemeraEngine.calculate(input);

  rows.push({
    date: timestampUtc.slice(0, 10),
    swissStatus: swiss.status,
    ephemeraStatus: ephemera.status,

    sunDifferenceArcsec:
      comparePosition(swiss, ephemera, "sun"),

    moonDifferenceArcsec:
      comparePosition(swiss, ephemera, "moon"),

    tithiMatch:
      swiss.panchangIndices?.tithi === ephemera.panchangIndices?.tithi,

    karanaMatch:
      swiss.panchangIndices?.karana === ephemera.panchangIndices?.karana,

    nakshatraMatch:
      swiss.panchangIndices?.nakshatra === ephemera.panchangIndices?.nakshatra,

    yogaMatch:
      swiss.panchangIndices?.yoga === ephemera.panchangIndices?.yoga,

    tithiBoundarySeconds:
      compareBoundary(swiss, ephemera, "tithi"),

    karanaBoundarySeconds:
      compareBoundary(swiss, ephemera, "karana"),

    nakshatraBoundarySeconds:
      compareBoundary(swiss, ephemera, "nakshatra"),

    yogaBoundarySeconds:
      compareBoundary(swiss, ephemera, "yoga"),
  });
}

console.log("\n========== FIVE-DATE COMPARISON ==========");
console.table(rows);

console.log("\n========== FULL RESULTS ==========");
console.log(JSON.stringify(rows, null, 2));

console.log("\n========== FUNCTIONAL VALIDATION ==========");

const validationErrors = [];

for (const row of rows) {
  const checks = {
    swissStatus: row.swissStatus === "success",
    ephemeraStatus: row.ephemeraStatus === "success",
    tithiMatch: row.tithiMatch === true,
    karanaMatch: row.karanaMatch === true,
    nakshatraMatch: row.nakshatraMatch === true,
    yogaMatch: row.yogaMatch === true,

    tithiBoundaryAvailable:
      Number.isFinite(row.tithiBoundarySeconds),

    karanaBoundaryAvailable:
      Number.isFinite(row.karanaBoundarySeconds),

    nakshatraBoundaryAvailable:
      Number.isFinite(row.nakshatraBoundarySeconds),

    yogaBoundaryAvailable:
      Number.isFinite(row.yogaBoundarySeconds),
  };

  const failedChecks = Object.entries(checks)
    .filter(([, passed]) => !passed)
    .map(([name]) => name);

  if (failedChecks.length > 0) {
    validationErrors.push({
      date: row.date,
      failedChecks,
    });
  }

  console.log(
    `${row.date}: ${
      failedChecks.length === 0 ? "PASS" : "FAIL"
    }`
  );

  if (failedChecks.length > 0) {
    console.log("Failed checks:", failedChecks);
  }
}

if (validationErrors.length > 0) {
  console.error("\nFUNCTIONAL VALIDATION FAILED:");
  console.error(JSON.stringify(validationErrors, null, 2));
  process.exitCode = 1;
} else {
  console.log("\nFUNCTIONAL VALIDATION PASSED");
  console.log("All five dates passed all functional checks.");
}