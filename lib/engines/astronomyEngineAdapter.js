
import * as Astronomy from "astronomy-engine";


import {
  getSunMoonPosition,
  normalizeDegrees,
} from "../astronomy/sunMoonPosition.js";

import { getTithiAt } from "../astronomy/tithiEngine.js";

import {
  getNakshatraAt,
  getYogaKaranaAt,
} from "../astronomy/nakshatraEngine.js";

import {
  getSunriseSunset,
  getMoonriseMoonset,
} from "../astronomy/astronomyEngine.js";

import {
  ENGINE_NAMES,
  RESULT_STATUS,
  POSITION_TYPES,
  ASTRONOMY_BODIES,
  SUN_SEPARATION_BODIES,
  createEmptyResult,
} from "./engineContract.js";

const DEFAULT_TIME_ZONE = "Asia/Kolkata";
const DEFAULT_AYANAMSA = "Lahiri";
const DEFAULT_MONTH_SYSTEM = "purnimanta";

const DAY_MS = 86400000;
const SPEED_INTERVAL_DAYS = 0.5;
const NODE_INTERVAL_DAYS = 0.01;

const PLANET_BODIES = Object.freeze({
  mercury: Astronomy.Body.Mercury,
  venus: Astronomy.Body.Venus,
  mars: Astronomy.Body.Mars,
  jupiter: Astronomy.Body.Jupiter,
  saturn: Astronomy.Body.Saturn,
});

const COMBUSTION_LIMITS = Object.freeze({
  mercury: { direct: 14, retrograde: 12 },
  venus: { direct: 10, retrograde: 8 },
  mars: { direct: 17, retrograde: 17 },
  jupiter: { direct: 11, retrograde: 11 },
  saturn: { direct: 15, retrograde: 15 },
});

const MAJOR_ASPECTS = Object.freeze([
  { name: "conjunction", angle: 0, orb: 8 },
  { name: "sextile", angle: 60, orb: 4 },
  { name: "square", angle: 90, orb: 6 },
  { name: "trine", angle: 120, orb: 6 },
  { name: "opposition", angle: 180, orb: 8 },
]);



/* -------------------------------------------------------------------------- */
/* Basic validation                                                           */
/* -------------------------------------------------------------------------- */

function toValidDate(value) {
  const date =
    value instanceof Date
      ? new Date(value.getTime())
      : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Invalid calculation date.");
  }

  return date;
}

function validateTimeZone(timeZone) {
  if (
    typeof timeZone !== "string" ||
    !timeZone.trim()
  ) {
    throw new TypeError("A valid IANA timezone is required.");
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
  } catch {
    throw new RangeError(`Invalid timezone: ${timeZone}`);
  }

  return timeZone;
}

function validateLocation(location) {
  if (location == null) {
    return null;
  }

  const {
    latitude,
    longitude,
    elevation = 0,
  } = location;

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new RangeError("Invalid latitude.");
  }

  if (
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new RangeError("Invalid longitude.");
  }

  // The engine contract permits locations below sea level.
  if (
    !Number.isFinite(elevation) ||
    elevation < -500 ||
    elevation > 10000
  ) {
    throw new RangeError("Invalid elevation.");
  }

  return { latitude, longitude, elevation };
}

function requireFinite(value, label) {
  if (!Number.isFinite(value)) {
    throw new Error(`${label} is missing or invalid.`);
  }

  return value;
}

function normalizeSignedDegrees(value) {
  if (!Number.isFinite(value)) {
    throw new Error("Angle must be finite.");
  }

  return ((value + 180) % 360 + 360) % 360 - 180;
}

function shortestSeparation(first, second) {
  return Math.abs(normalizeSignedDegrees(second - first));
}

function dateOffset(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

function getBodyEnum(body) {
  if (body === "sun") return Astronomy.Body.Sun;
  if (body === "moon") return Astronomy.Body.Moon;

  return PLANET_BODIES[body] ?? null;
}

/* -------------------------------------------------------------------------- */
/* Ephemera / Lahiri ayanamsa                                                 */
/* -------------------------------------------------------------------------- */



function getJulianDates(eph, date) {
  return eph.utcToJd(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds() +
      date.getUTCMilliseconds() / 1000
  );
}


/* -------------------------------------------------------------------------- */
/* Astronomy Engine vector utilities                                          */
/* -------------------------------------------------------------------------- */

function vectorLength(vector) {
  if (
    !vector ||
    !Number.isFinite(vector.x) ||
    !Number.isFinite(vector.y) ||
    !Number.isFinite(vector.z)
  ) {
    throw new Error("Astronomy Engine returned an invalid vector.");
  }

  return Math.hypot(vector.x, vector.y, vector.z);
}

function subtractVectors(first, second) {
  if (!first || !second) {
    throw new Error("Both vectors are required.");
  }

  if (
    !Number.isFinite(first.x) ||
    !Number.isFinite(first.y) ||
    !Number.isFinite(first.z) ||
    !Number.isFinite(second.x) ||
    !Number.isFinite(second.y) ||
    !Number.isFinite(second.z)
  ) {
    throw new Error("Cannot subtract vectors with invalid coordinates.");
  }

  if (!first.t || !second.t || !Number.isFinite(first.t.tt) ||
      !Number.isFinite(second.t.tt)) {
    throw new Error("Both vectors must contain valid AstroTime values.");
  }

  if (Math.abs(first.t.tt - second.t.tt) > 1e-10) {
    throw new Error("Cannot subtract vectors from different times.");
  }

  return {
    x: first.x - second.x,
    y: first.y - second.y,
    z: first.z - second.z,
    t: first.t,
  };
}

function getObserver(location) {
  if (!location) return null;

  return new Astronomy.Observer(
    location.latitude,
    location.longitude,
    location.elevation
  );
}


function getGeocentricEclipticPosition(body, date) {
  if (body === "sun") {
    const position = Astronomy.SunPosition(date);

    return {
      longitude: normalizeDegrees(position.elon),
      latitude: position.elat,
      distance: Number.isFinite(position.dist)
        ? position.dist
        : null,
      coordinateType: "geocentric-ecliptic",
    };
  }

  if (body === "moon") {
    const position = Astronomy.EclipticGeoMoon(date);

    return {
      longitude: normalizeDegrees(position.lon),
      latitude: position.lat,
      distance: Number.isFinite(position.dist)
        ? position.dist
        : null,
      coordinateType: "geocentric-ecliptic",
    };
  }

  const bodyEnum = getBodyEnum(body);

  if (!bodyEnum) {
    throw new Error(
      `Unsupported astronomical body: ${body}`
    );
  }

  const astroTime = Astronomy.MakeTime(date);

  const vector = Astronomy.GeoVector(
    bodyEnum,
    astroTime,
    true
  );

  const ecliptic = Astronomy.Ecliptic(vector);

  return {
    longitude: normalizeDegrees(ecliptic.elon),
    latitude: ecliptic.elat,
    distance: vectorLength(vector),
    coordinateType: "geocentric-ecliptic",
  };
}


function getTopocentricEclipticPosition(body, date, location) {
  if (!location) {
    throw new Error(
      "Topocentric positions require an observer location."
    );
  }

  const bodyEnum = getBodyEnum(body);

  if (!bodyEnum) {
    throw new Error(
      `Topocentric calculation is not supported for ${body}.`
    );
  }

  const observer = getObserver(location);

  const astroTime = Astronomy.MakeTime(date);

const geocentricVector = Astronomy.GeoVector(
  bodyEnum,
  astroTime,
  true
);

const observerVector = Astronomy.ObserverVector(
  astroTime,
  observer,
  true
);
  const topocentricVector = subtractVectors(
    geocentricVector,
    observerVector
  );

  const ecliptic = Astronomy.Ecliptic(topocentricVector);

  return {
    longitude: normalizeDegrees(ecliptic.elon),
    latitude: ecliptic.elat,
    distance: vectorLength(topocentricVector),
    coordinateType: "topocentric-ecliptic",
  };
}

/* -------------------------------------------------------------------------- */
/* Planetary nodes                                                            */
/* -------------------------------------------------------------------------- */

function moonEclipticVector(date) {
  const astroTime = Astronomy.MakeTime(date);
  const moon = Astronomy.EclipticGeoMoon(astroTime);
  if (
    !Number.isFinite(moon.lon) ||
    !Number.isFinite(moon.lat) ||
    !Number.isFinite(moon.dist)
  ) {
    throw new Error(
      "Moon coordinates are insufficient for lunar-node calculation."
    );
  }

  const lon = moon.lon * Math.PI / 180;
  const lat = moon.lat * Math.PI / 180;
  const radius = moon.dist;

  return {
    x: radius * Math.cos(lat) * Math.cos(lon),
    y: radius * Math.cos(lat) * Math.sin(lon),
    z: radius * Math.sin(lat),
  };
}

function crossProduct(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function calculateTrueAscendingNode(date) {
  const before = moonEclipticVector(
    dateOffset(date, -NODE_INTERVAL_DAYS)
  );

  const after = moonEclipticVector(
    dateOffset(date, NODE_INTERVAL_DAYS)
  );

  const velocity = {
    x: (after.x - before.x) / (2 * NODE_INTERVAL_DAYS),
    y: (after.y - before.y) / (2 * NODE_INTERVAL_DAYS),
    z: (after.z - before.z) / (2 * NODE_INTERVAL_DAYS),
  };

  const position = moonEclipticVector(date);
  const angularMomentum = crossProduct(position, velocity);

  // Ascending node direction: k × h.
  const nodeX = -angularMomentum.y;
  const nodeY = angularMomentum.x;

  if (
    !Number.isFinite(nodeX) ||
    !Number.isFinite(nodeY) ||
    Math.hypot(nodeX, nodeY) < 1e-14
  ) {
    throw new Error(
      "Unable to derive the instantaneous lunar orbital node."
    );
  }

  return normalizeDegrees(
    Math.atan2(nodeY, nodeX) * 180 / Math.PI
  );
}

function calculateMeanAscendingNode(date) {
  const jd = Astronomy.MakeTime(date).ut;
  const T = (jd - 2451545.0) / 36525;

  const omega =
    125.04452 -
    1934.136261 * T +
    0.0020708 * T * T +
    (T * T * T) / 450000;

  return normalizeDegrees(omega);
}

function calculateNodes(date, nodeMode = "true") {
  const mode = nodeMode === "mean" ? "mean" : "true";

  const rahu =
    mode === "mean"
      ? calculateMeanAscendingNode(date)
      : calculateTrueAscendingNode(date);

  return {
    rahu,
    ketu: normalizeDegrees(rahu + 180),
    mode,
  };
}



function calculateNodeSpeeds(date, nodeMode) {
  const beforeDate = dateOffset(
    date,
    -SPEED_INTERVAL_DAYS
  );

  const afterDate = dateOffset(
    date,
    SPEED_INTERVAL_DAYS
  );

  const beforeNodes = calculateNodes(
    beforeDate,
    nodeMode
  );

  const afterNodes = calculateNodes(
    afterDate,
    nodeMode
  );

  const elapsedDays = 2 * SPEED_INTERVAL_DAYS;

  const tropicalSpeed =
    normalizeSignedDegrees(
      afterNodes.rahu - beforeNodes.rahu
    ) / elapsedDays;

  if (!Number.isFinite(tropicalSpeed)) {
    throw new Error(
      "Invalid tropical Rahu-Ketu angular speed calculation."
    );
  }

  return {
  rahu: {
    tropicalSpeed,
    siderealSpeed: null,
    retrograde: tropicalSpeed < 0,
    tropicalRetrograde: tropicalSpeed < 0,
  },
  ketu: {
    tropicalSpeed,
    siderealSpeed: null,
    retrograde: tropicalSpeed < 0,
    tropicalRetrograde: tropicalSpeed < 0,
  },
  nodeMode,
  ayanamsaSpeed: null,
  intervalDays: elapsedDays,
  coordinateSystem: "tropical",
};
}


/* -------------------------------------------------------------------------- */
/* Planetary positions and daily speeds                                       */
/* -------------------------------------------------------------------------- */


function calculateBodyAtDate(
  body,
  date,
  ayanamsa,
  positionType,
  location
) {
  const geocentric = getGeocentricEclipticPosition(
    body,
    date
  );

  const selected =
    positionType === POSITION_TYPES.TOPOCENTRIC
      ? getTopocentricEclipticPosition(
          body,
          date,
          location
        )
      : geocentric;

  const longitude = normalizeDegrees(selected.longitude);

  return {
    body,
    longitude,
    tropicalLongitude: longitude,
    siderealLongitude: null,
    latitude: selected.latitude,
    distance: selected.distance,
    unit: "degrees",
    coordinateType: selected.coordinateType,
    coordinateSystem: "tropical",
    reference: null,
    positionType,
    geocentricLongitude: normalizeDegrees(
      geocentric.longitude
    ),
    geocentricLatitude: geocentric.latitude,
    geocentricDistance: geocentric.distance,
  };
}



function calculateBodySpeed(
  body,
  date,
  currentLongitude,
  positionType,
  location
) {
  const intervalDays =
    body === "moon" ? 0.05 : SPEED_INTERVAL_DAYS;

  const beforeDate = dateOffset(date, -intervalDays);
  const afterDate = dateOffset(date, intervalDays);

  const before =
    positionType === POSITION_TYPES.TOPOCENTRIC
      ? getTopocentricEclipticPosition(
          body,
          beforeDate,
          location
        )
      : getGeocentricEclipticPosition(
          body,
          beforeDate
        );

  const after =
    positionType === POSITION_TYPES.TOPOCENTRIC
      ? getTopocentricEclipticPosition(
          body,
          afterDate,
          location
        )
      : getGeocentricEclipticPosition(
          body,
          afterDate
        );

  const elapsedDays = 2 * intervalDays;

  const tropicalSpeed =
    normalizeSignedDegrees(
      after.longitude - before.longitude
    ) / elapsedDays;

  if (!Number.isFinite(tropicalSpeed)) {
    throw new Error(
      `Invalid tropical angular speed calculation for ${body}.`
    );
  }

 return {
  tropicalSpeed,
  siderealSpeed: null,
  ayanamsaSpeed: null,
  tropicalRetrograde: tropicalSpeed < 0,
  retrograde: tropicalSpeed < 0,
  coordinateSystem: "tropical",
};
}


async function calculateAllPlanetaryPositions(
  date,
  ayanamsa,
  positionType,
  location,
  nodeMode
) {
  const bodies = [
    "sun",
    "moon",
    "mercury",
    "venus",
    "mars",
    "jupiter",
    "saturn",
  ];

  const positions = {};

  for (const body of bodies) {
    const position = await calculateBodyAtDate(
      body,
      date,
      ayanamsa,
      positionType,
      location
    );

    const speed = await calculateBodySpeed(
      body,
      date,
      position.longitude,
      positionType,
      location
    );

    positions[body] = {
      ...position,
      speed: speed.tropicalSpeed,
      tropicalSpeed: speed.tropicalSpeed,
      siderealSpeed: speed.siderealSpeed,
      ayanamsaSpeed: speed.ayanamsaSpeed,
      retrograde: speed.retrograde,
    };
  }

  const nodes = calculateNodes(date, nodeMode);

  for (const [body, longitude] of [
    ["rahu", nodes.rahu],
    ["ketu", nodes.ketu],
  ]) {
    const siderealLongitude = normalizeDegrees(
      longitude - ayanamsa
    );

    positions[body] = {
      body,
      longitude: siderealLongitude,
      siderealLongitude,
      tropicalLongitude: longitude,
      latitude: 0,
      distance: null,
      unit: "degrees",
      coordinateType: "geocentric-ecliptic",
      coordinateSystem: "sidereal",
      reference: DEFAULT_AYANAMSA,
      positionType: POSITION_TYPES.GEOCENTRIC,
      speed: null,
      tropicalSpeed: null,
      siderealSpeed: null,
      ayanamsaSpeed: null,
      retrograde: false,
      nodeMode: nodes.mode,
    };
  }

  return positions;
}

/* -------------------------------------------------------------------------- */
/* Angular relationships and Sun separations                                 */
/* -------------------------------------------------------------------------- */


function calculateAngularRelationships(geocentricPositions) {
  const bodies = [...ASTRONOMY_BODIES];
  const relationships = [];

  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const body1 = bodies[i];
      const body2 = bodies[j];

      const first = geocentricPositions[body1];
      const second = geocentricPositions[body2];

      if (!first || !second) {
        throw new Error(
          `Missing geocentric position for ${body1} or ${body2}.`
        );
      }

      if (
        !Number.isFinite(first.tropicalLongitude) ||
        !Number.isFinite(second.tropicalLongitude)
      ) {
        throw new Error(
          `Invalid tropical longitude for ${body1} or ${body2}.`
        );
      }

      const signedDifference = normalizeSignedDegrees(
        second.tropicalLongitude - first.tropicalLongitude
      );

      const separation = Math.abs(signedDifference);

     relationships.push({
  body1,
  body2,
  sidereal: {
    signedDifferenceDegrees: signedDifference,
    separationDegrees: separation,
  },
  tropical: {
    signedDifferenceDegrees: signedDifference,
    separationDegrees: separation,
  },
  relativeSeparationInvariant: true,
  coordinateSystem: "geocentric",
  positionType: "geocentric",
});
    }
  }

  if (relationships.length !== 36) {
    throw new Error(
      `Expected 36 angular relationships; calculated ${relationships.length}.`
    );
  }

  return relationships;
}


function calculateSunAngularSeparations(geocentricPositions) {
  const sun = geocentricPositions.sun;

  if (!sun) {
    throw new Error(
      "Sun position is required for Sun separations."
    );
  }

  if (!Number.isFinite(sun.tropicalLongitude)) {
    throw new Error(
      "Invalid tropical Sun longitude."
    );
  }

  const separations = SUN_SEPARATION_BODIES.map((body) => {
    const position = geocentricPositions[body];

    if (!position) {
      throw new Error(
        `Missing geocentric position for ${body}.`
      );
    }

    if (!Number.isFinite(position.tropicalLongitude)) {
      throw new Error(
        `Invalid tropical longitude for ${body}.`
      );
    }

    const separation = shortestSeparation(
      sun.tropicalLongitude,
      position.tropicalLongitude
    );

    return {
  body,
  siderealSeparationDegrees: separation,
  tropicalSeparationDegrees: separation,
  relativeSeparationInvariant: true,
  coordinateSystem: "geocentric",
  positionType: "geocentric",
};
  });

  if (separations.length !== 8) {
    throw new Error(
      `Expected 8 Sun separations; calculated ${separations.length}.`
    );
  }

  return separations;
}

/* -------------------------------------------------------------------------- */
/* Aspects and combustion                                                     */
/* -------------------------------------------------------------------------- */

function calculateAspects(positions) {
  const bodies = [...ASTRONOMY_BODIES];
  const aspects = [];

  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const body1 = bodies[i];
      const body2 = bodies[j];

      const first = positions[body1];
      const second = positions[body2];

      if (!first || !second) continue;

      const separation = shortestSeparation(
        first.longitude,
        second.longitude
      );

      for (const aspect of MAJOR_ASPECTS) {
        const orb = Math.abs(separation - aspect.angle);

        if (orb <= aspect.orb) {
          aspects.push({
            body1,
            body2,
            aspect: aspect.name,
            exactAngleDegrees: aspect.angle,
            separationDegrees: separation,
            orbDegrees: orb,
            system: "major-geometric-aspects",
          });
        }
      }
    }
  }

  return aspects;
}

function calculateCombustion(positions) {
  const sun = positions.sun;
  const combustion = {};

  for (const [body, limits] of Object.entries(COMBUSTION_LIMITS)) {
    const planet = positions[body];

    if (!sun || !planet) {
      combustion[body] = {
        status: "not_available",
        combust: null,
      };
      continue;
    }

    const separation = shortestSeparation(
      sun.longitude,
      planet.longitude
    );

    const retrograde = planet.retrograde === true;
    const threshold = retrograde
      ? limits.retrograde
      : limits.direct;

    combustion[body] = {
      status: "calculated",
      combust: separation <= threshold,
      separationDegrees: separation,
      thresholdDegrees: threshold,
      retrograde,
      convention: "configured-traditional-orb",
    };
  }

  return combustion;
}

/* -------------------------------------------------------------------------- */
/* Ascendant, MC and Equal House cusps                                        */
/* -------------------------------------------------------------------------- */

function meanObliquityDegrees(date) {
  const jd = Astronomy.MakeTime(date).ut;
  const T = (jd - 2451545.0) / 36525;

  const seconds =
    21.448 -
    46.8150 * T -
    0.00059 * T * T +
    0.001813 * T * T * T;

  return 23 +
    26 / 60 +
    seconds / 3600;
}

function calculateLocalSiderealAngle(date, longitude) {
  const greenwichSiderealHours = Astronomy.SiderealTime(date);

  return normalizeDegrees(
    greenwichSiderealHours * 15 + longitude
  );
}

function calculateMidheaven(date, longitude) {
  const theta =
    calculateLocalSiderealAngle(date, longitude) *
    Math.PI / 180;

  const epsilon =
    meanObliquityDegrees(date) * Math.PI / 180;

  return normalizeDegrees(
    Math.atan2(
      Math.sin(theta),
      Math.cos(theta) * Math.cos(epsilon)
    ) * 180 / Math.PI
  );
}

function calculateAscendant(date, location) {
  const phi = location.latitude * Math.PI / 180;

  const theta =
    calculateLocalSiderealAngle(date, location.longitude) *
    Math.PI / 180;

  const epsilon =
    meanObliquityDegrees(date) * Math.PI / 180;

  // Equatorial vector pointing to the local zenith.
  const zenith = {
    x: Math.cos(phi) * Math.cos(theta),
    y: Math.cos(phi) * Math.sin(theta),
    z: Math.sin(phi),
  };

  // Normal vector of the ecliptic plane in equatorial coordinates.
  const eclipticNormal = {
    x: 0,
    y: -Math.sin(epsilon),
    z: Math.cos(epsilon),
  };

  let intersection = crossProduct(
    eclipticNormal,
    zenith
  );

  const east = {
    x: -Math.sin(theta),
    y: Math.cos(theta),
    z: 0,
  };

  const eastDot =
    intersection.x * east.x +
    intersection.y * east.y +
    intersection.z * east.z;

  if (eastDot < 0) {
    intersection = {
      x: -intersection.x,
      y: -intersection.y,
      z: -intersection.z,
    };
  }

  const length = vectorLength(intersection);

  if (length < 1e-12) {
    throw new Error(
      "Ascendant is undefined for this observer and time."
    );
  }

  const x = intersection.x / length;
  const y = intersection.y / length;
  const z = intersection.z / length;

  // Rotate equatorial vector into ecliptic coordinates.
  const eclipticY =
    y * Math.cos(epsilon) +
    z * Math.sin(epsilon);

  const eclipticZ =
    -y * Math.sin(epsilon) +
    z * Math.cos(epsilon);

  return normalizeDegrees(
    Math.atan2(eclipticY, x) * 180 / Math.PI
  );
}


function calculateHouseData(date, location, ayanamsa, positions) {
  if (!location) {
    throw new Error(
      "Location is required for Ascendant and house calculations."
    );
  }

  const tropicalAscendant = calculateAscendant(date, location);
  const tropicalMidheaven = calculateMidheaven(
    date,
    location.longitude
  );

  if (
    !Number.isFinite(tropicalAscendant) ||
    !Number.isFinite(tropicalMidheaven)
  ) {
    throw new Error(
      "Astronomy Engine returned invalid tropical house angles."
    );
  }

  const tropicalHouseCusps = [];

  for (let house = 0; house < 12; house += 1) {
    tropicalHouseCusps.push(
      normalizeDegrees(tropicalAscendant + house * 30)
    );
  }

  const housePlacements = {};

  for (const body of ASTRONOMY_BODIES) {
    const position = positions[body];
    const tropicalLongitude = position?.tropicalLongitude;

    if (!Number.isFinite(tropicalLongitude)) {
      throw new Error(
        `Missing valid tropical position for house placement: ${body}`
      );
    }

    const distance = normalizeDegrees(
      tropicalLongitude - tropicalAscendant
    );

    const house = Math.floor(distance / 30) + 1;

    housePlacements[body] = Math.min(12, Math.max(1, house));
  }

  return {
    houseSystem: "equal",
    houseSystemLabel: "Equal House",
    coordinateSystem: "tropical",
    reference: null,

    ascendant: {
      longitude: tropicalAscendant,
      tropicalLongitude: tropicalAscendant,
      siderealLongitude: null,
      coordinateSystem: "tropical",
      reference: null,
    },

    midheaven: {
      longitude: tropicalMidheaven,
      tropicalLongitude: tropicalMidheaven,
      siderealLongitude: null,
      coordinateSystem: "tropical",
      reference: null,
    },

    houseCusps: [...tropicalHouseCusps],
    tropicalHouseCusps,
    siderealHouseCusps: null,

    housePlacements,
    housePlacementCoordinateSystem: "tropical",
  };
}


/* -------------------------------------------------------------------------- */
/* New Moon and Full Moon                                                     */
/* -------------------------------------------------------------------------- */


const LUNAR_PHASE_DEFINITIONS = [
  { name: "newMoon", phaseDegrees: 0 },
  { name: "waxingCrescent", phaseDegrees: 45 },
  { name: "firstQuarter", phaseDegrees: 90 },
  { name: "waxingGibbous", phaseDegrees: 135 },
  { name: "fullMoon", phaseDegrees: 180 },
  { name: "waningGibbous", phaseDegrees: 225 },
  { name: "lastQuarter", phaseDegrees: 270 },
  { name: "waningCrescent", phaseDegrees: 315 },
];

const MIN_LUNATION_DAYS = 27;
const MAX_LUNATION_DAYS = 32;



function getLunarPhaseName(phaseDegrees) {
  const index = Math.floor(
    normalizeDegrees(phaseDegrees + 22.5) / 45
  ) % 8;

  return LUNAR_PHASE_DEFINITIONS[index].name;
}

function toAstronomyEventDate(value) {
  const date =
    value instanceof Date
      ? value
      : value?.date instanceof Date
        ? value.date
        : null;

  if (!date || !Number.isFinite(date.getTime())) {
    return null;
  }

  return date;
}

function createLunarEvent(phaseDegrees, date, direction) {
  const searchLimit = direction === "previous" ? -40 : 40;

  try {
    const result = Astronomy.SearchMoonPhase(
      phaseDegrees,
      date,
      searchLimit
    );

    const eventDate = toAstronomyEventDate(result);

    if (!eventDate) {
      return {
        status: "NOT_FOUND",
        phaseDegrees,
        direction,
        utc: null,
      };
    }

    return {
      status: "FOUND",
      phaseDegrees,
      direction,
      utc: eventDate.toISOString(),
    };
  } catch (error) {
    return {
      status: "FAILED",
      phaseDegrees,
      direction,
      utc: null,
      error: error.message,
    };
  }
}

function getLunarPhaseClassification(phaseDegrees) {
  const phase = ((phaseDegrees % 360) + 360) % 360;

  if (phase < 22.5 || phase >= 337.5) {
    return "new-moon";
  }

  if (phase < 67.5) {
    return "waxing-crescent";
  }

  if (phase < 112.5) {
    return "first-quarter";
  }

  if (phase < 157.5) {
    return "waxing-gibbous";
  }

  if (phase < 202.5) {
    return "full-moon";
  }

  if (phase < 247.5) {
    return "waning-gibbous";
  }

  if (phase < 292.5) {
    return "last-quarter";
  }

  return "waning-crescent";
}

function validateLunarEvent(event) {
  return (
    event?.status === "FOUND" &&
    typeof event.utc === "string" &&
    Number.isFinite(Date.parse(event.utc))
  );
}

function validateLunation(startEvent, endEvent) {
  if (
    !validateLunarEvent(startEvent) ||
    !validateLunarEvent(endEvent)
  ) {
    return {
      status: "NOT_AVAILABLE",
      valid: false,
      durationDays: null,
    };
  }

  const start = Date.parse(startEvent.utc);
  const end = Date.parse(endEvent.utc);

  const durationDays =
    (end - start) / (24 * 60 * 60 * 1000);

  const valid =
    end > start &&
    durationDays >= 25 &&
    durationDays <= 35;

  return {
    status: valid ? "FOUND" : "FAILED",
    valid,
    startUtc: startEvent.utc,
    endUtc: endEvent.utc,
    durationDays,
  };
}


function calculateLunarPhaseEvents(date) {
  if (
    !(date instanceof Date) ||
    !Number.isFinite(date.getTime())
  ) {
    throw new Error(
      "Invalid date supplied to calculateLunarPhaseEvents."
    );
  }

  const phaseDegrees = Astronomy.MoonPhase(
    Astronomy.MakeTime(date)
  );

  if (
    !Number.isFinite(phaseDegrees) ||
    phaseDegrees < 0 ||
    phaseDegrees >= 360
  ) {
    throw new Error(
      "Astronomy Engine returned an invalid lunar phase."
    );
  }

  const phaseClassification =
    getLunarPhaseClassification(phaseDegrees);

  const events = {
    previousNewMoon: createLunarEvent(
      0, date, "previous"
    ),
    nextNewMoon: createLunarEvent(
      0, date, "next"
    ),
    previousFirstQuarter: createLunarEvent(
      90, date, "previous"
    ),
    nextFirstQuarter: createLunarEvent(
      90, date, "next"
    ),
    previousFullMoon: createLunarEvent(
      180, date, "previous"
    ),
    nextFullMoon: createLunarEvent(
      180, date, "next"
    ),
    previousLastQuarter: createLunarEvent(
      270, date, "previous"
    ),
    nextLastQuarter: createLunarEvent(
      270, date, "next"
    ),
  };

  const lunation = validateLunation(
    events.previousNewMoon,
    events.nextNewMoon
  );

  const referenceTime = date.getTime();

  function isPreviousEvent(event) {
    return (
      validateLunarEvent(event) &&
      Date.parse(event.utc) <= referenceTime
    );
  }

  function isNextEvent(event) {
    return (
      validateLunarEvent(event) &&
      Date.parse(event.utc) >= referenceTime
    );
  }

  const previousEventsValid =
    isPreviousEvent(events.previousNewMoon) &&
    isPreviousEvent(events.previousFirstQuarter) &&
    isPreviousEvent(events.previousFullMoon) &&
    isPreviousEvent(events.previousLastQuarter);

  const nextEventsValid =
    isNextEvent(events.nextNewMoon) &&
    isNextEvent(events.nextFirstQuarter) &&
    isNextEvent(events.nextFullMoon) &&
    isNextEvent(events.nextLastQuarter);

  function isChronological(eventList) {
    const timestamps = eventList.map(
      (event) => Date.parse(event.utc)
    );

    return timestamps.every(
      (timestamp, index) =>
        index === 0 ||
        timestamp > timestamps[index - 1]
    );
  }

  const previousSequenceValid =
    previousEventsValid &&
    isChronological([
      events.previousNewMoon,
      events.previousFirstQuarter,
      events.previousFullMoon,
      events.previousLastQuarter,
    ]);

  const nextSequenceValid =
    nextEventsValid &&
    isChronological([
      events.nextNewMoon,
      events.nextFirstQuarter,
      events.nextFullMoon,
      events.nextLastQuarter,
    ]);

  const quarterEvents = [
    events.previousFirstQuarter,
    events.nextFirstQuarter,
    events.previousFullMoon,
    events.nextFullMoon,
    events.previousLastQuarter,
    events.nextLastQuarter,
  ]
    .filter(validateLunarEvent)
    .sort(
      (a, b) =>
        Date.parse(a.utc) - Date.parse(b.utc)
    );

  const allEventsValid =
    Object.values(events).every(validateLunarEvent);

  const complete =
    lunation.valid &&
    previousSequenceValid &&
    nextSequenceValid &&
    allEventsValid;

  return {
    status: complete ? "FOUND" : "PARTIAL",

    currentPhase: {
      degrees: phaseDegrees,
      classification: phaseClassification,
    },

    ...events,

    quarterEvents,

    lunation,

    validation: {
      previousEventsValid,
      nextEventsValid,
      previousSequenceValid,
      nextSequenceValid,
      allEventsValid,
      complete,
    },
  };
}


function previousFullMoonMs(event) {
  return Date.parse(event.utc);
}


/* -------------------------------------------------------------------------- */
/* Panchang calculations                                                      */
/* -------------------------------------------------------------------------- */


function requireBoundary(boundary, type, currentIndex) {
  if (!boundary || typeof boundary !== "object") {
    throw new Error(`${type} boundary calculation is missing.`);
  }

  const boundaryCounts = {
    tithi: 30,
    karana: 60,
    nakshatra: 27,
    pada: 108,
    yoga: 27,
  };

  const boundaryCount = boundaryCounts[type];

  if (!Number.isInteger(boundaryCount)) {
    throw new Error(`Unsupported Panchang boundary type: ${type}.`);
  }

  if (
    !Number.isInteger(currentIndex) ||
    currentIndex < 0 ||
    currentIndex >= boundaryCount
  ) {
    throw new Error(`${type} boundary current index is invalid.`);
  }

  const utc = boundary.utc;

  if (
    typeof utc !== "string" ||
    Number.isNaN(Date.parse(utc))
  ) {
    throw new Error(`${type} boundary has an invalid UTC time.`);
  }

  const targetAngleDegrees =
    Number.isFinite(boundary.targetAngleDegrees)
      ? boundary.targetAngleDegrees
      : boundary.targetLongitude;

  if (!Number.isFinite(targetAngleDegrees)) {
    throw new Error(
      `${type} boundary has an invalid target angle.`
    );
  }

  const targetIndex = Number.isInteger(boundary.targetIndex)
    ? boundary.targetIndex
    : (currentIndex + 1) % boundaryCount;

  if (
    targetIndex < 0 ||
    targetIndex >= boundaryCount
  ) {
    throw new Error(`${type} boundary target index is invalid.`);
  }

  // Historical dates are valid. Do not compare against Date.now().
  return {
    type,
    currentIndex,
    targetIndex,
    targetAngleDegrees,
    targetLongitude: targetAngleDegrees,
    utc: new Date(utc).toISOString(),
    localDate: boundary.localDate ?? null,
    localTime: boundary.localTime ?? null,
    localDateTime: boundary.localDateTime ?? null,
    found: true,
    status: "FOUND",
  };
}



async function calculateAllPanchang(date, timeZone) {
  const [tithi, nakshatra, yogaKarana] = await Promise.all([
    getTithiAt(date, timeZone),
    getNakshatraAt(date, timeZone),
    getYogaKaranaAt(date, timeZone),
  ]);

  // Validate Tithi index.
  if (
    !Number.isInteger(tithi?.tithiIndex) ||
    tithi.tithiIndex < 0 ||
    tithi.tithiIndex > 29
  ) {
    throw new Error("Invalid Tithi index.");
  }

  // Validate Nakshatra index.
  if (
    !Number.isInteger(nakshatra?.nakshatraIndex) ||
    nakshatra.nakshatraIndex < 0 ||
    nakshatra.nakshatraIndex > 26
  ) {
    throw new Error("Invalid Nakshatra index.");
  }

  // Validate Nakshatra Pada number.
  if (
    !Number.isInteger(nakshatra?.pada) ||
    nakshatra.pada < 1 ||
    nakshatra.pada > 4
  ) {
    throw new Error("Invalid Nakshatra Pada.");
  }

  // Validate Moon Lahiri sidereal longitude.
  if (
    !Number.isFinite(nakshatra?.siderealLongitude) ||
    nakshatra.siderealLongitude < 0 ||
    nakshatra.siderealLongitude >= 360
  ) {
    throw new Error(
      "Invalid sidereal Moon longitude for Pada boundary."
    );
  }

  // Calculate global Pada index (0-107).
  const currentPadaIndex =
    nakshatra.nakshatraIndex * 4 +
    (nakshatra.pada - 1);

  if (
    !Number.isInteger(currentPadaIndex) ||
    currentPadaIndex < 0 ||
    currentPadaIndex > 107
  ) {
    throw new Error("Invalid global Pada index.");
  }

  // Validate Yoga index.
  if (
    !Number.isInteger(yogaKarana?.yoga?.index) ||
    yogaKarana.yoga.index < 0 ||
    yogaKarana.yoga.index > 26
  ) {
    throw new Error("Invalid Yoga index.");
  }

  // Validate Karana index.
  if (
    !Number.isInteger(yogaKarana?.karana?.index) ||
    yogaKarana.karana.index < 0 ||
    yogaKarana.karana.index > 59
  ) {
    throw new Error("Invalid Karana index.");
  }

  // Validate Lahiri Ayanamsa.
  if (nakshatra.ayanamsaSystem !== DEFAULT_AYANAMSA) {
    throw new Error(
      "Nakshatra calculation did not use Lahiri Ayanamsa."
    );
  }

  if (yogaKarana.ayanamsaSystem !== DEFAULT_AYANAMSA) {
    throw new Error(
      "Yoga/Karana calculation did not use Lahiri Ayanamsa."
    );
  }

  // Calculate all five Panchang boundaries.
  const boundaries = [
    requireBoundary(
      tithi.nextTransition,
      "tithi",
      tithi.tithiIndex
    ),

    requireBoundary(
      yogaKarana.karana.nextTransition,
      "karana",
      yogaKarana.karana.index
    ),

    requireBoundary(
      nakshatra.nextNakshatraTransition,
      "nakshatra",
      nakshatra.nakshatraIndex
    ),

    requireBoundary(
      nakshatra.nextPadaTransition,
      "pada",
      currentPadaIndex
    ),

    requireBoundary(
      yogaKarana.yoga.nextTransition,
      "yoga",
      yogaKarana.yoga.index
    ),
  ];

    return {
    tithi,
    nakshatra,
    yoga: yogaKarana.yoga,
    karana: yogaKarana.karana,

    indices: {
      tithi: tithi.tithiIndex,
      karana: yogaKarana.karana.index,
      nakshatra: nakshatra.nakshatraIndex,
      pada: currentPadaIndex,
      yoga: yogaKarana.yoga.index,
    },

    calculation: yogaKarana.calculation,
    boundaries,
  };
}




async function calculateScopedPanchang(date, timeZone, requested) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new Error("Panchang calculation received an invalid date.");
  }

  if (!requested || typeof requested !== "object") {
    throw new Error("Panchang requested-data scope is invalid.");
  }

  const needTithi =
    Boolean(requested.tithi || requested.tithiBoundary);

  const needKarana =
    Boolean(requested.karana || requested.karanaBoundary);

  const needNakshatra =
    Boolean(
      requested.nakshatra ||
      requested.pada ||
      requested.nakshatraBoundary ||
      requested.padaBoundary
    );

  const needYoga =
    Boolean(requested.yoga || requested.yogaBoundary);

  /*
   * Astronomy Engine adapter currently supplies tropical coordinates.
   * Tithi and Karana depend on geocentric Sun-Moon elongation, so a
   * common ayanamsa is not required for these two calculations.
   *
   * Nakshatra, Pada and Yoga require validated sidereal coordinates.
   * Do not silently calculate them from tropical longitudes.
   */
  if (needNakshatra) {
    throw new Error(
      "Nakshatra/Pada are unavailable: validated Lahiri sidereal coordinates are not available in Astronomy Engine."
    );
  }

  if (needYoga) {
    throw new Error(
      "Yoga is unavailable: validated Lahiri sidereal coordinates are not available in Astronomy Engine."
    );
  }

  const indices = {};
  const boundaries = [];
  const data = {};

  if (!needTithi && !needKarana) {
    return {
      data,
      indices,
      boundaries,
      calculation: {
        engine: ENGINE_NAMES.ASTRONOMY_ENGINE,
        coordinateSystem: "tropical",
        coordinateType: "geocentric-ecliptic",
        ayanamsaSystem: null,
        status: "no_panchang_data_requested",
      },
    };
  }

  const BOUNDARY_STEP_MS = 30 * 60 * 1000;
  const BOUNDARY_PRECISION_MS = 1000;
  const MAX_SEARCH_MS = 3 * 24 * 60 * 60 * 1000;

  async function getNativeElongation(timestamp) {
    const calculationDate = new Date(timestamp);

    const [sun, moon] = await Promise.all([
      calculateBodyAtDate(
        "sun",
        calculationDate,
        null,
        POSITION_TYPES.GEOCENTRIC
      ),
      calculateBodyAtDate(
        "moon",
        calculationDate,
        null,
        POSITION_TYPES.GEOCENTRIC
      ),
    ]);

    const sunLongitude = sun?.tropicalLongitude;
    const moonLongitude = moon?.tropicalLongitude;

    if (
      !Number.isFinite(sunLongitude) ||
      !Number.isFinite(moonLongitude)
    ) {
      throw new Error(
        "Astronomy Engine returned invalid geocentric Sun/Moon longitudes."
      );
    }

    return normalizeDegrees(moonLongitude - sunLongitude);
  }

  function getAngularProgress(startAngle, currentAngle) {
    return normalizeDegrees(currentAngle - startAngle);
  }

  async function findNativeBoundary({
    startDate,
    startAngle,
    segmentDegrees,
    boundaryType,
    currentIndex,
    segmentCount,
  }) {
    const targetIndex = (currentIndex + 1) % segmentCount;

    const targetAngleDegrees = normalizeDegrees(
      (targetIndex * segmentDegrees)
    );

    let targetProgress = normalizeDegrees(
      targetAngleDegrees - startAngle
    );

    // Protect against floating-point values extremely close to a boundary.
    if (targetProgress < 0.0000001) {
      targetProgress = 360;
    }

    const startTimestamp = startDate.getTime();
    const endLimit = startTimestamp + MAX_SEARCH_MS;

    let previousTimestamp = startTimestamp;
    let previousProgress = 0;

    let bracketStart = null;
    let bracketEnd = null;

    while (previousTimestamp < endLimit) {
      const nextTimestamp = Math.min(
        previousTimestamp + BOUNDARY_STEP_MS,
        endLimit
      );

      const nextAngle = await getNativeElongation(nextTimestamp);
      const nextProgress = getAngularProgress(
        startAngle,
        nextAngle
      );

      if (
        nextProgress + 0.0000001 >= targetProgress &&
        nextProgress > previousProgress
      ) {
        bracketStart = previousTimestamp;
        bracketEnd = nextTimestamp;
        break;
      }

      previousTimestamp = nextTimestamp;
      previousProgress = nextProgress;
    }

    if (bracketStart === null || bracketEnd === null) {
      throw new Error(
        `${boundaryType} boundary was not found within the search window.`
      );
    }

    // Binary search for the first instant at which the next segment begins.
    while (
      bracketEnd - bracketStart > BOUNDARY_PRECISION_MS
    ) {
      const midpoint = Math.floor(
        (bracketStart + bracketEnd) / 2
      );

      const midpointAngle = await getNativeElongation(midpoint);
      const midpointProgress = getAngularProgress(
        startAngle,
        midpointAngle
      );

      if (midpointProgress >= targetProgress) {
        bracketEnd = midpoint;
      } else {
        bracketStart = midpoint;
      }
    }

    const boundaryDate = new Date(bracketEnd);

    return {
      targetIndex,
      targetAngleDegrees,
      utc: boundaryDate.toISOString(),
      localDate: null,
      localTime: null,
      localDateTime: null,
    };
  }

  const currentElongation = await getNativeElongation(date);

  if (!Number.isFinite(currentElongation)) {
    throw new Error("Invalid geocentric Sun-Moon elongation.");
  }

  /*
   * Tithi
   * 360 degrees / 30 = 12 degrees per Tithi.
   */
  if (needTithi) {
    const tithiIndex = Math.min(
      29,
      Math.floor(currentElongation / 12)
    );

    if (
      !Number.isInteger(tithiIndex) ||
      tithiIndex < 0 ||
      tithiIndex > 29
    ) {
      throw new Error("Invalid native Tithi index.");
    }

    const tithiNumber = (tithiIndex % 15) + 1;
    const paksha = tithiIndex < 15 ? "shukla" : "krishna";

    const tithi = {
      tithiIndex,
      index: tithiIndex,
      number: tithiNumber,
      paksha,
      elongationDegrees: currentElongation,
      coordinateType: "geocentric-ecliptic",
      coordinateSystem: "tropical",
      ayanamsaSystem: null,
    };

    if (requested.tithi) {
      data.tithi = tithi;
      indices.tithi = tithiIndex;
    }

    if (requested.tithiBoundary) {
      const nextTransition = await findNativeBoundary({
        startDate: date,
        startAngle: currentElongation,
        segmentDegrees: 12,
        boundaryType: "tithi",
        currentIndex: tithiIndex,
        segmentCount: 30,
      });

      boundaries.push(
        requireBoundary(
          nextTransition,
          "tithi",
          tithiIndex
        )
      );
    }
  }

  /*
   * Karana
   * 360 degrees / 60 = 6 degrees per Karana.
   */
  if (needKarana) {
    const karanaIndex = Math.min(
      59,
      Math.floor(currentElongation / 6)
    );

    if (
      !Number.isInteger(karanaIndex) ||
      karanaIndex < 0 ||
      karanaIndex > 59
    ) {
      throw new Error("Invalid native Karana index.");
    }

    const karana = {
      index: karanaIndex,
      karanaIndex,
      elongationDegrees: currentElongation,
      coordinateType: "geocentric-ecliptic",
      coordinateSystem: "tropical",
      ayanamsaSystem: null,
    };

    if (requested.karana) {
      data.karana = karana;
      indices.karana = karanaIndex;
    }

    if (requested.karanaBoundary) {
      const nextTransition = await findNativeBoundary({
        startDate: date,
        startAngle: currentElongation,
        segmentDegrees: 6,
        boundaryType: "karana",
        currentIndex: karanaIndex,
        segmentCount: 60,
      });

      boundaries.push(
        requireBoundary(
          nextTransition,
          "karana",
          karanaIndex
        )
      );
    }
  }

  return {
    data,
    indices,
    boundaries,
    calculation: {
      engine: ENGINE_NAMES.ASTRONOMY_ENGINE,
      coordinateSystem: "tropical",
      coordinateType: "geocentric-ecliptic",
      ayanamsaSystem: null,
      status: "partial",
      supported: {
        tithi: needTithi,
        karana: needKarana,
        nakshatra: false,
        pada: false,
        yoga: false,
      },
      timeZone: timeZone ?? null,
    },
  };
}



/* -------------------------------------------------------------------------- */
/* Rise / Set events                                                          */
/* -------------------------------------------------------------------------- */


function normalizeRiseSetEvent(event, eventName) {
  if (!event || typeof event !== "object") {
    return {
      status: "CALCULATION_FAILED",
      found: false,
      reason: `${eventName} result is missing.`,
      time: null,
      utc: null,
    };
  }

  const rawStatus = event.status ?? event.eventStatus;

  // A genuine no-event result must be explicitly identified.
  if (
    rawStatus === "NO_EVENT" ||
    rawStatus === "NOT_FOUND"
  ) {
    return {
      ...event,
      status: "NO_EVENT",
      found: false,
      reason:
        event.reason ??
        event.message ??
        `${eventName} does not occur in the requested search period.`,
      time: null,
      utc: null,
    };
  }

  // Explicit calculation failures must never become NO_EVENT.
  if (
    rawStatus === "CALCULATION_FAILED" ||
    rawStatus === "FAILED" ||
    rawStatus === "ERROR" ||
    event.found === false
  ) {
    return {
      ...event,
      status: "CALCULATION_FAILED",
      found: false,
      reason:
        event.reason ??
        event.message ??
        `${eventName} calculation failed.`,
      time: null,
      utc: null,
    };
  }

  if (event.found === true || rawStatus === "FOUND") {
    const rawTime = event.time ?? event.utc;

    if (
      typeof rawTime !== "string" &&
      !(rawTime instanceof Date)
    ) {
      return {
        status: "CALCULATION_FAILED",
        found: false,
        reason: `${eventName} time is missing or invalid.`,
        time: null,
        utc: null,
      };
    }

    const date = new Date(rawTime);

    if (Number.isNaN(date.getTime())) {
      return {
        status: "CALCULATION_FAILED",
        found: false,
        reason: `${eventName} time is invalid.`,
        time: null,
        utc: null,
      };
    }

    return {
      ...event,
      status: "FOUND",
      found: true,
      time: date.toISOString(),
      utc: date.toISOString(),
    };
  }

  return {
    ...event,
    status: "CALCULATION_FAILED",
    found: false,
    reason:
      event.reason ??
      event.message ??
      `${eventName} returned an unrecognized event status.`,
    time: null,
    utc: null,
  };
}


function calculateLocationEvents(
  date,
  location,
  {
    sun = false,
    moon = false,
  } = {}
) {
  if (!location) {
    throw new Error(
      "Location is required for rise/set calculations."
    );
  }

  const normalizedLocation = validateLocation(location);

  const dateStart =
    date instanceof Date
      ? new Date(date.getTime())
      : new Date(date);

  if (Number.isNaN(dateStart.getTime())) {
    throw new Error(
      "Invalid date for rise/set calculations."
    );
  }

  const result = {};

  if (sun) {
    const sunEvents = getSunriseSunset({
      location: normalizedLocation,
      dateStart,
    });

    result.sunrise = normalizeRiseSetEvent(
      sunEvents.sunrise,
      "sunrise"
    );

    result.sunset = normalizeRiseSetEvent(
      sunEvents.sunset,
      "sunset"
    );
  }

  if (moon) {
    const moonEvents = getMoonriseMoonset({
      location: normalizedLocation,
      dateStart,
    });

    result.moonrise = normalizeRiseSetEvent(
      moonEvents.moonrise,
      "moonrise"
    );

    result.moonset = normalizeRiseSetEvent(
      moonEvents.moonset,
      "moonset"
    );
  }

  return result;
}

/* -------------------------------------------------------------------------- */
/* Input and result capability helpers                                        */
/* -------------------------------------------------------------------------- */


function normalizeRequestedData(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value.map((item) => [String(item), true])
    );
  }

  if (value && typeof value === "object") {
    return { ...value };
  }

  return {};
}

function getExecutionScope(options = {}) {
  return (
    options.executionScope ??
    options.options?.executionScope ??
    null
  );
}

function hasExecutionScope(options = {}) {
  const scope = getExecutionScope(options);

  return Boolean(
    scope &&
    typeof scope === "object" &&
    typeof scope.module === "string" &&
    Array.isArray(scope.requestedBodies)
  );
}

function getRequestedData(options = {}) {
  return normalizeRequestedData({
    ...normalizeRequestedData(options.options?.requestedData),
    ...normalizeRequestedData(options.requestedData),
  });
}


const REQUESTED_DATA_ALIASES = Object.freeze({
  planetaryPositions: [
    "planetaryPositions",
    "allPlanetaryPositions",
    "allNinePlanetPositions",
    "completeBirthChart",
  ],

  planetarySpeeds: [
    "planetarySpeeds",
    "planetarySpeed",
  ],

  retrograde: [
    "retrograde",
    "retrogradeStatus",
  ],

  aspects: [
    "aspects",
    "planetaryAspects",
  ],

  combustion: [
    "combustion",
    "combustionStatus",
  ],

  sunriseSunset: [
    "sunriseSunset",
    "sunrise",
    "sunset",
  ],

  moonriseMoonset: [
    "moonriseMoonset",
    "moonrise",
    "moonset",
  ],

  newMoonFullMoon: [
    "newMoonFullMoon",
    "newMoonEvents",
    "fullMoonEvents",
  ],

  tithiBoundary: [
    "tithiBoundary",
    "tithiBoundaries",
  ],

  karanaBoundary: [
    "karanaBoundary",
    "karanaBoundaries",
  ],

  nakshatraBoundary: [
    "nakshatraBoundary",
    "nakshatraBoundaries",
  ],

  padaBoundary: [
    "padaBoundary",
    "padaBoundaries",
  ],

  yogaBoundary: [
    "yogaBoundary",
    "yogaBoundaries",
  ],
});

function getRequestedDataKeys(key) {
  return REQUESTED_DATA_ALIASES[key] ?? [key];
}

function isRequestedData(options, key) {
  if (!hasExecutionScope(options)) {
    return true;
  }

  const requestedData = getRequestedData(options);

  return getRequestedDataKeys(key).some(
    (requestedKey) => requestedData[requestedKey] === true
  );
}

function isAnyRequestedData(options, keys) {
  if (!hasExecutionScope(options)) {
    return true;
  }

  return keys.some((key) => isRequestedData(options, key));
}


function isBodyRequested(options, body) {
  // Preserve legacy behavior for callers without execution scope.
  if (!hasExecutionScope(options)) {
    return true;
  }

  const scope = getExecutionScope(options);

  return scope.requestedBodies.includes(body);
}



function getRequestedBodies(options = {}) {
  if (!hasExecutionScope(options)) {
    return [...ASTRONOMY_BODIES];
  }

  const scope = getExecutionScope(options);

  return [...new Set(
    scope.requestedBodies.filter(
      (body) => ASTRONOMY_BODIES.includes(body)
    )
  )];
}



function getScopedCalculationPlan(options = {}) {
  if (!hasExecutionScope(options)) {
    return null;
  }

  const scope = getExecutionScope(options);
  const requestedBodies = getRequestedBodies(options);

  const wants = (key) => isRequestedData(options, key);
  const wantsAny = (...keys) => keys.some(wants);

  const wantsSun = requestedBodies.includes("sun");
  const wantsMoon = requestedBodies.includes("moon");

  const wantsSunPosition = wants("sunPosition");
  const wantsMoonPosition = wants("moonPosition");

  const wantsPlanetaryPositions = wants("planetaryPositions");
  const wantsSpeeds = wants("planetarySpeeds");
  const wantsRetrograde = wants("retrograde");

  const wantsRelationships = wants("angularRelationships");
  const wantsSunSeparations = wants("sunAngularSeparations");
  const wantsAspects = wants("aspects");
  const wantsCombustion = wants("combustion");

  const wantsAscendant = wants("ascendant");
  const wantsMidheaven = wants("midheaven");
  const wantsHouseCusps = wants("houseCusps");
  const wantsHousePlacements = wants("housePlacements");

  const panchang = {
    tithi: wants("tithi"),
    karana: wants("karana"),
    nakshatra: wants("nakshatra"),
    pada: wantsAny("nakshatraPada", "pada"),

    yoga: wants("yoga"),

    tithiBoundary: wants("tithiBoundary"),
    karanaBoundary: wants("karanaBoundary"),
    nakshatraBoundary: wants("nakshatraBoundary"),
    padaBoundary: wants("padaBoundary"),
    yogaBoundary: wants("yogaBoundary"),
  };

  const wantsPanchang = Object.values(panchang).some(Boolean);

  const wantsSunriseSunset = wants("sunriseSunset");
  const wantsMoonriseMoonset = wants("moonriseMoonset");
  const wantsLunarPhases = wants("newMoonFullMoon");

  const wantsChart =
    wantsPlanetaryPositions ||
    wantsSpeeds ||
    wantsRetrograde ||
    wantsAspects ||
    wantsCombustion ||
    wantsAscendant ||
    wantsMidheaven ||
    wantsHouseCusps ||
    wantsHousePlacements;

  const needsAllNine =
    wantsPlanetaryPositions ||
    wantsRelationships ||
    wantsSunSeparations ||
    wantsAspects ||
    wantsCombustion ||
    wantsAscendant ||
    wantsMidheaven ||
    wantsHouseCusps ||
    wantsHousePlacements ||
    scope.requiresAllNine === true;

  const needsAyanamsa =
    wants("ayanamsa") ||
    wantsSunPosition ||
    wantsMoonPosition ||
    wantsPlanetaryPositions ||
    wantsSpeeds ||
    wantsRetrograde ||
    wantsPanchang ||
    wantsRelationships ||
    wantsSunSeparations ||
    wantsAspects ||
    wantsCombustion ||
    wantsChart;

  return {
    requestedBodies,

    wantsSun,
    wantsMoon,
    wantsSunPosition,
    wantsMoonPosition,

    wantsPlanetaryPositions,
    wantsSpeeds,
    wantsRetrograde,

    wantsRelationships,
    wantsSunSeparations,
    wantsAspects,
    wantsCombustion,

    wantsAscendant,
    wantsMidheaven,
    wantsHouseCusps,
    wantsHousePlacements,

    panchang,
    wantsPanchang,

    wantsSunriseSunset,
    wantsMoonriseMoonset,
    wantsLunarPhases,

    wantsChart,
    needsAllNine,
    needsAyanamsa,

    positionType:
      scope.positionType === POSITION_TYPES.TOPOCENTRIC
        ? POSITION_TYPES.TOPOCENTRIC
        : POSITION_TYPES.GEOCENTRIC,
  };
}

function initializeCapabilities(result) {
  result.capabilities = {
    sunPosition: "not_calculated",
    moonPosition: "not_calculated",
    planetaryPositions: "not_calculated",
    planetarySpeeds: "not_calculated",
    retrograde: "not_calculated",
    rahuKetu: "not_calculated",
    ayanamsa: "not_calculated",

    tithi: "not_calculated",
    karana: "not_calculated",
    nakshatra: "not_calculated",
    nakshatraPada: "not_calculated",
    yoga: "not_calculated",

    tithiBoundary: "not_calculated",
    karanaBoundary: "not_calculated",
    nakshatraBoundary: "not_calculated",
    padaBoundary: "not_calculated",
    yogaBoundary: "not_calculated",

    sunriseSunset: "not_calculated",
    moonriseMoonset: "not_calculated",
    newMoonFullMoon: "not_calculated",

    angularRelationships: "not_calculated",
    sunAngularSeparations: "not_calculated",
    aspects: "not_calculated",
    combustion: "not_calculated",

    ascendant: "not_calculated",
    midheaven: "not_calculated",
    houseCusps: "not_calculated",
    housePlacements: "not_calculated",
  };
}



function setAvailableData(result, key, available) {
  result.availableData[key] = Boolean(available);
}


function addCalculationError(result, label, error) {
  const message =
    error instanceof Error
      ? error.message
      : String(error);

  result.errors.push(`${label}: ${message}`);
}

function initializeResultEvents(result) {
  result.events = {
    sunrise: null,
    sunset: null,
    moonrise: null,
    moonset: null,
    newMoon: null,
    fullMoon: null,
    boundaries: [],
    eventStatus: {},
  };
}

/* -------------------------------------------------------------------------- */
/* Main Astronomy Engine calculation                                          */
/* -------------------------------------------------------------------------- */


export async function calculateAstronomyEngine(
  dateInput,
  options = {}
) {
  const date = toValidDate(dateInput);

  const timeZone = validateTimeZone(
    options.timeZone ??
    options.timezone ??
    DEFAULT_TIME_ZONE
  );

  const location = validateLocation(
    options.location ?? null
  );

  const scoped = hasExecutionScope(options);
  const executionScope = getExecutionScope(options);
  const plan = getScopedCalculationPlan(options);

  const requestedPositionType =
    executionScope?.positionType ??
    options.positionType;

  const positionType =
    requestedPositionType === POSITION_TYPES.TOPOCENTRIC
      ? POSITION_TYPES.TOPOCENTRIC
      : POSITION_TYPES.GEOCENTRIC;

  if (
    positionType === POSITION_TYPES.TOPOCENTRIC &&
    !location
  ) {
    throw new Error(
      "Topocentric calculations require a valid location."
    );
  }

  const monthSystem =
    options.monthSystem ?? DEFAULT_MONTH_SYSTEM;

  if (!["purnimanta", "amanta"].includes(monthSystem)) {
    throw new RangeError("Invalid monthSystem.");
  }

  const nodeMode =
    options.nodeMode === "mean" ? "mean" : "true";

  const requestedBodies = scoped
    ? getRequestedBodies(options)
    : Array.isArray(options.bodies)
      ? [...new Set(
          options.bodies.filter((body) =>
            ASTRONOMY_BODIES.includes(body)
          )
        )]
      : [...ASTRONOMY_BODIES];

  const normalizedInput = {
    ...options,
    timestampUtc: date.toISOString(),
    timezone: timeZone,
    location,
    ayanamsa: DEFAULT_AYANAMSA,
    monthSystem,
    positionType,
    nodeMode,
    requestedData: getRequestedData(options),
    bodies: requestedBodies,
  };

  const result = createEmptyResult({
    engine: ENGINE_NAMES.ASTRONOMY,
    input: normalizedInput,
  });

  result.status = RESULT_STATUS.PARTIAL;
  result.metadata.sourceType = "calculation";
  result.metadata.coordinateSystem = "ecliptic";
  result.metadata.coordinateReference = DEFAULT_AYANAMSA;
  result.metadata.ayanamsaSystem = DEFAULT_AYANAMSA;
  result.metadata.monthSystem = monthSystem;
  result.metadata.positionType = positionType;
  result.metadata.nodeMode = nodeMode;
  result.metadata.houseSystem = "equal";
  result.metadata.houseSystemLabel = "Equal House";

  result.requestedData = normalizedInput.requestedData;
  result.availableData = {};

  initializeCapabilities(result);
  initializeResultEvents(result);

  result.positions = {
    sun: null,
    moon: null,
    mercury: null,
    venus: null,
    mars: null,
    jupiter: null,
    saturn: null,
    rahu: null,
    ketu: null,
    ascendant: null,
    midheaven: null,
  };

  result.panchangIndices = {
    tithi: null,
    karana: null,
    nakshatra: null,
    pada: null,
    yoga: null,
  };

  result.ayanamsa = {
    system: DEFAULT_AYANAMSA,
    value: null,
    status: "not_calculated",
  };

  result.accuracy = {
    reference: "Astronomy Engine",
    maximumErrorArcseconds: null,
    ayanamsaDegrees: null,
  };

  result.planetaryData = {
    speeds: {},
    retrograde: {},
    aspects: [],
    angularRelationships: [],
    sunAngularSeparations: [],
    combustion: {},
  };

  result.chart = {
    houseSystem: "equal",
    ascendant: null,
    midheaven: null,
    houseCusps: [],
    tropicalHouseCusps: [],
    housePlacements: {},
  };

  result.derivedAngles = {
    unit: "degrees",
    convention: "geocentric-ecliptic",
  };

  try {
    /*
     * Legacy mode retains the complete calculation contract.
     * Scoped mode follows only the execution plan.
     */

    const fullLegacy = !scoped;

    const wantsSunPosition = fullLegacy ||
      plan.wantsSunPosition;

    const wantsMoonPosition = fullLegacy ||
      plan.wantsMoonPosition;

    const wantsAllNine = fullLegacy ||
      plan.needsAllNine;

    const wantsSpeeds = fullLegacy ||
      plan.wantsSpeeds;

    const wantsRetrograde = fullLegacy ||
      plan.wantsRetrograde;

    const wantsRelationships = fullLegacy ||
      plan.wantsRelationships;

    const wantsSunSeparations = fullLegacy ||
      plan.wantsSunSeparations;

    const wantsAspects = fullLegacy ||
      plan.wantsAspects;

    const wantsCombustion = fullLegacy ||
      plan.wantsCombustion;

    const wantsAscendant = fullLegacy ||
      plan.wantsAscendant;

    const wantsMidheaven = fullLegacy ||
      plan.wantsMidheaven;

    const wantsHouseCusps = fullLegacy ||
      plan.wantsHouseCusps;

    const wantsHousePlacements = fullLegacy ||
      plan.wantsHousePlacements;

    const wantsPanchang = fullLegacy ||
      plan.wantsPanchang;

    const wantsSunriseSunset = fullLegacy ||
      plan.wantsSunriseSunset;

    const wantsMoonriseMoonset = fullLegacy ||
      plan.wantsMoonriseMoonset;

    const wantsLunarPhases = fullLegacy ||
      plan.wantsLunarPhases;

    const wantsAyanamsa = fullLegacy ||
      plan.needsAyanamsa;

    const wantsAnyChartData =
      wantsAllNine ||
      wantsSpeeds ||
      wantsRetrograde ||
      wantsAspects ||
      wantsCombustion ||
      wantsAscendant ||
      wantsMidheaven ||
      wantsHouseCusps ||
      wantsHousePlacements;


    /*
     * 1. Determine exactly which planetary positions are needed.
     */

    const bodiesForPositions = new Set();

    const isDailyPanchang =
      scoped &&
      executionScope.module === "dailyPanchang";

    if (isDailyPanchang) {
      bodiesForPositions.add("sun");
      bodiesForPositions.add("moon");
    }

    if (fullLegacy || wantsAllNine) {
      for (const body of ASTRONOMY_BODIES) {
        bodiesForPositions.add(body);
      }
    } else {
      if (wantsSunPosition) {
        bodiesForPositions.add("sun");
      }

      if (wantsMoonPosition) {
        bodiesForPositions.add("moon");
      }

      if (wantsSpeeds || wantsRetrograde) {
        for (const body of requestedBodies) {
          bodiesForPositions.add(body);
        }
      }
    }

    if (wantsAspects || wantsCombustion) {
      for (const body of ASTRONOMY_BODIES) {
        bodiesForPositions.add(body);
      }
    }





    /*
     * 2. Geocentric positions.
     *
     * Relationships and Sun separations always use geocentric
     * positions, regardless of chart position type.
     */

    const needsGeocentricAllNine =
      fullLegacy ||
      wantsRelationships ||
      wantsSunSeparations;

    const geocentricBodies = new Set(
      bodiesForPositions
    );

    if (needsGeocentricAllNine) {
      for (const body of ASTRONOMY_BODIES) {
        geocentricBodies.add(body);
      }
    }


    /*
     * 3. Ayanamsa.
     *
     * Astronomy Engine adapter does not currently provide
     * a verified Lahiri ayanamsa implementation.
     *
     * Never treat tropical longitude as sidereal longitude.
     */

    const ayanamsa = null;

    result.ayanamsa = {
      system: DEFAULT_AYANAMSA,
      value: null,
      status: "not_available",
    };

    result.accuracy.ayanamsaDegrees = null;
    result.capabilities.ayanamsa = "not_supported";

    /*
     * 4. Calculate required geocentric tropical positions.
     */

    const geocentricPositions = {};

    for (const body of geocentricBodies) {
      if (body === "rahu" || body === "ketu") {
        continue;
      }

      const geo = getGeocentricEclipticPosition(
        body,
        date
      );

      geocentricPositions[body] = {
        body,
        longitude: normalizeDegrees(geo.longitude),
        tropicalLongitude: normalizeDegrees(geo.longitude),
        siderealLongitude: null,
        latitude: geo.latitude,
        distance: geo.distance,
        coordinateType: "geocentric-ecliptic",
        coordinateSystem: "tropical",
        positionType: POSITION_TYPES.GEOCENTRIC,
        reference: null,
      };
    }

    if (
      geocentricBodies.has("rahu") ||
      geocentricBodies.has("ketu")
    ) {
      const nodes = calculateNodes(date, nodeMode);

      for (const [body, longitude] of [
        ["rahu", nodes.rahu],
        ["ketu", nodes.ketu],
      ]) {
        if (!geocentricBodies.has(body)) continue;

        geocentricPositions[body] = {
          body,
          longitude: normalizeDegrees(longitude),
          tropicalLongitude: normalizeDegrees(longitude),
          siderealLongitude: null,
          latitude: 0,
          distance: null,
          coordinateType: "geocentric-ecliptic",
          coordinateSystem: "tropical",
          positionType: POSITION_TYPES.GEOCENTRIC,
          nodeMode: nodes.mode,
          reference: null,
        };
      }

      result.capabilities.rahuKetu = "supported";
    }

    /*
     * 5. Build requested chart positions.
     *
     * Rahu and Ketu are always geocentric.
     * All longitudes in this section are tropical.
     */

    const chartPositions = {};

    for (const body of bodiesForPositions) {
      const geo = geocentricPositions[body];

      if (!geo) {
        throw new Error(
          `Missing geocentric dependency for ${body}.`
        );
      }

      if (
        positionType === POSITION_TYPES.TOPOCENTRIC &&
        body !== "rahu" &&
        body !== "ketu"
      ) {
        if (!location) {
          throw new Error(
            `Location is required for topocentric ${body} position.`
          );
        }

        const topocentric =
          getTopocentricEclipticPosition(
            body,
            date,
            location
          );

        chartPositions[body] = {
          ...geo,
          longitude: normalizeDegrees(topocentric.longitude),
          tropicalLongitude: normalizeDegrees(topocentric.longitude),
          siderealLongitude: null,
          latitude: topocentric.latitude,
          distance: topocentric.distance,
          coordinateType: "topocentric-ecliptic",
          coordinateSystem: "tropical",
          positionType: POSITION_TYPES.TOPOCENTRIC,
          reference: null,
        };
      } else {
        chartPositions[body] = {
          ...geo,
          positionType: POSITION_TYPES.GEOCENTRIC,
        };
      }
    }


    /*
     * 6. Speeds and retrograde.
     *
     * Only requested bodies are processed.
     */

        /*
     * 6. Speeds and retrograde.
     *
     * Astronomy Engine currently provides tropical speeds only.
     * Sidereal speed is intentionally unavailable.
     */

    if (wantsSpeeds || wantsRetrograde) {
      const nodeBodies = requestedBodies.filter(
        (body) => body === "rahu" || body === "ketu"
      );

      const ordinaryBodies = requestedBodies.filter(
        (body) => body !== "rahu" && body !== "ketu"
      );

      for (const body of ordinaryBodies) {
        const position = chartPositions[body];

        if (!position) {
          throw new Error(
            `Missing chart position required for speed calculation: ${body}.`
          );
        }

        const speed = calculateBodySpeed(
          body,
          date,
          position.longitude,
          positionType,
          location
        );

        const tropicalRetrograde =
          speed.tropicalRetrograde;

        chartPositions[body] = {
          ...position,
          speed: speed.tropicalSpeed,
          tropicalSpeed: speed.tropicalSpeed,
          siderealSpeed: null,
          ayanamsaSpeed: null,
          retrograde: tropicalRetrograde,
          tropicalRetrograde,
          coordinateSystem: "tropical",
        };

        if (wantsSpeeds) {
          result.planetaryData.speeds[body] = {
            tropical: speed.tropicalSpeed,
            sidereal: null,
            retrograde: tropicalRetrograde,
            tropicalRetrograde,
            coordinateSystem: "tropical",
          };
        }

        if (wantsRetrograde) {
          result.planetaryData.retrograde[body] =
            tropicalRetrograde;
        }
      }

      if (nodeBodies.length > 0) {
        const nodeSpeeds = calculateNodeSpeeds(
          date,
          nodeMode
        );

        for (const body of nodeBodies) {
          const position = chartPositions[body];

          if (!position) {
            throw new Error(
              `Missing chart position required for node speed calculation: ${body}.`
            );
          }

          const speed = nodeSpeeds[body];
          const tropicalRetrograde =
            speed.tropicalRetrograde;

          chartPositions[body] = {
            ...position,
            speed: speed.tropicalSpeed,
            tropicalSpeed: speed.tropicalSpeed,
            siderealSpeed: null,
            ayanamsaSpeed: null,
            retrograde: tropicalRetrograde,
            tropicalRetrograde,
            coordinateSystem: "tropical",
            positionType: POSITION_TYPES.GEOCENTRIC,
            nodeMode,
          };

          if (wantsSpeeds) {
            result.planetaryData.speeds[body] = {
              tropical: speed.tropicalSpeed,
              sidereal: null,
              retrograde: tropicalRetrograde,
              tropicalRetrograde,
              coordinateSystem: "tropical",
              nodeMode,
            };
          }

          if (wantsRetrograde) {
            result.planetaryData.retrograde[body] =
              tropicalRetrograde;
          }
        }
      }

      if (wantsSpeeds) {
        result.capabilities.planetarySpeeds = "supported";
      }

      if (wantsRetrograde) {
        result.capabilities.retrograde = "supported";
      }
    }

    /*
     * 7. Publish only calculated planetary positions.
     */

    for (const body of Object.keys(chartPositions)) {
      result.positions[body] = chartPositions[body];
    }

    if (chartPositions.sun) {
      result.capabilities.sunPosition = "supported";
    }

    if (chartPositions.moon) {
      result.capabilities.moonPosition = "supported";
    }

    const allNineChartPositions =
      ASTRONOMY_BODIES.every(
        (body) =>
          chartPositions[body] &&
          Number.isFinite(chartPositions[body].longitude)
      );

    if (allNineChartPositions) {
      result.capabilities.planetaryPositions = "supported";
    }

    /*
     * 8. Angular relationships.
     *
     * These are always geocentric and are calculated only on request.
     */

    if (wantsRelationships) {
      result.planetaryData.angularRelationships =
        calculateAngularRelationships(
          geocentricPositions,
          ayanamsa
        );

      result.capabilities.angularRelationships =
        "supported";
    }

    /*
     * 9. Sun angular separations.
     */

    if (wantsSunSeparations) {
      result.planetaryData.sunAngularSeparations =
        calculateSunAngularSeparations(
          geocentricPositions
        );

      result.capabilities.sunAngularSeparations =
        "supported";
    }

    /*
     * 10. Aspects.
     */

    if (wantsAspects) {
      result.planetaryData.aspects =
        calculateAspects(chartPositions);

      result.capabilities.aspects = "supported";
    }

    /*
     * 11. Combustion.
     */

    if (wantsCombustion) {
      result.planetaryData.combustion =
        calculateCombustion(chartPositions);

      result.capabilities.combustion = "supported";
    }

    /*
     * 12. Ascendant, MC and house data.
     */

    if (
      wantsAscendant ||
      wantsMidheaven ||
      wantsHouseCusps ||
      wantsHousePlacements
    ) {
      if (!location) {
        throw new Error(
          "Location is required for requested house calculations."
        );
      }

      const allNineAvailable =
        ASTRONOMY_BODIES.every(
          (body) => Boolean(chartPositions[body])
        );

      if (!allNineAvailable) {
        throw new Error(
          "All nine chart positions are required for house calculations."
        );
      }

      const houseData = calculateHouseData(
        date,
        location,
        ayanamsa,
        chartPositions
      );

      result.chart = {
        houseSystem: houseData.houseSystem,
        ascendant: houseData.ascendant,
        midheaven: houseData.midheaven,
        houseCusps: houseData.houseCusps,
        tropicalHouseCusps: houseData.tropicalHouseCusps,
        housePlacements: houseData.housePlacements,
      };

      if (wantsAscendant) {
        result.positions.ascendant =
          houseData.ascendant;
        result.chart.ascendant = houseData.ascendant;
        result.capabilities.ascendant = "supported";
      }

      if (wantsMidheaven) {
        result.positions.midheaven =
          houseData.midheaven;
        result.chart.midheaven = houseData.midheaven;
        result.capabilities.midheaven = "supported";
      }

      if (wantsHouseCusps) {
        result.capabilities.houseCusps = "supported";
      }

      if (wantsHousePlacements) {
        result.capabilities.housePlacements =
          "supported";
      }
    }



    /*
     * 13. Sun-Moon derived angles.
     *
     * Astronomy Engine currently provides tropical coordinates only.
     * Sidereal elongation and Yoga angle require a validated Lahiri
     * ayanamsa implementation and must not be inferred from null values.
     */

    if (
      geocentricPositions.sun &&
      geocentricPositions.moon
    ) {
      const sunLongitude =
        geocentricPositions.sun.tropicalLongitude;

      const moonLongitude =
        geocentricPositions.moon.tropicalLongitude;

      if (
        Number.isFinite(sunLongitude) &&
        Number.isFinite(moonLongitude)
      ) {
        const tropicalElongation = normalizeDegrees(
          moonLongitude - sunLongitude
        );

        result.derivedAngles = {
          tropicalElongation,
          siderealElongation: null,
          elongation: null,
          yogaAngle: null,
          unit: "degrees",
          convention: "geocentric-ecliptic",
          coordinateSystem: "tropical",
          coordinateSystems: {
            tropicalElongation: "tropical",
            siderealElongation: null,
            yogaAngle: null,
          },
          ayanamsaSystem: null,
          status: {
            tropicalElongation: "supported",
            siderealElongation: "not_available",
            yogaAngle: "not_available",
          },
        };
      }
    }



    /*
     * 14. Panchang.
     *
     * Astronomy Engine currently supports native geocentric
     * Tithi and Karana calculations in tropical coordinates.
     *
     * Nakshatra, Pada and Yoga require validated Lahiri
     * sidereal coordinates and are not fabricated here.
     *
     * Kundali-only requests never enter this section.
     */

    if (wantsPanchang) {
      const requestedPanchang = fullLegacy
        ? {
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
          }
        : plan.panchang;

      const nativeRequestedPanchang = {
        tithi: Boolean(requestedPanchang?.tithi),
        karana: Boolean(requestedPanchang?.karana),
        tithiBoundary: Boolean(
          requestedPanchang?.tithiBoundary
        ),
        karanaBoundary: Boolean(
          requestedPanchang?.karanaBoundary
        ),
      };

      const panchang = await calculateScopedPanchang(
        date,
        timeZone,
        nativeRequestedPanchang
      );

      if (!panchang || typeof panchang !== "object") {
        throw new Error(
          "Native Panchang calculation returned an invalid result."
        );
      }

      const panchangData = panchang.data ?? {};
      const panchangIndices = panchang.indices ?? {};
      const panchangBoundaries = Array.isArray(
        panchang.boundaries
      )
        ? panchang.boundaries
        : [];

      result.panchang = {
        ...result.panchang,
        ...panchangData,
      };

      result.panchangIndices = {
        ...result.panchangIndices,
        ...panchangIndices,
      };

      result.events.boundaries = [
        ...result.events.boundaries,
        ...panchangBoundaries,
      ];

      const capabilityMap = {
        tithi: "tithi",
        karana: "karana",
        nakshatra: "nakshatra",
        pada: "nakshatraPada",
        yoga: "yoga",
        tithiBoundary: "tithiBoundary",
        karanaBoundary: "karanaBoundary",
        nakshatraBoundary: "nakshatraBoundary",
        padaBoundary: "padaBoundary",
        yogaBoundary: "yogaBoundary",
      };

      const availableCapabilities = {
        tithi: Boolean(panchangData.tithi),
        karana: Boolean(panchangData.karana),
        tithiBoundary: panchangBoundaries.some(
          (boundary) => boundary.type === "tithi"
        ),
        karanaBoundary: panchangBoundaries.some(
          (boundary) => boundary.type === "karana"
        ),
      };

      const unavailable = [];

      for (const [requestedKey, capability] of Object.entries(
        capabilityMap
      )) {
        if (!requestedPanchang?.[requestedKey]) {
          continue;
        }

        if (availableCapabilities[requestedKey] === true) {
          result.capabilities[capability] = "supported";
        } else {
          result.capabilities[capability] = "not_supported";
          unavailable.push(requestedKey);
        }
      }

      result.panchang = {
        ...result.panchang,
        status:
          Object.values(availableCapabilities).some(Boolean)
            ? unavailable.length > 0
              ? "partial"
              : "success"
            : "not_available",
        unavailable,
        calculation: panchang.calculation ?? null,
      };
    }

    /*
     * 15. Sunrise and sunset / Moonrise and moonset.
     */

    if (wantsSunriseSunset || wantsMoonriseMoonset) {
      if (!location) {
        throw new Error(
          "Location is required for requested rise/set events."
        );
      }

      const locationEvents =
  await calculateLocationEvents(date, location, {
    sun: wantsSunriseSunset,
    moon: wantsMoonriseMoonset,
  });

      if (wantsSunriseSunset) {
        result.events.sunrise =
          locationEvents.sunrise.time;
        result.events.sunset =
          locationEvents.sunset.time;

        result.events.eventStatus.sunrise = {
          status: locationEvents.sunrise.status,
          reason: locationEvents.sunrise.reason ?? null,
        };

        result.events.eventStatus.sunset = {
          status: locationEvents.sunset.status,
          reason: locationEvents.sunset.reason ?? null,
        };

        result.capabilities.sunriseSunset = "supported";
      }

      if (wantsMoonriseMoonset) {
        result.events.moonrise =
          locationEvents.moonrise.time;
        result.events.moonset =
          locationEvents.moonset.time;

        result.events.eventStatus.moonrise = {
          status: locationEvents.moonrise.status,
          reason: locationEvents.moonrise.reason ?? null,
        };

        result.events.eventStatus.moonset = {
          status: locationEvents.moonset.status,
          reason: locationEvents.moonset.reason ?? null,
        };

        result.capabilities.moonriseMoonset = "supported";
      }
    }

    /*
     * 16. New Moon and Full Moon.
     */

    if (wantsLunarPhases) {
      result.events.lunarPhases =
        calculateLunarPhaseEvents(date);

      result.events.newMoon =
        result.events.lunarPhases.nextNewMoon.utc;

      result.events.fullMoon =
        result.events.lunarPhases.nextFullMoon.utc;

      result.capabilities.newMoonFullMoon =
        "supported";
    }

    /*
     * 17. Availability flags.
     */

    setAvailableData(
      result,
      "allPlanetaryPositions",
      allNineChartPositions
    );

    setAvailableData(
      result,
      "planetaryPositions",
      allNineChartPositions
    );

    setAvailableData(
      result,
      "sunPosition",
      Boolean(result.positions.sun)
    );

    setAvailableData(
      result,
      "moonPosition",
      Boolean(result.positions.moon)
    );

    setAvailableData(
      result,
      "angularRelationships",
      result.planetaryData.angularRelationships.length === 36
    );

    setAvailableData(
      result,
      "sunAngularSeparations",
      result.planetaryData.sunAngularSeparations.length === 8
    );

    setAvailableData(
      result,
      "aspects",
      result.capabilities.aspects === "supported"
    );

    setAvailableData(
      result,
      "combustion",
      result.capabilities.combustion === "supported"
    );

    setAvailableData(
      result,
      "housePlacements",
      result.capabilities.housePlacements === "supported"
    );

    setAvailableData(
      result,
      "houseCusps",
      result.capabilities.houseCusps === "supported"
    );

    setAvailableData(
      result,
      "ascendant",
      result.capabilities.ascendant === "supported"
    );

    setAvailableData(
      result,
      "midheaven",
      result.capabilities.midheaven === "supported"
    );

    setAvailableData(
      result,
      "tithi",
      result.capabilities.tithi === "supported"
    );

    setAvailableData(
      result,
      "karana",
      result.capabilities.karana === "supported"
    );

    setAvailableData(
      result,
      "nakshatra",
      result.capabilities.nakshatra === "supported"
    );

    setAvailableData(
      result,
      "yoga",
      result.capabilities.yoga === "supported"
    );

    setAvailableData(
  result,
  "nakshatraPada",
  result.capabilities.nakshatraPada === "supported"
);

for (const key of [
  "tithiBoundary",
  "karanaBoundary",
  "nakshatraBoundary",
  "padaBoundary",
  "yogaBoundary",
]) {
  setAvailableData(
    result,
    key,
    result.capabilities[key] === "supported"
  );
}

    setAvailableData(
      result,
      "sunriseSunset",
      result.capabilities.sunriseSunset === "supported"
    );

    setAvailableData(
      result,
      "moonriseMoonset",
      result.capabilities.moonriseMoonset === "supported"
    );

    setAvailableData(
      result,
      "newMoonFullMoon",
      result.capabilities.newMoonFullMoon === "supported"
    );

    /*
     * 18. Qualification.
     *
     * Scoped mode checks only requested capabilities.
     * Legacy mode retains the original full qualification gate.
     */

    const allNinePositions =
      ASTRONOMY_BODIES.every(
        (body) =>
          result.positions[body] &&
          Number.isFinite(result.positions[body].longitude) &&
          Number.isFinite(
            result.positions[body].tropicalLongitude
          )
      );

    const allRelationships =
      result.planetaryData.angularRelationships.length === 36;

    const allSunSeparations =
      result.planetaryData.sunAngularSeparations.length === 8;

    const allHousePlacements =
      Object.keys(result.chart.housePlacements).length === 9;

    const REQUIRED_BOUNDARY_TYPES = [
  "tithi",
  "karana",
  "nakshatra",
  "pada",
  "yoga",
];

const PANCHANG_INDEX_RANGES = {
  tithi: [0, 29],
  karana: [0, 59],
  nakshatra: [0, 26],
  pada: [0, 107],
  yoga: [0, 26],
};

const requestedPanchangIndices = scoped
  ? Object.entries({
      tithi: plan.panchang.tithi,
      karana: plan.panchang.karana,
      nakshatra: plan.panchang.nakshatra,
      pada: plan.panchang.pada,
      yoga: plan.panchang.yoga,
    })
      .filter(([, requested]) => requested)
      .map(([key]) => key)
  : Object.keys(PANCHANG_INDEX_RANGES);

const requestedBoundaryTypes = scoped
  ? REQUIRED_BOUNDARY_TYPES.filter(
      (type) => plan.panchang[`${type}Boundary`]
    )
  : REQUIRED_BOUNDARY_TYPES;

const validPanchangIndices =
  requestedPanchangIndices.every((key) => {
    const value = result.panchangIndices[key];
    const [min, max] = PANCHANG_INDEX_RANGES[key];

    return (
      Number.isInteger(value) &&
      value >= min &&
      value <= max
    );
  });

const validBoundaries =
  Array.isArray(result.events.boundaries) &&
  result.events.boundaries.length === requestedBoundaryTypes.length &&
  requestedBoundaryTypes.every((type) => {
    const matching = result.events.boundaries.filter(
      (boundary) => boundary?.type === type
    );

    if (matching.length !== 1) {
      return false;
    }

    const boundary = matching[0];

    return (
      boundary.found === true &&
      boundary.status === "FOUND" &&
      typeof boundary.utc === "string" &&
      Number.isFinite(Date.parse(boundary.utc))
    );
  });
    const validAyanamsa =
      result.ayanamsa.system === DEFAULT_AYANAMSA &&
      Number.isFinite(result.ayanamsa.value);

    const validLocationEvents =
      (
        !wantsSunriseSunset ||
        (
          typeof result.events.sunrise === "string" &&
          typeof result.events.sunset === "string"
        )
      ) &&
      (
        !wantsMoonriseMoonset ||
        (
          ["FOUND", "NO_EVENT"].includes(
            result.events.eventStatus?.moonrise?.status
          ) &&
          ["FOUND", "NO_EVENT"].includes(
            result.events.eventStatus?.moonset?.status
          )
        )
      );

    let complete;

    if (!scoped) {
      complete =
        allNinePositions &&
        allRelationships &&
        allSunSeparations &&
        (!location || allHousePlacements) &&
        validBoundaries &&
        validPanchangIndices &&
        validAyanamsa &&
        validLocationEvents;
    } else {
      const checks = [];

      if (plan.wantsSunPosition) {
        checks.push(Boolean(result.positions.sun));
      }

      if (plan.wantsMoonPosition) {
        checks.push(Boolean(result.positions.moon));
      }

      if (plan.wantsPlanetaryPositions || executionScope.requiresAllNine) {
        checks.push(allNinePositions);
      }

    if (plan.wantsSpeeds) {
  checks.push(
    requestedBodies.every(
      (body) =>
        Number.isFinite(
          result.planetaryData.speeds[body]?.tropical
        )
    )
  );
}
      if (plan.wantsRetrograde) {
        checks.push(
          requestedBodies.every(
            (body) =>
              typeof result.planetaryData.retrograde[body] ===
              "boolean"
          )
        );
      }

      if (plan.wantsRelationships) {
        checks.push(allRelationships);
      }

      if (plan.wantsSunSeparations) {
        checks.push(allSunSeparations);
      }

      if (plan.wantsAspects) {
        checks.push(
          result.capabilities.aspects === "supported"
        );
      }

      if (plan.wantsCombustion) {
        checks.push(
          result.capabilities.combustion === "supported"
        );
      }

      if (plan.wantsAscendant) {
        checks.push(
          result.capabilities.ascendant === "supported"
        );
      }

      if (plan.wantsMidheaven) {
        checks.push(
          result.capabilities.midheaven === "supported"
        );
      }

      if (plan.wantsHouseCusps) {
        checks.push(
          result.chart.houseCusps.length === 12
        );
      }

      if (plan.wantsHousePlacements) {
        checks.push(allHousePlacements);
      }

      if (requestedPanchangIndices.length > 0) {
  checks.push(validPanchangIndices);
}

if (requestedBoundaryTypes.length > 0) {
  checks.push(validBoundaries);
}

      if (plan.wantsSunriseSunset ||
          plan.wantsMoonriseMoonset) {
        checks.push(validLocationEvents);
      }

      if (plan.wantsLunarPhases) {
        checks.push(
          Boolean(result.events.lunarPhases)
        );
      }

      if (plan.needsAyanamsa) {
        checks.push(validAyanamsa);
      }

      complete = checks.every(Boolean);
    }

    result.status = complete
      ? RESULT_STATUS.SUCCESS
      : RESULT_STATUS.PARTIAL;

    if (!complete) {
      result.errors.push(
        "Astronomy Engine did not pass the requested-data completeness qualification."
      );
    }
  } catch (error) {
    result.status = RESULT_STATUS.PARTIAL;

    addCalculationError(
      result,
      "Astronomy Engine calculation",
      error
    );
  }

  return result;
}


/* -------------------------------------------------------------------------- */
/* Adapter factory                                                            */
/* -------------------------------------------------------------------------- */

export function createAstronomyEngineAdapter() {
  return {
    name: ENGINE_NAMES.ASTRONOMY,
    role: "calculation_engine",

    calculate(input = {}) {
      if (!input || typeof input !== "object") {
        throw new TypeError(
          "Astronomy Engine input must be an object."
        );
      }

      if (!input.timestampUtc) {
        throw new TypeError(
          "timestampUtc is required by Astronomy Engine."
        );
      }

      // Forward the complete input. Do not discard requestedData,
      // bodies, nodeMode, positionType or other contract fields.
      return calculateAstronomyEngine(
        input.timestampUtc,
        {
          ...input,
          timeZone: input.timezone ?? input.timeZone,
          location: input.location ?? null,
          monthSystem:
            input.monthSystem ?? DEFAULT_MONTH_SYSTEM,
          ayanamsa:
            input.ayanamsa ?? DEFAULT_AYANAMSA,
          positionType:
            input.positionType ?? POSITION_TYPES.GEOCENTRIC,
          nodeMode: input.nodeMode ?? "true",
          requestedData: input.requestedData ?? {},
          bodies: input.bodies ?? [...ASTRONOMY_BODIES],
        }
      );
    },
  };
}
