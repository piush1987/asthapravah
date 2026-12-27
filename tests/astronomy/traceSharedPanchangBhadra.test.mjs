import { getPanchang } from "../../lib/panchang.js";
import assert from "node:assert/strict";
import { inspect } from "node:util";

const DATE = "2027-03-22";

const LOCATION = {
  name: "Ambedkar Nagar, Uttar Pradesh, India",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: "Asia/Kolkata",
  elevationKnown: true,
};

function section(name, value) {
  console.log(`\n========== ${name} ==========`);
  console.log(
    inspect(value, {
      depth: 12,
      colors: false,
      compact: false,
      maxArrayLength: 100,
    })
  );
}

async function run() {
  console.log("\nREAL PANCHANG / BHADRA TRACE");
  console.log("Date:", DATE);
  console.log("Location:", LOCATION.name);
  console.log("Module: vratFestivals");

  // Stage 1: Original calculation input.
  const options = {
    moduleName: "vratFestivals",
    monthSystem: "purnimanta",
  };

  section("STAGE 1 — ORIGINAL INPUT OPTIONS", options);

  // Stage 2: Direct call to the original calculation.
  console.log("\nCalling original getPanchang() directly...");

  const result = await getPanchang(
    DATE,
    LOCATION,
    options
  );

  assert.ok(result && typeof result === "object");
  assert.equal(result.date, DATE);

  // Stage 3: Confirm which module/data the calculation used.
  section("STAGE 2 — CALCULATION METADATA", {
    date: result.date,
    selectedEngine: result.calculation?.selectedEngine,
    status: result.calculation?.status,
    module: result.requestedData?.module ??
      result.calculation?.module ??
      options.moduleName,
    requestedData: result.requestedData,
    availableData: result.availableData,
  });

  // Stage 4: Inspect the actual Bhadra output.
  section("STAGE 3 — BHADRA RESULT", {
    specialRuleData: result.specialRuleData,
    bhadraStart: result.specialRuleData?.bhadraStart,
    bhadraEnd: result.specialRuleData?.bhadraEnd,
    bhadraStartAvailable:
      result.availableData?.bhadraStart,
    bhadraEndAvailable:
      result.availableData?.bhadraEnd,
  });

  // Stage 5: Inspect related calculation data.
  section("STAGE 4 — RELATED EVENTS AND BOUNDARIES", {
    events: result.events,
    tithi: result.tithi,
    karana: result.karana,
    transitions: result.transitions,
    calculation: result.calculation,
  });

  // Stage 6: Final diagnosis without hiding missing values.
  const diagnosis = {
    selectedEngine: result.calculation?.selectedEngine ?? null,

    bhadraStartStatus:
      result.specialRuleData?.bhadraStart?.status ?? "MISSING",

    bhadraStartUtc:
      result.specialRuleData?.bhadraStart?.utc ?? null,

    bhadraEndStatus:
      result.specialRuleData?.bhadraEnd?.status ?? "MISSING",

    bhadraEndUtc:
      result.specialRuleData?.bhadraEnd?.utc ?? null,

    availableDataBhadraStart:
      result.availableData?.bhadraStart ?? false,

    availableDataBhadraEnd:
      result.availableData?.bhadraEnd ?? false,
  };

  section("FINAL BHADRA TRACE DIAGNOSIS", diagnosis);

  console.log("\nREAL CALCULATION TRACE COMPLETED.");
}

run().catch((error) => {
  console.error("\nREAL CALCULATION TRACE FAILED");
  console.error(error);
  process.exitCode = 1;
});
