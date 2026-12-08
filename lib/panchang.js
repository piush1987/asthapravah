
import * as Astronomy from "astronomy-engine";
import { getNakshatraAt, getYogaKaranaAt,} from "./astronomy/nakshatraEngine.js";
import { getTithiAt } from "./astronomy/tithiEngine.js";

const TIME_ZONE = "Asia/Kolkata";
const DAY_MS = 24 * 60 * 60 * 1000;

// अज्ञात ऊँचाई पर गणना के लिए समुद्र तल का आंतरिक अनुमान।
// इसे वास्तविक या मापी गई ऊँचाई के रूप में प्रदर्शित न करें।
const UNKNOWN_ELEVATION_FOR_CALCULATION = 0;

export const DEFAULT_PANCHANG_LOCATION = {
  id: "ambedkar-nagar-default",
  name: "अंबेडकर नगर",
  type: "जिला",
  tehsil: "",
  district: "अंबेडकर नगर",
  state: "उत्तर प्रदेश",
  admin1: "उत्तर प्रदेश",
  admin2: "अंबेडकर नगर",
  country: "भारत",
  displayName: "अंबेडकर नगर, उत्तर प्रदेश",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  elevationKnown: true,
  source: "AsthaPravah Default",
};

function cleanText(value, maxLength = 100) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

export function normalizePanchangLocation(input) {
  if (!input || typeof input !== "object") {
    return { ...DEFAULT_PANCHANG_LOCATION };
  }

  const latitude = Number(input.latitude);
  const longitude = Number(input.longitude);

  const hasElevation =
    input.elevation !== null &&
    input.elevation !== undefined &&
    input.elevation !== "";

  const elevation = hasElevation
    ? Number(input.elevation)
    : null;

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180 ||
    (
      hasElevation &&
      (
        !Number.isFinite(elevation) ||
        elevation < -500 ||
        elevation > 9000
      )
    )
  ) {
    throw new Error("चुने गए स्थान के निर्देशांक अमान्य हैं।");
  }

  const name =
    cleanText(input.name) ||
    DEFAULT_PANCHANG_LOCATION.name;

  const type = cleanText(input.type);

  const tehsil = cleanText(input.tehsil);

  const district =
    cleanText(input.district) ||
    cleanText(input.admin2);

  const state =
    cleanText(input.state) ||
    cleanText(input.admin1);

  const admin1 =
    cleanText(input.admin1) || state;

  const admin2 =
    cleanText(input.admin2) || district;

  const country =
    cleanText(input.country, 60) || "भारत";

  const displayName =
    cleanText(input.displayName, 200) ||
    [
      name,
      tehsil,
      district,
      state,
      country,
    ]
      .filter(Boolean)
      .join(", ");

  return {
    id: cleanText(input.id),
    name,
    type,
    tehsil,
    district,
    state,
    admin1,
    admin2,
    country,
    displayName,
    latitude,
    longitude,

    // अज्ञात ऊँचाई null ही रहेगी।
    elevation,

    elevationKnown: hasElevation,

    source: cleanText(input.source, 100),
  };
}

const MONTH_NAMES = [
  "चैत्र",
  "वैशाख",
  "ज्येष्ठ",
  "आषाढ़",
  "श्रावण",
  "भाद्रपद",
  "आश्विन",
  "कार्तिक",
  "मार्गशीर्ष",
  "पौष",
  "माघ",
  "फाल्गुन",
];

const TITHI_NAMES = [
  "प्रतिपदा",
  "द्वितीया",
  "तृतीया",
  "चतुर्थी",
  "पंचमी",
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
  "प्रतिपदा",
  "द्वितीया",
  "तृतीया",
  "चतुर्थी",
  "पंचमी",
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

function normalizeDegrees(value) {
  return ((value % 360) + 360) % 360;
}

function getDateParts(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  return Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );
}

function getLocalDateString(date) {
  const parts = getDateParts(date);

  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function getIndiaToday() {
  return getLocalDateString(new Date());
}

function parseLocalDate(dateString) {
  if (
    typeof dateString !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dateString)
  ) {
    throw new Error("Invalid date format. Expected YYYY-MM-DD.");
  }

  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(`${dateString}T00:00:00+05:30`);

  if (
    Number.isNaN(date.getTime()) ||
    getLocalDateString(date) !== dateString
  ) {
    throw new Error("Invalid Indian calendar date.");
  }

  return { year, month, day, date };
}

export function getEnglishDate(dateString) {
  const { date } = parseLocalDate(dateString);

  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(date);
}

// Existing approximate Lahiri calculation.
// Retained for existing solar-sign / lunar-month logic.
function getLahiriAyanamsa(date) {
  const parts = getDateParts(date);

  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);

  const decimalYear =
    year + (month - 1) / 12 + (day - 1) / 365.2422;

  const centuries = (decimalYear - 2000) / 100;

  return (
    23.853055 +
    1.396971 * centuries +
    0.0003086 * centuries * centuries
  );
}

function getSiderealSunLongitude(date) {
  const sun = Astronomy.SunPosition(date);

  return normalizeDegrees(
    sun.elon - getLahiriAyanamsa(date)
  );
}

function getSiderealSunSign(date) {
  return Math.floor(getSiderealSunLongitude(date) / 30);
}

function findMoonPhase(phase, startDate, searchDays) {
  const result = Astronomy.SearchMoonPhase(
    phase,
    startDate,
    searchDays
  );

  if (!result || !result.date) {
    throw new Error(
      `Could not find Moon phase ${phase} within ${searchDays} days.`
    );
  }

  return result;
}

function getSunrise(date, location) {
  const calculationElevation =
    location.elevationKnown
      ? location.elevation
      : UNKNOWN_ELEVATION_FOR_CALCULATION;

  const observer = new Astronomy.Observer(
    location.latitude,
    location.longitude,
    calculationElevation
  );

  const result = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    +1,
    date,
    2
  );

  if (!result || !result.date) {
    throw new Error(
      "Sunrise calculation failed for selected location."
    );
  }

  return result.date;
}

function getSunset(sunrise, location) {
  const calculationElevation =
    location.elevationKnown
      ? location.elevation
      : UNKNOWN_ELEVATION_FOR_CALCULATION;

  const observer = new Astronomy.Observer(
    location.latitude,
    location.longitude,
    calculationElevation
  );

  // सूर्योदय के तुरंत बाद से अगला सूर्यास्त खोजें।
  const searchStart = new Date(
    sunrise.getTime() + 1000
  );

  const result = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    -1,
    searchStart,
    1
  );

  if (!result || !result.date) {
    throw new Error(
      "Sunset calculation failed for selected location."
    );
  }

  return result.date;
}


function getMoonrise(date, location, dateString) {
  const calculationElevation =
    location.elevationKnown
      ? location.elevation
      : UNKNOWN_ELEVATION_FOR_CALCULATION;

  const observer = new Astronomy.Observer(
    location.latitude,
    location.longitude,
    calculationElevation
  );

  const result = Astronomy.SearchRiseSet(
    Astronomy.Body.Moon,
    observer,
    +1,
    date,
    1
  );

  if (!result || !result.date) {
    return null;
  }

  // केवल चुनी हुई भारतीय तारीख का समय स्वीकार करें।
  if (getLocalDateString(result.date) !== dateString) {
    return null;
  }

  return result.date;
}

function getMoonset(date, location, dateString) {
  const calculationElevation =
    location.elevationKnown
      ? location.elevation
      : UNKNOWN_ELEVATION_FOR_CALCULATION;

  const observer = new Astronomy.Observer(
    location.latitude,
    location.longitude,
    calculationElevation
  );

  const result = Astronomy.SearchRiseSet(
    Astronomy.Body.Moon,
    observer,
    -1,
    date,
    1
  );

  if (!result || !result.date) {
    return null;
  }

  // केवल चुनी हुई भारतीय तारीख का समय स्वीकार करें।
  if (getLocalDateString(result.date) !== dateString) {
    return null;
  }

  return result.date;
}


function getVara(dateString) {
  const { date } = parseLocalDate(dateString);

  const englishDay = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: TIME_ZONE,
  }).format(date);

  const VARA_NAMES = {
    Sunday: "रविवार",
    Monday: "सोमवार",
    Tuesday: "मंगलवार",
    Wednesday: "बुधवार",
    Thursday: "गुरुवार",
    Friday: "शुक्रवार",
    Saturday: "शनिवार",
  };

  const VARA_ENGLISH_NAMES = {
    Sunday: "Sunday",
    Monday: "Monday",
    Tuesday: "Tuesday",
    Wednesday: "Wednesday",
    Thursday: "Thursday",
    Friday: "Friday",
    Saturday: "Saturday",
  };

  return {
    index: [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ].indexOf(englishDay),

    name: VARA_NAMES[englishDay],
    nameEnglish: VARA_ENGLISH_NAMES[englishDay],
  };
}



function getLunarMonth(sunrise) {
  // किसी दिए गए समय से पहले या उसी समय की
  // सबसे हाल की Moon Phase घटना खोजें।
  function findPreviousPhase(phase, referenceDate) {
    const searchStart = new Date(
      referenceDate.getTime() - 35 * DAY_MS
    );

    let searchCursor = searchStart;
    let previousEvent = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const candidate = findMoonPhase(
        phase,
        searchCursor,
        35
      );

      if (
        candidate.date.getTime() <=
        referenceDate.getTime()
      ) {
        previousEvent = candidate;

        searchCursor = new Date(
          candidate.date.getTime() + 1000
        );
      } else {
        break;
      }
    }

    if (!previousEvent) {
      throw new Error(
        `Previous Moon phase ${phase} could not be found.`
      );
    }

    return previousEvent;
  }

  // सूर्योदय तक की पिछली और अगली अमावस्या।
  const previousNewMoon = findPreviousPhase(
    0,
    sunrise
  );

  const nextNewMoon = findMoonPhase(
    0,
    new Date(sunrise.getTime() + 1000),
    35
  );

  // सूर्योदय तक की पिछली और अगली पूर्णिमा।
  const previousFullMoon = findPreviousPhase(
    180,
    sunrise
  );

  const nextFullMoon = findMoonPhase(
    180,
    new Date(sunrise.getTime() + 1000),
    35
  );

  // वर्तमान अमांत चंद्र-मास की पूर्णिमा।
  const amantaFullMoon = findMoonPhase(
    180,
    previousNewMoon.date,
    35
  );

  if (
    amantaFullMoon.date.getTime() >=
    nextNewMoon.date.getTime()
  ) {
    throw new Error(
      "Full Moon was not found inside the current Amanta month."
    );
  }

  // अमांत मास का नाम उसकी अमावस्या-से-अमावस्या
  // अवधि की पूर्णिमा के आधार पर।
  const amantaMonthIndex =
    (getSiderealSunSign(amantaFullMoon.date) + 1) % 12;

  // पूर्णिमांत मास का नाम पिछली पूर्णिमा के आधार पर।
  const purnimantaMonthIndex =
    (getSiderealSunSign(previousFullMoon.date) + 1) % 12;

  // अमांत अधिक मास की जाँच:
  // दो अमावस्याओं के बीच सूर्य राशि परिवर्तन हुआ या नहीं।
  const beforeNextNewMoon = new Date(
    nextNewMoon.date.getTime() - 1000
  );

  const amantaPreviousSunSign =
    getSiderealSunSign(previousNewMoon.date);

  const amantaNextSunSign =
    getSiderealSunSign(beforeNextNewMoon);

  const amantaIsAdhikMaas =
    amantaPreviousSunSign === amantaNextSunSign;

  // पूर्णिमांत चक्र की अधिक मास स्थिति।
  const purnimantaCycleNewMoon =
    findPreviousPhase(0, previousFullMoon.date);

  const purnimantaCycleNextNewMoon =
    findMoonPhase(
      0,
      new Date(previousFullMoon.date.getTime() + 1000),
      35
    );

  const purnimantaCycleEnd = new Date(
    purnimantaCycleNextNewMoon.date.getTime() - 1000
  );

  const purnimantaPreviousSunSign =
    getSiderealSunSign(
      purnimantaCycleNewMoon.date
    );

  const purnimantaNextSunSign =
    getSiderealSunSign(purnimantaCycleEnd);

  const purnimantaIsAdhikMaas =
    purnimantaPreviousSunSign ===
    purnimantaNextSunSign;

  const amanta = {
    monthIndex: amantaMonthIndex,
    month: MONTH_NAMES[amantaMonthIndex],
    isAdhikMaas: amantaIsAdhikMaas,
  };

  const purnimanta = {
    monthIndex: purnimantaMonthIndex,
    month: MONTH_NAMES[purnimantaMonthIndex],
    isAdhikMaas: purnimantaIsAdhikMaas,
  };

  return {
    // अभी पुराने API का default व्यवहार सुरक्षित है।
    // Purnimanta को default बनाने का बदलाव
    // API और UI के साथ समन्वय में करेंगे।
    monthIndex: amanta.monthIndex,
    month: amanta.month,
    isAdhikMaas: amanta.isAdhikMaas,

    amanta,
    purnimanta,

    previousNewMoon: previousNewMoon.date.toISOString(),
    fullMoon: amantaFullMoon.date.toISOString(),
    nextNewMoon: nextNewMoon.date.toISOString(),

    previousFullMoon: previousFullMoon.date.toISOString(),
    nextFullMoon: nextFullMoon.date.toISOString(),
  };
}



function getVikramSamvat(year, monthIndex) {
  return year + (monthIndex >= 10 ? 56 : 57);
}

function formatLocalTime(date) {
  return new Intl.DateTimeFormat("hi-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: TIME_ZONE,
  }).format(date);
}


export async function getPanchang(
  dateString,
  locationInput = DEFAULT_PANCHANG_LOCATION
) {
  const { year, date } = parseLocalDate(dateString);

  const location = normalizePanchangLocation(locationInput);

  // Sunrise and sunset use the exact selected coordinates.
  const sunrise = getSunrise(date, location);
  const sunset = getSunset(sunrise, location);

  const moonrise = getMoonrise(
    date,
    location,
    dateString
  );

  const moonset = getMoonset(
    date,
    location,
    dateString
  );

  // Calculate Panchang elements at local sunrise.
  const tithi = getTithiAt(sunrise, TIME_ZONE);
  const vara = getVara(dateString);

  const lunarMonth = getLunarMonth(sunrise);

  const yogaKarana = await getYogaKaranaAt(
    sunrise,
    TIME_ZONE
  );

  const nakshatra = await getNakshatraAt(
    sunrise,
    TIME_ZONE
  );

  // Purnimanta is the official default month system.
  const purnimanta = lunarMonth.purnimanta;
  const amanta = lunarMonth.amanta;

  const vikramSamvat = getVikramSamvat(
    year,
    purnimanta.monthIndex
  );

  const sunriseTime = formatLocalTime(sunrise);
  const sunsetTime = formatLocalTime(sunset);

  const moonriseTime = moonrise
    ? formatLocalTime(moonrise)
    : null;

  const moonsetTime = moonset
    ? formatLocalTime(moonset)
    : null;

  const display =
    `विक्रम संवत ${vikramSamvat} · ` +
    `${purnimanta.isAdhikMaas ? "अधिक " : ""}` +
    `${purnimanta.month} · ` +
    `${tithi.paksha} · ${tithi.name}`;

  return {
    date: dateString,
    location: location.displayName,
    selectedLocation: location,
    timeZone: TIME_ZONE,
    vikramSamvat,
    sunrise: sunriseTime,
    sunset: sunsetTime,
    moonrise: moonriseTime,
    moonset: moonsetTime,

    // Official default: Purnimanta.
    monthSystem: "purnimanta",

    month: purnimanta.month,
    monthIndex: purnimanta.monthIndex,
    isAdhikMaas: purnimanta.isAdhikMaas,

    // Both month systems are independently available.
    purnimanta: {
      month: purnimanta.month,
      monthIndex: purnimanta.monthIndex,
      isAdhikMaas: purnimanta.isAdhikMaas,
    },

    amanta: {
      month: amanta.month,
      monthIndex: amanta.monthIndex,
      isAdhikMaas: amanta.isAdhikMaas,
    },

    paksha: tithi.paksha,

    tithi: tithi.name,
    tithiIndex: tithi.tithiIndex,
    tithiNumber: tithi.tithiNumber,
    tithiDisplayName: tithi.displayName,
    tithiNextTransition: tithi.nextTransition,

    vara,

    yoga: {
      index: yogaKarana.yoga.index,
      number: yogaKarana.yoga.number,
      name: yogaKarana.yoga.name,
      angle: yogaKarana.yoga.angle,
      nextTransition: yogaKarana.yoga.nextTransition,
    },

    karana: {
      index: yogaKarana.karana.index,
      number: yogaKarana.karana.number,
      name: yogaKarana.karana.name,
      elongation: yogaKarana.karana.elongation,
      nextTransition: yogaKarana.karana.nextTransition,
    },

    nakshatra: {
      index: nakshatra.nakshatraIndex,
      number: nakshatra.nakshatraNumber,
      nameHindi: nakshatra.nameHindi,
      nameEnglish: nakshatra.nameEnglish,
      displayName: nakshatra.displayName,
      pada: nakshatra.pada,

      siderealLongitude: nakshatra.siderealLongitude,
      ayanamsa: nakshatra.ayanamsa,

      nextPadaTransition:
        nakshatra.nextPadaTransition,

      nextNakshatraTransition:
        nakshatra.nextNakshatraTransition,
    },

    display,

    calculation: {
      previousNewMoon: lunarMonth.previousNewMoon,
      fullMoon: lunarMonth.fullMoon,
      nextNewMoon: lunarMonth.nextNewMoon,

      previousFullMoon: lunarMonth.previousFullMoon,
      nextFullMoon: lunarMonth.nextFullMoon,

      nakshatraCalculationTime: sunrise.toISOString(),
      nakshatraAyanamsaSystem: nakshatra.ayanamsaSystem,
      nakshatraCoordinateSystem: nakshatra.coordinateSystem,

      locationLatitude: location.latitude,
      locationLongitude: location.longitude,

      // वास्तविक ऊँचाई अज्ञात हो तो null लौटाएँ।
      locationElevation: location.elevation,
      locationElevationKnown: location.elevationKnown,

      elevationUsedForCalculation:
        location.elevationKnown
          ? location.elevation
          : UNKNOWN_ELEVATION_FOR_CALCULATION,
    },
  };
}
