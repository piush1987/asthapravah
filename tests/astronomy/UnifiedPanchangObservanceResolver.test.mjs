
import test from "node:test";
import assert from "node:assert/strict";

import {
  attachObservancePeriods,
} from "../../lib/astronomy/ObservancePeriodBuilder.js";
import {
  createUnifiedPanchangObservanceResolver,
  getUnifiedFestivalMetadata,
  getUnifiedFestivalCategories,
  resolveUnifiedObservances,
} from "../../lib/astronomy/UnifiedPanchangObservanceResolver.js";

import {
  VRAT_FESTIVAL_MASTER,
  getVratFestivalRule,
  resolveNationalCivilDate,
} from "../../data/vratFestivals.js";

const TEST_ENGINE = "TEST";

function createAstronomy(overrides = {}) {
  return {
    engine: TEST_ENGINE,
    status: "success",
    isFallback: false,
    month: { name: "magha" },
    tithiIndex: 11,
    paksha: "shukla",
    ...overrides,
  };
}

function resolve(date, astronomy, metadata) {
  return resolveUnifiedObservances({
    date,
    astronomy,
    ...(metadata ? { metadata } : {}),
  });
}

// Regional events such as Vishu, Onam and Pongal must also be
// testable independently of the default Uttar Pradesh location.
const fullCatalogResolver = createUnifiedPanchangObservanceResolver({
  getFestivalMetadata: () => VRAT_FESTIVAL_MASTER,
});

function resolveFullCatalog(date, astronomy) {
  return fullCatalogResolver.resolveObservances({
    date,
    astronomy,
  });
}

function getEvent(id, events = getUnifiedFestivalMetadata()) {
  return events.find((event) => event.id === id);
}

function getRuleType(rule) {
  return String(rule?.type ?? "")
    .toLowerCase()
    .replace(/_/g, "-");
}

function getDateAfter(date) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

// --------------------------------------------------
// 1. Module and public API
// --------------------------------------------------

test("exports all public Resolver functions", () => {
  assert.equal(
    typeof createUnifiedPanchangObservanceResolver,
    "function"
  );

  assert.equal(typeof getUnifiedFestivalMetadata, "function");
  assert.equal(typeof getUnifiedFestivalCategories, "function");
  assert.equal(typeof resolveUnifiedObservances, "function");
});

test("default Resolver returns an array of catalog events", () => {
  const metadata = getUnifiedFestivalMetadata();

  assert.ok(Array.isArray(metadata));
  assert.ok(metadata.length > 0);
});

test("festival categories are returned as an array", () => {
  const categories = getUnifiedFestivalCategories();

  assert.ok(Array.isArray(categories));
  assert.ok(categories.length > 0);
});

// --------------------------------------------------
// 2. Catalog integrity
// --------------------------------------------------

test("every master catalog record has a unique ID", () => {
  const ids = VRAT_FESTIVAL_MASTER.map((event) => event.id);

  assert.ok(ids.every(Boolean));
  assert.equal(new Set(ids).size, ids.length);
});

test("every catalog record has an image and fallback image", () => {
  for (const event of VRAT_FESTIVAL_MASTER) {
    assert.ok(event.media?.image, `Missing image: ${event.id}`);

    assert.ok(
      event.media?.fallbackImage,
      `Missing fallback image: ${event.id}`
    );

    assert.ok(
      event.media.image.startsWith("/images/festivals/"),
      `Invalid image path: ${event.id}`
    );
  }
});

test("every active catalog record has valid names", () => {
  for (const event of VRAT_FESTIVAL_MASTER.filter((item) => item.active)) {
    assert.ok(event.name?.hi, `Missing Hindi name: ${event.id}`);
    assert.ok(event.name?.en, `Missing English name: ${event.id}`);
  }
});

// --------------------------------------------------
// 3. National civil date rules
// --------------------------------------------------

test("Republic Day matches its configured civil date", () => {
  const date = resolveNationalCivilDate("republic-day", 2026);

  assert.ok(date);

  const events = resolve(date, createAstronomy());
  assert.ok(getEvent("republic-day", events));
});

test("Gandhi Jayanti matches its configured civil date", () => {
  const date = resolveNationalCivilDate("gandhi-jayanti", 2026);

  assert.ok(date);

  const events = resolve(date, createAstronomy());
  assert.ok(getEvent("gandhi-jayanti", events));
});

test("national civil events do not match the following day", () => {
  const cases = [
    { id: "republic-day", date: "2026-01-26" },
    { id: "gandhi-jayanti", date: "2026-10-02" },
    { id: "independence-day", date: "2026-08-15" },
  ];

  for (const item of cases) {
    const events = resolve(
      getDateAfter(item.date),
      createAstronomy()
    );

    assert.equal(
      Boolean(getEvent(item.id, events)),
      false,
      `${item.id} incorrectly matched the following day`
    );
  }
});

// --------------------------------------------------
// 4. Date validation
// --------------------------------------------------

test("valid ISO date is accepted", () => {
  assert.doesNotThrow(() => {
    resolve("2026-01-26", createAstronomy());
  });
});

test("invalid calendar date is rejected", () => {
  assert.throws(() => {
    resolve("2026-02-30", createAstronomy());
  });
});

test("invalid date format is rejected", () => {
  assert.throws(() => {
    resolve("26-01-2026", createAstronomy());
  });
});

// --------------------------------------------------
// 5. Legacy metadata compatibility
// --------------------------------------------------

test("legacy metadata format remains supported", () => {
  const resolver = createUnifiedPanchangObservanceResolver({
    getFestivalMetadata: () => [],
  });

  const events = resolver.resolveObservances({
    date: "2026-01-01",
    astronomy: createAstronomy(),
    metadata: [
      {
        id: "legacy-ekadashi",
        title: "Legacy Ekadashi",
        months: ["magha"],
        tithiIndices: [11],
        priority: 10,
        image_url: "/legacy.webp",
        ruleNote: "Legacy test rule",
      },
    ],
  });

  const event = getEvent("legacy-ekadashi", events);

  assert.ok(event);
  assert.equal(event.title, "Legacy Ekadashi");
  assert.equal(event.image_url, "/legacy.webp");
  assert.equal(event.ruleNote, "Legacy test rule");
});

test("legacy output contract fields are preserved", () => {
  const resolver = createUnifiedPanchangObservanceResolver({
    getFestivalMetadata: () => [],
  });

  const events = resolver.resolveObservances({
    date: "2026-01-01",
    astronomy: createAstronomy(),
    metadata: [
      {
        id: "legacy-contract",
        title: "Legacy Contract",
        months: ["magha"],
        tithiIndices: [11],
      },
    ],
  });

  const event = getEvent("legacy-contract", events);

  assert.ok(event);

  const requiredFields = [
    "eventId",
    "id",
    "date",
    "title",
    "titleEn",
    "category",
    "priority",
    "image_url",
    "monthIndex",
    "paksha",
    "tithiIndex",
    "dateBasis",
    "matchedBy",
    "specialRuleRequired",
    "calculationStatus",
    "calculationReason",
    "ruleNote",
    "normalRule",
    "specialRule",
    "paranaRule",
    "paranaRuleId",
    "eventType",
    "verificationStatus",
    "monthSystem",
    "astronomy",
  ];

  for (const field of requiredFields) {
    assert.ok(
      Object.hasOwn(event, field),
      `Legacy output field missing: ${field}`
    );
  }
});

test("Ekadashi events preserve their linked Parana rules", () => {
  const cases = [
    {
      id: "kamada-ekadashi",
      month: "chaitra",
      paksha: "shukla",
      specialRuleId: "ekadashi-parana",
    },
    {
      id: "nirjala-ekadashi",
      month: "jyeshtha",
      paksha: "shukla",
      specialRuleId: "nirjala-ekadashi",
    },
  ];

  for (const item of cases) {
    const catalogEvent = getEvent(item.id, VRAT_FESTIVAL_MASTER);

    assert.ok(catalogEvent, `Missing catalog event: ${item.id}`);

    const definition = getVratFestivalRule(catalogEvent);

    assert.ok(definition, `Missing rule definition: ${item.id}`);

    assert.equal(
      definition.specialRule?.id,
      item.specialRuleId,
      `Incorrect special rule: ${item.id}`
    );

    assert.equal(
      definition.paranaRuleId,
      "ekadashi-parana",
      `Incorrect Parana rule ID: ${item.id}`
    );

    assert.equal(
      getRuleType(definition.paranaRule),
      "parana",
      `Invalid Parana rule type: ${item.id}`
    );

    assert.equal(
      definition.paranaRule.id,
      "ekadashi-parana"
    );

    const astronomy = createAstronomy({
      month: { name: item.month },
      paksha: item.paksha,
      tithiIndex: 10,
    });

    const events = resolveFullCatalog("2026-04-01", astronomy);
    const matchedEvent = getEvent(item.id, events);

    assert.ok(
      matchedEvent,
      `Ekadashi event did not resolve: ${item.id}`
    );

    assert.equal(
      matchedEvent.paranaRuleId,
      "ekadashi-parana",
      `Resolved event lost Parana rule ID: ${item.id}`
    );

    assert.equal(
      getRuleType(matchedEvent.paranaRule),
      "parana",
      `Resolved event lost Parana rule: ${item.id}`
    );
  }
});

// --------------------------------------------------
// 6. Unruled event protection
// --------------------------------------------------

test("events without normal or special rules do not match automatically", () => {
  const catalog = getUnifiedFestivalMetadata();

  const unruled = catalog.filter((event) => {
    const definition = getVratFestivalRule(event);

    return (
      definition &&
      !definition.normalRule &&
      !definition.specialRule &&
      !["national-civil", "national-civil-jayanti"].includes(
        event.eventType
      )
    );
  });

  const events = resolve(
    "2026-01-15",
    createAstronomy({
      month: { name: "magha" },
      tithiIndex: 15,
    })
  );

  for (const event of unruled) {
    assert.equal(
      Boolean(getEvent(event.id, events)),
      false,
      `Unruled event incorrectly matched: ${event.id}`
    );
  }
});

// --------------------------------------------------
// 7. Special solar ingress rules
// --------------------------------------------------

test("solar ingress rules match only the expected sign and date", () => {
  const solarEvents = VRAT_FESTIVAL_MASTER.filter((event) => {
    const definition = getVratFestivalRule(event);
    const type = getRuleType(definition?.specialRule);

    return type === "solar-ingress";
  });

  assert.ok(solarEvents.length > 0, "No solar-ingress events found");

  for (const event of solarEvents) {
    const definition = getVratFestivalRule(event);
    const rule = definition.specialRule;

    const sign =
      rule.sign ??
      rule.solarIngress ??
      event.solarIngress;

    assert.ok(sign, `Missing ingress sign: ${event.id}`);

    const date = "2026-01-14";

    const correctAstronomy = createAstronomy({
      solarIngress: {
        sign,
        localDate: date,
      },
    });

    assert.ok(
      getEvent(
        event.id,
        resolveFullCatalog(date, correctAstronomy)
      ),
      `${event.id} did not match its expected ingress`
    );

    assert.equal(
      Boolean(
        getEvent(
          event.id,
          resolveFullCatalog(
            getDateAfter(date),
            correctAstronomy
          )
        )
      ),
      false,
      `${event.id} matched an incorrect ingress date`
    );

    const wrongSign =
      sign === "aries" ? "capricorn" : "aries";

    const wrongSignAstronomy = createAstronomy({
      solarIngress: {
        sign: wrongSign,
        localDate: date,
      },
    });

    assert.equal(
      Boolean(
        getEvent(
          event.id,
          resolveFullCatalog(date, wrongSignAstronomy)
        )
      ),
      false,
      `${event.id} matched an incorrect solar ingress sign`
    );
  }
});

// --------------------------------------------------
// 8. Onam matching
// --------------------------------------------------

test("Onam requires both solar month and nakshatra", () => {
  const onamEvents = VRAT_FESTIVAL_MASTER.filter((event) => {
    const definition = getVratFestivalRule(event);

    return (
      getRuleType(definition?.specialRule) ===
      "solar-month-nakshatra"
    );
  });

  assert.ok(
    onamEvents.length > 0,
    "Onam special rule is not linked to a catalog event"
  );

  for (const event of onamEvents) {
    const rule = getVratFestivalRule(event).specialRule;
    const date = "2026-08-20";

    const correctAstronomy = createAstronomy({
      solarMonth: { name: rule.solarMonth },
      nakshatra: { name: rule.nakshatra },
    });

    assert.ok(
      getEvent(
        event.id,
        resolveFullCatalog(date, correctAstronomy)
      ),
      `${event.id} failed correct Onam matching`
    );

    const wrongNakshatra = createAstronomy({
      solarMonth: { name: rule.solarMonth },
      nakshatra: { name: "ashwini" },
    });

    assert.equal(
      Boolean(
        getEvent(
          event.id,
          resolveFullCatalog(date, wrongNakshatra)
        )
      ),
      false,
      `${event.id} matched an incorrect nakshatra`
    );

    const wrongSolarMonth = createAstronomy({
      solarMonth: { name: "wrong-solar-month" },
      nakshatra: { name: rule.nakshatra },
    });

    assert.equal(
      Boolean(
        getEvent(
          event.id,
          resolveFullCatalog(date, wrongSolarMonth)
        )
      ),
      false,
      `${event.id} matched an incorrect solar month`
    );
  }
});

// --------------------------------------------------
// 9. Pongal sequence
// --------------------------------------------------

test("Pongal sequence requires its solar ingress", () => {
  const pongalEvents = VRAT_FESTIVAL_MASTER.filter((event) => {
    const definition = getVratFestivalRule(event);

    return (
      getRuleType(definition?.specialRule) ===
      "multi-day-solar-festival"
    );
  });

  assert.ok(
    pongalEvents.length > 0,
    "Pongal sequence special rule is not linked to a catalog event"
  );

  for (const event of pongalEvents) {
    const rule = getVratFestivalRule(event).specialRule;
    const date = "2026-01-14";

    const sign =
      rule.solarIngress ??
      event.solarIngress ??
      "capricorn";

    const correctAstronomy = createAstronomy({
      solarIngress: {
        sign,
        localDate: date,
      },
    });

    assert.ok(
      getEvent(
        event.id,
        resolveFullCatalog(date, correctAstronomy)
      ),
      `${event.id} failed correct Pongal ingress matching`
    );

    assert.equal(
      Boolean(
        getEvent(
          event.id,
          resolveFullCatalog(
            getDateAfter(date),
            correctAstronomy
          )
        )
      ),
      false,
      `${event.id} matched an incorrect Pongal date`
    );

    const wrongSign = createAstronomy({
      solarIngress: {
        sign: sign === "aries" ? "capricorn" : "aries",
        localDate: date,
      },
    });

    assert.equal(
      Boolean(
        getEvent(
          event.id,
          resolveFullCatalog(date, wrongSign)
        )
      ),
      false,
      `${event.id} matched an incorrect Pongal ingress sign`
    );
  }
});

// --------------------------------------------------
// 10. Special-rule selection regression
// --------------------------------------------------

test("Mahashivratri uses its special tithi instead of incorrect normal fallback", () => {
  const event = getEvent("mahashivratri", VRAT_FESTIVAL_MASTER);

  assert.ok(event, "Mahashivratri catalog event not found");

  const definition = getVratFestivalRule(event);

  assert.ok(definition?.specialRule);
  assert.equal(Number(definition.specialRule.tithi), 28);

const astronomy = createAstronomy({
  month: { name: "phalguna" },
  paksha: "krishna",
  tithiIndex: 28,
});

const events = resolveFullCatalog("2026-02-15", astronomy);

const matched = getEvent("mahashivratri", events);

assert.ok(matched);
assert.equal(matched.tithiIndex, 28);
assert.equal(matched.specialRuleRequired, true);

});
// --------------------------------------------------
// 11. Chaitra and Sharad Navratri month regression
// --------------------------------------------------

test("Chaitra Navratri matches Chaitra month, not Ashwina", () => {
  const event = getEvent("chaitra-navratri", VRAT_FESTIVAL_MASTER);

  assert.ok(event, "Chaitra Navratri catalog event not found");

  const definition = getVratFestivalRule(event);

  assert.ok(definition?.normalRule);
  assert.ok(definition?.specialRule);

  const chaitraAstronomy = createAstronomy({
  month: { name: "chaitra" },
  paksha: "shukla",
  tithiIndex: 0,
});

  const chaitraEvents = resolveFullCatalog(
    "2026-03-20",
    chaitraAstronomy
  );

  assert.ok(
    getEvent("chaitra-navratri", chaitraEvents),
    "Chaitra Navratri must match Chaitra month"
  );

  const ashwinaAstronomy = createAstronomy({
  month: { name: "ashwina" },
  paksha: "shukla",
  tithiIndex: 0,
});

  const ashwinaEvents = resolveFullCatalog(
    "2026-10-11",
    ashwinaAstronomy
  );

  assert.equal(
    Boolean(getEvent("chaitra-navratri", ashwinaEvents)),
    false,
    "Chaitra Navratri must not match Ashwina month"
  );
});

test("Sharad Navratri matches Ashwina month, not Chaitra", () => {
  const event = getEvent("sharad-navratri", VRAT_FESTIVAL_MASTER);

  assert.ok(event, "Sharad Navratri catalog event not found");

  const definition = getVratFestivalRule(event);

  assert.ok(definition?.normalRule);
  assert.ok(definition?.specialRule);

  const ashwinaAstronomy = createAstronomy({
  month: { name: "ashwina" },
  paksha: "shukla",
  tithiIndex: 0,
});

  const ashwinaEvents = resolveFullCatalog(
    "2026-10-11",
    ashwinaAstronomy
  );

  assert.ok(
    getEvent("sharad-navratri", ashwinaEvents),
    "Sharad Navratri must match Ashwina month"
  );

  const chaitraAstronomy = createAstronomy({
  month: { name: "chaitra" },
  paksha: "shukla",
  tithiIndex: 0,
});

  const chaitraEvents = resolveFullCatalog(
    "2026-03-20",
    chaitraAstronomy
  );

  assert.equal(
    Boolean(getEvent("sharad-navratri", chaitraEvents)),
    false,
    "Sharad Navratri must not match Chaitra month"
  );
});

test("shared Navratri special rule does not hardcode Ashwina month", () => {
  const chaitra = getEvent("chaitra-navratri", VRAT_FESTIVAL_MASTER);
  const sharad = getEvent("sharad-navratri", VRAT_FESTIVAL_MASTER);

  assert.ok(chaitra, "Chaitra Navratri not found");
  assert.ok(sharad, "Sharad Navratri not found");

  const chaitraRule = getVratFestivalRule(chaitra);
  const sharadRule = getVratFestivalRule(sharad);

  assert.equal(
    chaitraRule.specialRule.id,
    sharadRule.specialRule.id,
    "Both Navratri events should use the shared special rule"
  );

  assert.equal(
    Object.hasOwn(chaitraRule.specialRule, "month"),
    false,
    "Shared Navratri special rule must not hardcode Chaitra or Ashwina month"
  );
});
// --------------------------------------------------
// 11. Output metadata and astronomy status
// --------------------------------------------------

test("matched events preserve astronomy engine status", () => {
  const date = resolveNationalCivilDate("republic-day", 2026);

  const astronomy = {
    engine: "TEST_ENGINE",
    status: "success",
    isFallback: true,
  };

  const event = getEvent(
    "republic-day",
    resolve(date, astronomy)
  );

  assert.ok(event);
  assert.equal(event.astronomy.engine, "TEST_ENGINE");
  assert.equal(event.astronomy.status, "success");
  assert.equal(event.astronomy.isFallback, true);
});

test("matched events preserve image and fallback image paths", () => {
  const date = resolveNationalCivilDate("republic-day", 2026);

  const event = getEvent(
    "republic-day",
    resolve(date, createAstronomy())
  );

  assert.ok(event);
  assert.ok(event.image_url);
  assert.ok(event.fallbackImage);
  assert.ok(event.imageAlt);
});

// --------------------------------------------------
// 12. Sorting and result integrity
// --------------------------------------------------

test("resolved results are returned as an array", () => {
  const events = resolve("2026-01-15", createAstronomy());

  assert.ok(Array.isArray(events));
});

test("resolved events have unique IDs", () => {
  const events = resolve("2026-01-15", createAstronomy());

  const ids = events.map((event) => event.id);

  assert.equal(new Set(ids).size, ids.length);
});


// --------------------------------------------------
// 13. Special Rule Evaluator integration
// --------------------------------------------------

function createMahashivratriAstronomy({
  tithiStart = "2026-02-15T17:00:00.000Z",
  tithiEnd = "2026-02-15T20:00:00.000Z",
  nishithaStart = "2026-02-15T18:00:00.000Z",
  nishithaEnd = "2026-02-15T19:00:00.000Z",
  includeRequiredData = true,
} = {}) {
  return createAstronomy({
    month: { name: "phalguna" },
    paksha: "krishna",
    tithiIndex: 28,

    ...(includeRequiredData
      ? {
          events: {
            sunset: {
              status: "FOUND",
              utc: "2026-02-15T12:30:00.000Z",
            },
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
            nishithaMuhurta: {
              status: "FOUND",
              startUtc: nishithaStart,
              endUtc: nishithaEnd,
            },
          },
        }
      : {}),
  });
}

test(
  "special-rule integration confirms Mahashivratri when tithi overlaps Nishitha",
  () => {
    const events = resolveFullCatalog(
      "2026-02-15",
      createMahashivratriAstronomy()
    );

    const event = getEvent("mahashivratri", events);

    assert.ok(event, "Mahashivratri event was not resolved");

    assert.equal(event.specialRuleRequired, true);
    assert.equal(event.calculationStatus, "confirmed");

    assert.equal(
      event.specialRuleResult?.status,
      "confirmed"
    );

    assert.equal(
      event.specialRuleResult?.reason,
      "TITHI_OVERLAPS_REQUIRED_PERIOD"
    );

    assert.equal(
      event.calculationReason,
      event.specialRuleResult.reason
    );
  }
);

test(
  "special-rule integration returns pending when required astronomy data is missing",
  () => {
    const events = resolveFullCatalog(
      "2026-02-15",
      createMahashivratriAstronomy({
        includeRequiredData: false,
      })
    );

    const event = getEvent("mahashivratri", events);

    assert.ok(event, "Mahashivratri candidate was not resolved");

    assert.equal(event.calculationStatus, "pending");

    assert.equal(
      event.specialRuleResult?.status,
      "pending"
    );

    assert.equal(
      event.specialRuleResult?.reason,
      "REQUIRED_DATA_NOT_AVAILABLE"
    );

    assert.ok(
      event.specialRuleResult.missing.includes("tithiStart")
    );
  }
);

test(
  "special-rule integration returns not-applicable when tithi does not overlap Nishitha",
  () => {
    const events = resolveFullCatalog(
      "2026-02-15",
      createMahashivratriAstronomy({
        tithiStart: "2026-02-15T10:00:00.000Z",
        tithiEnd: "2026-02-15T11:00:00.000Z",
      })
    );

    const event = getEvent("mahashivratri", events);

    assert.ok(event, "Mahashivratri candidate was not resolved");

    assert.equal(
      event.calculationStatus,
      "not-applicable"
    );

    assert.equal(
      event.specialRuleResult?.status,
      "not-applicable"
    );

    assert.equal(
      event.specialRuleResult?.reason,
      "TITHI_DOES_NOT_OVERLAP_REQUIRED_PERIOD"
    );
  }
);

test(
  "special-rule integration preserves unsupported Pongal sequence status",
  () => {
    const date = "2026-01-14";

    const astronomy = createAstronomy({
      month: { name: "magha" },

      solarIngress: {
        sign: "capricorn",
        localDate: date,
      },

      specialRuleData: {
        solarIngress: {
          sign: "capricorn",
        },

        ingressTime: {
          status: "FOUND",
          utc: "2026-01-14T08:00:00.000Z",
        },
      },
    });

    const events = resolveFullCatalog(date, astronomy);

    const pongal = VRAT_FESTIVAL_MASTER.find((event) => {
      return (
        getRuleType(getVratFestivalRule(event)?.specialRule) ===
        "multi-day-solar-festival"
      );
    });

    assert.ok(pongal, "Pongal catalog event was not found");

    const event = getEvent(pongal.id, events);

    assert.ok(event, "Pongal candidate was not resolved");

    assert.equal(
      event.calculationStatus,
      "unsupported"
    );

    assert.equal(
      event.specialRuleResult?.status,
      "unsupported"
    );

    assert.equal(
      event.specialRuleResult?.reason,
      "MULTI_DAY_SEQUENCE_REQUIRES_SEQUENCE_EVALUATOR"
    );
  }
);

// --------------------------------------------------
// 13A. Navratri Ghatasthapana test fixtures
// --------------------------------------------------

function createNavratriAstronomy({
  month,
  tithiStart = "2026-03-20T01:00:00.000Z",
  tithiEnd = "2026-03-20T02:00:00.000Z",
  sunriseUtc = "2026-03-20T00:30:00.000Z",
  sunsetUtc = "2026-03-20T12:30:00.000Z",
  includeSunrise = true,
  includeSunset = true,
} = {}) {
  return attachObservancePeriods({
    astronomy: createAstronomy({
      month: { name: month },
      paksha: "shukla",
      tithiIndex: 0,

      events: {
        ...(includeSunrise
          ? {
              sunrise: {
                status: "FOUND",
                utc: sunriseUtc,
              },
            }
          : {}),

        ...(includeSunset
          ? {
              sunset: {
                status: "FOUND",
                utc: sunsetUtc,
              },
            }
          : {}),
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
    }),
  });
}

test(
  "Ghatasthapana confirms Chaitra Navratri when Pratipada overlaps Pratah Muhurta",
  () => {
    const date = "2026-03-20";

    const astronomy = createNavratriAstronomy({
      month: "chaitra",
    });

    const events = resolveFullCatalog(date, astronomy);

    const event = getEvent("chaitra-navratri", events);

    assert.ok(event, "Chaitra Navratri candidate was not resolved");

    assert.equal(event.specialRuleRequired, true);

    assert.equal(
      event.specialRuleResult?.status,
      "confirmed"
    );

    assert.equal(
      event.specialRuleResult?.reason,
      "TITHI_OVERLAPS_REQUIRED_PERIOD"
    );

    assert.equal(event.calculationStatus, "confirmed");
  }
);

test(
  "Ghatasthapana confirms Sharad Navratri using the same Pratah Muhurta rule",
  () => {
    const date = "2026-10-11";

    const astronomy = createNavratriAstronomy({
  month: "ashwina",
  tithiStart: "2026-10-11T01:00:00.000Z",
  tithiEnd: "2026-10-11T02:00:00.000Z",
  sunriseUtc: "2026-10-11T00:30:00.000Z",
  sunsetUtc: "2026-10-11T12:30:00.000Z",
});

    const events = resolveFullCatalog(date, astronomy);

    const event = getEvent("sharad-navratri", events);

    assert.ok(event, "Sharad Navratri candidate was not resolved");

    assert.equal(event.specialRuleRequired, true);

    assert.equal(
      event.specialRuleResult?.status,
      "confirmed"
    );

    assert.equal(
      event.specialRuleResult?.reason,
      "TITHI_OVERLAPS_REQUIRED_PERIOD"
    );

    assert.equal(event.calculationStatus, "confirmed");
  }
);

test(
  "Ghatasthapana does not confirm when Pratipada does not overlap Pratah Muhurta",
  () => {
    const date = "2026-03-20";

    const astronomy = createNavratriAstronomy({
  month: "chaitra",
  tithiStart: "2026-03-20T05:00:00.000Z",
  tithiEnd: "2026-03-20T06:00:00.000Z",
});

    const events = resolveFullCatalog(date, astronomy);

    const event = getEvent("chaitra-navratri", events);

    assert.ok(event, "Chaitra Navratri candidate was not resolved");

    assert.equal(
      event.specialRuleResult?.status,
      "not-applicable"
    );

    assert.equal(
      event.specialRuleResult?.reason,
      "TITHI_DOES_NOT_OVERLAP_REQUIRED_PERIOD"
    );

    assert.equal(event.calculationStatus, "not-applicable");
  }
);

test(
  "Ghatasthapana remains pending when sunrise and sunset are unavailable",
  () => {
    const date = "2026-03-20";

    const astronomy = createNavratriAstronomy({
      month: "chaitra",
      includeSunrise: false,
      includeSunset: false,
    });

    const events = resolveFullCatalog(date, astronomy);

    const event = getEvent("chaitra-navratri", events);

    assert.ok(event, "Chaitra Navratri candidate was not resolved");

    assert.equal(
      event.specialRuleResult?.status,
      "pending"
    );

    assert.equal(event.calculationStatus, "pending");
  }
);

// --------------------------------------------------
// 14. Separate Festival and Parana validation
// --------------------------------------------------

test(
  "regular Ekadashi keeps festival candidate and Parana validation separate",
  () => {
    const date = "2026-04-01";

    const astronomy = createAstronomy({
      month: { name: "chaitra" },
      paksha: "shukla",
      tithiIndex: 10,
    });

    const events = resolveFullCatalog(date, astronomy);

    const event = getEvent("kamada-ekadashi", events);

    assert.ok(event, "Kamada Ekadashi was not resolved");

    console.log(
  "[KAMADA EKADASHI EVENT]",
  JSON.stringify(event, null, 2)
);

    assert.equal(
      event.specialRuleRequired,
      false
    );

    assert.equal(
  event.calculationStatus,
  "pending"
);

assert.equal(
  event.calculationReason,
  "PARANA_REQUIRES_SEPARATE_PARANA_DATE_VALIDATION"
);

    assert.equal(
      event.paranaRuleId,
      "ekadashi-parana"
    );

    assert.equal(
      getRuleType(event.paranaRule),
      "parana"
    );

    assert.equal(
      event.paranaResult?.status,
      "pending"
    );

    assert.equal(
      event.paranaResult?.reason,
      "PARANA_REQUIRES_SEPARATE_PARANA_DATE_VALIDATION"
    );
  }
);

// CANONICAL SOLAR INGRESS REGRESSION TESTS


test(
  "canonical Solar Ingress data resolves from specialRuleData",
  () => {
    const solarEvents = VRAT_FESTIVAL_MASTER.filter((event) => {
      const rule = getVratFestivalRule(event)?.specialRule;
      return getRuleType(rule) === "solar-ingress";
    });

    assert.ok(solarEvents.length > 0);

    const date = "2026-01-14";

    for (const event of solarEvents) {
      const rule = getVratFestivalRule(event).specialRule;

      const expectedSign =
        rule.sign ??
        rule.solarIngress ??
        event.solarIngress;

      assert.ok(expectedSign, `Missing sign: ${event.id}`);

      const astronomy = createAstronomy({
        specialRuleData: {
          solarIngress: {
            status: "FOUND",
            sign: expectedSign,
          },
          ingressTime: {
            status: "FOUND",
            utc: "2026-01-13T20:00:00.000Z",
          },
        },
      });

      const events = resolveFullCatalog(date, astronomy);

      assert.ok(
        getEvent(event.id, events),
        `${event.id} did not resolve from canonical specialRuleData`
      );
    }
  }
);

test(
  "canonical Solar Ingress uses the local timezone date derived from UTC",
  () => {
    const solarEvents = VRAT_FESTIVAL_MASTER.filter((event) => {
      return (
        getRuleType(
          getVratFestivalRule(event)?.specialRule
        ) === "solar-ingress"
      );
    });

    assert.ok(solarEvents.length > 0);

    for (const event of solarEvents) {
      const rule = getVratFestivalRule(event).specialRule;

      const expectedSign =
        rule.sign ??
        rule.solarIngress ??
        event.solarIngress;

      const astronomy = createAstronomy({
        specialRuleData: {
          solarIngress: {
            status: "FOUND",
            sign: expectedSign,
          },
          ingressTime: {
            status: "FOUND",
            utc: "2026-01-13T20:00:00.000Z",
          },
        },
      });

      const correctDateEvents = resolveFullCatalog(
        "2026-01-14",
        astronomy
      );

      assert.ok(
        getEvent(event.id, correctDateEvents),
        `${event.id} failed Asia/Kolkata local-date matching`
      );

      const wrongDateEvents = resolveFullCatalog(
        "2026-01-15",
        astronomy
      );

      assert.equal(
        Boolean(getEvent(event.id, wrongDateEvents)),
        false,
        `${event.id} incorrectly matched the following local date`
      );
    }
  }
);

test(
  "canonical Solar Ingress does not match without a FOUND ingress timestamp",
  () => {
    const solarEvents = VRAT_FESTIVAL_MASTER.filter((event) => {
      return (
        getRuleType(
          getVratFestivalRule(event)?.specialRule
        ) === "solar-ingress"
      );
    });

    assert.ok(solarEvents.length > 0);

    for (const event of solarEvents) {
      const rule = getVratFestivalRule(event).specialRule;

      const expectedSign =
        rule.sign ??
        rule.solarIngress ??
        event.solarIngress;

      const astronomy = createAstronomy({
        specialRuleData: {
          solarIngress: {
            status: "FOUND",
            sign: expectedSign,
          },
          ingressTime: {
            status: "NOT_AVAILABLE",
            utc: null,
          },
        },
      });

      const events = resolveFullCatalog(
        "2026-01-14",
        astronomy
      );

      assert.equal(
        Boolean(getEvent(event.id, events)),
        false,
        `${event.id} matched without a valid ingress timestamp`
      );
    }
  }
);
