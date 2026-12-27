
import {
  createEmptyResult,
  validateEngineResult,
  RESULT_STATUS,
  POSITION_TYPES,
} from './engineContract.js';

import {
  createEphemera,
  Body,
  Ayanamsa,
} from '@astrologer/ephemera';

import { formatInTimeZone } from '../astronomy/timeUtils.js';

import {
  calculateEphemeraRiseSet,
} from './ephemeraRiseSet.js';

const ENGINE_NAME = 'Ephemera';
const DEFAULT_TIME_ZONE = 'Asia/Kolkata';

const DAY_MS = 86400000;
const MINUTE_MS = 60000;

const DEFAULT_SEARCH_LIMIT_DAYS = 3;
const DEFAULT_SEARCH_STEP_MINUTES = 30;
const DEFAULT_TOLERANCE_MS = 1000;

const NAKSHATRA_SPAN = 360 / 27;
const PADA_SPAN = 360 / 108;
const YOGA_SPAN = 360 / 27;
const TITHI_SPAN = 12;
const KARANA_SPAN = 6;

const ASTRONOMY_BODIES = [
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'rahu',
  'ketu',
];

const PLANET_BODY_MAP = {
  mercury: Body.Mercury,
  venus: Body.Venus,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
};

const NAKSHATRAS = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी',
  'मृगशीर्ष', 'आर्द्रा', 'पुनर्वसु', 'पुष्य',
  'आश्लेषा', 'मघा', 'पूर्वाफाल्गुनी', 'उत्तराफाल्गुनी',
  'हस्त', 'चित्रा', 'स्वाती', 'विशाखा',
  'अनुराधा', 'ज्येष्ठा', 'मूल', 'पूर्वाषाढ़ा',
  'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा',
  'पूर्वाभाद्रपद', 'उत्तराभाद्रपद', 'रेवती',
];

const YOGA_NAMES = [
  'विष्कम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य',
  'शोभन', 'अतिगण्ड', 'सुकर्मा', 'धृति',
  'शूल', 'गण्ड', 'वृद्धि', 'ध्रुव',
  'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि',
  'व्यतीपात', 'वरीयान', 'परिघ', 'शिव',
  'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल',
  'ब्रह्म', 'इन्द्र', 'वैधृति',
];

const TITHI_NAMES = [
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी',
  'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी',
  'नवमी', 'दशमी', 'एकादशी', 'द्वादशी',
  'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा',
];

const REPEATING_KARANA_NAMES = [
  'बव', 'बालव', 'कौलव', 'तैतिल',
  'गर', 'वणिज', 'विष्टि (भद्रा)',
];

const FIXED_KARANA_NAMES = [
  'किंस्तुघ्न',
  'शकुनि',
  'चतुष्पद',
  'नाग',
];

const COMBUSTION_LIMITS = {
  mercury: { direct: 14, retrograde: 12 },
  venus: { direct: 10, retrograde: 8 },
  mars: { direct: 17, retrograde: 17 },
  jupiter: { direct: 11, retrograde: 11 },
  saturn: { direct: 15, retrograde: 15 },
};

const MAJOR_ASPECTS = [
  { angle: 0, name: 'conjunction', orb: 8 },
  { angle: 60, name: 'sextile', orb: 5 },
  { angle: 90, name: 'square', orb: 7 },
  { angle: 120, name: 'trine', orb: 7 },
  { angle: 180, name: 'opposition', orb: 8 },
];

let ephemeraPromise = null;

async function getEphemera() {
  if (!ephemeraPromise) {
    ephemeraPromise = createEphemera().catch((error) => {
      ephemeraPromise = null;
      throw error;
    });
  }

  return ephemeraPromise;
}

export function normalizeLongitude(value) {
  if (!Number.isFinite(value)) {
    throw new TypeError('Longitude must be a finite number.');
  }

  const normalized = value % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

function signedAngleDifference(first, second) {
  const difference = normalizeLongitude(first - second);
  return difference > 180 ? difference - 360 : difference;
}

function angularSeparation(first, second) {
  return Math.abs(signedAngleDifference(first, second));
}

function validateDateInput(value) {
  let date;

  if (value instanceof Date) {
    date = new Date(value.getTime());
  } else if (typeof value === 'string') {
    if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
      throw new TypeError(
  'Date string must include a timezone, such as Z or +05:30.'
);
    }

    date = new Date(value);
  } else {
    throw new TypeError(
      'dateInput must be a Date or timezone-aware ISO string.'
    );
  }

  if (!Number.isFinite(date.getTime())) {
    throw new RangeError('Invalid dateInput.');
  }

  return date;
}

function validateLocation(location) {
  if (location == null) return null;

  if (
    typeof location !== 'object' ||
    Array.isArray(location)
  ) {
    throw new TypeError('location must be an object.');
  }

  const { latitude, longitude } = location;
  const elevation = location.elevation ?? 0;

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new RangeError('Invalid latitude.');
  }

  if (
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new RangeError('Invalid longitude.');
  }

  if (
    !Number.isFinite(elevation) ||
    elevation < -500 ||
    elevation > 10000
  ) {
    throw new RangeError('Invalid elevation.');
  }

  return { latitude, longitude, elevation };
}

function validateOptions(options) {
  if (
    !options ||
    typeof options !== 'object' ||
    Array.isArray(options)
  ) {
    throw new TypeError('options must be an object.');
  }

  const timeZone = options.timeZone ?? DEFAULT_TIME_ZONE;
  const searchLimitDays =
    options.searchLimitDays ?? DEFAULT_SEARCH_LIMIT_DAYS;
  const searchStepMinutes =
    options.searchStepMinutes ?? DEFAULT_SEARCH_STEP_MINUTES;
  const toleranceMs =
    options.toleranceMs ?? DEFAULT_TOLERANCE_MS;
  const includeBoundaries =
    options.includeBoundaries ?? true;

  if (typeof timeZone !== 'string' || !timeZone.trim()) {
    throw new TypeError('Invalid timezone.');
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
  } catch {
    throw new RangeError(`Invalid timezone: ${timeZone}`);
  }

  if (
    !Number.isFinite(searchLimitDays) ||
    searchLimitDays <= 0 ||
    searchLimitDays > 30
  ) {
    throw new RangeError('searchLimitDays must be between 0 and 30.');
  }

  if (
    !Number.isFinite(searchStepMinutes) ||
    searchStepMinutes <= 0 ||
    searchStepMinutes > 360
  ) {
    throw new RangeError('searchStepMinutes must be between 0 and 360.');
  }

  if (
    !Number.isFinite(toleranceMs) ||
    toleranceMs < 1 ||
    toleranceMs > 60000
  ) {
    throw new RangeError('toleranceMs must be between 1 and 60000.');
  }

  if (typeof includeBoundaries !== 'boolean') {
    throw new TypeError('includeBoundaries must be boolean.');
  }

  const positionType =
    options.positionType ?? POSITION_TYPES.GEOCENTRIC;

  if (
    positionType !== POSITION_TYPES.GEOCENTRIC &&
    positionType !== POSITION_TYPES.TOPOCENTRIC
  ) {
    throw new RangeError('Invalid positionType.');
  }

  const location = validateLocation(options.location);

  if (
    positionType === POSITION_TYPES.TOPOCENTRIC &&
    !location
  ) {
    throw new TypeError(
      'Topocentric calculations require a location.'
    );
  }

  const ayanamsa = options.ayanamsa ?? 'Lahiri';

  if (ayanamsa !== 'Lahiri' && ayanamsa !== Ayanamsa.Lahiri) {
    throw new RangeError(
      'Ephemera adapter supports Lahiri Ayanamsa only.'
    );
  }

    const nodeMode = options.nodeMode ?? 'true';

  if (!['true', 'mean'].includes(nodeMode)) {
    throw new RangeError(
      'nodeMode must be either "true" or "mean".'
    );
  }

  return {
    timeZone,
    searchLimitDays,
    searchStepMinutes,
    toleranceMs,
    includeBoundaries,
    positionType,
    location,
    ayanamsa: 'Lahiri',
    nodeMode,
  };
}

function getJulianDates(eph, date) {
  const result = eph.utcToJd(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds() +
      date.getUTCMilliseconds() / 1000
  );

  if (
    !result ||
    !Number.isFinite(result.jdUt) ||
    !Number.isFinite(result.jdTt)
  ) {
    throw new Error('Invalid Julian Date from Ephemera.');
  }

  return {
    ut: result.jdUt,
    tt: result.jdTt,
  };
}

function getAyanamsa(eph, jdTt) {
  const value = typeof eph.ayanamsaLahiri === 'function'
    ? eph.ayanamsaLahiri(jdTt)
    : eph.ayanamsa(Ayanamsa.Lahiri, jdTt);

  if (!Number.isFinite(value)) {
    throw new Error('Invalid Lahiri Ayanamsa from Ephemera.');
  }

  return value;
}

function getPosition(eph, body, jdUt, jdTt, options = {}) {
  const {
    location,
    positionType = POSITION_TYPES.GEOCENTRIC,
    year,
  } = options;

  let position;

  if (
    positionType === POSITION_TYPES.TOPOCENTRIC &&
    location &&
    body !== Body.TrueNode &&
    body !== Body.MeanNode
  ) {
    position = eph.topocentric(
      body,
      jdUt,
      location.longitude,
      location.latitude,
      location.elevation,
      { year }
    );
  } else {
    position = eph.position(
      body,
      jdUt,
      { apparent: true, year }
    );
  }

  if (
    !position ||
    !Number.isFinite(position.longitude) ||
    !Number.isFinite(position.latitude)
  ) {
    throw new Error(`Ephemera returned invalid position for body ${body}.`);
  }

  return position;
}

function getGeocentricSnapshot(eph, date) {
  const julianDate = getJulianDates(eph, date);
  const year = date.getUTCFullYear();

  const sun = getPosition(
    eph,
    Body.Sun,
    julianDate.ut,
    julianDate.tt,
    { year }
  );

  const moon = getPosition(
    eph,
    Body.Moon,
    julianDate.ut,
    julianDate.tt,
    { year }
  );

  const ayanamsa = getAyanamsa(eph, julianDate.tt);

  const sunSidereal = normalizeLongitude(
    sun.longitude - ayanamsa
  );

  const moonSidereal = normalizeLongitude(
    moon.longitude - ayanamsa
  );

  const elongation = normalizeLongitude(
    moonSidereal - sunSidereal
  );

  const yogaAngle = normalizeLongitude(
    sunSidereal + moonSidereal
  );

  return {
    julianDate,
    year,
    sun,
    moon,
    ayanamsa,
    sunSidereal,
    moonSidereal,
    elongation,
    yogaAngle,
  };
}

function getIndices(snapshot) {
  return {
    tithi: Math.min(
      29,
      Math.floor(snapshot.elongation / TITHI_SPAN)
    ),

    karana: Math.min(
      59,
      Math.floor(snapshot.elongation / KARANA_SPAN)
    ),

    nakshatra: Math.min(
      26,
      Math.floor(snapshot.moonSidereal / NAKSHATRA_SPAN)
    ),

    pada: Math.min(
      107,
      Math.floor(snapshot.moonSidereal / PADA_SPAN)
    ),

    yoga: Math.min(
      26,
      Math.floor(snapshot.yogaAngle / YOGA_SPAN)
    ),
  };
}

function getKaranaName(index) {
  if (index === 0) return FIXED_KARANA_NAMES[0];
  if (index >= 57) return FIXED_KARANA_NAMES[index - 56];

  return REPEATING_KARANA_NAMES[(index - 1) % 7];
}

function getTithiDetails(index) {
  const paksha = index < 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष';
  const number = (index % 15) + 1;

  const name = number === 15
    ? index < 15 ? 'पूर्णिमा' : 'अमावस्या'
    : TITHI_NAMES[number - 1];

  return {
    index,
    number,
    paksha,
    name,
    displayName: `${paksha} ${name}`,
  };
}

function getRemainingDuration(fromDate, toDate) {
  const totalMilliseconds = toDate.getTime() - fromDate.getTime();

  if (totalMilliseconds <= 0) {
    throw new Error('Transition must be after requested time.');
  }

  const seconds = Math.floor(totalMilliseconds / 1000);

  return {
    totalMilliseconds,
    totalSeconds: seconds,
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}

function makeTransition(fromDate, toDate, timeZone, targetIndex, targetAngle, intervalDegrees, toleranceMs ) {
  const local = formatInTimeZone(toDate, timeZone);

  return {
    found: true,
    status: 'FOUND',
    reason: null,
    targetIndex,
    targetAngleDegrees: normalizeLongitude(targetAngle),
    startAngle: targetAngle - intervalDegrees,
    endAngle: targetAngle,
    utc: toDate.toISOString(),
    localDate: local.date,
    localTime: local.time,
    localDateTime: local.dateTime,
    timeZone,
    accuracyToleranceMs: toleranceMs,
    remaining: getRemainingDuration(fromDate, toDate),
  };
}

async function findNextIndexBoundary({
  eph,
  date,
  initialIndex,
  getIndex,
  targetAngle,
  interval,
  settings,
}) {
  const start = date.getTime();
  const end = start + settings.searchLimitDays * DAY_MS;
  const step = settings.searchStepMinutes * MINUTE_MS;

  let low = start;
  let high = null;
  let highSnapshot = null;

  for (
    let timestamp = Math.min(start + step, end);
    ;
    timestamp = Math.min(timestamp + step, end)
  ) {
    const snapshot = getGeocentricSnapshot(eph, new Date(timestamp));

    if (getIndex(snapshot) !== initialIndex) {
      high = timestamp;
      highSnapshot = snapshot;
      break;
    }

    low = timestamp;

    if (timestamp >= end) break;
  }

  if (high === null || !highSnapshot) {
    return {
      found: false,
      status: 'NOT_FOUND',
      reason: `No boundary found within ${settings.searchLimitDays} days.`,
      targetIndex: null,
      targetAngleDegrees: null,
      utc: null,
      localDate: null,
      localTime: null,
      localDateTime: null,
      timeZone: settings.timeZone,
      accuracyToleranceMs: settings.toleranceMs,
      remaining: null,
    };
  }

  while (high - low > settings.toleranceMs) {
    const middle = Math.floor((low + high) / 2);
    const snapshot = getGeocentricSnapshot(eph, new Date(middle));

    if (getIndex(snapshot) === initialIndex) {
      low = middle;
    } else {
      high = middle;
      highSnapshot = snapshot;
    }
  }

  return makeTransition(
    date,
    new Date(high),
    settings.timeZone,
    getIndex(highSnapshot),
    targetAngle,
    interval,
    settings.toleranceMs
  );
}


async function calculatePanchangBoundaries(
  eph,
  date,
  indices,
  settings,
  requestedTypes = ['tithi', 'karana', 'nakshatra', 'pada', 'yoga']
) {
  const definitions = [
    {
      key: 'tithi',
      getIndex: (snapshot) => getIndices(snapshot).tithi,
      target: (index) => (index + 1) * TITHI_SPAN,
      interval: TITHI_SPAN,
    },
    {
      key: 'karana',
      getIndex: (snapshot) => getIndices(snapshot).karana,
      target: (index) => (index + 1) * KARANA_SPAN,
      interval: KARANA_SPAN,
    },
    {
      key: 'nakshatra',
      getIndex: (snapshot) => getIndices(snapshot).nakshatra,
      target: (index) => (index + 1) * NAKSHATRA_SPAN,
      interval: NAKSHATRA_SPAN,
    },
    {
      key: 'pada',
      getIndex: (snapshot) => getIndices(snapshot).pada,
      target: (index) => (index + 1) * PADA_SPAN,
      interval: PADA_SPAN,
    },
    {
      key: 'yoga',
      getIndex: (snapshot) => getIndices(snapshot).yoga,
      target: (index) => (index + 1) * YOGA_SPAN,
      interval: YOGA_SPAN,
    },
  ];

  const results = Object.fromEntries(
  definitions.map((definition) => [
    definition.key,
    null,
  ])
);

const selectedDefinitions = definitions.filter(
  (definition) => requestedTypes.includes(definition.key)
);

for (const definition of selectedDefinitions) {
    results[definition.key] = await findNextIndexBoundary({
      eph,
      date,
      initialIndex: indices[definition.key],
      getIndex: definition.getIndex,
      targetAngle: definition.target(indices[definition.key]),
      interval: definition.interval,
      settings,
    });
  }

  return results;
}


function calculateSiderealSpeed(eph, body, date, location, positionType) {
  const deltaDays = 0.01;
  const beforeDate = new Date(date.getTime() - deltaDays * DAY_MS);
  const afterDate = new Date(date.getTime() + deltaDays * DAY_MS);

  const beforeJd = getJulianDates(eph, beforeDate);
  const afterJd = getJulianDates(eph, afterDate);

  const beforePosition = getPosition(
    eph,
    body,
    beforeJd.ut,
    beforeJd.tt,
    {
      location,
      positionType,
      year: beforeDate.getUTCFullYear(),
    }
  );

  const afterPosition = getPosition(
    eph,
    body,
    afterJd.ut,
    afterJd.tt,
    {
      location,
      positionType,
      year: afterDate.getUTCFullYear(),
    }
  );

  const beforeLongitude = normalizeLongitude(
    beforePosition.longitude -
    getAyanamsa(eph, beforeJd.tt)
  );

  const afterLongitude = normalizeLongitude(
    afterPosition.longitude -
    getAyanamsa(eph, afterJd.tt)
  );

  return signedAngleDifference(
    afterLongitude,
    beforeLongitude
  ) / (2 * deltaDays);
}

function makePlanetPosition(eph, body, date, settings) {
  const jd = getJulianDates(eph, date);

  const position = getPosition(
    eph,
    body,
    jd.ut,
    jd.tt,
    {
      location: settings.location,
      positionType: settings.positionType,
      year: date.getUTCFullYear(),
    }
  );

  const ayanamsa = getAyanamsa(eph, jd.tt);
  const tropicalLongitude = normalizeLongitude(position.longitude);
  const siderealLongitude = normalizeLongitude(
    tropicalLongitude - ayanamsa
  );

  const tropicalSpeed = position.longitudeSpeed ?? null;
  const siderealSpeed = calculateSiderealSpeed(
    eph,
    body,
    date,
    settings.location,
    settings.positionType
  );

  return {
    longitude: siderealLongitude,
    siderealLongitude,
    tropicalLongitude,
    latitude: position.latitude,
    distance: position.distance ?? null,
    speed: siderealSpeed,
    siderealSpeed,
    tropicalSpeed,
    longitudeSpeed: siderealSpeed,
    positionType: settings.positionType,
    coordinateSystem: 'sidereal',
    reference: 'Lahiri',
  };
}

function makeNodePosition(eph, date, nodeMode) {
  const jd = getJulianDates(eph, date);
  const body = nodeMode === 'mean' ? Body.MeanNode : Body.TrueNode;

  const node = eph.position(body, jd.ut, { apparent: true });

  if (!node || !Number.isFinite(node.longitude)) {
    throw new Error('Ephemera returned an invalid lunar node position.');
  }

  const ayanamsa = getAyanamsa(eph, jd.tt);
  const tropicalLongitude = normalizeLongitude(node.longitude);
  const siderealLongitude = normalizeLongitude(
    tropicalLongitude - ayanamsa
  );

  const speed = calculateSiderealSpeed(
    eph,
    body,
    date,
    null,
    POSITION_TYPES.GEOCENTRIC
  );

  return {
    longitude: siderealLongitude,
    siderealLongitude,
    tropicalLongitude,
    latitude: Number.isFinite(node.latitude) ? node.latitude : 0,
    distance: null,
    speed,
    siderealSpeed: speed,
    tropicalSpeed: node.longitudeSpeed ?? null,
    longitudeSpeed: speed,
    positionType: POSITION_TYPES.GEOCENTRIC,
    coordinateSystem: 'sidereal',
    reference: 'Lahiri',
  };
}

function makeKetuPosition(rahu) {
  return {
    ...rahu,
    longitude: normalizeLongitude(rahu.longitude + 180),
    siderealLongitude: normalizeLongitude(rahu.siderealLongitude + 180),
    tropicalLongitude: normalizeLongitude(rahu.tropicalLongitude + 180),
    latitude: -rahu.latitude,
    speed: rahu.speed,
    siderealSpeed: rahu.siderealSpeed,
    tropicalSpeed: rahu.tropicalSpeed,
    longitudeSpeed: rahu.longitudeSpeed,
  };
}

function getBodyPositionMap(positions) {
  return {
    sun: positions.sun,
    moon: positions.moon,
    mercury: positions.mercury,
    venus: positions.venus,
    mars: positions.mars,
    jupiter: positions.jupiter,
    saturn: positions.saturn,
    rahu: positions.rahu,
    ketu: positions.ketu,
  };
}

function calculateAngularRelationships(positions) {
  const relationships = [];

  for (let first = 0; first < ASTRONOMY_BODIES.length; first += 1) {
    for (
      let second = first + 1;
      second < ASTRONOMY_BODIES.length;
      second += 1
    ) {
      const body1 = ASTRONOMY_BODIES[first];
      const body2 = ASTRONOMY_BODIES[second];

      const a = positions[body1];
      const b = positions[body2];

      if (!a || !b) {
        throw new Error(`Missing positions for ${body1}/${body2} relationship.`);
      }

      relationships.push({
        body1,
        body2,
        sidereal: {
          signedDifferenceDegrees: signedAngleDifference(
            b.siderealLongitude,
            a.siderealLongitude
          ),
          separationDegrees: angularSeparation(
            b.siderealLongitude,
            a.siderealLongitude
          ),
        },
        tropical: {
          signedDifferenceDegrees: signedAngleDifference(
            b.tropicalLongitude,
            a.tropicalLongitude
          ),
          separationDegrees: angularSeparation(
            b.tropicalLongitude,
            a.tropicalLongitude
          ),
        },
        coordinateSystem: 'geocentric',
        positionType: POSITION_TYPES.GEOCENTRIC,
      });
    }
  }

  return relationships;
}

function calculateSunAngularSeparations(positions) {
  return ASTRONOMY_BODIES
    .filter((body) => body !== 'sun')
    .map((body) => ({
      body,
      siderealSeparationDegrees: angularSeparation(
        positions.sun.siderealLongitude,
        positions[body].siderealLongitude
      ),
      tropicalSeparationDegrees: angularSeparation(
        positions.sun.tropicalLongitude,
        positions[body].tropicalLongitude
      ),
      coordinateSystem: 'geocentric',
      positionType: POSITION_TYPES.GEOCENTRIC,
    }));
}

function calculateAspects(relationships) {
  const aspects = [];

  for (const relationship of relationships) {
    const separation = relationship.sidereal.separationDegrees;

    for (const definition of MAJOR_ASPECTS) {
      const orb = Math.abs(separation - definition.angle);

      if (orb <= definition.orb) {
        aspects.push({
          body1: relationship.body1,
          body2: relationship.body2,
          aspect: definition.name,
          exactAngle: definition.angle,
          separationDegrees: separation,
          orbDegrees: orb,
          coordinateSystem: 'sidereal',
        });
      }
    }
  }

  return aspects;
}

function calculateCombustion(positions) {
  const sunLongitude = positions.sun.siderealLongitude;
  const result = {};

  for (const [body, limits] of Object.entries(COMBUSTION_LIMITS)) {
    const planet = positions[body];

    const retrograde = planet.siderealSpeed < 0;
    const threshold = retrograde ? limits.retrograde : limits.direct;

    const separation = angularSeparation(
      sunLongitude,
      planet.siderealLongitude
    );

    result[body] = {
      combust: separation <= threshold,
      separationDegrees: separation,
      thresholdDegrees: threshold,
      retrograde,
      rule: 'Adapter-defined traditional approximate threshold; retrograde-adjusted where configured.',
    };
  }

  return result;
}




function calculateChart(
  eph,
  date,
  settings,
  chartPositions,
  geocentricPositions = chartPositions
) {
  if (!settings?.location) {
    return {
      available: false,
      reason: 'Chart calculations require observer coordinates.',
    };
  }

  if (
    !chartPositions ||
    typeof chartPositions !== 'object' ||
    Array.isArray(chartPositions)
  ) {
    throw new TypeError('Chart positions must be an object.');
  }

  if (
    !geocentricPositions ||
    typeof geocentricPositions !== 'object' ||
    Array.isArray(geocentricPositions)
  ) {
    throw new TypeError(
      'Geocentric chart positions must be an object.'
    );
  }

  const { longitude, latitude } = settings.location;

  if (
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180 ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new RangeError(
      'Invalid observer coordinates for chart calculation.'
    );
  }

  const jd = getJulianDates(eph, date);

  if (
    !jd ||
    !Number.isFinite(jd.ut) ||
    !Number.isFinite(jd.tt)
  ) {
    throw new Error(
      'Invalid Julian dates for chart calculation.'
    );
  }

  // Calculate local Ascendant and Midheaven.
  const angles = eph.ascMc(
    jd.ut,
    longitude,
    latitude
  );

  // Calculate actual house cusps using Ephemera.
  const houseInfo = eph.housesInfo(
    jd.ut,
    longitude,
    latitude
  );

  if (
    !angles ||
    !Number.isFinite(angles.asc) ||
    !Number.isFinite(angles.mc)
  ) {
    throw new Error(
      'Ephemera returned invalid Ascendant or Midheaven.'
    );
  }

  if (
    !houseInfo ||
    !Array.isArray(houseInfo.cusps) ||
    houseInfo.cusps.length !== 12 ||
    !houseInfo.cusps.every(
      (cusp) =>
        Number.isFinite(cusp) &&
        cusp >= 0 &&
        cusp < 360
    )
  ) {
    throw new Error(
      'Ephemera returned invalid or incomplete house cusps.'
    );
  }

  const ayanamsa = getAyanamsa(eph, jd.tt);

  if (!Number.isFinite(ayanamsa)) {
    throw new Error(
      'Ephemera returned invalid Lahiri Ayanamsa.'
    );
  }

  // Convert tropical house cusps to Lahiri sidereal cusps.
  const tropicalHouseCusps = houseInfo.cusps.map(
    (cusp) => normalizeLongitude(cusp)
  );

  const houseCusps = tropicalHouseCusps.map(
    (cusp) =>
      normalizeLongitude(cusp - ayanamsa)
  );

  // Ascendant and Midheaven are local-horizon angles.
  const ascendantLongitude = normalizeLongitude(
    angles.asc - ayanamsa
  );

  const midheavenLongitude = normalizeLongitude(
    angles.mc - ayanamsa
  );

  const ascendant = {
    longitude: ascendantLongitude,
    siderealLongitude: ascendantLongitude,
    tropicalLongitude: normalizeLongitude(angles.asc),
    latitude: 0,
    distance: null,
    positionType: POSITION_TYPES.TOPOCENTRIC,
    coordinateSystem: 'local-horizon',
    reference: 'Lahiri',
  };

  const midheaven = {
    longitude: midheavenLongitude,
    siderealLongitude: midheavenLongitude,
    tropicalLongitude: normalizeLongitude(angles.mc),
    latitude: 0,
    distance: null,
    positionType: POSITION_TYPES.TOPOCENTRIC,
    coordinateSystem: 'local-horizon',
    reference: 'Lahiri',
  };

  // House placements always use geocentric planetary positions.
  // Displayed chart positions remain independent of this calculation.
  const housePlacements = {};

  for (const body of ASTRONOMY_BODIES) {
    const position = geocentricPositions[body];

    if (
      !position ||
      !Number.isFinite(position.siderealLongitude)
    ) {
      throw new Error(
        `Missing or invalid geocentric ${body} position for house placement.`
      );
    }

    const siderealLongitude = normalizeLongitude(
      position.siderealLongitude
    );

    const house = eph.housePosition(
      houseCusps,
      siderealLongitude
    );

    if (
      !Number.isFinite(house) ||
      house < 1 ||
      house >= 13
    ) {
      throw new Error(
        `Ephemera returned invalid house placement for ${body}: ${house}.`
      );
    }

    housePlacements[body] = Math.floor(house);
  }

  return {
    available: true,
    houseSystem: 'Ephemera default',
    ascendant,
    midheaven,
    houseCusps,
    tropicalHouseCusps,
    housePlacements,
    fallback: houseInfo.fallback === true,
  };
}




function getPhaseSnapshot(eph, date) {
  const snapshot = getGeocentricSnapshot(eph, date);

  return snapshot.elongation;
}




function findLunationEvents(eph, date, settings) {
  const referenceTime = date.getTime();
  const searchWindow = 35 * DAY_MS;
  const searchStart = referenceTime - searchWindow;
  const searchEnd = referenceTime + searchWindow;
  const step = 6 * 60 * MINUTE_MS;

  const targets = {
    newMoon: 0,
    fullMoon: 180,
  };

  const candidates = {
    newMoon: [],
    fullMoon: [],
  };

  function refineCrossing(
    scanLow,
    scanHigh,
    scanLowAngle,
    remaining
  ) {
    let low = scanLow;
    let high = scanHigh;
    let lowAngle = scanLowAngle;
    let remainingInBracket = remaining;

    while (high - low > settings.toleranceMs) {
      const middle = Math.floor((low + high) / 2);
      const middleAngle = getPhaseSnapshot(
        eph,
        new Date(middle)
      );

      const progress = normalizeLongitude(
        middleAngle - lowAngle
      );

      if (!Number.isFinite(progress) || progress > 45) {
        throw new Error(
          'Invalid elongation progression during lunation refinement.'
        );
      }

      if (progress >= remainingInBracket) {
        high = middle;
      } else {
        low = middle;
        lowAngle = middleAngle;
        remainingInBracket -= progress;
      }
    }

    return high;
  }

  let scanLow = searchStart;
  let scanLowAngle = getPhaseSnapshot(
    eph,
    new Date(scanLow)
  );

  while (scanLow < searchEnd) {
    const scanHigh = Math.min(
      scanLow + step,
      searchEnd
    );

    const scanHighAngle = getPhaseSnapshot(
      eph,
      new Date(scanHigh)
    );

    const delta = normalizeLongitude(
      scanHighAngle - scanLowAngle
    );

    if (!Number.isFinite(delta) || delta > 45) {
      throw new Error(
        'Invalid geocentric elongation progression while searching for lunation.'
      );
    }

    for (const [eventName, targetAngle] of Object.entries(targets)) {
      let remaining = normalizeLongitude(
        targetAngle - scanLowAngle
      );

      if (remaining < 1e-7) {
        remaining = 360;
      }

      if (delta >= remaining) {
        const eventTime = refineCrossing(
          scanLow,
          scanHigh,
          scanLowAngle,
          remaining
        );

        candidates[eventName].push(eventTime);
      }
    }

    scanLow = scanHigh;
    scanLowAngle = scanHighAngle;
  }

  function formatEvent(time, targetAngle) {
    if (time === null) {
      return null;
    }

    const eventDate = new Date(time);
    const local = formatInTimeZone(
      eventDate,
      settings.timeZone
    );

    return {
      utc: eventDate.toISOString(),
      localDate: local.date,
      localTime: local.time,
      localDateTime: local.dateTime,
      timeZone: settings.timeZone,
      targetAngleDegrees: targetAngle,
      accuracyToleranceMs: settings.toleranceMs,
      coordinateSystem: 'geocentric-tropical',
      source: 'Ephemera Engine',
    };
  }

  function makeEventResult(eventName, targetAngle) {
    const eventTimes = candidates[eventName];

    const previousTime = eventTimes
      .filter((time) => time <= referenceTime)
      .sort((a, b) => b - a)[0] ?? null;

    const nextTime = eventTimes
      .filter((time) => time > referenceTime)
      .sort((a, b) => a - b)[0] ?? null;

    const previous = formatEvent(previousTime, targetAngle);
    const next = formatEvent(nextTime, targetAngle);

    return {
      status: next !== null ? 'FOUND' : 'NOT_FOUND',
      previous,
      next,
      reason: next === null
        ? `No upcoming ${eventName === 'newMoon' ? 'new moon' : 'full moon'} found within the search window.`
        : null,
    };
  }

  return {
    newMoon: makeEventResult('newMoon', targets.newMoon),
    fullMoon: makeEventResult('fullMoon', targets.fullMoon),
  };
}

function normalizeRequestedData(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value
        .filter(
          (key) => typeof key === 'string' && key.trim().length > 0
        )
        .map((key) => [key.trim(), true])
    );
  }

  if (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  ) {
    return { ...value };
  }

  return {};
}



function isRequested(requestedData, ...keys) {
  if (
    !requestedData ||
    typeof requestedData !== 'object' ||
    Array.isArray(requestedData)
  ) {
    return false;
  }

  return keys.some(
    (key) =>
      Object.prototype.hasOwnProperty.call(requestedData, key) &&
      requestedData[key] === true
  );
}





function wantsAllPlanets(requestedData) {
  return isRequested(
    requestedData,
    'allNinePlanetPositions',
    'allPlanetaryPositions',
    'allPlanets',
    'completeBirthChart',
    'allPlanetaryAttributes',
    'planetarySpeeds',
    'planetarySpeed',
    'retrogradeStatus',
    'planetaryLatitude',
    'planetaryDistance',
    'shubhMuhurat',
    'janamKundali',
    'kundaliMilan',
    'angularRelationships',
    'planetaryAngularRelationships',
    'allAngularRelationships',
    'sunAngularSeparations',
    'planetarySeparations',
    'planetaryAspects',
    'aspects',
    'combustion',
    'combustionStatus',
    'housePlacements'
  );
}


function wantsChart(requestedData) {
  return isRequested(
    requestedData,
    'ascendant',
    'midheaven',
    'houseCusps',
    'allTwelveHouses',
    'allTwelveHouseCusps',
    'allHouses',
    'housePlacements',
    'completeBirthChart',
    'janamKundali',
    'kundaliMilan',
    'shubhMuhurat'
  );
}

function wantsRelationships(requestedData) {
  return isRequested(
    requestedData,
    'angularRelationships',
    'planetaryAngularRelationships',
    'allAngularRelationships',
    'allPlanetaryAttributes',
    'planetaryAspects',
    'aspects',
    'shubhMuhurat'
  );
}

function wantsSeparations(requestedData) {
  return isRequested(
    requestedData,
    'sunAngularSeparations',
    'planetarySeparations',
    'allPlanetaryAttributes',
    'combustion',
    'combustionStatus',
    'shubhMuhurat'
  );
}


async function calculateRiseSetEvents(eph, date, location, timeZone) {
  if (!location) {
    return {
      available: false,
      sunrise: null,
      sunset: null,
      moonrise: null,
      moonset: null,
      details: null,
    };
  }

  const riseSet = await calculateEphemeraRiseSet(
    eph,
    Body,
    date,
    location,
    { timezone: timeZone }
  );

  if (!riseSet || typeof riseSet !== 'object') {
    throw new Error('Invalid rise/set result.');
  }

  return {
    available: true,
    sunrise: riseSet.sunrise ?? null,
    sunset: riseSet.sunset ?? null,
    moonrise: riseSet.moonrise ?? null,
    moonset: riseSet.moonset ?? null,
    details: riseSet,
  };
}

export async function calculateEphemeraPositions(
  dateInput,
  options = {}
) {
  const date = validateDateInput(dateInput);
  const settings = validateOptions(options);
  const eph = await getEphemera();

  formatInTimeZone(date, settings.timeZone);

    const requestedData = normalizeRequestedData(
    options.requestedData ??
    options.executionScope?.options?.requestedData ??
    options.options?.requestedData
  );

  const executionScope =
    options.executionScope ??
    options.options?.executionScope ??
    null;

  const requestedBodiesInput =
    executionScope?.requestedBodies ??
    options.requestedBodies ??
    options.bodies ??
    [];

  const requestedBodies = [
    ...new Set(
      (Array.isArray(requestedBodiesInput)
        ? requestedBodiesInput
        : []
      )
        .map((body) => String(body).trim().toLowerCase())
        .filter((body) => ASTRONOMY_BODIES.includes(body))
    ),
  ];

  const hasScopedRequest = Boolean(executionScope);

  const boundaryDefinitions = {
    tithi: ['tithiBoundaries', 'tithiBoundary'],
    karana: ['karanaBoundaries', 'karanaBoundary'],
    nakshatra: ['nakshatraBoundaries', 'nakshatraBoundary'],
    pada: ['padaBoundary', 'nakshatraPadaBoundary'],
    yoga: ['yogaBoundaries', 'yogaBoundary'],
  };

  const requestedBoundaryTypes = Object.entries(
    boundaryDefinitions
  )
    .filter(([, keys]) => isRequested(requestedData, ...keys))
    .map(([type]) => type);

  const boundariesRequested =
    settings.includeBoundaries &&
    (
      hasScopedRequest
        ? requestedBoundaryTypes.length > 0
        : true
    );

  const riseSetRequested =
    !hasScopedRequest ||
    isRequested(
      requestedData,
      'dailyPanchang',
      'riseSet',
      'sunrise',
      'sunset',
      'moonrise',
      'moonset',
      'localDayBoundaries'
    );


  const snapshot = getGeocentricSnapshot(eph, date);
  const indices = getIndices(snapshot);

  let boundaries = {
  tithi: null,
  karana: null,
  nakshatra: null,
  pada: null,
  yoga: null,
};

  if (boundariesRequested) {
  boundaries = await calculatePanchangBoundaries(
    eph,
    date,
    indices,
    settings,
    hasScopedRequest
      ? requestedBoundaryTypes
      : Object.keys(boundaryDefinitions)
  );
}

const riseSet = riseSetRequested
  ? await calculateRiseSetEvents(
      eph,
      date,
      settings.location,
      settings.timeZone
    )
  : {
      available: false,
      sunrise: null,
      sunset: null,
      moonrise: null,
      moonset: null,
      details: null,
    };

  const allPlanetsRequested =
    wantsAllPlanets(requestedData) ||
    wantsChart(requestedData) ||
    wantsRelationships(requestedData) ||
    wantsSeparations(requestedData);

  const bodiesToCalculate = allPlanetsRequested
    ? ASTRONOMY_BODIES
    : requestedBodies;

  const positions = {
    sun: makePlanetPosition(eph, Body.Sun, date, settings),
    moon: makePlanetPosition(eph, Body.Moon, date, settings),
  };

  for (const bodyName of bodiesToCalculate) {
    if (bodyName === 'sun' || bodyName === 'moon') {
      continue;
    }

    if (
  Object.prototype.hasOwnProperty.call(
    PLANET_BODY_MAP,
    bodyName
  )
) {
  positions[bodyName] = makePlanetPosition(
    eph,
    PLANET_BODY_MAP[bodyName],
    date,
    settings
  );
} else if (bodyName === 'rahu') {
  positions.rahu = makeNodePosition(
    eph,
    date,
    settings.nodeMode
  );
} else if (bodyName === 'ketu') {
  const rahu =
    positions.rahu ??
    makeNodePosition(eph, date, settings.nodeMode);

  positions.rahu = rahu;
  positions.ketu = makeKetuPosition(rahu);
}
  }

  // All-nine geocentric positions are required for
  // relationships, Sun separations and Kundali calculations.
  const geocentricPositions = allPlanetsRequested
    ? {
        sun: makePlanetPosition(
          eph, Body.Sun, date,
          { ...settings, positionType: POSITION_TYPES.GEOCENTRIC }
        ),
        moon: makePlanetPosition(
          eph, Body.Moon, date,
          { ...settings, positionType: POSITION_TYPES.GEOCENTRIC }
        ),
        mercury: makePlanetPosition(
          eph, Body.Mercury, date,
          { ...settings, positionType: POSITION_TYPES.GEOCENTRIC }
        ),
        venus: makePlanetPosition(
          eph, Body.Venus, date,
          { ...settings, positionType: POSITION_TYPES.GEOCENTRIC }
        ),
        mars: makePlanetPosition(
          eph, Body.Mars, date,
          { ...settings, positionType: POSITION_TYPES.GEOCENTRIC }
        ),
        jupiter: makePlanetPosition(
          eph, Body.Jupiter, date,
          { ...settings, positionType: POSITION_TYPES.GEOCENTRIC }
        ),
        saturn: makePlanetPosition(
          eph, Body.Saturn, date,
          { ...settings, positionType: POSITION_TYPES.GEOCENTRIC }
        ),
        rahu: makeNodePosition(eph, date, settings.nodeMode),
        ketu: makeKetuPosition(
          makeNodePosition(eph, date, settings.nodeMode)
        ),
      }
    : null;

  const chartRequested = wantsChart(requestedData);

  const chart = chartRequested
    ? calculateChart(
        eph,
        date,
        settings,
        positions,
        geocentricPositions
      )
    : { available: false };

  const relationshipsRequested =
    wantsRelationships(requestedData);

  const separationsRequested =
    wantsSeparations(requestedData);

  const angularRelationships = relationshipsRequested
    ? calculateAngularRelationships(geocentricPositions)
    : [];

  const sunAngularSeparations = separationsRequested
    ? calculateSunAngularSeparations(geocentricPositions)
    : [];

  const aspects = relationshipsRequested
    ? calculateAspects(angularRelationships)
    : [];

  const combustion = separationsRequested
    ? calculateCombustion(geocentricPositions)
    : {};



const newMoonRequested = isRequested(
  requestedData,
  'newMoonEvents',
  'newMoon'
);

const fullMoonRequested = isRequested(
  requestedData,
  'fullMoonEvents',
  'fullMoon'
);

const lunationRequested = isRequested(
  requestedData,
  'lunationEvents'
);

const shouldCalculateLunations =
  newMoonRequested ||
  fullMoonRequested ||
  lunationRequested;

const lunationResults = shouldCalculateLunations
  ? findLunationEvents(eph, date, settings)
  : null;

const newMoon =
  newMoonRequested || lunationRequested
    ? lunationResults.newMoon
    : null;

const fullMoon =
  fullMoonRequested || lunationRequested
    ? lunationResults.fullMoon
    : null;

const newMoonEvents = [
  newMoon?.previous,
  newMoon?.next,
].filter(Boolean);

const fullMoonEvents = [
  fullMoon?.previous,
  fullMoon?.next,
].filter(Boolean);

const lunationEventList = [
  ...newMoonEvents,
  ...fullMoonEvents,
].sort(
  (a, b) => Date.parse(a.utc) - Date.parse(b.utc)
);

  const tithi = getTithiDetails(indices.tithi);
const nakshatraPada = indices.pada % 4;

const pada = {index: indices.pada, number: nakshatraPada + 1, globalNumber: indices.pada + 1, nextBoundary: boundaries.pada, };

  const warnings = [
    'Panchang indices are calculated from geocentric apparent Sun and Moon positions.',
    'Sidereal positions use Lahiri Ayanamsa.',
    'Rahu is calculated as the selected lunar node; Ketu is derived as the opposite point.',
    'Combustion uses adapter-defined approximate traditional thresholds; traditions may use different thresholds.',
  ];

  if (settings.positionType === POSITION_TYPES.TOPOCENTRIC) {
    warnings.push(
      'Physical planetary chart positions are topocentric. Lunar nodes remain geocentric mathematical points.'
    );
  }

  if (!riseSet.available) {
    warnings.push(
      'Rise/set events require observer location.'
    );
  }

  if (chartRequested && !chart.available) {
    warnings.push(
      chart.reason ?? 'Chart data is unavailable.'
    );
  }

  if (chart?.fallback) {
    warnings.push(
      'Ephemera reported a fallback house calculation for this location.'
    );
  }

   return {
    engine: ENGINE_NAME,
    engineRole: 'independent',
  // Preserve the original request scope through engine calculation.
    executionScope: executionScope ?? null,
    timestampUtc: date.toISOString(),
    timeZone: settings.timeZone,
    julianDate: snapshot.julianDate,

    coordinateSystem: settings.positionType,
    zodiac: 'sidereal',

    ayanamsa: {
      system: 'Lahiri',
      value: snapshot.ayanamsa,
    },

    sun: {
      tropicalLongitude: normalizeLongitude(snapshot.sun.longitude),
      siderealLongitude: snapshot.sunSidereal,
      latitude: snapshot.sun.latitude,
      distanceAu: snapshot.sun.distance,
      longitudeSpeed: snapshot.sun.longitudeSpeed,
    },

    moon: {
      tropicalLongitude: normalizeLongitude(snapshot.moon.longitude),
      siderealLongitude: snapshot.moonSidereal,
      latitude: snapshot.moon.latitude,
      distanceAu: snapshot.moon.distance,
      longitudeSpeed: snapshot.moon.longitudeSpeed,
    },

    angularData: {
      elongation: snapshot.elongation,
      yogaLongitude: snapshot.yogaAngle,
    },

    derivedIndices: indices,

    panchang: {
      tithi: {
        ...tithi,
        nextBoundary: boundaries.tithi,
      },
      karana: {
        index: indices.karana,
        number: indices.karana + 1,
        name: getKaranaName(indices.karana),
        nextBoundary: boundaries.karana,
      },
      nakshatra: {
        index: indices.nakshatra,
        number: indices.nakshatra + 1,
        nameHindi: NAKSHATRAS[indices.nakshatra],
        pada: nakshatraPada + 1,
        nextBoundary: boundaries.nakshatra,
      },
      pada,
      yoga: {
        index: indices.yoga,
        number: indices.yoga + 1,
        name: YOGA_NAMES[indices.yoga],
        nextBoundary: boundaries.yoga,
      },
    },

    positions,
    geocentricPositions,
    chart,
    planetaryData: {
      angularRelationships,
      sunAngularSeparations,
      aspects,
      combustion,
    },

    events: {
  sunrise: riseSet.sunrise,
  sunset: riseSet.sunset,
  moonrise: riseSet.moonrise,
  moonset: riseSet.moonset,

  riseSet: riseSet.details,

  localDayBoundaries:
    riseSet.details?.localDayStartUtc &&
    Number.isFinite(
      Date.parse(riseSet.details.localDayStartUtc)
    ) &&
    riseSet.details?.localDayEndUtc &&
    Number.isFinite(
      Date.parse(riseSet.details.localDayEndUtc)
    )
      ? [riseSet.details]
      : [],

  newMoon,
  fullMoon,

  lunationEvents: lunationEventList,
  fullMoonEvents,

  boundaries: Object.entries(boundaries).map(
    ([type, value]) => ({
      type,
      ...(value ?? {
        found: false,
        status: 'NOT_REQUESTED',
        utc: null,
      }),
    })
  ),
},

    capabilities: {
      sunPosition: 'supported',
      moonPosition: 'supported',
      planetaryPositions:
  allPlanetsRequested
    ? ASTRONOMY_BODIES.every((body) => Boolean(positions[body]))
      ? 'supported'
      : 'not_available'
    : requestedBodies.length > 0
      ? requestedBodies.every((body) => Boolean(positions[body]))
        ? 'supported'
        : 'not_available'
      : 'not_requested',
      ascendant: chart.available ? 'supported' : 'not_available',
      midheaven: chart.available ? 'supported' : 'not_available',
      houses: chart.available ? 'supported' : 'not_available',
      angularRelationships: relationshipsRequested ? 'supported' : 'not_requested',
      sunAngularSeparations: separationsRequested ? 'supported' : 'not_requested',
      combustion: separationsRequested ? 'supported' : 'not_requested',
      newMoonEvents:
  !newMoonRequested
    ? 'not_requested'
    : newMoon?.status === 'FOUND' &&
      Number.isFinite(Date.parse(newMoon?.next?.utc))
      ? 'supported'
      : 'not_available',

fullMoonEvents:
  !fullMoonRequested
    ? 'not_requested'
    : fullMoon?.status === 'FOUND' &&
      Number.isFinite(Date.parse(fullMoon?.next?.utc))
      ? 'supported'
      : 'not_available',
      sunrise: riseSet.available ? 'supported' : 'not_available',
      sunset: riseSet.available ? 'supported' : 'not_available',
      moonrise: riseSet.available ? 'supported' : 'not_available',
      moonset: riseSet.available ? 'supported' : 'not_available',
      padaBoundary: settings.includeBoundaries ? boundaries.pada?.found === true ? 'supported' : 'not_available' : 'not_requested', },

    accuracy: {
      reference: null,
      maximumErrorArcseconds: null,
    },

    warnings,
    errors: [],
  };
}


export async function calculateEphemeraEngineResult(
  dateInput,
  options = {}
) {
  const requestedData = normalizeRequestedData(
    options.requestedData
  );

  const raw = await calculateEphemeraPositions(
    dateInput,
    options
  );

  const location = validateLocation(options.location);

  const positionType =
    options.positionType ?? POSITION_TYPES.GEOCENTRIC;

const result = createEmptyResult({
  engine: ENGINE_NAME,
  input: {
    timestampUtc: raw.timestampUtc,
    location,
    timezone: raw.timeZone,
    ayanamsa: 'Lahiri',
    positionType,
    monthSystem: options.monthSystem ?? 'purnimanta',
    nodeMode: options.nodeMode ?? 'true',
    requestedData,
    bodies: options.bodies ?? [],
    executionScope:
      raw.executionScope ??
      options.executionScope ??
      null,
  },
});

  result.requestedData = requestedData;

  result.ayanamsa = {
    system: 'Lahiri',
    value: raw.ayanamsa.value,
  };

  // --------------------------------------------------
  // 1. Planetary positions
  // --------------------------------------------------

   // Map every position actually calculated by the selected engine.
  // Do not assume that every planetary request requires all nine bodies.
  for (const [body, position] of Object.entries(raw.positions ?? {})) {
    if (position) {
      result.positions[body] = position;
    }
  }

  const allPlanetsRequested =
    wantsAllPlanets(requestedData) ||
    wantsChart(requestedData) ||
    wantsRelationships(requestedData) ||
    wantsSeparations(requestedData);
  // --------------------------------------------------
  // 2. Panchang indices
  // --------------------------------------------------

  result.panchangIndices = {
    ...raw.derivedIndices,
  };

  // --------------------------------------------------
  // 3. Chart data
  // --------------------------------------------------

  result.chart = {
    houseSystem: raw.chart?.houseSystem ?? null,
    ascendant: raw.chart?.ascendant ?? null,
    midheaven: raw.chart?.midheaven ?? null,
    houseCusps: raw.chart?.houseCusps ?? [],
    tropicalHouseCusps:
      raw.chart?.tropicalHouseCusps ?? [],
    housePlacements:
      raw.chart?.housePlacements ?? {},
  };

  const chartAvailable =
    raw.chart?.available === true;

  // --------------------------------------------------
  // 4. Planetary data
  // --------------------------------------------------

  const bodyPositions =
    raw.geocentricPositions ?? raw.positions;

  result.planetaryData = {
    speeds: {},
    retrograde: {},
    aspects: raw.planetaryData.aspects ?? [],
    angularRelationships:
      raw.planetaryData.angularRelationships ?? [],
    sunAngularSeparations:
      raw.planetaryData.sunAngularSeparations ?? [],
    combustion: raw.planetaryData.combustion ?? {},
  };

  if (allPlanetsRequested) {
     for (const [body, position] of Object.entries(bodyPositions ?? {})) {
    if (!position) {
      continue;
    }

    if (Number.isFinite(position.siderealSpeed)) {
      result.planetaryData.speeds[body] =
        position.siderealSpeed;

      result.planetaryData.retrograde[body] =
        position.siderealSpeed < 0;
    }
  }
  }

  // --------------------------------------------------
  // 5. Astronomical events
  // --------------------------------------------------

  const riseSetDetails = raw.events.riseSet;
  const eventStatus =
    riseSetDetails?.eventStatus ?? {};

  result.events = {
  sunrise: raw.events.sunrise,
  sunset: raw.events.sunset,
  moonrise: raw.events.moonrise,
  moonset: raw.events.moonset,

  newMoon: raw.events.newMoon,
  fullMoon: raw.events.fullMoon,

  lunationEvents:
    raw.events.lunationEvents ?? [],

  fullMoonEvents:
    raw.events.fullMoonEvents ?? [],

  localDayBoundaries:
    raw.events.localDayBoundaries ?? [],

  boundaries: raw.events.boundaries ?? [],
  eventStatus,
};

  // --------------------------------------------------
  // 6. Accuracy and warnings
  // --------------------------------------------------

  result.accuracy = {
    reference: null,
    maximumErrorArcseconds: null,
    ayanamsaDegrees: raw.ayanamsa.value,
  };

  result.warnings = [...raw.warnings];
  result.errors = [];

  // --------------------------------------------------
  // 7. Position availability
  // --------------------------------------------------

  const allNinePositionsAvailable =
    allPlanetsRequested &&
    ASTRONOMY_BODIES.every((body) => {
      const position = result.positions[body];


      return (
        position &&
        Number.isFinite(position.siderealLongitude) &&
        Number.isFinite(position.tropicalLongitude) &&
        Number.isFinite(position.latitude) &&
        Number.isFinite(position.siderealSpeed) &&
        Number.isFinite(position.tropicalSpeed) &&
        Number.isFinite(position.longitudeSpeed)
      );
    });

  // --------------------------------------------------
  // 8. Rise and set availability
  // --------------------------------------------------

  const locationProvided = Boolean(location);

  const riseSetAvailable =
    locationProvided &&
    Boolean(riseSetDetails) &&
    ['sunrise', 'sunset', 'moonrise', 'moonset'].every(
      (event) => {
        const status = eventStatus[event]?.status;

        return (
          status === 'FOUND' ||
          status === 'NO_EVENT'
        );
      }
    );

  // --------------------------------------------------
  // 9. Panchang boundary availability
  // --------------------------------------------------

  const executionScope =
  options.executionScope ??
  options.options?.executionScope ??
  null;

const boundaryKeys = {
  tithi: ['tithiBoundaries', 'tithiBoundary'],
  karana: ['karanaBoundaries', 'karanaBoundary'],
  nakshatra: ['nakshatraBoundaries', 'nakshatraBoundary'],
  pada: ['padaBoundary', 'nakshatraPadaBoundary'],
  yoga: ['yogaBoundaries', 'yogaBoundary'],
};

const requestedBoundaryTypes = Object.entries(boundaryKeys)
  .filter(([, keys]) => isRequested(requestedData, ...keys))
  .map(([type]) => type);

const boundariesRequested =
  options.includeBoundaries !== false &&
  (
    executionScope
      ? requestedBoundaryTypes.length > 0
      : true
  );

const boundaryTypes = executionScope
  ? requestedBoundaryTypes
  : Object.keys(boundaryKeys);

const boundaryEvents =
  result.events.boundaries;

const boundariesAvailable =
  boundariesRequested &&
  boundaryTypes.length > 0 &&
  boundaryTypes.every((type) => {
    const boundary = boundaryEvents.find(
      (event) => event.type === type
    );

    return (
      boundary?.found === true &&
      boundary.status === 'FOUND' &&
      Number.isFinite(Date.parse(boundary.utc))
    );
  });

  // --------------------------------------------------
  // 10. Chart availability checks
  // --------------------------------------------------

  const ascendantAvailable =
    chartAvailable &&
    Number.isFinite(
      result.chart.ascendant?.siderealLongitude
    );

  const midheavenAvailable =
    chartAvailable &&
    Number.isFinite(
      result.chart.midheaven?.siderealLongitude
    );

  const houseCuspsAvailable =
    chartAvailable &&
    result.chart.houseCusps.length === 12 &&
    result.chart.houseCusps.every(
      (cusp) =>
        Number.isFinite(cusp) &&
        cusp >= 0 &&
        cusp < 360
    );

  const housePlacementsAvailable =
    chartAvailable &&
    ASTRONOMY_BODIES.every((body) => {
      const house =
        result.chart.housePlacements[body];

      return (
        Number.isInteger(house) &&
        house >= 1 &&
        house <= 12
      );
    });

  // --------------------------------------------------
  // 11. Planetary relationship availability
  // --------------------------------------------------

  const relationshipsAvailable =
    result.planetaryData.angularRelationships.length === 36;

  const separationsAvailable =
    result.planetaryData.sunAngularSeparations.length === 8;

  const combustionAvailable =
    ASTRONOMY_BODIES
      .filter((body) => !['sun', 'moon', 'rahu', 'ketu'].includes(body))
      .every((body) =>
        typeof result.planetaryData.combustion[body] === 'boolean'
      );

  // --------------------------------------------------
  // 12. New Moon and Full Moon availability
  // --------------------------------------------------

  const newMoonRequested = isRequested(
    requestedData,
    'newMoonEvents',
    'newMoon'
  );

  const fullMoonRequested = isRequested(
    requestedData,
    'fullMoonEvents',
    'fullMoon'
  );

  const newMoonAvailable =
  newMoonRequested &&
  result.events.lunationEvents.some(
    (event) =>
      event.targetAngleDegrees === 0 &&
      Number.isFinite(Date.parse(event.utc))
  );

const fullMoonAvailable =
  fullMoonRequested &&
  result.events.fullMoonEvents.some(
    (event) =>
      event.targetAngleDegrees === 180 &&
      Number.isFinite(Date.parse(event.utc))
  );

const lunationEventsAvailable =
  result.events.lunationEvents.length > 0;

const fullMoonEventsAvailable =
  result.events.fullMoonEvents.length > 0;
  // --------------------------------------------------
  // 13. Local day boundaries
  // --------------------------------------------------

  const localDayBoundariesAvailable =
  result.events.localDayBoundaries.length > 0 &&
  result.events.localDayBoundaries.every(
    (boundary) =>
      Number.isFinite(
        Date.parse(boundary.localDayStartUtc)
      ) &&
      Number.isFinite(
        Date.parse(boundary.localDayEndUtc)
      )
  );
  // --------------------------------------------------
  // 14. Available data declaration
  // --------------------------------------------------


  result.availableData = {
    // Individual planetary positions
    sun:
      Boolean(result.positions.sun) &&
      Number.isFinite(result.positions.sun.siderealLongitude),

    moon:
      Boolean(result.positions.moon) &&
      Number.isFinite(result.positions.moon.siderealLongitude),

    mars:
      Boolean(result.positions.mars) &&
      Number.isFinite(result.positions.mars.siderealLongitude),

    mercury:
      Boolean(result.positions.mercury) &&
      Number.isFinite(result.positions.mercury.siderealLongitude),

    jupiter:
      Boolean(result.positions.jupiter) &&
      Number.isFinite(result.positions.jupiter.siderealLongitude),

    venus:
      Boolean(result.positions.venus) &&
      Number.isFinite(result.positions.venus.siderealLongitude),

    saturn:
      Boolean(result.positions.saturn) &&
      Number.isFinite(result.positions.saturn.siderealLongitude),

    rahu:
      Boolean(result.positions.rahu) &&
      Number.isFinite(result.positions.rahu.siderealLongitude),

    ketu:
      Boolean(result.positions.ketu) &&
      Number.isFinite(result.positions.ketu.siderealLongitude),

    // Existing position aliases
    sunPosition:
      Boolean(result.positions.sun) &&
      Number.isFinite(result.positions.sun.siderealLongitude),

    moonPosition:
      Boolean(result.positions.moon) &&
      Number.isFinite(result.positions.moon.siderealLongitude),

    planetaryPositions: allNinePositionsAvailable,
    allNinePlanetPositions: allNinePositionsAvailable,

    ayanamsa:
      Number.isFinite(raw.ayanamsa.value),

    // Panchang
    panchangIndices:
      Object.values(result.panchangIndices).length > 0 &&
      Object.values(result.panchangIndices).every(Number.isInteger),

    boundaries: boundariesAvailable,
    panchangBoundaries: boundariesAvailable,

    pada:
  Number.isInteger(result.panchangIndices.pada) &&
  result.panchangIndices.pada >= 0 &&
  result.panchangIndices.pada <= 107,

    // Rise and set
    riseSet: riseSetAvailable,

    sunrise:
      Number.isFinite(Date.parse(raw.events.sunrise)),

    sunset:
      Number.isFinite(Date.parse(raw.events.sunset)),

    moonrise:
      Number.isFinite(Date.parse(raw.events.moonrise)),

    moonset:
      Number.isFinite(Date.parse(raw.events.moonset)),

    // Houses
    ascendant: ascendantAvailable,
    midheaven: midheavenAvailable,

    houses:
      houseCuspsAvailable && housePlacementsAvailable,

    houseCusps: houseCuspsAvailable,
    housePlacements: housePlacementsAvailable,

    // Angular calculations
    angularRelationships: relationshipsAvailable,
    sunAngularSeparations: separationsAvailable,
    combustion: combustionAvailable,

    // Lunation events
newMoon: newMoonAvailable,
fullMoon: fullMoonAvailable,

newMoonEvents: newMoonAvailable,
fullMoonEvents: fullMoonEventsAvailable,

lunationEvents: lunationEventsAvailable,

// Other features
localDayBoundaries: localDayBoundariesAvailable,
timeWindowBoundaries: false,
  };

  // --------------------------------------------------
  // 15. Requested data completeness
  // --------------------------------------------------

  const unsupportedRequests = [];

  if (
    isRequested(requestedData, 'timeWindowBoundaries') ||
    isRequested(requestedData, 'timeWindow')
  ) {
    unsupportedRequests.push(
      'timeWindowBoundaries'
    );
  }

  if (
    isRequested(requestedData, 'localDayBoundaries') &&
    !localDayBoundariesAvailable
  ) {
    unsupportedRequests.push(
      'localDayBoundaries'
    );
  }

  if (
    wantsChart(requestedData) &&
    !(
      ascendantAvailable &&
      midheavenAvailable &&
      houseCuspsAvailable &&
      housePlacementsAvailable
    )
  ) {
    unsupportedRequests.push('chart');
  }

  if (
    allPlanetsRequested &&
    !allNinePositionsAvailable
  ) {
    unsupportedRequests.push(
      'allNinePlanetPositions'
    );
  }

  if (
    wantsRelationships(requestedData) &&
    !relationshipsAvailable
  ) {
    unsupportedRequests.push(
      'angularRelationships'
    );
  }

  if (
    wantsSeparations(requestedData) &&
    !separationsAvailable
  ) {
    unsupportedRequests.push(
      'sunAngularSeparations'
    );
  }

  if (
    wantsSeparations(requestedData) &&
    !combustionAvailable
  ) {
    unsupportedRequests.push('combustion');
  }

  if (
    newMoonRequested &&
    !newMoonAvailable
  ) {
    unsupportedRequests.push('newMoonEvents');
  }

  if (
    fullMoonRequested &&
    !fullMoonAvailable
  ) {
    unsupportedRequests.push('fullMoonEvents');
  }

  if (
    boundariesRequested &&
    !boundariesAvailable
  ) {
    unsupportedRequests.push('boundaries');
  }


  // --------------------------------------------------
  // Additional requested-feature completeness checks
  // --------------------------------------------------

  if (
    isRequested(requestedData, 'planetaryPositions') &&
    !allNinePositionsAvailable
  ) {
    unsupportedRequests.push('planetaryPositions');
  }

  if (
    isRequested(requestedData, 'ascendant', 'lagna') &&
    !ascendantAvailable
  ) {
    unsupportedRequests.push('ascendant');
  }

  if (
    isRequested(requestedData, 'midheaven', 'mc') &&
    !midheavenAvailable
  ) {
    unsupportedRequests.push('midheaven');
  }

  if (
    isRequested(requestedData, 'houseCusps') &&
    !houseCuspsAvailable
  ) {
    unsupportedRequests.push('houseCusps');
  }

  if (
    isRequested(requestedData, 'housePlacements') &&
    !housePlacementsAvailable
  ) {
    unsupportedRequests.push('housePlacements');
  }

  if (
    isRequested(requestedData, 'combustion') &&
    !combustionAvailable
  ) {
    unsupportedRequests.push('combustion');
  }

  if (
    isRequested(requestedData, 'localDayBoundaries') &&
    !localDayBoundariesAvailable
  ) {
    unsupportedRequests.push('localDayBoundaries');
  }


  // --------------------------------------------------
  // 16. Daily Panchang completeness
  // --------------------------------------------------

    const dailyPanchangRequested = isRequested(
    requestedData,
    'dailyPanchang',
    'panchang',
    'riseSet',
    'sunrise',
    'sunset',
    'moonrise',
    'moonset',
    'localDayBoundaries'
  );

  if (
    dailyPanchangRequested &&
    !riseSetAvailable
  ) {
    unsupportedRequests.push('riseSet');
  }

  if (
    dailyPanchangRequested &&
    boundariesRequested &&
    !boundariesAvailable
  ) {
    unsupportedRequests.push('panchangBoundaries');
  }

  // --------------------------------------------------
  // 17. Final status
  // --------------------------------------------------

  const uniqueUnsupportedRequests = [
    ...new Set(unsupportedRequests),
  ];

  if (uniqueUnsupportedRequests.length > 0) {
    result.warnings.push(
      `Requested data unavailable or incomplete: ${uniqueUnsupportedRequests.join(', ')}.`
    );
  }

  const coreComplete =
    result.availableData.sunPosition &&
    result.availableData.moonPosition &&
    result.availableData.ayanamsa &&
    result.availableData.panchangIndices &&
    uniqueUnsupportedRequests.length === 0;

  result.status = coreComplete
    ? RESULT_STATUS.SUCCESS
    : RESULT_STATUS.PARTIAL;

  if (
    !boundariesAvailable &&
    boundariesRequested
  ) {
    result.warnings.push(
      'One or more Panchang boundary events were not found in the configured search window.'
    );
  }

  if (
    dailyPanchangRequested &&
    !riseSetAvailable
  ) {
    result.warnings.push(
      'Daily Panchang rise/set event data is incomplete.'
    );
  }

  // --------------------------------------------------
  // 18. Contract validation
  // --------------------------------------------------

  const validation = validateEngineResult(result);

  if (!validation.valid) {
    throw new Error(
      `Ephemera contract validation failed: ${validation.errors.join(' ')}`
    );
  }

  return result;
}


export function createEphemeraEngine() {
  return {
    name: ENGINE_NAME,
    role: 'independent',

    async calculate(input) {
      if (
        !input ||
        typeof input !== 'object' ||
        typeof input.timestampUtc !== 'string'
      ) {
        throw new TypeError(
          'Ephemera engine requires a valid orchestrator input.'
        );
      }

      return calculateEphemeraEngineResult(
        input.timestampUtc,
        {
          location: input.location ?? null,
          timeZone: input.timezone ?? DEFAULT_TIME_ZONE,
          ayanamsa: input.ayanamsa ?? 'Lahiri',
          monthSystem: input.monthSystem ?? 'purnimanta',
          positionType: input.positionType ?? POSITION_TYPES.GEOCENTRIC,
          nodeMode: input.nodeMode ?? 'true',
          requestedData: input.requestedData ?? {},
          bodies: input.bodies ?? [],
          includeBoundaries: input.includeBoundaries ?? true,
          searchLimitDays: input.searchLimitDays,
          searchStepMinutes: input.searchStepMinutes,
          toleranceMs: input.toleranceMs,
          executionScope:
  input.executionScope ??
  input.options?.executionScope ??
  null,
        }
      );
    },
  };
}
