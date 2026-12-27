
import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_LOCATION_PROFILE,
} from "../../data/vratFestivals.js";

import {
  getUnifiedPanchangEventService,
} from "../../lib/astronomy/createCommonAstronomy.js";

const YEAR = 2027;
const TIMEZONE = "Asia/Kolkata";
const MONTH_SYSTEM = "purnimanta";

const LOCATION = {
  ...DEFAULT_LOCATION_PROFILE,
  name: "Ambedkar Nagar, Uttar Pradesh, India",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  elevationKnown: true,
  timezone: TIMEZONE,
};

function heading(value) {
  console.log("\n");
  console.log("=".repeat(90));
  console.log(value);
  console.log("=".repeat(90));
}

function print(label, value) {
  console.log(`\n[TRACE] ${label}`);
  console.dir(value, { depth: 12, colors: false });
}

function getEventId(event) {
  return String(
    event?.eventId ??
    event?.id ??
    event?.ruleId ??
    "UNKNOWN_EVENT"
  );
}

function getEventTitle(event) {
  return String(
    event?.titleHi ??
    event?.title ??
    event?.titleEn ??
    event?.name ??
    getEventId(event)
  );
}

function getEventMonth(event) {
  const value = event?.month;

  if (typeof value === "string") return value;

  if (value && typeof value === "object") {
    return (
      value.name ??
      value.lunarMonth ??
      value.purnimanta ??
      value.amanta ??
      null
    );
  }

  return null;
}

function getAstronomy(day) {
  return day?.astronomyPayload ?? day?.astronomy ?? {};
}

function getSunrise(astronomy) {
  return (
    astronomy?.sunrise ??
    astronomy?.events?.sunrise ??
    null
  );
}

function getSunset(astronomy) {
  return (
    astronomy?.sunset ??
    astronomy?.events?.sunset ??
    null
  );
}

function getAstronomyMonth(astronomy) {
  return {
    month: astronomy?.month ?? null,
    monthSystems: astronomy?.monthSystems ?? null,
    purnimanta: astronomy?.purnimanta ?? null,
    amanta: astronomy?.amanta ?? null,
    lunarMonth: astronomy?.lunarMonth ?? null,
  };
}

function getTithiInfo(astronomy, event) {
  return {
    astronomyTithi: astronomy?.tithi ?? null,

    astronomyTithiIndex:
      astronomy?.tithi?.index ??
      astronomy?.tithiIndex ??
      null,

    astronomyPaksha:
      astronomy?.tithi?.paksha ??
      astronomy?.paksha ??
      null,

    eventTithi: event?.tithi ?? null,
    eventTithiIndex: event?.tithiIndex ?? null,
    eventPaksha: event?.paksha ?? null,
  };
}

function isNavratri(event) {
  const value = [
    getEventId(event),
    getEventTitle(event),
    event?.category,
  ]
    .join(" ")
    .toLowerCase();

  return (
    value.includes("navratri") ||
    value.includes("नवरात्र")
  );
}

function normalizeKey(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function getPeriodTrace(astronomy) {
  const period =
    astronomy?.specialRuleData?.ghatasthapanaMuhurta ??
    null;

  return {
    period,
    status: period?.status ?? null,
    startUtc: period?.startUtc ?? null,
    endUtc: period?.endUtc ?? null,
    reason: period?.reason ?? null,
  };
}

test(
  "TRACE: investigate monthly Navratri matches and repeated Vrat/Festival events",
  async () => {
    // --------------------------------------------------
    // 1. BUILD REAL ANNUAL VRAT/FESTIVAL DATASET
    // --------------------------------------------------

    heading("1. BUILD REAL ANNUAL VRAT/FESTIVAL DATASET");

    const service = getUnifiedPanchangEventService();

    const dataset = await service.getYearDataset(YEAR, {
      moduleName: "vratFestivals",
      location: LOCATION,
      timezone: TIMEZONE,
      monthSystem: MONTH_SYSTEM,
      forceRefresh: true,
    });

    assert.ok(dataset, "Annual dataset must exist.");

    assert.ok(
      Array.isArray(dataset.days),
      "Annual dataset days must be an array."
    );

    assert.ok(
      Array.isArray(dataset.events),
      "Annual dataset events must be an array."
    );

    print("DATASET SUMMARY", {
      year: dataset.year,
      moduleName: dataset.moduleName,
      monthSystem: dataset.monthSystem,
      timezone: dataset.timezone,
      totalDays: dataset.totalDays,
      totalEvents: dataset.totalEvents,
      actualDays: dataset.days.length,
      actualEvents: dataset.events.length,
      generatedAt: dataset.generatedAt,
    });

    // --------------------------------------------------
    // 2. BUILD OCCURRENCES WITH CANONICAL DAILY DATA
    // --------------------------------------------------

    heading("2. BUILD OCCURRENCES WITH CANONICAL DAILY DATA");

    const occurrences = [];

    for (const day of dataset.days) {
      const events = Array.isArray(day.events)
        ? day.events
        : [];

      const astronomy = getAstronomy(day);

      for (const event of events) {
        occurrences.push({
          date: event.date ?? day.date,
          day,
          astronomy,
          event,
        });
      }
    }

    print("DAY EVENTS VS FLAT DATASET EVENTS", {
      eventsFromDays: occurrences.length,
      eventsFromDataset: dataset.events.length,
      difference:
        occurrences.length - dataset.events.length,
    });

    // --------------------------------------------------
    // 3. MONTHLY EVENT FREQUENCY
    // --------------------------------------------------

    heading("3. MONTH-WISE FESTIVAL FREQUENCY");

    const monthlyEvents = new Map();

    for (const item of occurrences) {
      const month = String(item.date).slice(0, 7);

      if (!monthlyEvents.has(month)) {
        monthlyEvents.set(month, []);
      }

      monthlyEvents.get(month).push({
        id: getEventId(item.event),
        title: getEventTitle(item.event),
        date: item.date,
        eventMonth: getEventMonth(item.event),
        tithi: item.event?.tithi ?? null,
        paksha: item.event?.paksha ?? null,
        status: item.event?.calculationStatus ?? null,
      });
    }

    for (const [month, events] of monthlyEvents) {
      print(`MONTH ${month} (${events.length} events)`, events);
    }

    // --------------------------------------------------
    // 4. EVENT FREQUENCY ACROSS COMPLETE YEAR
    // --------------------------------------------------

    heading("4. SAME FESTIVAL APPEARING IN MULTIPLE MONTHS");

    const eventFrequency = new Map();

    for (const item of occurrences) {
      const id = getEventId(item.event);

      if (!eventFrequency.has(id)) {
        eventFrequency.set(id, {
          id,
          title: getEventTitle(item.event),
          dates: [],
          months: new Set(),
          eventMonths: new Set(),
        });
      }

      const entry = eventFrequency.get(id);

      entry.dates.push(item.date);
      entry.months.add(String(item.date).slice(0, 7));

      const eventMonth = getEventMonth(item.event);

      if (eventMonth !== null) {
        entry.eventMonths.add(String(eventMonth));
      }
    }

    const repeatedAcrossMonths = [];

    for (const entry of eventFrequency.values()) {
      if (entry.months.size > 1) {
        repeatedAcrossMonths.push({
          id: entry.id,
          title: entry.title,
          occurrenceCount: entry.dates.length,
          calendarMonths: [...entry.months].sort(),
          catalogMonths: [...entry.eventMonths],
          dates: entry.dates,
        });
      }
    }

    print(
      "EVENTS RETURNED IN MORE THAN ONE CIVIL MONTH",
      repeatedAcrossMonths
    );

    // --------------------------------------------------
    // 5. EXACT SAME EVENT DUPLICATES
    // --------------------------------------------------

    heading("5. DUPLICATE EVENT CHECK");

    const exactDuplicateGroups = new Map();

    for (const item of occurrences) {
      const id = getEventId(item.event);
      const title = getEventTitle(item.event);
      const date = item.date;

      const key = `${normalizeKey(id)}|${date}`;

      if (!exactDuplicateGroups.has(key)) {
        exactDuplicateGroups.set(key, []);
      }

      exactDuplicateGroups.get(key).push({
        id,
        title,
        date,
        eventMonth: getEventMonth(item.event),
        tithi: item.event?.tithi ?? null,
        paksha: item.event?.paksha ?? null,
        ruleId: item.event?.ruleId ?? null,
        normalRule: item.event?.normalRule ?? null,
        specialRule: item.event?.specialRule ?? null,
        status: item.event?.calculationStatus ?? null,
      });
    }

    const exactDuplicates = [
      ...exactDuplicateGroups.values(),
    ].filter((group) => group.length > 1);

    print(
      "SAME EVENT ID ON SAME DATE MORE THAN ONCE",
      exactDuplicates
    );

    const titleDateGroups = new Map();

    for (const item of occurrences) {
      const key = [
        normalizeKey(getEventTitle(item.event)),
        item.date,
      ].join("|");

      if (!titleDateGroups.has(key)) {
        titleDateGroups.set(key, []);
      }

      titleDateGroups.get(key).push({
        id: getEventId(item.event),
        title: getEventTitle(item.event),
        date: item.date,
        eventMonth: getEventMonth(item.event),
      });
    }

    const sameTitleDuplicates = [
      ...titleDateGroups.values(),
    ].filter((group) => group.length > 1);

    print(
      "SAME FESTIVAL TITLE ON SAME DATE WITH DIFFERENT IDS",
      sameTitleDuplicates
    );

    // --------------------------------------------------
    // 6. NAVRATRI OCCURRENCES
    // --------------------------------------------------

    heading("6. COMPLETE NAVRATRI MATCH TRACE");

    const navratriOccurrences = occurrences.filter(
      (item) => isNavratri(item.event)
    );

    const navratriTrace = navratriOccurrences.map(
      (item) => {
        const event = item.event;
        const astronomy = item.astronomy;

        const sunrise = getSunrise(astronomy);
        const sunset = getSunset(astronomy);

        const periodTrace = getPeriodTrace(astronomy);

        return {
          date: item.date,

          eventId: getEventId(event),
          title: getEventTitle(event),

          eventMonth: getEventMonth(event),
          eventMonthIndex: event?.monthIndex ?? null,
          eventMonthSystem: event?.monthSystem ?? null,

          eventPaksha: event?.paksha ?? null,
          eventTithi: event?.tithi ?? null,
          eventTithiIndex: event?.tithiIndex ?? null,

          normalRule: event?.normalRule ?? null,
          specialRule: event?.specialRule ?? null,
          ruleId: event?.ruleId ?? null,

          calculationStatus:
            event?.calculationStatus ?? null,

          astronomyMonth:
            getAstronomyMonth(astronomy),

          tithiComparison:
            getTithiInfo(astronomy, event),

          sunrise,
          sunset,

          sunriseUtc: sunrise?.utc ?? null,
          sunsetUtc: sunset?.utc ?? null,

          ...{
            ghatasthapanaMuhurta: periodTrace.period,
            ghatasthapanaPeriodStatus: periodTrace.status,
            ghatasthapanaPeriodStartUtc: periodTrace.startUtc,
            ghatasthapanaPeriodEndUtc: periodTrace.endUtc,
            ghatasthapanaPeriodReason: periodTrace.reason,
          },
        };
      }
    );

    print(
      "ALL NAVRATRI OCCURRENCES WITH ASTRONOMY",
      navratriTrace
    );

    // --------------------------------------------------
    // 7. CHAITRA AND SHARAD GHATASTHAPANA VERIFICATION
    // --------------------------------------------------

    heading("7. CHAITRA AND SHARAD GHATASTHAPANA PERIOD VERIFICATION");

    const ghatasthapanaIds = new Set([
      "chaitra-navratri",
      "sharad-navratri",
    ]);

    const ghatasthapanaTrace = navratriOccurrences
      .filter((item) =>
        ghatasthapanaIds.has(getEventId(item.event))
      )
      .map((item) => {
        const astronomy = item.astronomy;

        const sunrise = getSunrise(astronomy);
        const sunset = getSunset(astronomy);

        const periodTrace = getPeriodTrace(astronomy);

        return {
          date: item.date,
          eventId: getEventId(item.event),
          title: getEventTitle(item.event),

          dayHasAstronomyPayload:
            Boolean(item.day?.astronomyPayload),

          dayHasAstronomy:
            Boolean(item.day?.astronomy),

          astronomyKeys:
            Object.keys(astronomy ?? {}),

          sunrise,
          sunset,

          sunriseUtc: sunrise?.utc ?? null,
          sunsetUtc: sunset?.utc ?? null,

          specialRuleData:
            astronomy?.specialRuleData ?? null,

          ghatasthapanaMuhurta:
            periodTrace.period,

          periodStatus:
            periodTrace.status,

          periodStartUtc:
            periodTrace.startUtc,

          periodEndUtc:
            periodTrace.endUtc,

          periodReason:
            periodTrace.reason,
        };
      });

    print(
      "CHITRA AND SHARAD GHATASTHAPANA PERIOD VERIFICATION",
      ghatasthapanaTrace
    );

    // --------------------------------------------------
    // 8. DAILY DATASET PERIOD COVERAGE
    // --------------------------------------------------

    heading("8. DAILY DATASET GHATASTHAPANA PERIOD COVERAGE");

    const periodCoverage = {
      totalDays: dataset.days.length,
      daysWithAstronomyPayload: 0,
      daysWithAstronomy: 0,
      daysWithSunrise: 0,
      daysWithSunset: 0,
      daysWithGhatasthapanaPeriod: 0,
      daysWithFoundPeriod: 0,
      daysWithPendingPeriod: 0,
      sampleDays: [],
    };

    for (const day of dataset.days) {
      if (day?.astronomyPayload) {
        periodCoverage.daysWithAstronomyPayload++;
      }

      if (day?.astronomy) {
        periodCoverage.daysWithAstronomy++;
      }

      const astronomy = getAstronomy(day);

      const sunrise = getSunrise(astronomy);
      const sunset = getSunset(astronomy);

      const periodTrace = getPeriodTrace(astronomy);

      if (sunrise?.utc) {
        periodCoverage.daysWithSunrise++;
      }

      if (sunset?.utc) {
        periodCoverage.daysWithSunset++;
      }

      if (periodTrace.period) {
        periodCoverage.daysWithGhatasthapanaPeriod++;
      }

      if (periodTrace.status === "FOUND") {
        periodCoverage.daysWithFoundPeriod++;
      }

      if (periodTrace.status === "PENDING") {
        periodCoverage.daysWithPendingPeriod++;
      }

      if (
        periodCoverage.sampleDays.length < 5 &&
        (
          periodTrace.period ||
          !sunrise?.utc ||
          !sunset?.utc
        )
      ) {
        periodCoverage.sampleDays.push({
          date: day.date,
          astronomyKeys: Object.keys(astronomy ?? {}),
          sunrise,
          sunset,
          period: periodTrace.period,
        });
      }
    }

    print(
      "ANNUAL GHATASTHAPANA PERIOD COVERAGE",
      periodCoverage
    );

    // --------------------------------------------------
    // 9. NAVRATRI MONTH DISTRIBUTION
    // --------------------------------------------------

    heading("9. NAVRATRI MONTH DISTRIBUTION");

    const navratriById = new Map();

    for (const item of navratriOccurrences) {
      const id = getEventId(item.event);

      if (!navratriById.has(id)) {
        navratriById.set(id, {
          id,
          title: getEventTitle(item.event),
          dates: [],
          civilMonths: new Set(),
          lunarMonths: new Set(),
        });
      }

      const entry = navratriById.get(id);

      entry.dates.push(item.date);

      entry.civilMonths.add(
        String(item.date).slice(0, 7)
      );

      const astronomyMonth =
        getAstronomyMonth(item.astronomy);

      entry.lunarMonths.add(
        JSON.stringify(astronomyMonth)
      );
    }

    const navratriDistribution = [
      ...navratriById.values(),
    ].map((entry) => ({
      id: entry.id,
      title: entry.title,
      occurrenceCount: entry.dates.length,
      civilMonths: [...entry.civilMonths].sort(),
      dates: entry.dates,
      distinctAstronomyMonthStructures:
        entry.lunarMonths.size,
    }));

    print(
      "NAVRATRI OCCURRENCES GROUPED BY EVENT ID",
      navratriDistribution
    );

    // --------------------------------------------------
    // 10. DAY-WISE MONTH MISMATCH TRACE
    // --------------------------------------------------

    heading("10. EVENT MONTH VS CANONICAL ASTRONOMY MONTH");

    const monthMismatchTrace = [];

    for (const item of navratriOccurrences) {
      const astronomy = item.astronomy;
      const event = item.event;

      monthMismatchTrace.push({
        date: item.date,
        id: getEventId(event),
        title: getEventTitle(event),

        catalogMonth: getEventMonth(event),
        catalogMonthIndex: event?.monthIndex ?? null,

        astronomyMonth:
          getAstronomyMonth(astronomy),

        selectedMonthSystem:
          dataset.monthSystem,

        eventMonthSystem:
          event?.monthSystem ?? null,
      });
    }

    print(
      "NAVRATRI MONTH COMPARISON",
      monthMismatchTrace
    );

    // --------------------------------------------------
    // 11. RAW NAVRATRI EVENT OBJECTS
    // --------------------------------------------------

    heading("11. RAW NAVRATRI EVENT OBJECTS");

    for (const item of navratriOccurrences) {
      print(
        `${item.date} | ${getEventId(item.event)}`,
        item.event
      );
    }

    // --------------------------------------------------
    // 12. FINAL DIAGNOSTIC SUMMARY
    // --------------------------------------------------

    heading("12. FINAL TRACE SUMMARY");

    print("SUMMARY", {
      year: YEAR,
      totalDays: dataset.days.length,
      totalEventsFromDays: occurrences.length,

      totalDistinctEventIds: eventFrequency.size,

      repeatedAcrossMonths:
        repeatedAcrossMonths.length,

      exactSameIdDateDuplicates:
        exactDuplicates.length,

      sameTitleDateDuplicates:
        sameTitleDuplicates.length,

      totalNavratriOccurrences:
        navratriOccurrences.length,

      navratriEventIds:
        [...navratriById.keys()],

      navratriDistribution,

      ghatasthapanaTraceCount:
        ghatasthapanaTrace.length,

      ghatasthapanaFoundCount:
        ghatasthapanaTrace.filter(
          (item) => item.periodStatus === "FOUND"
        ).length,

      ghatasthapanaPendingCount:
        ghatasthapanaTrace.filter(
          (item) => item.periodStatus === "PENDING"
        ).length,

      ghatasthapanaMissingCount:
        ghatasthapanaTrace.filter(
          (item) => item.periodStatus === null
        ).length,

      note:
        "Diagnostic only. No production data was modified.",
    });

    // --------------------------------------------------
    // 13. STRUCTURAL ASSERTIONS
    // --------------------------------------------------

    assert.equal(
      dataset.days.length,
      365,
      "2027 dataset must contain 365 civil days."
    );

    assert.ok(
      navratriOccurrences.length > 0,
      "Navratri occurrences must exist."
    );

    assert.ok(
      ghatasthapanaTrace.length > 0,
      "Chaitra/Sharad Ghatasthapana occurrences must exist."
    );

    console.log(
      "\n[TRACE COMPLETE] Navratri and festival frequency investigation finished."
    );
  },
  {
    timeout: 600000,
  }
);
