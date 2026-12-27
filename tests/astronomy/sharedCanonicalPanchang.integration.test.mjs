
import test from "node:test";
import assert from "node:assert/strict";

import {
  getCommonAstronomy,
  resetCommonAstronomyForTests,
} from "../../lib/astronomy/createCommonAstronomy.js";

test(
  "Hindu Calendar and Vrat-Festivals reuse the same canonical Panchang result",
  { timeout: 120_000 },
  async () => {
    resetCommonAstronomyForTests();

    try {
      const common = getCommonAstronomy();

      const date = "2026-12-17";

      const location = {
        id: "ambedkar-nagar-integration-test",
        name: "Ambedkar Nagar",
        displayName: "Ambedkar Nagar, Uttar Pradesh, India",
        latitude: 26.4295,
        longitude: 82.5403,
        elevation: 100,
        timezone: "Asia/Kolkata",
      };

      const [calendarResult, vratFestivalResult] = await Promise.all([
        common.calculateSharedPanchang(
          date,
          location,
          {
            moduleName: "hinduCalendar",
            monthSystem: "purnimanta",
          }
        ),

        common.calculateSharedPanchang(
          date,
          location,
          {
            moduleName: "vratFestivals",
            monthSystem: "purnimanta",
          }
        ),
      ]);

      assert.ok(calendarResult, "Calendar result must exist.");
      assert.ok(vratFestivalResult, "Vrat-Festivals result must exist.");

      assert.strictEqual(
        calendarResult,
        vratFestivalResult,
        "Both modules must receive the same cached canonical Panchang result."
      );

      assert.equal(calendarResult.date, date);

      assert.ok(
        calendarResult.calculation?.selectedEngine,
        "Canonical result must identify the selected astronomy engine."
      );
    } finally {
      resetCommonAstronomyForTests();
    }
  }
);
