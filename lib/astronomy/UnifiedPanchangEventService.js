
import {
  getUnifiedFestivalMetadata,
  resolveUnifiedObservances,
} from "./UnifiedPanchangObservanceResolver.js";

import {
  attachObservancePeriods,
} from "./ObservancePeriodBuilder.js";


import {
  getAstronomyModuleRequirements,
} from "./astronomyModuleRequirements.js";

const DEFAULT_TIMEZONE = "Asia/Kolkata";

const DEFAULT_LOCATION = Object.freeze({
  id: "ambedkar-nagar-default",
  name: "Ambedkar Nagar",
  displayName: "Ambedkar Nagar, Uttar Pradesh, India",
  stateCode: "UP",
  stateName: "Uttar Pradesh",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: DEFAULT_TIMEZONE,
  source: "AsthaPravah Default",
});

const DEFAULT_MONTH_SYSTEM = "purnimanta";
const DEFAULT_CONCURRENCY = 4;
const DEFAULT_CACHE_TTL_SECONDS = 60 * 60 * 24 * 30;

const HOLIKA_DAHAN_ID = "holika-dahan";
const HOLI_ID = "holi";

// ======================================================
// VALIDATION HELPERS
// ======================================================

function requireObject(value, name) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object.`);
  }

  return value;
}

function requireFunction(value, name) {
  if (typeof value !== "function") {
    throw new TypeError(`${name} must be a function.`);
  }

  return value;
}

function requireInteger(value, name, min, max) {
  const number = Number(value);

  if (
    !Number.isInteger(number) ||
    number < min ||
    number > max
  ) {
    throw new RangeError(
      `${name} must be an integer between ${min} and ${max}.`
    );
  }

  return number;
}

function requireTimezone(timezone) {
  if (typeof timezone !== "string" || !timezone.trim()) {
    throw new TypeError("timezone is required.");
  }

  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    });
  } catch {
    throw new RangeError(`Invalid IANA timezone: ${timezone}`);
  }

  return timezone;
}

function requireDateString(value, name = "date") {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    throw new TypeError(`${name} must use YYYY-MM-DD format.`);
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new RangeError(`${name} is not a valid calendar date.`);
  }

  return value;
}

function requireLocation(location) {
  requireObject(location, "location");

  const latitude = Number(location.latitude ?? location.lat);
  const longitude = Number(location.longitude ?? location.lon);
  const elevation = Number(location.elevation ?? 0);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new RangeError("Invalid location latitude.");
  }

  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError("Invalid location longitude.");
  }

  if (!Number.isFinite(elevation) || elevation < -500 || elevation > 10000) {
    throw new RangeError("Invalid location elevation.");
  }

  return Object.freeze({
    ...location,
    latitude,
    longitude,
    elevation,
  });
}

// ======================================================
// DATE AND TIMEZONE HELPERS
// ======================================================

function getDatePartsInTimezone(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}

function getCurrentDate(timezone) {
  const parts = getDatePartsInTimezone(new Date(), timezone);

  return [
    String(parts.year).padStart(4, "0"),
    String(parts.month).padStart(2, "0"),
    String(parts.day).padStart(2, "0"),
  ].join("-");
}

function getZonedTimestampUtc(dateString, timezone) {
  const date = requireDateString(dateString);

  // Use local noon to avoid most civil-date boundary problems.
  const target = new Date(`${date}T12:00:00.000Z`);

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  let candidate = target.getTime();

  // Iteratively correct UTC candidate to local noon in the requested zone.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = Object.fromEntries(
      formatter
        .formatToParts(new Date(candidate))
        .map((part) => [part.type, part.value])
    );

    const representedUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );

    const desiredUtc = Date.UTC(
      Number(date.slice(0, 4)),
      Number(date.slice(5, 7)) - 1,
      Number(date.slice(8, 10)),
      12,
      0,
      0
    );

    candidate += desiredUtc - representedUtc;
  }

  return new Date(candidate).toISOString();
}

function getDaysInYear(year) {
  return new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1
    ? 366
    : 365;
}

function getYearDates(year) {
  const count = getDaysInYear(year);
  const dates = [];

  for (let index = 0; index < count; index += 1) {
    const date = new Date(Date.UTC(year, 0, index + 1));
    dates.push(date.toISOString().slice(0, 10));
  }

  return dates;
}

function getMonthDates(year, month) {
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dates = [];

  for (let day = 1; day <= days; day += 1) {
    dates.push(
      `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    );
  }

  return dates;
}

function getZonedStartOfDayUtc(dateString, timezone) {
  const date = requireDateString(dateString);

  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const desiredUtc = Date.UTC(year, month - 1, day, 0, 0, 0);

  let candidate = desiredUtc;

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const parts = Object.fromEntries(
      formatter
        .formatToParts(new Date(candidate))
        .map((part) => [part.type, part.value])
    );

    const representedUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );

    const difference = desiredUtc - representedUtc;

    candidate += difference;

    if (difference === 0) break;
  }

  return new Date(candidate).toISOString();
}

const SHUKLA_TITHI_NAMES = [
  "प्रतिपदा",
  "द्वितीया",
  "तृतीया",
  "चतुर्थी",
  "पञ्चमी",
  "षष्ठी",
  "सप्तमी",
  "अष्टमी",
  "नवमी",
  "दशमी",
  "एकादशी",
  "द्वादशी",
  "त्रयोदशी",
  "चतुर्दशी",
  "पूर्णिमा",
];

const KRISHNA_TITHI_NAMES = [
  "प्रतिपदा",
  "द्वितीया",
  "तृतीया",
  "चतुर्थी",
  "पञ्चमी",
  "षष्ठी",
  "सप्तमी",
  "अष्टमी",
  "नवमी",
  "दशमी",
  "एकादशी",
  "द्वादशी",
  "त्रयोदशी",
  "चतुर्दशी",
  "अमावस्या",
];

function getTithiIntervalDetails(index) {
  if (!Number.isInteger(index) || index < 0 || index > 29) {
    throw new RangeError(`Invalid astronomical tithi index: ${index}`);
  }

  const isShukla = index < 15;
  const number = (index % 15) + 1;

  const name = isShukla
    ? SHUKLA_TITHI_NAMES[number - 1]
    : KRISHNA_TITHI_NAMES[number - 1];

  return {
    index,
    number,
    paksha: isShukla ? "शुक्ल पक्ष" : "कृष्ण पक्ष",
    name,
    displayName: `${isShukla ? "शुक्ल" : "कृष्ण"} ${name}`,
  };
}

function unwrapAstronomyPayload(astronomy) {
  if (
    !astronomy ||
    typeof astronomy !== "object" ||
    Array.isArray(astronomy)
  ) {
    return null;
  }

  let payload = astronomy;

  // Common Astronomy Service / orchestrator response:
  // { status, engine, isFallback, result, diagnostics }
  // Some service adapters may wrap the result more than once.
  for (let depth = 0; depth < 2; depth += 1) {
    if (
      payload.result &&
      typeof payload.result === "object" &&
      !Array.isArray(payload.result)
    ) {
      payload = payload.result;
      continue;
    }

    break;
  }

  return payload;
}


// ======================================================
// EVENT NORMALIZATION
// ======================================================

function normalizeEvent(event, sourceDate) {
  requireObject(event, "event");

  const eventId = event.eventId ?? event.id;

  if (typeof eventId !== "string" || !eventId.trim()) {
    throw new TypeError("Every event must have a stable eventId or id.");
  }

  const date = requireDateString(
    event.date ?? event.observanceDate ?? sourceDate,
    `event ${eventId} date`
  );

  if (date !== sourceDate) {
    throw new Error(
      `Event ${eventId} resolved to ${date}, outside source date ${sourceDate}.`
    );
  }

  return {
    ...event,
    eventId: eventId.trim(),
    id: eventId.trim(),
    date,
  };
}

function preserveDistinctEvents(events) {
  const unique = new Map();

  for (const event of events) {
    const key = `${event.eventId}:${event.date}`;

    if (!unique.has(key)) {
      unique.set(key, event);
    }
  }

  const result = [...unique.values()];

  const holika = result.find(
    (event) => event.eventId === HOLIKA_DAHAN_ID
  );

  const holi = result.find(
    (event) => event.eventId === HOLI_ID
  );

  if (holika && holi && holika.eventId === holi.eventId) {
    throw new Error("Holika Dahan and Holi must remain separate events.");
  }

  return result.sort((a, b) => {
    const dateOrder = a.date.localeCompare(b.date);

    if (dateOrder !== 0) return dateOrder;

    return String(a.eventId).localeCompare(String(b.eventId));
  });
}

// ======================================================
// CACHE ADAPTER
// ======================================================

async function readCache(cache, key) {
  if (!cache) return null;

  const value = await cache.get(key);

  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  return value;
}

async function writeCache(cache, key, value, ttlSeconds) {
  if (!cache) return;

  const serialized = JSON.stringify(value);

  if (typeof cache.setEx === "function") {
    await cache.setEx(key, ttlSeconds, serialized);
    return;
  }

  if (typeof cache.setex === "function") {
    await cache.setex(key, ttlSeconds, serialized);
    return;
  }

  if (typeof cache.set === "function") {
    try {
      await cache.set(key, serialized, {
        EX: ttlSeconds,
      });
    } catch {
      await cache.set(key, serialized);
    }

    return;
  }

  throw new TypeError(
    "Cache must implement get() and setEx(), setex(), or set()."
  );
}

// ======================================================
// CONCURRENCY HELPER
// ======================================================

async function mapWithConcurrency(items, concurrency, callback) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;

      if (index >= items.length) return;

      results[index] = await callback(items[index], index);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker()
  );

  await Promise.all(workers);

  return results;
}

// ======================================================
// UNIFIED PANCHANG EVENT SERVICE
// ======================================================

export function createUnifiedPanchangEventService({
  astronomyService,
  calculateSharedPanchang,
  getFestivalMetadata = getUnifiedFestivalMetadata,
  resolveObservances = resolveUnifiedObservances,
  calculateSelectedDayDetails = null,
  cache = null,

  timezone = DEFAULT_TIMEZONE,
  location = DEFAULT_LOCATION,
  monthSystem = DEFAULT_MONTH_SYSTEM,

  cacheTtlSeconds = DEFAULT_CACHE_TTL_SECONDS,
  concurrency = DEFAULT_CONCURRENCY,

  requestedData = {},
  requestedRules = {},
} = {}) {
  requireObject(astronomyService, "astronomyService");

 requireFunction(
  calculateSharedPanchang,
  "calculateSharedPanchang"
);
  requireFunction(getFestivalMetadata, "getFestivalMetadata");

  requireFunction(
    resolveObservances,
    "resolveObservances"
  );

  if (
    calculateSelectedDayDetails !== null &&
    typeof calculateSelectedDayDetails !== "function"
  ) {
    throw new TypeError(
      "calculateSelectedDayDetails must be a function or null."
    );
  }

  const configuredTimezone = requireTimezone(timezone);
  const configuredLocation = requireLocation(location);
   function createCalculationContext(
  locationInput = configuredLocation,
  timezoneInput = null,
  monthSystemInput = monthSystem
) {
  const resolvedLocation = requireLocation(locationInput);

  const resolvedTimezone = requireTimezone(
    timezoneInput ??
      resolvedLocation.timezone ??
      configuredTimezone
  );

  const resolvedMonthSystem =
    monthSystemInput === "amanta"
      ? "amanta"
      : "purnimanta";

  return Object.freeze({
    location: resolvedLocation,
    timezone: resolvedTimezone,
    monthSystem: resolvedMonthSystem,
  });
}

  const configuredConcurrency = requireInteger(
    concurrency,
    "concurrency",
    1,
    16
  );

  const configuredTtl = requireInteger(
    cacheTtlSeconds,
    "cacheTtlSeconds",
    1,
    31536000
  );

  requireObject(requestedData, "requestedData");
  requireObject(requestedRules, "requestedRules");

  const inFlightAstronomyYears = new Map();
const inFlightEventYears = new Map();
const inFlightTithiMonths = new Map();


  function createAstronomyCacheIdentity(context) {
  return JSON.stringify({
    contractVersion: "1.0.0",

    timezone: context.timezone,
    monthSystem: context.monthSystem,

    location: {
      id: context.location.id ?? null,
      name: context.location.name ?? null,
      displayName: context.location.displayName ?? null,
      stateCode: context.location.stateCode ?? null,
      stateName: context.location.stateName ?? null,

      latitude: context.location.latitude,
      longitude: context.location.longitude,
      elevation: context.location.elevation,

      source: context.location.source ?? null,
    },
  });
}


  function toRequirementMap(value) {
    if (Array.isArray(value)) {
      return Object.fromEntries(
        value.map((name) => [name, true])
      );
    }

    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      return Object.fromEntries(
        Object.entries(value).filter(
          ([, enabled]) => enabled === true
        )
      );
    }

    return {};
  }

  function mergeRequirementMaps(...maps) {
    const merged = {};

    for (const map of maps) {
      Object.assign(merged, toRequirementMap(map));
    }

    return Object.fromEntries(
      Object.entries(merged).sort(
        ([a], [b]) => a.localeCompare(b)
      )
    );
  }

  function getSharedAstronomyRequirements() {
    const modules = [
      "hinduCalendar",
      "vratFestivals",
    ];

    const requiredDataMaps = [];
    const requiredRuleMaps = [];
    const requiredBodies = new Set();

    for (const moduleName of modules) {
      const requirements =
        getAstronomyModuleRequirements(moduleName);

      const astronomy = requirements?.astronomy ?? {};

      requiredDataMaps.push(
        astronomy.requiredData
      );

      requiredRuleMaps.push(
        requirements?.rules?.requiredData
      );

      if (Array.isArray(astronomy.requiredBodies)) {
        for (const body of astronomy.requiredBodies) {
          requiredBodies.add(body);
        }
      }
    }

    const effectiveRequestedData = mergeRequirementMaps(
      requestedData,
      ...requiredDataMaps
    );

    const effectiveRequestedRules = mergeRequirementMaps(
      requestedRules,
      ...requiredRuleMaps
    );

    return {
      profileVersion: "shared-astronomy-requirements-v2",

      modules,

      requestedData: effectiveRequestedData,

      requestedRules: effectiveRequestedRules,

      requestedBodies: [...requiredBodies].sort(),
    };
  }

  function createSharedAstronomyCacheKey(year, context) {
    const profile = getSharedAstronomyRequirements();

    const profileFingerprint = JSON.stringify(profile);

    return {
      key: [
        "asthapravah:shared-year-astronomy:v2",
        year,
        createAstronomyCacheIdentity(context),
        profileFingerprint,
      ].join(":"),

      profile,
      profileFingerprint,
    };
  }

  // ----------------------------------------------------
  // Metadata loading
  // ----------------------------------------------------

  async function loadMetadata(location) {
  const metadata = await getFestivalMetadata(location);

  if (!Array.isArray(metadata)) {
    throw new TypeError(
      "getFestivalMetadata() must return an array of festival records."
    );
  }

  const ids = new Set();

  for (const record of metadata) {
    requireObject(record, "festival metadata record");

    const id = record.eventId ?? record.id;

    if (typeof id !== "string" || !id.trim()) {
      throw new TypeError(
        "Every festival metadata record must have an eventId or id."
      );
    }

    if (ids.has(id)) {
      throw new Error(`Duplicate metadata event ID: ${id}`);
    }

    ids.add(id);
  }

  return metadata;
}

function getRequiredSunriseUtc(astronomyResponse, date) {
  const payload = unwrapAstronomyPayload(astronomyResponse);
  const event = payload?.events?.sunrise;
  const eventStatus = payload?.events?.eventStatus?.sunrise;

  const status =
    typeof eventStatus === "string"
      ? eventStatus
      : eventStatus?.status ?? event?.status;

  const timestamp =
    typeof event === "string"
      ? event
      : event?.utc ??
        event?.timestampUtc ??
        event?.time ??
        event?.date;

  if (status && status !== "FOUND") {
    throw new Error(
      `Sunrise is not available for ${date}. Status: ${status}.`
    );
  }

  if (
    typeof timestamp !== "string" ||
    !Number.isFinite(Date.parse(timestamp)) ||
    new Date(timestamp).toISOString() !== timestamp
  ) {
    throw new Error(
      `A valid canonical UTC sunrise timestamp is required for ${date}.`
    );
  }

  return timestamp;
}

function getCalculationEngine(response) {
  const engine =
    response?.engine ??
    response?.result?.engine ??
    response?.metadata?.engine;

  if (typeof engine !== "string" || !engine.trim()) {
    throw new Error(
      "Astronomy response does not identify its calculation engine."
    );
  }

  return engine.trim();
}



async function getTithiIntervalsForMonth({
  year,
  month,
  context,
  forceRefresh = false,
  continuationInterval = null,
}) {
  if (
    typeof astronomyService.calculateDailyPanchangOperation !==
    "function"
  ) {
    throw new TypeError(
      "Astronomy service must implement calculateDailyPanchangOperation()."
    );
  }

  const firstDate =
    `${year}-${String(month).padStart(2, "0")}-01`;

  const nextMonthDate = new Date(
    Date.UTC(year, month, 1)
  ).toISOString().slice(0, 10);

  const monthStartUtc = getZonedStartOfDayUtc(
    firstDate,
    context.timezone
  );

  const monthEndUtc = getZonedStartOfDayUtc(
    nextMonthDate,
    context.timezone
  );

  const monthStartTime = Date.parse(monthStartUtc);
  const monthEndTime = Date.parse(monthEndUtc);

  const searchStartUtc = new Date(
    monthStartTime - 3 * 24 * 60 * 60 * 1000
  ).toISOString();

  const cacheKey = [
  "asthapravah:tithi-intervals",
  year,
  month,
  createAstronomyCacheIdentity(context),
  continuationInterval?.startUtc ?? "initial",
  continuationInterval?.endUtc ?? "initial",
  continuationInterval?.index ?? "initial",
  continuationInterval?.calculationEngine ?? "initial",
].join(":");

  if (!forceRefresh) {
    const cached = await readCache(cache, cacheKey);

    if (
      cached &&
      cached.year === year &&
      cached.month === month &&
      cached.timezone === context.timezone &&
      cached.monthSystem === context.monthSystem &&
      Array.isArray(cached.intervals)
    ) {
      return cached;
    }
  }

  if (inFlightTithiMonths.has(cacheKey)) {
    return inFlightTithiMonths.get(cacheKey);
  }

  const buildPromise = (async () => {
    const moduleRequirements =
      getAstronomyModuleRequirements("hinduCalendar");

    const toRequirementMap = (value) => {
      if (Array.isArray(value)) {
        return Object.fromEntries(
          value.map((name) => [name, true])
        );
      }

      if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value)
      ) {
        return { ...value };
      }

      return {};
    };

    const astronomyRequirements =
      moduleRequirements.astronomy ?? {};

    const requiredData = {
      ...toRequirementMap(requestedData),
      ...toRequirementMap(
        astronomyRequirements.requiredData
      ),
      tithi: true,
      tithiBoundaries: true,
      sunPosition: true,
      moonPosition: true,
    };

    const requiredRules = {
      ...toRequirementMap(requestedRules),
      ...toRequirementMap(
        moduleRequirements.rules?.requiredData
      ),
    };

    const requiredBodies = Array.isArray(
      astronomyRequirements.requiredBodies
    )
      ? [...astronomyRequirements.requiredBodies]
      : ["sun", "moon"];

    const requestOptions = {
  requestedData: requiredData,
  requestedRules: requiredRules,
  requestedBodies: requiredBodies,
  module: "hinduCalendar",
};
    const operation = await astronomyService
      .calculateDailyPanchangOperation({
        input: {
          timestampUtc: continuationInterval
            ? continuationInterval.endUtc
            : searchStartUtc,

          timezone: context.timezone,

          location: {
            latitude: context.location.latitude,
            longitude: context.location.longitude,
            elevation: context.location.elevation,
          },

          monthSystem: context.monthSystem,

          requestedData: { ...requiredData },
          requestedRules: { ...requiredRules },
          requestedBodies: [...requiredBodies],

          module: "hinduCalendar",
        },

        execute: async ({
          engine,
          calculateDailyPanchang,
        }) => {
          if (
            typeof calculateDailyPanchang !== "function"
          ) {
            throw new TypeError(
              "Atomic operation did not provide calculateDailyPanchang()."
            );
          }

          if (
            typeof engine !== "string" ||
            !engine.trim()
          ) {
            throw new Error(
              "Atomic operation did not identify its pinned provider."
            );
          }

          const operationService = {
            calculateDailyPanchang,
          };

          async function calculateAt(timestampUtc) {
            const envelope =
              await operationService.calculateDailyPanchang({
                timestampUtc,
                timezone: context.timezone,

                location: {
                  latitude: context.location.latitude,
                  longitude: context.location.longitude,
                  elevation: context.location.elevation,
                },

                monthSystem: context.monthSystem,

                requestedData: {
                  ...requestOptions.requestedData,
                },

                requestedRules: {
                  ...requestOptions.requestedRules,
                },

                requestedBodies: [
                  ...requestOptions.requestedBodies,
                ],

                module: requestOptions.module,
              });

            if (
              !envelope ||
              typeof envelope !== "object" ||
              envelope.status !== "success"
            ) {
              throw new Error(
                `Tithi calculation failed at ${timestampUtc}: ${
                  JSON.stringify({
                    status: envelope?.status ?? null,
                    errors: envelope?.errors ?? [],
                  })
                }`
              );
            }

            const result = envelope.result;

            if (
              !result ||
              typeof result !== "object" ||
              result.status !== "success" ||
              !result.positions ||
              !result.panchangIndices ||
              !result.events
            ) {
              throw new Error(
                `Provider returned incomplete Panchang data at ${timestampUtc}.`
              );
            }

            const actualEngine =
              envelope.selectedEngine ??
              result.metadata?.engine ??
              result.metadata?.provider ??
              null;

            if (actualEngine !== engine) {
              throw new Error(
                `Tithi calculation attempted to change its pinned provider from ${engine} to ${
                  actualEngine ?? "UNKNOWN"
                }.`
              );
            }

            return {
              envelope,
              result,
              engine: actualEngine,
            };
          }

          function getTithiIndex(result, timestampUtc) {
            const rawIndex =
              result.panchangIndices?.tithi;

            const index = Number(rawIndex);

            if (
              rawIndex === null ||
              rawIndex === undefined ||
              rawIndex === "" ||
              !Number.isInteger(index) ||
              index < 0 ||
              index > 29
            ) {
              throw new Error(
                `Valid astronomical tithi index is missing at ${timestampUtc}.`
              );
            }

            return index;
          }

          function getNextTithiBoundary(
            result,
            timestampUtc
          ) {
            const boundaries = result.events?.boundaries;

            if (!Array.isArray(boundaries)) {
              throw new Error(
                `Astronomical boundaries are missing at ${timestampUtc}.`
              );
            }

            const matching = boundaries.filter(
              (item) =>
                String(item?.type ?? "").toLowerCase() ===
                "tithi"
            );

            if (matching.length !== 1) {
              throw new Error(
                `Expected exactly one tithi boundary at ${timestampUtc}; received ${matching.length}.`
              );
            }

            const boundary = matching[0];

            if (
              boundary.found !== true ||
              boundary.status !== "FOUND" ||
              typeof boundary.utc !== "string" ||
              !Number.isFinite(Date.parse(boundary.utc)) ||
              new Date(boundary.utc).toISOString() !==
                boundary.utc
            ) {
              throw new Error(
                `A valid next tithi boundary was not found at ${timestampUtc}.`
              );
            }

            return boundary.utc;
          }

          const QUERY_EPSILON_MS = 60 * 1000;

          const intervals = [];

          let previousBoundaryUtc;
          let cursorUtc;

          if (continuationInterval) {
            const continuationStartTime = Date.parse(
              continuationInterval.startUtc
            );

            const continuationEndTime = Date.parse(
              continuationInterval.endUtc
            );

            if (
              typeof continuationInterval.startUtc !== "string" ||
              typeof continuationInterval.endUtc !== "string" ||
              !Number.isFinite(continuationStartTime) ||
              !Number.isFinite(continuationEndTime) ||
              new Date(continuationStartTime).toISOString() !==
                continuationInterval.startUtc ||
              new Date(continuationEndTime).toISOString() !==
                continuationInterval.endUtc ||
              continuationEndTime <= continuationStartTime ||
              !Number.isInteger(
                Number(continuationInterval.index)
              ) ||
              Number(continuationInterval.index) < 0 ||
              Number(continuationInterval.index) > 29
            ) {
              throw new Error(
                "Previous-month Tithi continuation interval is invalid."
              );
            }

            if (
              continuationInterval.calculationEngine !== engine
            ) {
              throw new Error(
                `Tithi continuation provider mismatch: previous month used ${
                  continuationInterval.calculationEngine ?? "UNKNOWN"
                }, current operation selected ${engine}.`
              );
            }

            if (continuationEndTime < monthStartTime) {
              throw new Error(
                "Previous-month Tithi continuation interval ends before the current month starts."
              );
            }

            previousBoundaryUtc =
              continuationInterval.endUtc;

            cursorUtc = new Date(
              continuationEndTime + QUERY_EPSILON_MS
            ).toISOString();

            // Reuse the exact previous-month interval.
            // Never recalculate its astronomical boundaries.
            if (
              continuationEndTime > monthStartTime &&
              continuationStartTime < monthEndTime
            ) {
              intervals.push({
                ...continuationInterval,
                calculationEngine: engine,
              });
            }
          } else {
            const initialCalculation =
              await calculateAt(searchStartUtc);

            const firstBoundary = getNextTithiBoundary(
              initialCalculation.result,
              searchStartUtc
            );

            const firstBoundaryTime =
              Date.parse(firstBoundary);

            if (
              firstBoundaryTime <= Date.parse(searchStartUtc) ||
              firstBoundaryTime > monthStartTime
            ) {
              throw new Error(
                "Could not establish the tithi boundary preceding the requested month."
              );
            }

            previousBoundaryUtc = firstBoundary;

            cursorUtc = new Date(
              firstBoundaryTime + QUERY_EPSILON_MS
            ).toISOString();
          }

          const maximumTransitions = 40;
          let monthEndReached =
            Date.parse(previousBoundaryUtc) >= monthEndTime;

          for (
            let iteration = 0;
            iteration < maximumTransitions &&
            !monthEndReached;
            iteration += 1
          ) {
            const calculation = await calculateAt(cursorUtc);

            if (calculation.engine !== engine) {
              throw new Error(
                "Tithi interval traversal changed its calculation provider."
              );
            }

            const tithiIndex = getTithiIndex(
              calculation.result,
              cursorUtc
            );

            const nextBoundaryUtc = getNextTithiBoundary(
              calculation.result,
              cursorUtc
            );

            const previousTime = Date.parse(
              previousBoundaryUtc
            );

            const cursorTime = Date.parse(cursorUtc);
            const nextTime = Date.parse(nextBoundaryUtc);

            if (
              previousTime > cursorTime ||
              nextTime <= cursorTime ||
              nextTime <= previousTime
            ) {
              throw new Error(
                `Invalid or non-increasing tithi transition at ${cursorUtc}.`
              );
            }

            const details =
              getTithiIntervalDetails(tithiIndex);

            if (
              nextTime > monthStartTime &&
              previousTime < monthEndTime
            ) {
              intervals.push({
                ...details,

                startUtc: previousBoundaryUtc,
                endUtc: nextBoundaryUtc,

                durationMilliseconds:
                  nextTime - previousTime,

                durationHours: Number(
                  (
                    (nextTime - previousTime) /
                    (60 * 60 * 1000)
                  ).toFixed(6)
                ),

                calculationEngine: engine,
              });
            }

            previousBoundaryUtc = nextBoundaryUtc;

            if (nextTime >= monthEndTime) {
              monthEndReached = true;
              break;
            }

            cursorUtc = new Date(
              nextTime + QUERY_EPSILON_MS
            ).toISOString();
          }

          if (!monthEndReached) {
            throw new Error(
              "Tithi transition limit exceeded before the requested month ended."
            );
          }

          if (intervals.length === 0) {
            throw new Error(
              `No tithi intervals were resolved for ${year}-${month}.`
            );
          }

          for (
            let index = 1;
            index < intervals.length;
            index += 1
          ) {
            const previous = intervals[index - 1];
            const current = intervals[index];

            if (
              previous.endUtc !== current.startUtc
            ) {
              throw new Error(
                "Tithi timeline contains a gap or overlapping interval."
              );
            }
          }

          return {
            year,
            month,
            timezone: context.timezone,
            monthSystem: context.monthSystem,
            location: context.location,

            calculationEngine: engine,

            monthStartUtc,
            monthEndUtc,

            intervals,
          };
        },
      });

    if (
      !operation ||
      operation.status !== "success" ||
      !operation.result ||
      !Array.isArray(operation.result.intervals)
    ) {
      throw new Error(
        "Atomic Tithi interval operation failed: " +
          JSON.stringify({
            status: operation?.status ?? null,
            errors: operation?.errors ?? [],
            attempts: operation?.attempts ?? [],
          })
      );
    }

    if (
      typeof operation.selectedEngine !== "string" ||
      !operation.selectedEngine.trim()
    ) {
      throw new Error(
        "Atomic Tithi interval operation did not identify its selected engine."
      );
    }

    if (
      operation.result.calculationEngine !==
      operation.selectedEngine
    ) {
      throw new Error(
        "Tithi interval result engine does not match the selected provider."
      );
    }

    const dataset = {
      schemaVersion: "1.0.0",
      datasetType: "MONTHLY_TITHI_INTERVALS",

      ...operation.result,

      calculationEngine: operation.selectedEngine,

      generatedAt: new Date().toISOString(),
    };

    await writeCache(
      cache,
      cacheKey,
      dataset,
      configuredTtl
    );

    return dataset;
  })();

  inFlightTithiMonths.set(cacheKey, buildPromise);

  try {
    return await buildPromise;
  } finally {
    inFlightTithiMonths.delete(cacheKey);
  }
}


  // ----------------------------------------------------
  // Calculate one day's astronomy and observances
  // ----------------------------------------------------




async function calculateOneDay(
  date,
  metadata,
  moduleName,
  context
) {
  const {
    location: calculationLocation,
    timezone,
    monthSystem,
  } = context;

  if (!calculationLocation || !timezone) {
    throw new TypeError(
      `Calculation location and timezone are required for ${date}.`
    );
  }



    let effectiveRequestedData;
  let effectiveRequestedRules;
  let requiredBodies;

  if (moduleName === "__sharedAstronomy") {
    const sharedRequirements =
      getSharedAstronomyRequirements();

    effectiveRequestedData = {
      ...sharedRequirements.requestedData,
    };

    effectiveRequestedRules = {
      ...sharedRequirements.requestedRules,
    };

    requiredBodies = [
      ...sharedRequirements.requestedBodies,
    ];
  } else {
    const moduleRequirements =
      getAstronomyModuleRequirements(moduleName);

    const astronomyRequirements =
      moduleRequirements.astronomy ?? {};

    effectiveRequestedData = mergeRequirementMaps(
      requestedData,
      astronomyRequirements.requiredData
    );

    effectiveRequestedRules = mergeRequirementMaps(
      requestedRules,
      moduleRequirements.rules?.requiredData
    );

    requiredBodies = Array.isArray(
      astronomyRequirements.requiredBodies
    )
      ? [...astronomyRequirements.requiredBodies]
      : [];
  }

  const panchangModuleName =
    moduleName === "__sharedAstronomy"
      ? "hinduCalendar"
      : moduleName;

  const panchangResult = await calculateSharedPanchang(
    date,
    calculationLocation,
    {
      timezone,
      monthSystem,
      moduleName: panchangModuleName,
      requestedBodies: requiredBodies,
      requestedData: effectiveRequestedData,
      requestedRules: effectiveRequestedRules,
    }
  );

  if (
    !panchangResult ||
    typeof panchangResult !== "object" ||
    Array.isArray(panchangResult)
  ) {
    throw new Error(
      `Shared Panchang result is invalid for ${date}.`
    );
  }

  if (panchangResult.date !== date) {
    throw new Error(
      `Shared Panchang returned ${panchangResult.date} instead of ${date}.`
    );
  }

  if (
    !panchangResult.calculation ||
    typeof panchangResult.calculation.selectedEngine !== "string" ||
    !panchangResult.calculation.selectedEngine.trim()
  ) {
    throw new Error(
      `Shared Panchang engine metadata is missing for ${date}.`
    );
  }

  if (
    !panchangResult.tithi ||
    !panchangResult.yoga ||
    !panchangResult.karana ||
    !panchangResult.nakshatra ||
    !panchangResult.vara ||
    !panchangResult.month
  ) {
    throw new Error(
      `Shared Panchang is incomplete for ${date}.`
    );
  }

  // This function calculates canonical Panchang only.
  // Observances are resolved in the second pass after
  // the following civil date's Panchang is also available.

    const observanceAstronomy = attachObservancePeriods({
    astronomy: panchangResult,
  });

  return {
    date,
    timestampUtc:
      panchangResult.calculation.timestampUtc ?? null,
    timezone,
    monthSystem,

    astronomy: observanceAstronomy,
    astronomyPayload: observanceAstronomy,

    events: [],
  };
}

  // ----------------------------------------------------
  // Build complete year dataset
  // ----------------------------------------------------




async function buildYearDataset(
  year,
  moduleName,
  context,
  sharedAstronomyDataset = null,
  requestedModuleName = "hinduCalendar"
) {
  const isSharedAstronomyBuild =
    moduleName === "__sharedAstronomy";

  const metadata = isSharedAstronomyBuild
    ? null
    : await loadMetadata(context.location);

  // All dates belonging to the requested year.

   const dates = getYearDates(year);

const firstDate = dates[0];
const lastDate = dates[dates.length - 1];

const previousDateObject = new Date(
  `${firstDate}T00:00:00.000Z`
);

previousDateObject.setUTCDate(
  previousDateObject.getUTCDate() - 1
);

const precedingDate = previousDateObject
  .toISOString()
  .slice(0, 10);

const nextDateObject = new Date(
  `${lastDate}T00:00:00.000Z`
);

nextDateObject.setUTCDate(
  nextDateObject.getUTCDate() + 1
);

const followingDate = nextDateObject
  .toISOString()
  .slice(0, 10);

let daysByDate;
let yearTithiIntervals;

  // ---------------------------------------------------------
  // PASS 1 + PASS 1.5
  // Build the shared annual Astronomy Dataset only once.
  // ---------------------------------------------------------

  if (sharedAstronomyDataset) {
    if (
      sharedAstronomyDataset.datasetType !==
        "SHARED_YEAR_ASTRONOMY_DATASET" ||
      sharedAstronomyDataset.year !== year ||
      sharedAstronomyDataset.timezone !== context.timezone ||
      sharedAstronomyDataset.monthSystem !== context.monthSystem ||
      !Array.isArray(sharedAstronomyDataset.days) ||
      !Array.isArray(sharedAstronomyDataset.tithiIntervals)
    ) {
      throw new Error(
        `Invalid shared Year Astronomy Dataset for ${year}.`
      );
    }


    const expectedRequirements =
      getSharedAstronomyRequirements();

    const expectedFingerprint =
      JSON.stringify(expectedRequirements);

    if (
      sharedAstronomyDataset.requirementsProfile?.version !==
        expectedRequirements.profileVersion ||
      sharedAstronomyDataset.requirementsProfile?.fingerprint !==
        expectedFingerprint
    ) {
      throw new Error(
        `Shared Astronomy Dataset requirements profile mismatch for ${year}.`
      );
    }


    // Preserve the complete location identity.
    if (
      JSON.stringify(
        createAstronomyCacheIdentity({
          timezone: sharedAstronomyDataset.timezone,
          monthSystem: sharedAstronomyDataset.monthSystem,
          location: sharedAstronomyDataset.location,
        })
      ) !==
      JSON.stringify(
        createAstronomyCacheIdentity(context)
      )
    ) {
      throw new Error(
        `Shared Astronomy Dataset location identity mismatch for ${year}.`
      );
    }

    daysByDate = new Map(
      sharedAstronomyDataset.days.map((day) => [
        day.date,
        day,
      ])
    );

    yearTithiIntervals =
      sharedAstronomyDataset.tithiIntervals;

    // Every requested date and the following date must exist.
    // Previous date, all requested dates and following date
// must exist for sunrise-to-sunrise resolution.
for (const date of [
  precedingDate,
  ...dates,
  followingDate,
]) {
      if (!daysByDate.has(date)) {
        throw new Error(
          `Shared Astronomy Dataset is missing Panchang data for ${date}.`
        );
      }
    }
  } else {
    // Calculate the preceding and following civil dates.
// Preceding date provides the previous Sunrise context.
// Following date preserves last-day Parana resolution.
const calculationDates = [
  precedingDate,
  ...dates,
  followingDate,
];

    // Calculate canonical shared daily Panchang.
    // Calendar is the canonical module for this daily
    // calculation; the shared calculation layer must
    // retain the combined requirements of both modules.

    const calculatedDays = await mapWithConcurrency(
      calculationDates,
      configuredConcurrency,
      (date) =>
        calculateOneDay(
          date,
          null,
          "__sharedAstronomy",
          context
        )
    );


    daysByDate = new Map(
      calculatedDays.map((day) => [
        day.date,
        day,
      ])
    );

    // Build one continuous astronomical Tithi timeline.
    // Every month receives the exact final interval from
    // the preceding month. No shared boundary is recalculated.
    const tithiIntervalMap = new Map();

    const intervalMonths = [
  {
    year: year - 1,
    month: 12,
  },
];

for (let month = 1; month <= 12; month += 1) {
  intervalMonths.push({ year, month });
}

intervalMonths.push({
  year: year + 1,
  month: 1,
});

    let continuationInterval = null;

    for (const item of intervalMonths) {
      const intervalDataset =
        await getTithiIntervalsForMonth({
          year: item.year,
          month: item.month,
          context,
          continuationInterval,
        });

      if (
        !intervalDataset ||
        intervalDataset.year !== item.year ||
        intervalDataset.month !== item.month ||
        !Array.isArray(intervalDataset.intervals) ||
        intervalDataset.intervals.length === 0 ||
        typeof intervalDataset.calculationEngine !== "string" ||
        !intervalDataset.calculationEngine.trim()
      ) {
        throw new Error(
          `Invalid Tithi interval dataset for ${item.year}-${item.month}.`
        );
      }

      // Every monthly dataset must retain the provider
      // selected for its complete atomic operation.
      if (
        continuationInterval &&
        continuationInterval.calculationEngine !==
          intervalDataset.calculationEngine
      ) {
        throw new Error(
          `Tithi provider changed between ${item.year}-${item.month - 1} and ${item.year}-${item.month}. ` +
          JSON.stringify({
            previousEngine:
              continuationInterval.calculationEngine,
            currentEngine:
              intervalDataset.calculationEngine,
          })
        );
      }

      const monthlyIntervals =
        intervalDataset.intervals;

      // Verify exact continuation from the preceding month.
      if (continuationInterval) {
        const firstInterval = monthlyIntervals[0];

        if (!firstInterval) {
          throw new Error(
            `Missing first Tithi interval for continued month ${item.year}-${item.month}.`
          );
        }

        const continuationEndMs = Date.parse(
          continuationInterval.endUtc
        );

        const monthStartMs = Date.parse(
          intervalDataset.monthStartUtc
        );

        const sameCarriedInterval =
          firstInterval.startUtc ===
            continuationInterval.startUtc &&
          firstInterval.endUtc ===
            continuationInterval.endUtc &&
          firstInterval.index ===
            continuationInterval.index &&
          firstInterval.calculationEngine ===
            continuationInterval.calculationEngine;

        const continuesAfterPrevious =
          firstInterval.startUtc ===
            continuationInterval.endUtc &&
          firstInterval.calculationEngine ===
            continuationInterval.calculationEngine &&
          Number(firstInterval.index) ===
            (Number(continuationInterval.index) + 1) % 30;

        const previousIntervalOverlapsMonth =
          continuationEndMs > monthStartMs;

        const validContinuation =
          previousIntervalOverlapsMonth
            ? sameCarriedInterval
            : continuesAfterPrevious;

        if (!validContinuation) {
          throw new Error(
            `Monthly Tithi continuation mismatch for ${item.year}-${item.month}. ` +
            JSON.stringify({
              expectedPrevious: {
                startUtc: continuationInterval.startUtc,
                endUtc: continuationInterval.endUtc,
                index: continuationInterval.index,
                engine:
                  continuationInterval.calculationEngine,
              },
              actualFirst: {
                startUtc: firstInterval.startUtc,
                endUtc: firstInterval.endUtc,
                index: firstInterval.index,
                engine: firstInterval.calculationEngine,
              },
              monthStartUtc:
                intervalDataset.monthStartUtc,
            })
          );
        }
      }

      let previousMonthlyInterval = null;

      for (const interval of monthlyIntervals) {
        if (
          !interval ||
          typeof interval.startUtc !== "string" ||
          typeof interval.endUtc !== "string" ||
          !Number.isFinite(Date.parse(interval.startUtc)) ||
          !Number.isFinite(Date.parse(interval.endUtc)) ||
          new Date(interval.startUtc).toISOString() !==
            interval.startUtc ||
          new Date(interval.endUtc).toISOString() !==
            interval.endUtc ||
          Date.parse(interval.endUtc) <=
            Date.parse(interval.startUtc) ||
          !Number.isInteger(Number(interval.index)) ||
          Number(interval.index) < 0 ||
          Number(interval.index) > 29
        ) {
          throw new Error(
            `Invalid astronomical Tithi interval in ${item.year}-${item.month}.`
          );
        }

        if (
          interval.calculationEngine !==
          intervalDataset.calculationEngine
        ) {
          throw new Error(
            "Tithi interval engine does not match its monthly dataset engine."
          );
        }

        // Verify exact continuity inside each monthly dataset.
        if (
          previousMonthlyInterval &&
          previousMonthlyInterval.endUtc !==
            interval.startUtc
        ) {
          throw new Error(
            `Tithi intervals are discontinuous inside ${item.year}-${item.month}. ` +
            JSON.stringify({
              previousEndUtc:
                previousMonthlyInterval.endUtc,
              currentStartUtc: interval.startUtc,
            })
          );
        }

        previousMonthlyInterval = interval;

        const key = [
          interval.startUtc,
          interval.endUtc,
          interval.index,
          interval.calculationEngine,
        ].join(":");

        const existing = tithiIntervalMap.get(key);

        if (existing) {
          if (
            existing.startUtc !== interval.startUtc ||
            existing.endUtc !== interval.endUtc ||
            existing.index !== interval.index ||
            existing.calculationEngine !==
              interval.calculationEngine
          ) {
            throw new Error(
              "Conflicting duplicate Tithi interval detected."
            );
          }

          continue;
        }

        tithiIntervalMap.set(key, {
          ...interval,
          sourceYear: item.year,
          sourceMonth: item.month,
        });
      }

      // Carry the exact final interval into the next month.
      continuationInterval =
        monthlyIntervals[monthlyIntervals.length - 1];

      if (!continuationInterval) {
        throw new Error(
          `Unable to establish Tithi continuation after ${item.year}-${item.month}.`
        );
      }
    }

    yearTithiIntervals = [
      ...tithiIntervalMap.values(),
    ].sort(
      (a, b) =>
        Date.parse(a.startUtc) -
        Date.parse(b.startUtc)
    );

    // Verify the complete annual timeline.
    for (
      let index = 1;
      index < yearTithiIntervals.length;
      index += 1
    ) {
      const previous =
        yearTithiIntervals[index - 1];

      const current =
        yearTithiIntervals[index];

      if (previous.endUtc !== current.startUtc) {
        throw new Error(
          "Combined annual Tithi timeline contains a gap or overlap. " +
          JSON.stringify({
            previous: {
              index: previous.index,
              startUtc: previous.startUtc,
              endUtc: previous.endUtc,
              engine: previous.calculationEngine,
              sourceYear: previous.sourceYear,
              sourceMonth: previous.sourceMonth,
            },
            current: {
              index: current.index,
              startUtc: current.startUtc,
              endUtc: current.endUtc,
              engine: current.calculationEngine,
              sourceYear: current.sourceYear,
              sourceMonth: current.sourceMonth,
            },
            differenceMilliseconds:
              Date.parse(current.startUtc) -
              Date.parse(previous.endUtc),
          })
        );
      }
    }
  }

  // Shared Astronomy Dataset is complete.
  // Return before loading or resolving module events.

  if (isSharedAstronomyBuild) {
    const sharedDays = [...daysByDate.values()];
    const sharedRequirements =
      getSharedAstronomyRequirements();

    return {
      schemaVersion: "1.0.0",
      datasetType: "SHARED_YEAR_ASTRONOMY_DATASET",

      requirementsProfile: {
        version: sharedRequirements.profileVersion,
        fingerprint: JSON.stringify(sharedRequirements),
      },


      year,
      timezone: context.timezone,
      location: context.location,
      monthSystem: context.monthSystem,

      generatedAt: new Date().toISOString(),

      totalDays: sharedDays.length,
      tithiIntervals: yearTithiIntervals,
      days: sharedDays,
    };
  }

  // ---------------------------------------------------------
  // PASS 2 + PASS 3
  // Resolve this module's events from shared astronomy.
  // No daily Panchang or Tithi recalculation happens here.
  // ---------------------------------------------------------

  const days = await mapWithConcurrency(
    dates,
    configuredConcurrency,
    async (date) => {
      const day = daysByDate.get(date);

      if (!day) {
        throw new Error(
          `Canonical Panchang record is missing for ${date}.`
        );
      }

      const nextCivilDate = new Date(
        `${date}T00:00:00.000Z`
      );

      nextCivilDate.setUTCDate(
        nextCivilDate.getUTCDate() + 1
      );

      const nextDateString = nextCivilDate
        .toISOString()
        .slice(0, 10);

      const nextDay = daysByDate.get(nextDateString);

      if (!nextDay) {
        throw new Error(
          `Next-day Panchang record is missing for ${date}.`
        );
      }


      // Previous civil date and its canonical Panchang.
const previousDateObject = new Date(
  `${date}T00:00:00.000Z`
);

previousDateObject.setUTCDate(
  previousDateObject.getUTCDate() - 1
);

const previousDateString = previousDateObject
  .toISOString()
  .slice(0, 10);

const previousDay = daysByDate.get(previousDateString);

if (!previousDay) {
  throw new Error(
    `Previous-day Panchang record is missing for ${date}.`
  );
}

// Get the actual previous Sunrise from canonical Panchang.
const previousSunriseUtc = getRequiredSunriseUtc(
  previousDay.astronomyPayload,
  previousDateString
);

const previousSunriseTime = Date.parse(
  previousSunriseUtc
);

if (!Number.isFinite(previousSunriseTime)) {
  throw new Error(
    `Invalid previous Sunrise for ${date}.`
  );
}

// Find the exact Tithi active at previous Sunrise.
const previousSunriseTithiInterval =
  yearTithiIntervals.find(
    (interval) =>
      Date.parse(interval.startUtc) <= previousSunriseTime &&
      Date.parse(interval.endUtc) > previousSunriseTime
  );

if (!previousSunriseTithiInterval) {
  throw new Error(
    `No Tithi interval covers previous Sunrise for ${date}.`
  );
}
      // Resolve the exact Sunrise-to-next-Sunrise window.
      const sunriseUtc = getRequiredSunriseUtc(
        day.astronomyPayload,
        date
      );

      const nextSunriseUtc = getRequiredSunriseUtc(
        nextDay.astronomyPayload,
        nextDateString
      );

      const sunriseTime = Date.parse(sunriseUtc);
      const nextSunriseTime = Date.parse(nextSunriseUtc);

      if (nextSunriseTime <= sunriseTime) {
        throw new Error(
          `Invalid Sunrise sequence between ${date} and ${nextDateString}.`
        );
      }

      // Daily Panchang and next-day Panchang must use
      // the same selected calculation provider.
      const dayEngine =
  day.astronomyPayload?.calculation?.selectedEngine;

const previousDayEngine =
  previousDay.astronomyPayload?.calculation?.selectedEngine;

const nextDayEngine =
  nextDay.astronomyPayload?.calculation?.selectedEngine;

if (
  typeof dayEngine !== "string" ||
  !dayEngine.trim() ||
  dayEngine !== previousDayEngine ||
  dayEngine !== nextDayEngine ||
  previousSunriseTithiInterval.calculationEngine !== dayEngine
) {
        throw new Error(
          `Calculation engine mismatch between ${date} and ${nextDateString}.`
        );
      }

      // Select only actual astronomical Tithi intervals
      // overlapping this Sunrise-to-Sunrise window.
      const dayTithiIntervals = yearTithiIntervals
        .filter(
          (interval) =>
            Date.parse(interval.startUtc) < nextSunriseTime &&
            Date.parse(interval.endUtc) > sunriseTime
        )
        .sort(
          (a, b) =>
            Date.parse(a.startUtc) -
            Date.parse(b.startUtc)
        );

      if (dayTithiIntervals.length === 0) {
        throw new Error(
          `No astronomical Tithi intervals cover ${date}.`
        );
      }

      // Never combine interval results from another provider
      // with the daily Panchang calculation.
      for (const interval of dayTithiIntervals) {
        if (interval.calculationEngine !== dayEngine) {
          throw new Error(
            `Tithi interval provider mismatch on ${date}: ` +
            `Panchang=${dayEngine}, interval=${interval.calculationEngine}.`
          );
        }
      }

      // The first interval must cover Sunrise.
      if (
        Date.parse(dayTithiIntervals[0].startUtc) >
        sunriseTime
      ) {
        throw new Error(
          `Tithi timeline does not cover Sunrise on ${date}.`
        );
      }

      // Every interval must connect exactly to the next one.
      for (
        let index = 1;
        index < dayTithiIntervals.length;
        index += 1
      ) {
        const previousInterval =
          dayTithiIntervals[index - 1];

        const currentInterval =
          dayTithiIntervals[index];

        if (
          previousInterval.endUtc !==
          currentInterval.startUtc
        ) {
          throw new Error(
            `Tithi timeline has a gap or overlap on ${date}. ` +
            JSON.stringify({
              previous: {
                index: previousInterval.index,
                startUtc: previousInterval.startUtc,
                endUtc: previousInterval.endUtc,
                engine:
                  previousInterval.calculationEngine,
                sourceYear: previousInterval.sourceYear,
                sourceMonth: previousInterval.sourceMonth,
              },
              current: {
                index: currentInterval.index,
                startUtc: currentInterval.startUtc,
                endUtc: currentInterval.endUtc,
                engine:
                  currentInterval.calculationEngine,
                sourceYear: currentInterval.sourceYear,
                sourceMonth: currentInterval.sourceMonth,
              },
              differenceMilliseconds:
                Date.parse(currentInterval.startUtc) -
                Date.parse(previousInterval.endUtc),
            })
          );
        }
      }

      // The last interval must cover the next Sunrise.
      const lastInterval =
        dayTithiIntervals[
          dayTithiIntervals.length - 1
        ];

      if (
        Date.parse(lastInterval.endUtc) <
        nextSunriseTime
      ) {
        throw new Error(
          `Tithi timeline does not cover next Sunrise for ${date}.`
        );
      }

      const resolved = await resolveObservances({
  date,
  timezone: context.timezone,
  location: context.location,
  monthSystem: context.monthSystem,

  astronomy: day.astronomyPayload,

  previousSunriseUtc,
  previousSunriseTithiInterval,

  sunriseUtc,
  nextSunriseUtc,

  tithiIntervals: dayTithiIntervals,

  paranaAstronomy: nextDay.astronomyPayload,

  metadata,
});
      if (!Array.isArray(resolved)) {
        throw new TypeError(
          `resolveObservances() must return an array for ${date}.`
        );
      }

      const events = preserveDistinctEvents(
        resolved.map((event) =>
          normalizeEvent(event, date)
        )
      );

      return {
        ...day,
        events,
      };
    }
  );

  const events = preserveDistinctEvents(
    days.flatMap((day) => day.events)
  );

  return {
    schemaVersion: "1.0.0",
    datasetType: "MASTER_PANCHANG_EVENT_DATASET",

    moduleName,
    year,

    timezone: context.timezone,
    location: context.location,
    monthSystem: context.monthSystem,

    generatedAt: new Date().toISOString(),

    totalDays: days.length,
    totalEvents: events.length,

    tithiIntervals: yearTithiIntervals,

    days,
    events,
  };
}


  // ----------------------------------------------------
  // Public: get complete year dataset
  // ----------------------------------------------------

    async function getYearDataset(yearValue, options = {}) {
  const year = requireInteger(
    yearValue,
    "year",
    1900,
    2200
  );

  requireObject(options, "options");

  const forceRefresh = options.forceRefresh === true;
  const moduleName = options.moduleName ?? "vratFestivals";

  const allowedModules = [
    "hinduCalendar",
    "vratFestivals",
  ];

  if (!allowedModules.includes(moduleName)) {
    throw new TypeError(
      `Unsupported event dataset module: ${moduleName}.`
    );
  }

  const context = createCalculationContext(
    options.location ?? configuredLocation,
    options.timezone ?? configuredTimezone,
    options.monthSystem ?? monthSystem
  );

  const astronomyIdentity =
    createAstronomyCacheIdentity(context);

  // --------------------------------------------------
  // LEVEL 1: Shared Year Astronomy Dataset
  // --------------------------------------------------


  const {
    key: astronomyCacheKey,
    profile: sharedRequirementsProfile,
    profileFingerprint: sharedRequirementsFingerprint,
  } = createSharedAstronomyCacheKey(year, context);


  let astronomyDataset = null;

  if (!forceRefresh) {
    const cachedAstronomy = await readCache(
      cache,
      astronomyCacheKey
    );


    if (
      cachedAstronomy?.datasetType ===
        "SHARED_YEAR_ASTRONOMY_DATASET" &&
      cachedAstronomy.year === year &&
      cachedAstronomy.timezone === context.timezone &&
      cachedAstronomy.monthSystem === context.monthSystem &&
      cachedAstronomy.requirementsProfile?.version ===
        sharedRequirementsProfile.profileVersion &&
      cachedAstronomy.requirementsProfile?.fingerprint ===
        sharedRequirementsFingerprint &&
      Array.isArray(cachedAstronomy.days) &&
      Array.isArray(cachedAstronomy.tithiIntervals)
    ) {
      astronomyDataset = cachedAstronomy;
    }
  }

  if (!astronomyDataset) {
    if (inFlightAstronomyYears.has(astronomyCacheKey)) {
      astronomyDataset = await inFlightAstronomyYears.get(
        astronomyCacheKey
      );
    } else {
      const astronomyBuildPromise = (async () => {
                const dataset = await buildYearDataset(
          year,
          "__sharedAstronomy",
          context
        );

        if (
          dataset.datasetType !==
            "SHARED_YEAR_ASTRONOMY_DATASET"
        ) {
          throw new Error(
            "Shared Year Astronomy Dataset was not created correctly."
          );
        }

        await writeCache(
          cache,
          astronomyCacheKey,
          dataset,
          configuredTtl
        );

        return dataset;
      })();

      inFlightAstronomyYears.set(
        astronomyCacheKey,
        astronomyBuildPromise
      );

      try {
        astronomyDataset = await astronomyBuildPromise;
      } finally {
        inFlightAstronomyYears.delete(
          astronomyCacheKey
        );
      }
    }
  }

  // --------------------------------------------------
  // LEVEL 2: Module-specific Event Dataset
  // --------------------------------------------------

  const eventCacheKey = [
    "asthapravah:module-year-events",
    moduleName,
    year,
    astronomyIdentity,
    astronomyDataset.generatedAt,
  ].join(":");

  if (!forceRefresh) {
    const cachedEvents = await readCache(
      cache,
      eventCacheKey
    );

    if (
      cachedEvents?.datasetType ===
        "MODULE_YEAR_EVENT_DATASET" &&
      cachedEvents.moduleName === moduleName &&
      cachedEvents.year === year &&
      cachedEvents.astronomyGeneratedAt ===
        astronomyDataset.generatedAt &&
      Array.isArray(cachedEvents.days) &&
      Array.isArray(cachedEvents.events)
    ) {
      return cachedEvents;
    }
  }

  if (inFlightEventYears.has(eventCacheKey)) {
    return inFlightEventYears.get(eventCacheKey);
  }

  const eventBuildPromise = (async () => {
    const dataset = await buildYearDataset(
      year,
      moduleName,
      context,
      astronomyDataset
    );

    const moduleDataset = {
      ...dataset,

      datasetType: "MODULE_YEAR_EVENT_DATASET",

      moduleName,

      astronomyGeneratedAt:
        astronomyDataset.generatedAt,
    };

    await writeCache(
      cache,
      eventCacheKey,
      moduleDataset,
      configuredTtl
    );

    return moduleDataset;
  })();

  inFlightEventYears.set(
    eventCacheKey,
    eventBuildPromise
  );

  try {
    return await eventBuildPromise;
  } finally {
    inFlightEventYears.delete(eventCacheKey);
  }
}

  // ----------------------------------------------------
  // Public: Calendar month
  // ----------------------------------------------------

    async function getCalendarMonth({
  year,
  month,
  selectedDate = null,
  forceRefresh = false,
  location = configuredLocation,
  timezone = null,
  monthSystem: requestedMonthSystem = monthSystem,
} = {}) {
    const validYear = requireInteger(year, "year", 1900, 2200);
    const validMonth = requireInteger(month, "month", 1, 12);

    const context = createCalculationContext(
  location,
  timezone,
  requestedMonthSystem
);
    const today = getCurrentDate(context.timezone);

const todayBelongsToRequestedMonth =
  today.slice(0, 4) === String(validYear) &&
  Number(today.slice(5, 7)) === validMonth;

const firstDayOfRequestedMonth =
  `${validYear}-${String(validMonth).padStart(2, "0")}-01`;

const dateToSelect = selectedDate
  ? requireDateString(selectedDate, "selectedDate")
  : todayBelongsToRequestedMonth
    ? today
    : firstDayOfRequestedMonth;

    if (
      dateToSelect.slice(0, 4) !== String(validYear) ||
      Number(dateToSelect.slice(5, 7)) !== validMonth
    ) {
      throw new RangeError(
        "selectedDate must belong to the requested calendar month."
      );
    }

    const dataset = await getYearDataset(validYear, {
  forceRefresh,
  moduleName: "hinduCalendar",
  location,
  timezone,
  monthSystem: context.monthSystem,
});

const monthStartUtc = getZonedStartOfDayUtc(
  firstDayOfRequestedMonth,
  context.timezone
);

const nextMonthDate = new Date(
  Date.UTC(validYear, validMonth, 1)
).toISOString().slice(0, 10);

const monthEndUtc = getZonedStartOfDayUtc(
  nextMonthDate,
  context.timezone
);

const tithiIntervals = dataset.tithiIntervals.filter(
  (interval) =>
    Date.parse(interval.startUtc) < Date.parse(monthEndUtc) &&
    Date.parse(interval.endUtc) > Date.parse(monthStartUtc)
);

    const monthDates = new Set(
      getMonthDates(validYear, validMonth)
    );

   const days = dataset.days
  .filter((day) => monthDates.has(day.date))
  .map((day) => {
    const astronomyPayload =
      day.astronomyPayload ??
      unwrapAstronomyPayload(day.astronomy);

    const panchang =
      astronomyPayload &&
      typeof astronomyPayload === "object" &&
      !Array.isArray(astronomyPayload)
        ? astronomyPayload
        : {};

    const monthData = panchang.month ?? {};

    const dayStartUtc = getZonedStartOfDayUtc(
  day.date,
  context.timezone
);

const nextCivilDate = new Date(
  `${day.date}T00:00:00.000Z`
);

nextCivilDate.setUTCDate(
  nextCivilDate.getUTCDate() + 1
);

const nextDayDate = nextCivilDate
  .toISOString()
  .slice(0, 10);

const dayEndUtc = getZonedStartOfDayUtc(
  nextDayDate,
  context.timezone
);

const dayTithiIntervals = tithiIntervals.filter(
  (interval) =>
    Date.parse(interval.startUtc) < Date.parse(dayEndUtc) &&
    Date.parse(interval.endUtc) > Date.parse(dayStartUtc)
);

    const amantaMonth =
      monthData.amanta ?? panchang.amanta ?? {};

    const purnimantaMonth =
      monthData.purnimanta ?? panchang.purnimanta ?? {};

    const selectedMonth =
      context.monthSystem === "amanta"
        ? amantaMonth
        : purnimantaMonth;

    return {
      ...panchang,

      date: day.date,

      // Tithi
      tithi: panchang.tithi?.name ?? null,
      tithiDetails: panchang.tithi ?? null,
      tithiIntervals: dayTithiIntervals,
      paksha: panchang.tithi?.paksha ?? panchang.paksha ?? null,

      // Panchang details
      vara: panchang.vara?.name ?? panchang.vara ?? null,
      nakshatra:
        panchang.nakshatra?.name ?? panchang.nakshatra ?? null,
      yoga: panchang.yoga?.name ?? panchang.yoga ?? null,
      karana: panchang.karana?.name ?? panchang.karana ?? null,

      // Selected Hindu month
      month: selectedMonth.name ?? monthData.name ?? null,
      monthIndex: selectedMonth.index ?? monthData.index ?? null,

      // Both month systems
      amantaMonth: amantaMonth.name ?? null,
      amantaMonthIndex: amantaMonth.index ?? null,

      purnimantaMonth: purnimantaMonth.name ?? null,
      purnimantaMonthIndex: purnimantaMonth.index ?? null,

      monthSystem: context.monthSystem,

isAdhikMaas:
  selectedMonth.isAdhikMaas ??
  selectedMonth.adhikMaas ??
  panchang.month?.adhikMaas ??
  false,

isKshayaMaas:
  selectedMonth.isKshayaMaas ??
  selectedMonth.kshayaMaas ??
  panchang.month?.kshayaMaas ??
  false,

      // Preserve complete original Panchang result
      astronomy: panchang,

      events: day.events,
      highlight_tier: getHighlightTier(day.events),

      symbols: day.events
        .map((event) => event.symbol_key)
        .filter(Boolean),
    };
  });

if (process.env.ASTHAPRAVAH_DEBUG_HINDU_CALENDAR === "1") {
  console.dir({
    year: validYear,
    month: validMonth,
    datasetModule: dataset.moduleName,
    datasetDays: dataset.days?.length,
    outputDays: days.length,
    samples: days
      .filter((day) =>
        [
          "2026-12-01",
          "2026-12-08",
          "2026-12-09",
          "2026-12-24",
          "2026-12-25",
        ].includes(day.date)
      )
      .map((day) => ({
        date: day.date,
        keys: Object.keys(day),
        englishDate: day.englishDate,
        vara: day.vara,
        nakshatra: day.nakshatra,
        yoga: day.yoga,
        karana: day.karana,
        tithi: day.tithi,
        month: day.month,
        hinduMonth: day.hinduMonth,
        purnimantaMonth: day.purnimantaMonth,
        amantaMonth: day.amantaMonth,
        astronomyKeys: day.astronomy
          ? Object.keys(day.astronomy)
          : [],
      })),
  }, { depth: null });
}
    return {
      year: validYear,
      month: validMonth,

      today,
      selectedDate: dateToSelect,

      timezone: context.timezone,
      location: context.location,

      totalDays: days.length,
      days,

      // Actual astronomical Tithi intervals
      tithiIntervals,

      // Monthly Tithi Timeline
      tithiTimeline: {
        totalIntervals: tithiIntervals.length,
        calculationEngine:
  tithiIntervals[0]?.calculationEngine ?? null,
        intervals: tithiIntervals,
      },
    };
  }
  // ----------------------------------------------------
  // Public: Vrat and Festivals month
  // ----------------------------------------------------

  async function getVratFestivalMonth({
  year,
  month,
  forceRefresh = false,
  location = configuredLocation,
  timezone = null,
  monthSystem: requestedMonthSystem = monthSystem,
} = {}) {
    const validYear = requireInteger(year, "year", 1900, 2200);
    const validMonth = requireInteger(month, "month", 1, 12);

    const dataset = await getYearDataset(validYear, {
  forceRefresh,
  moduleName: "vratFestivals",
  location,
  timezone,
  monthSystem: requestedMonthSystem,
});

    const monthPrefix =
      `${validYear}-${String(validMonth).padStart(2, "0")}-`;

    const events = dataset.events.filter(
      (event) => event.date.startsWith(monthPrefix)
    );

    return {
      year: validYear,
      month: validMonth,

      timezone: dataset.timezone,
location: dataset.location,
monthSystem: dataset.monthSystem,

      totalEvents: events.length,
      events,
    };
  }

  // ----------------------------------------------------
  // Public: Selected day details
  // ----------------------------------------------------

  async function getSelectedDayDetails(dateValue) {
  const date = requireDateString(
    dateValue,
    "selectedDate"
  );

  if (!calculateSelectedDayDetails) {
    const year = Number(date.slice(0, 4));

    const dataset = await getYearDataset(year, {
      moduleName: "hinduCalendar",
    });

    const day = dataset.days.find(
      (item) => item.date === date
    );

    if (!day) {
      throw new Error(`No dataset entry found for ${date}.`);
    }

    return day;
  }

  const context = createCalculationContext(
  configuredLocation,
  configuredTimezone,
  monthSystem
);

return calculateSelectedDayDetails({
  date,
  timezone: context.timezone,
  location: context.location,
  monthSystem: context.monthSystem,
});
}

async function getTithiTimeline({
  year,
  month,
  forceRefresh = false,
  location = configuredLocation,
  timezone = null,
  monthSystem: requestedMonthSystem = monthSystem,
} = {}) {
  const validYear = requireInteger(year, "year", 1900, 2200);
  const validMonth = requireInteger(month, "month", 1, 12);

  const context = createCalculationContext(
    location,
    timezone,
    requestedMonthSystem
  );

   const {
    key: astronomyCacheKey,
    profile: sharedRequirementsProfile,
    profileFingerprint: sharedRequirementsFingerprint,
  } = createSharedAstronomyCacheKey(validYear, context);

  let dataset = null;

  if (!forceRefresh) {
    dataset = await readCache(cache, astronomyCacheKey);
  }

    if (
    !dataset ||
    dataset.datasetType !== "SHARED_YEAR_ASTRONOMY_DATASET" ||
    dataset.year !== validYear ||
    dataset.timezone !== context.timezone ||
    dataset.monthSystem !== context.monthSystem ||
    dataset.requirementsProfile?.version !==
      sharedRequirementsProfile.profileVersion ||
    dataset.requirementsProfile?.fingerprint !==
      sharedRequirementsFingerprint ||
    !Array.isArray(dataset.days) ||
    !Array.isArray(dataset.tithiIntervals)
  ) {
    if (inFlightAstronomyYears.has(astronomyCacheKey)) {
      dataset = await inFlightAstronomyYears.get(
        astronomyCacheKey
      );
    } else {
      const buildPromise = (async () => {
        const result = await buildYearDataset(
          validYear,
          "__sharedAstronomy",
          context
        );

        await writeCache(
          cache,
          astronomyCacheKey,
          result,
          configuredTtl
        );

        return result;
      })();

      inFlightAstronomyYears.set(
        astronomyCacheKey,
        buildPromise
      );

      try {
        dataset = await buildPromise;
      } finally {
        inFlightAstronomyYears.delete(
          astronomyCacheKey
        );
      }
    }
  }

  const firstDate =
    `${validYear}-${String(validMonth).padStart(2, "0")}-01`;

  const nextMonthDate = new Date(
    Date.UTC(validYear, validMonth, 1)
  ).toISOString().slice(0, 10);

  const monthStartUtc = getZonedStartOfDayUtc(
    firstDate,
    context.timezone
  );

  const monthEndUtc = getZonedStartOfDayUtc(
    nextMonthDate,
    context.timezone
  );

  const intervals = dataset.tithiIntervals.filter(
    (interval) =>
      Date.parse(interval.startUtc) < Date.parse(monthEndUtc) &&
      Date.parse(interval.endUtc) > Date.parse(monthStartUtc)
  );

  return {
    year: validYear,
    month: validMonth,
    timezone: context.timezone,
    location: context.location,
    monthSystem: context.monthSystem,

    calculationEngine:
      intervals[0]?.calculationEngine ?? null,

    totalIntervals: intervals.length,
    intervals,
  };
}

  // ----------------------------------------------------
  // Public: current month defaults
  // ----------------------------------------------------

    async function getCurrentMonthData(options = {}) {
    const location = options.location ?? configuredLocation;

const context = createCalculationContext(
  location,
  options.timezone ?? null,
  options.monthSystem ?? monthSystem
);

const timezone = context.timezone;
const requestedMonthSystem = context.monthSystem;

    const today = getCurrentDate(timezone);

    const year = Number(today.slice(0, 4));
    const month = Number(today.slice(5, 7));

    const sharedOptions = {
      year,
      month,
      location,
      timezone,
      monthSystem: requestedMonthSystem,
      forceRefresh: options.forceRefresh === true,
    };

    const [calendar, vratFestivals] = await Promise.all([
      getCalendarMonth({
        ...sharedOptions,
        selectedDate: today,
      }),

      getVratFestivalMonth(sharedOptions),
    ]);

    return {
      today,
      year,
      month,
      calendar,
      vratFestivals,
    };
  }

    return Object.freeze({
    getYearDataset,
    getCalendarMonth,
    getVratFestivalMonth,
    getSelectedDayDetails,
    getTithiTimeline,
    getCurrentMonthData,
  });
}

function normalizeEventCategory(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "-");
}
// ======================================================
// CALENDAR HIGHLIGHT PRIORITY
// ======================================================


function getHighlightTier(events) {
  if (!Array.isArray(events) || events.length === 0) {
    return "NONE";
  }

  const getCategory = (event) =>
    normalizeEventCategory(
      event?.categoryId ?? event?.category,
    );

  const festivalCategories = new Set([
    "parva",
    "festival",
    "sankranti",
    "jayanti",
    "regional",
    "seasonal",
    "national",
    "religious-mela",
  ]);

  // Preserve explicit legacy tiers.
  if (
    events.some(
      (event) =>
        event?.highlight_tier === "MAJOR_FESTIVAL" ||
        festivalCategories.has(getCategory(event)),
    )
  ) {
    return "MAJOR_FESTIVAL";
  }

  if (
    events.some(
      (event) =>
        event?.highlight_tier === "VRAT" ||
        getCategory(event) === "vrat",
    )
  ) {
    return "VRAT";
  }

  if (
    events.some(
      (event) =>
        event?.highlight_tier === "LUNAR_DAY" ||
        ["lunar", "tithi"].includes(getCategory(event)),
    )
  ) {
    return "LUNAR_DAY";
  }

  return "NONE";
}
