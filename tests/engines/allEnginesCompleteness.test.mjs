
import {
  createSwissEphemerisEngine,
} from "../../lib/engines/swissEphemerisEngine.js";

import {
  createEphemeraEngine,
} from "../../lib/engines/ephemeraEngine.js";

import {
  createAstronomyEngineAdapter,
} from "../../lib/engines/astronomyEngineAdapter.js";

import {
  qualifyEngineResult,
} from "../../lib/engines/engineQualification.js";

const INPUT = {
  timestampUtc: "2026-12-10T06:30:00.000Z",
  timezone: "Asia/Kolkata",
  location: {
    latitude: 26.4,
    longitude: 82.5,
    elevation: 100,
  },
  ayanamsa: "Lahiri",
  positionType: "geocentric",
};

const engines = [
  {
    name: "SwissEphemeris",
    instance: createSwissEphemerisEngine({
      enabled: true,
    }),
    calculate: (engine) => engine.calculate(INPUT),
  },
  {
    name: "Ephemera",
    instance: createEphemeraEngine(),
    calculate: (engine) => engine.calculate(INPUT),
  },
  {
    name: "AstronomyEngine",
    instance: createAstronomyEngineAdapter(),
    calculate: (engine) =>
      engine.calculate(
        new Date(INPUT.timestampUtc),
        {
          location: INPUT.location,
          timeZone: INPUT.timezone,
        }
      ),
  },
];

function isValidDate(value) {
  return (
    typeof value === "string" &&
    !Number.isNaN(Date.parse(value))
  );
}


function isValidDate(value) {
  if (typeof value !== "string") return false;

  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) return false;

  return new Date(timestamp).toISOString() === value;
}

function inspectResult(result) {
  const indices = result?.panchangIndices;
  const boundaries = result?.events?.boundaries;

  const requiredBoundaryTypes = [
    "tithi",
    "karana",
    "nakshatra",
    "pada",
    "yoga",
  ];

  const checks = {
    successStatus: result?.status === "success",

    sunPosition:
      Number.isFinite(result?.positions?.sun?.longitude),

    moonPosition:
      Number.isFinite(result?.positions?.moon?.longitude),

    ayanamsa:
      result?.ayanamsa?.system === "Lahiri" &&
      Number.isFinite(result?.accuracy?.ayanamsaDegrees),

    tithi:
      Number.isInteger(indices?.tithi) &&
      indices.tithi >= 0 && indices.tithi <= 29,

    karana:
      Number.isInteger(indices?.karana) &&
      indices.karana >= 0 && indices.karana <= 59,

    nakshatra:
      Number.isInteger(indices?.nakshatra) &&
      indices.nakshatra >= 0 && indices.nakshatra <= 26,

    pada:
      Number.isInteger(indices?.pada) &&
      indices.pada >= 0 && indices.pada <= 107,

    yoga:
      Number.isInteger(indices?.yoga) &&
      indices.yoga >= 0 && indices.yoga <= 26,

    sunrise: isValidDate(result?.events?.sunrise),

    sunset: isValidDate(result?.events?.sunset),

    moonriseStatus:
      ["FOUND", "NO_EVENT"].includes(
        result?.events?.eventStatus?.moonrise?.status
      ),

    moonsetStatus:
      ["FOUND", "NO_EVENT"].includes(
        result?.events?.eventStatus?.moonset?.status
      ),

    eventStatusObjects:
      ["sunrise", "sunset", "moonrise", "moonset"].every(
        (name) =>
          result?.events?.eventStatus?.[name] &&
          typeof result.events.eventStatus[name] === "object"
      ),

    fiveBoundaries:
      Array.isArray(boundaries) &&
      boundaries.length === 5 &&
      new Set(boundaries.map((item) => item.type)).size === 5 &&
      requiredBoundaryTypes.every((type) =>
        boundaries.some(
          (boundary) =>
            boundary.type === type &&
            boundary.found === true &&
            boundary.status === "FOUND" &&
            isValidDate(boundary.utc)
        )
      ),
  };

  return checks;
}


function printResult(name, result) {
  console.log("\n----------------------------------------");
  console.log(`ENGINE: ${name}`);
  console.log("----------------------------------------");

  console.log("Result status:", result?.status);
  console.log("Engine metadata:", result?.metadata?.engine);
  console.log("Input:", result?.input);

  console.log("Panchang indices:", result?.panchangIndices);
  console.log("Positions:", result?.positions);
  console.log("Ayanamsa:", result?.ayanamsa);

  console.log("Events:", result?.events);
  console.log("Errors:", result?.errors);
  console.log("Warnings:", result?.warnings);

  const checks = inspectResult(result);

  console.log("\nFIELD CHECKS:");
  for (const [field, passed] of Object.entries(checks)) {
    console.log(`${passed ? "PASS" : "FAIL"} - ${field}`);
  }

  const qualification = qualifyEngineResult(result, {
    expectedEngine: name,
  });

  console.log("\nQUALIFICATION:");
  console.log(JSON.stringify(qualification, null, 2));

  return {
    checks,
    qualification,
  };
}

async function main() {
  const outcomes = [];

  for (const entry of engines) {
    try {
      console.log(`\nCalculating ${entry.name}...`);

      const result = await entry.calculate(entry.instance);

      const outcome = printResult(entry.name, result);

      outcomes.push({
        name: entry.name,
        execution: "SUCCESS",
        resultStatus: result?.status,
        fieldChecksPassed: Object.values(outcome.checks).filter(Boolean).length,
        fieldChecksTotal: Object.keys(outcome.checks).length,
        qualified: outcome.qualification.qualified,
        reasons: outcome.qualification.reasons,
      });
    } catch (error) {
      console.error(`\n${entry.name} EXECUTION FAILED:`);
      console.error(error);

      outcomes.push({
        name: entry.name,
        execution: "FAILED",
        qualified: false,
        reasons: [error.message],
      });
    }
  }

  console.log("\n========================================");
  console.log("FINAL ENGINE QUALIFICATION SUMMARY");
  console.log("========================================");
  console.table(outcomes);

  const allQualified =
    outcomes.length === 3 &&
    outcomes.every((item) => item.qualified === true);

  console.log(
    allQualified
      ? "\nALL THREE ENGINES QUALIFIED."
      : "\nONE OR MORE ENGINES ARE NOT QUALIFIED."
  );

  if (!allQualified) {
    process.exitCode = 1;
  }
}

main();
