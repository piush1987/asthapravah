
import test from "node:test";
import assert from "node:assert/strict";

import {
  resolveParanaRule,
} from "../../lib/astronomy/specialRules/ParanaRuleResolver.js";

const RULE = Object.freeze({
  id: "ekadashi-parana",
  type: "parana",
  resolve: "next-dwadashi-after-sunrise",
  requires: ["tithiStart", "tithiEnd", "sunrise"],
});

function createAstronomy({
  date = "2026-12-18",
  tithi = "Shukla Dwadashi",
  tithiStart = "2026-12-17T20:00:00.000Z",
  tithiEnd = "2026-12-18T10:00:00.000Z",
  sunrise = "2026-12-18T00:30:00.000Z",
  engine = "ephemera",
} = {}) {
  return {
    date,
    calculation: {
      selectedEngine: engine,
    },
    tithi: {
      name: tithi,
    },
    specialRuleData: {
      tithiStart: {
        status: "FOUND",
        utc: tithiStart,
      },
      tithiEnd: {
        status: "FOUND",
        utc: tithiEnd,
      },
    },
    events: {
      sunrise: {
        status: "FOUND",
        utc: sunrise,
      },
    },
  };
}

function resolve({
  festivalDate = "2026-12-17",
  paranaDate = "2026-12-18",
  paranaAstronomy = createAstronomy(),
  festivalAstronomy = createAstronomy({
    date: "2026-12-17",
    tithi: "Shukla Ekadashi",
  }),
} = {}) {
  return resolveParanaRule({
    rule: RULE,
    festivalDate,
    festivalAstronomy,
    paranaDate,
    paranaAstronomy,
    timezone: "Asia/Kolkata",
  });
}

test(
  "confirms Parana when Dwadashi is present at sunrise",
  () => {
    const result = resolve();

    assert.equal(result.status, "confirmed");
    assert.equal(
      result.reason,
      "NEXT_DWADASHI_PARANA_WINDOW_VALIDATED"
    );
    assert.equal(result.paranaDate, "2026-12-18");
    assert.equal(result.ruleId, RULE.id);

    assert.equal(
      result.paranaStartUtc,
      "2026-12-18T00:30:00.000Z"
    );

    assert.equal(
      result.paranaEndUtc,
      "2026-12-18T10:00:00.000Z"
    );
  }
);

test(
  "limits Parana window to the end of the local Parana date",
  () => {
    const result = resolve({
      paranaAstronomy: createAstronomy({
        tithiEnd: "2026-12-18T20:00:00.000Z",
      }),
    });

    assert.equal(result.status, "confirmed");

    // Asia/Kolkata next local midnight:
    // 2026-12-19 00:00 IST = 2026-12-18 18:30 UTC.
    assert.equal(
      result.paranaEndUtc,
      "2026-12-18T18:30:00.000Z"
    );
  }
);

test(
  "does not confirm when Dwadashi is absent at sunrise",
  () => {
    const result = resolve({
      paranaAstronomy: createAstronomy({
        tithi: "Shukla Trayodashi",
      }),
    });

    assert.equal(result.status, "pending");
    assert.equal(
      result.reason,
      "NEXT_DWADASHI_NOT_CONFIRMED"
    );
  }
);

test(
  "does not confirm when Dwadashi starts after sunrise",
  () => {
    const result = resolve({
      paranaAstronomy: createAstronomy({
        tithiStart: "2026-12-18T01:00:00.000Z",
        tithiEnd: "2026-12-18T10:00:00.000Z",
      }),
    });

    assert.equal(result.status, "pending");
    assert.equal(
      result.reason,
      "DWADASHI_NOT_PRESENT_AT_SUNRISE"
    );
  }
);

test(
  "rejects astronomy payload belonging to another Parana date",
  () => {
    const result = resolve({
      paranaAstronomy: createAstronomy({
        date: "2026-12-19",
      }),
    });

    assert.equal(result.status, "pending");
    assert.equal(
      result.reason,
      "PARANA_ASTRONOMY_DATE_MISMATCH"
    );
  }
);

test(
  "does not require the same engine across separate civil dates",
  () => {
    const result = resolve({
      festivalAstronomy: createAstronomy({
        date: "2026-12-17",
        tithi: "Shukla Ekadashi",
        engine: "swiss-ephemeris",
      }),
      paranaAstronomy: createAstronomy({
        engine: "ephemera",
      }),
    });

    assert.equal(result.status, "confirmed");
    assert.equal(result.engine, "ephemera");
  }
);

test(
  "does not confirm when Sunrise is on another local date",
  () => {
    const result = resolve({
      paranaAstronomy: createAstronomy({
        sunrise: "2026-12-18T20:00:00.000Z",
      }),
    });

    assert.equal(result.status, "pending");
    assert.equal(
      result.reason,
      "PARANA_SUNRISE_DATE_MISMATCH"
    );
  }
);

test(
  "returns pending when required Parana boundaries are unavailable",
  () => {
    const astronomy = createAstronomy();

    astronomy.specialRuleData.tithiEnd.status = "NOT_AVAILABLE";

    const result = resolve({
      paranaAstronomy: astronomy,
    });

    assert.equal(result.status, "pending");
    assert.equal(
      result.reason,
      "PARANA_REQUIRED_DATA_NOT_AVAILABLE"
    );

    assert.deepEqual(result.missing, ["tithiEnd"]);
  }
);
