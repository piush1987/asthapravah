
import {
  ASTRONOMY_CONTRACT_VERSION,
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
  createEmptyAstronomyResult,
} from "../astronomyContract.js";

import { createAstronomyEngineAdapter } from "../../engines/astronomyEngineAdapter.js";

export const ASTRONOMY_ENGINE_PROVIDER_NAME = "Astronomy Engine";

const PROVIDER_PRIORITY = 30;

const BODIES = Object.freeze([
  "sun",
  "moon",
  "mars",
  "mercury",
  "jupiter",
  "venus",
  "saturn",
  "rahu",
  "ketu",
]);

const SUPPORTED_REQUESTED_DATA = Object.freeze({
  sunPosition: true,
  moonPosition: true,
  planetaryPositions: true,
  allPlanetaryPositions: true,
  allNinePlanetPositions: true,
  planetarySpeeds: true,
  retrograde: true,
  retrogradeStatus: true,
  rahuKetu: true,
  ayanamsa: true,

  tithi: true,
  karana: true,
  nakshatra: true,
  pada: true,
  yoga: true,

  tithiBoundary: true,
  karanaBoundary: true,
  nakshatraBoundary: true,
  padaBoundary: true,
  yogaBoundary: true,

  sunriseSunset: true,
  moonriseMoonset: true,
  newMoonFullMoon: true,

  angularRelationships: true,
  sunAngularSeparations: true,
  aspects: true,
  planetaryAspects: true,
  combustion: true,
  combustionStatus: true,

  ascendant: true,
  midheaven: true,
  houseCusps: true,
  housePlacements: true,
});

function isObject(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function finite(value) {
  return Number.isFinite(value);
}

function copyObject(value) {
  return isObject(value) ? { ...value } : {};
}

function copyArray(value) {
  return Array.isArray(value) ? [...value] : [];
}

function normalizeStatus(status) {
  const value = String(status ?? "").toLowerCase();

  if (["success", "complete"].includes(value)) {
    return ASTRONOMY_STATUS.SUCCESS;
  }

  if (["partial", "incomplete"].includes(value)) {
    return ASTRONOMY_STATUS.PARTIAL;
  }

  if (["not_available", "unavailable"].includes(value)) {
    return ASTRONOMY_STATUS.NOT_AVAILABLE;
  }

  if (["failed", "error"].includes(value)) {
    return ASTRONOMY_STATUS.FAILED;
  }

  return ASTRONOMY_STATUS.PARTIAL;
}

function normalizePosition(position, body, positionType) {
  if (!isObject(position)) return null;

  const longitude =
    position.siderealLongitude ??
    position.longitude;

  if (!finite(longitude)) return null;

  return {
    ...position,
    body,
    longitude,
    siderealLongitude: longitude,
    tropicalLongitude: finite(position.tropicalLongitude)
      ? position.tropicalLongitude
      : null,
    latitude: finite(position.latitude)
      ? position.latitude
      : null,
    distance: finite(position.distance)
      ? position.distance
      : null,
    coordinateSystem: "sidereal",
    reference: position.reference ?? "Lahiri",
    positionType:
      position.positionType ?? positionType,
  };
}


function mapRequestedPositions(raw, result, request) {
  const rawPositions = isObject(raw.positions)
    ? raw.positions
    : {};

  // All nine canonical planetary keys must always exist.
  // Unrequested or unavailable bodies remain null.
  result.positions = Object.fromEntries(
  BODIES.map((body) => [body, null])
);

for (const body of request.requestedBodies ?? BODIES) {
    if (!BODIES.includes(body)) continue;

    result.positions[body] = normalizePosition(
      rawPositions[body],
      body,
      request.positionType
    );
  }

  for (const body of ["ascendant", "midheaven"]) {
    result.positions[body] = normalizePosition(
      rawPositions[body] ?? raw.chart?.[body],
      body,
      request.positionType
    );
  }
}


function mapGeocentricPositions(raw, result) {
  // Never infer geocentric positions from topocentric positions.
  const source = raw.geocentricPositions;

  if (!isObject(source)) {
    result.geocentricPositions = {};
    return;
  }

  result.geocentricPositions = {};

  for (const body of BODIES) {
    result.geocentricPositions[body] = normalizePosition(
      source[body],
      body,
      "geocentric"
    );
  }
}

function mapPanchang(raw, result) {
  const indices = copyObject(raw.panchangIndices);
  const panchang = copyObject(raw.panchang);

  result.panchangIndices = {
    tithi: Number.isInteger(indices.tithi)
      ? indices.tithi
      : null,
    karana: Number.isInteger(indices.karana)
      ? indices.karana
      : null,
    nakshatra: Number.isInteger(indices.nakshatra)
      ? indices.nakshatra
      : null,
     pada: Number.isInteger(indices.pada)
      ? indices.pada
      : null,
    yoga: Number.isInteger(indices.yoga)
      ? indices.yoga
      : null,
  };

  result.panchang = {
    tithi: panchang.tithi ?? null,
    karana: panchang.karana ?? null,
    nakshatra: panchang.nakshatra ?? null,
    yoga: panchang.yoga ?? null,
  };
}

function mapPlanetaryData(raw, result) {
  const data = copyObject(raw.planetaryData);

  result.planetaryData = {
    speeds: copyObject(data.speeds),
    retrograde: copyObject(data.retrograde),
    aspects: copyArray(data.aspects),
    angularRelationships: copyArray(
      data.angularRelationships
    ),
    sunAngularSeparations: copyArray(
      data.sunAngularSeparations
    ),
    combustion: copyObject(data.combustion),
  };
}

function mapChart(raw, result) {
  const chart = copyObject(raw.chart);

  result.chart = {
    ...chart,
    houseSystem: chart.houseSystem ?? "equal",
    ascendant: chart.ascendant ?? null,
    midheaven: chart.midheaven ?? null,
    houseCusps: copyArray(chart.houseCusps),
    tropicalHouseCusps: copyArray(
      chart.tropicalHouseCusps
    ),
    housePlacements: copyObject(
      chart.housePlacements
    ),
  };
}

function mapEvents(raw, result) {
  const events = copyObject(raw.events);

  result.events = {
    sunrise: events.sunrise ?? null,
    sunset: events.sunset ?? null,
    moonrise: events.moonrise ?? null,
    moonset: events.moonset ?? null,
    newMoon: events.newMoon ?? null,
    fullMoon: events.fullMoon ?? null,
    lunarPhases: copyObject(events.lunarPhases),
    boundaries: copyArray(events.boundaries),
    eventStatus: copyObject(events.eventStatus),
  };
}


function mapAvailability(raw, result) {
  const capabilities = copyObject(raw.capabilities);
  const source = copyObject(raw.availableData);

  const supported = (key) =>
    capabilities[key] === "supported" ||
    source[key] === true;

  const allNinePositions = BODIES.every(
    (body) =>
      isObject(result.positions[body]) &&
      finite(result.positions[body].longitude)
  );

  const indices = result.panchangIndices;

  const requestedData = copyObject(result.requestedData);

const panchangIndexRequirements = {
  tithi: ["tithi"],
  karana: ["karana"],
  nakshatra: ["nakshatra"],
  pada: ["pada"],
  yoga: ["yoga"],
};

const requestedPanchangFields = Object.entries(
  panchangIndexRequirements
).filter(([key, aliases]) =>
  aliases.some((alias) => requestedData[alias] === true)
);

const validPanchangIndices =
  requestedPanchangFields.length > 0 &&
  requestedPanchangFields.every(([key]) =>
    Number.isInteger(indices[key])
  );

  const boundaryRequestKeys = {
  tithi: "tithiBoundary",
  karana: "karanaBoundary",
  nakshatra: "nakshatraBoundary",
  pada: "padaBoundary",
  yoga: "yogaBoundary",
};

const requestedBoundaryTypes = Object.entries(
  boundaryRequestKeys
).filter(([, requestKey]) =>
  requestedData[requestKey] === true
);

const validBoundaries =
  requestedBoundaryTypes.length > 0 &&
  requestedBoundaryTypes.every(([type]) =>
    result.events.boundaries.some(
      (boundary) =>
        boundary?.type === type &&
        boundary.found === true &&
        typeof boundary.utc === "string" &&
        finite(Date.parse(boundary.utc))
    )
  );
  const requestedBodies =
    result.request?.requestedBodies ?? [];

  const requestedPositionsAvailable =
    requestedBodies.length > 0 &&
    requestedBodies.every(
      (body) =>
        isObject(result.positions[body]) &&
        finite(result.positions[body].longitude)
    );

  const sunriseSunset =
    typeof result.events.sunrise === "string" &&
    typeof result.events.sunset === "string";

  const moonriseMoonset =
    ["FOUND", "NO_EVENT"].includes(
      result.events.eventStatus?.moonrise?.status
    ) &&
    ["FOUND", "NO_EVENT"].includes(
      result.events.eventStatus?.moonset?.status
    );

  const newMoon = Boolean(result.events.newMoon);
  const fullMoon = Boolean(result.events.fullMoon);

  result.availableData = {
    // Common Astronomy Contract canonical fields
    positions: requestedPositionsAvailable,
    ayanamsa: finite(result.ayanamsa?.degrees),
    panchangIndices: validPanchangIndices,

    ascendant: Boolean(result.chart.ascendant),
    midheaven: Boolean(result.chart.midheaven),

    houseCusps: result.chart.houseCusps.length === 12,

    housePlacements:
      Object.keys(result.chart.housePlacements).length === 9,

    angularRelationships:
      result.planetaryData.angularRelationships.length === 36,

    sunAngularSeparations:
      result.planetaryData.sunAngularSeparations.length === 8,

    boundaries: validBoundaries,

    riseSet: sunriseSunset && moonriseMoonset,

    newMoon,
    fullMoon,
    lunationEvents: newMoon && fullMoon,

    // Existing provider-specific capability fields
    sunPosition: supported("sunPosition"),
    moonPosition: supported("moonPosition"),

    planetaryPositions:
      supported("planetaryPositions") && allNinePositions,

    allNinePlanetPositions: allNinePositions,

    planetarySpeeds:
  Object.values(result.planetaryData.speeds).some(
    (speed) => Number.isFinite(speed?.tropical)
  ),

retrograde:
  Object.values(result.planetaryData.retrograde).some(
    (value) => typeof value === "boolean"
  ),

    rahuKetu:
      Boolean(result.positions.rahu) &&
      Boolean(result.positions.ketu),

    tithi: Number.isInteger(indices.tithi),
    karana: Number.isInteger(indices.karana),
    nakshatra: Number.isInteger(indices.nakshatra),
    pada: Number.isInteger(indices.pada),
    yoga: Number.isInteger(indices.yoga),

    panchangBoundaries: validBoundaries,

    tithiBoundary: supported("tithiBoundary"),
    karanaBoundary: supported("karanaBoundary"),
    nakshatraBoundary: supported("nakshatraBoundary"),

    padaBoundary: result.events.boundaries.some(
      (item) => item?.type === "pada"
    ),

    yogaBoundary: supported("yogaBoundary"),

    sunriseSunset,
    moonriseMoonset,

    newMoonFullMoon: newMoon && fullMoon,

    aspects:
      result.planetaryData.aspects.length > 0 ||
      supported("aspects"),

    combustion:
      Object.keys(result.planetaryData.combustion).length > 0,
  };
}


function mapAstronomyEngineResult(raw, request) {
  const result = createEmptyAstronomyResult(request);

  result.metadata.engine = ASTRONOMY_ENGINE_PROVIDER_NAME;
  result.metadata.version = ASTRONOMY_CONTRACT_VERSION;
  result.metadata.sourceType = "calculation";
  result.metadata.coordinateSystem = "ecliptic";
  result.metadata.coordinateReference = "Lahiri";
  result.metadata.ayanamsaSystem = "Lahiri";
  result.metadata.positionType = request.positionType;
  result.metadata.nodeMode = request.nodeMode;
  result.metadata.houseSystem =
    raw.metadata?.houseSystem ?? "equal";

  result.status = normalizeStatus(raw.status);

  if (result.status === ASTRONOMY_STATUS.NOT_AVAILABLE) {
    result.warnings = copyArray(raw.warnings);
    result.errors = copyArray(raw.errors);
    return result;
  }

  if (result.status === ASTRONOMY_STATUS.FAILED) {
    result.errors = copyArray(raw.errors);

    if (result.errors.length === 0) {
      result.errors.push(
        "Astronomy Engine calculation failed."
      );
    }

    return result;
  }

  result.ayanamsa = {
    system: raw.ayanamsa?.system ?? "Lahiri",
    degrees: finite(raw.ayanamsa?.value)
      ? raw.ayanamsa.value
      : null,
    status: raw.ayanamsa?.status ?? "not_calculated",
    julianDateUt: raw.ayanamsa?.julianDateUt ?? null,
    julianDateTt: raw.ayanamsa?.julianDateTt ?? null,
  };
  result.accuracy = copyObject(raw.accuracy);

  mapRequestedPositions(raw, result, request);
  mapGeocentricPositions(raw, result);
  mapPanchang(raw, result);
  mapPlanetaryData(raw, result);
  mapChart(raw, result);
  mapEvents(raw, result);

  result.derivedAngles = copyObject(raw.derivedAngles);
  result.capabilities = copyObject(raw.capabilities);

  result.requestedData = copyObject(raw.requestedData);
  result.warnings = copyArray(raw.warnings);
  result.errors = copyArray(raw.errors);

  mapAvailability(raw, result);

  return result;
}

export function createAstronomyEngineProvider({
  engine,
  config = {},
  enabled,
  priority = PROVIDER_PRIORITY,
} = {}) {
  const astronomyEngine =
    engine ?? createAstronomyEngineAdapter();

  if (
    !astronomyEngine ||
    typeof astronomyEngine.calculate !== "function"
  ) {
    throw new TypeError(
      "A valid Astronomy Engine adapter is required."
    );
  }

  const providerEnabled =
    enabled ?? config.enabled ?? true;

    return {
    name: ASTRONOMY_ENGINE_PROVIDER_NAME,
    role: "production",
    priority,
    enabled: providerEnabled,

    capabilities: {
      profiles: [
        CALCULATION_PROFILES.PANCHANG,
        CALCULATION_PROFILES.PLANETARY_POSITIONS,
        CALCULATION_PROFILES.BIRTH_CHART,
        CALCULATION_PROFILES.MUHURTA,
      ],

      positionTypes: [
        "geocentric",
        "topocentric",
      ],

      bodies: [...BODIES],

      requestedData: {
        ...SUPPORTED_REQUESTED_DATA,
      },
    },

    async calculate(request) {
      if (!providerEnabled) {
        const unavailable = createEmptyAstronomyResult(
          request
        );

        unavailable.status =
          ASTRONOMY_STATUS.NOT_AVAILABLE;

        unavailable.warnings.push(
          "Astronomy Engine provider is disabled."
        );

        return unavailable;
      }

      const engineInput = {
  timestampUtc: request.timestampUtc,
  timezone: request.timezone,
  location: request.location ?? null,
  ayanamsa: request.ayanamsa ?? "Lahiri",
  monthSystem:
    request.options?.monthSystem ?? "purnimanta",
  positionType: request.positionType,
  nodeMode: request.nodeMode,

  requestedData: {
    ...copyObject(request.requestedData),
    ...copyObject(request.options?.requestedData),
  },

  bodies: [...(request.requestedBodies ?? BODIES)],

  // Forward module-specific execution scope to the calculation engine.
  executionScope: request.options?.executionScope ?? null,
};

      const raw = await astronomyEngine.calculate(
        engineInput
      );

      if (!isObject(raw)) {
        throw new TypeError(
          "Astronomy Engine returned an invalid result."
        );
      }

      if (
        String(raw.status).toLowerCase() === "failed"
      ) {
        throw new Error(
          copyArray(raw.errors).join("; ") ||
          "Astronomy Engine calculation failed."
        );
      }

      return mapAstronomyEngineResult(raw, request);
    },
  };
}
