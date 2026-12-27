
import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizePanchangLocation,
} from "../../lib/panchang.js";

import {
  DEFAULT_LOCATION_PROFILE,
  createLocationProfile,
} from "../../data/vratFestivals.js";

import {
  getUnifiedPanchangEventService,
} from "../../lib/astronomy/createCommonAstronomy.js";

const TIME_ZONE = "Asia/Kolkata";
const MONTH_SYSTEM = "purnimanta";

const START_DATE =
  process.env.ASTROLOGY_DIAGNOSTIC_START ??
  "2027-01-13";

const END_DATE =
  process.env.ASTROLOGY_DIAGNOSTIC_END ??
  "2027-01-16";

function unwrapAstronomy(value) {
  let result = value;

  for (let depth = 0; depth < 2; depth += 1) {
    if (
      result?.result &&
      typeof result.result === "object" &&
      !Array.isArray(result.result)
    ) {
      result = result.result;
    } else {
      break;
    }
  }

  return result;
}

function createDefaultLocation() {
  const astronomyLocation =
    normalizePanchangLocation({});

  const stateCode =
    DEFAULT_LOCATION_PROFILE.stateCode;

  const city = "Ambedkar Nagar";

  const profile = createLocationProfile({
    stateCode,
    city,
    latitude: astronomyLocation.latitude,
    longitude: astronomyLocation.longitude,
    timezone: TIME_ZONE,
    monthSystem: MONTH_SYSTEM,
  });

  return {
    ...astronomyLocation,
    ...profile,

    stateCode,

    latitude: astronomyLocation.latitude,
    longitude: astronomyLocation.longitude,

    elevation: astronomyLocation.elevation ?? 0,

    timezone: TIME_ZONE,
    monthSystem: MONTH_SYSTEM,

    displayName:
      profile.displayName ??
      astronomyLocation.displayName ??
      city,
  };
}

test(
  "Diagnostic: Vrat/Festivals Solar Ingress payload",
  async () => {
    const start = new Date(`${START_DATE}T00:00:00.000Z`);
    const end = new Date(`${END_DATE}T00:00:00.000Z`);

    assert.ok(
      Number.isFinite(start.getTime()),
      "Invalid diagnostic start date",
    );

    assert.ok(
      Number.isFinite(end.getTime()),
      "Invalid diagnostic end date",
    );

    assert.ok(
      start <= end,
      "Diagnostic start date must not exceed end date",
    );

    const year = start.getUTCFullYear();

    assert.equal(
      end.getUTCFullYear(),
      year,
      "Diagnostic range must belong to one Gregorian year",
    );

    const service =
      getUnifiedPanchangEventService();

    const location = createDefaultLocation();

    const dataset = await service.getYearDataset(
      year,
      {
        moduleName: "vratFestivals",
        location,
        timezone: location.timezone,
        monthSystem: MONTH_SYSTEM,
      },
    );

    assert.ok(
      Array.isArray(dataset?.days),
      "Service did not return a valid days array",
    );

    const selectedDays = dataset.days.filter(
      (day) =>
        day?.date >= START_DATE &&
        day?.date <= END_DATE,
    );

    assert.ok(
      selectedDays.length > 0,
      `No dataset days found between ${START_DATE} and ${END_DATE}`,
    );

    console.log("\n========== SOLAR INGRESS DIAGNOSTIC ==========");
    console.log("Module: vratFestivals");
    console.log("Year:", year);
    console.log("Location:", location.displayName);
    console.log("Range:", START_DATE, "to", END_DATE);

    for (const day of selectedDays) {
      const astronomy = unwrapAstronomy(
        day.astronomyPayload ??
        day.astronomy ??
        null,
      );

      console.log(
        `\n========== ${day.date} ==========`,
      );

      console.log(
        JSON.stringify(
          {
            astronomyFound: Boolean(astronomy),

            astronomyKeys:
              astronomy &&
              typeof astronomy === "object"
                ? Object.keys(astronomy)
                : [],

            specialRuleData:
              astronomy?.specialRuleData ?? null,

            solarIngress:
              astronomy?.specialRuleData?.solarIngress ??
              null,

            ingressTime:
              astronomy?.specialRuleData?.ingressTime ??
              null,

            requestedData:
              astronomy?.requestedData ?? null,

            availableData:
              astronomy?.availableData ?? null,

            calculation:
              astronomy?.calculation ??
              astronomy?.execution ??
              null,

            events: (day.events ?? [])
              .filter((event) =>
                /makara|makar|sankranti/i.test(
                  `${event.id ?? ""} ${event.eventId ?? ""}`,
                ),
              )
              .map((event) => ({
                id: event.id,
                eventId: event.eventId,
                date: event.date,
                specialRuleResult:
                  event.specialRuleResult ?? null,
                matchedBy: event.matchedBy ?? null,
              })),
          },
          null,
          2,
        ),
      );
    }

    console.log(
      "\n========== END SOLAR INGRESS DIAGNOSTIC ==========\n",
    );
  },
);
