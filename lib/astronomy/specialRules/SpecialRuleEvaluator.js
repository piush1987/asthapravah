
const STATUS = Object.freeze({
  CONFIRMED: "confirmed",
  PENDING: "pending",
  NOT_APPLICABLE: "not-applicable",
  UNSUPPORTED: "unsupported",
});

const SPECIAL_DATA = "specialRuleData";

function result(status, reason, details = {}) {
  return { status, reason, ...details };
}

function readPath(source, path) {
  return path.reduce((value, key) => value?.[key], source);
}

function parseUtc(value) {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function readConfirmedTimestamp(value) {
  if (!value || typeof value !== "object") {
    return null;
  }

  if (value.status !== "FOUND") {
    return null;
  }

  return parseUtc(value.utc);
}

function readEventTimestamp(astronomy, name) {
  const event = astronomy?.events?.[name];

  if (!event || event.status !== "FOUND") {
    return null;
  }

  return parseUtc(event.utc);
}

function readSpecialTimestamp(astronomy, name) {
  return readConfirmedTimestamp(
    astronomy?.[SPECIAL_DATA]?.[name]
  );
}


const ZODIAC_SIGNS = Object.freeze([
  Object.freeze({ english: "aries", hindi: "मेष" }),
  Object.freeze({ english: "taurus", hindi: "वृषभ" }),
  Object.freeze({ english: "gemini", hindi: "मिथुन" }),
  Object.freeze({ english: "cancer", hindi: "कर्क" }),
  Object.freeze({ english: "leo", hindi: "सिंह" }),
  Object.freeze({ english: "virgo", hindi: "कन्या" }),
  Object.freeze({ english: "libra", hindi: "तुला" }),
  Object.freeze({ english: "scorpio", hindi: "वृश्चिक" }),
  Object.freeze({ english: "sagittarius", hindi: "धनु" }),
  Object.freeze({ english: "capricorn", hindi: "मकर" }),
  Object.freeze({ english: "aquarius", hindi: "कुंभ" }),
  Object.freeze({ english: "pisces", hindi: "मीन" }),
]);


function normalizeSolarIngressSign(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  const matchedIndex = ZODIAC_SIGNS.findIndex(
    (item) =>
      item.english === normalized ||
      item.hindi === normalized
  );

  return matchedIndex >= 0 ? matchedIndex : null;
}

function getSolarIngressSign(astronomy) {
  const ingress = astronomy?.[SPECIAL_DATA]?.solarIngress;

  if (!ingress || typeof ingress !== "object") {
    return {
      valid: false,
      sign: null,
      index: null,
      reason: "SOLAR_INGRESS_NOT_AVAILABLE",
    };
  }

  const hasSign =
    typeof ingress.sign === "string" &&
    ingress.sign.trim().length > 0;

  const hasIndex =
    ingress.toSignIndex !== undefined &&
    ingress.toSignIndex !== null;

  const signIndex = hasSign
    ? normalizeSolarIngressSign(ingress.sign)
    : null;

  const index = hasIndex
    ? ingress.toSignIndex
    : null;

  if (hasSign && signIndex === null) {
    return {
      valid: false,
      sign: null,
      index: null,
      reason: "SOLAR_INGRESS_SIGN_INVALID",
    };
  }

  if (
    hasIndex &&
    (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= ZODIAC_SIGNS.length
    )
  ) {
    return {
      valid: false,
      sign: null,
      index: null,
      reason: "SOLAR_INGRESS_INDEX_INVALID",
    };
  }

  if (
    hasSign &&
    hasIndex &&
    signIndex !== index
  ) {
    return {
      valid: false,
      sign: null,
      index: null,
      reason: "SOLAR_INGRESS_SIGN_INDEX_CONFLICT",
    };
  }

  const resolvedIndex = hasSign
    ? signIndex
    : hasIndex
      ? index
      : null;

  if (resolvedIndex === null) {
    return {
      valid: false,
      sign: null,
      index: null,
      reason: "SOLAR_INGRESS_SIGN_NOT_AVAILABLE",
    };
  }

  return {
    valid: true,
    sign: ZODIAC_SIGNS[resolvedIndex].english,
    index: resolvedIndex,
    reason: null,
  };
}


function readSpecialPeriod(astronomy, name) {
  const value = astronomy?.[SPECIAL_DATA]?.[name];

  if (!value || value.status !== "FOUND") {
    return null;
  }

  const start = parseUtc(value.startUtc);
  const end = parseUtc(value.endUtc);

  if (
    start === null ||
    end === null ||
    end <= start
  ) {
    return null;
  }

  return { start, end };
}

function getTithiIndex(astronomy) {
  const index =
    astronomy?.tithi?.index ??
    astronomy?.tithiIndex;

  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > 29
  ) {
    return null;
  }

  // Preserve the zero-based astronomy index.
  // Rule catalog tithi values currently use the same convention.
  return index;
}

function getTithiInterval(astronomy) {
  const start = readSpecialTimestamp(
    astronomy,
    "tithiStart"
  );

  const end = readSpecialTimestamp(
    astronomy,
    "tithiEnd"
  );

  if (
    start === null ||
    end === null ||
    end <= start
  ) {
    return null;
  }

  return { start, end };
}

function getPaksha(astronomy) {
  const value =
    astronomy?.tithi?.paksha ??
    astronomy?.paksha;

  return typeof value === "string"
    ? value.toLowerCase()
    : null;
}


function normalizeLunarMonth(value) {
  if (value && typeof value === "object") {
    value =
      value.name ??
      value.lunarMonth ??
      value.monthName ??
      value.displayName ??
      null;
  }

  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  const aliases = {
    chaitra: ["chaitra", " चैत्र", "चैत्र"],
    vaishakha: ["vaishakha", "vaisakha", "वैशाख"],
    jyeshtha: ["jyeshtha", "ज्येष्ठ"],
    ashadha: ["ashadha", "आषाढ़", "आषाढ"],
    shravana: ["shravana", "श्रावण", "सावन"],
    bhadrapada: ["bhadrapada", "भाद्रपद", "भादो"],
    ashwin: ["ashwin", "ashvina", "आश्विन", "क्वार"],
    kartika: ["kartika", "कार्तिक"],
    margashirsha: ["margashirsha", "मार्गशीर्ष", "अगहन"],
    pausha: ["pausha", "पौष"],
    magha: ["magha", "माघ"],
    phalguna: ["phalguna", "फाल्गुन"],
  };

  for (const [canonical, names] of Object.entries(aliases)) {
    if (names.includes(normalized)) {
      return canonical;
    }
  }

  return normalized;
}

function getLunarMonth(
  astronomy,
  monthSystem = "purnimanta"
) {
  const month = astronomy?.month;
  const monthSystems = astronomy?.monthSystems;

  const hasMonthSystems =
    monthSystems &&
    typeof monthSystems === "object" &&
    !Array.isArray(monthSystems);

  const hasExplicitMonthSystem =
    month &&
    typeof month === "object" &&
    (
      Object.prototype.hasOwnProperty.call(month, "purnimanta") ||
      Object.prototype.hasOwnProperty.call(month, "amanta")
    );

  const hasExplicitSystems =
    hasExplicitMonthSystem || hasMonthSystems;

  let selectedMonth;

  if (
    month &&
    typeof month === "object" &&
    Object.prototype.hasOwnProperty.call(month, monthSystem)
  ) {
    selectedMonth = month[monthSystem];
  } else if (
    hasMonthSystems &&
    Object.prototype.hasOwnProperty.call(monthSystems, monthSystem)
  ) {
    selectedMonth = monthSystems[monthSystem];
  } else if (
    Object.prototype.hasOwnProperty.call(astronomy ?? {}, monthSystem)
  ) {
    selectedMonth = astronomy[monthSystem];
  } else if (hasExplicitSystems) {
    // Explicit month-system data exists, but the requested
    // system is unavailable. Never substitute the other system.
    return null;
  } else {
    // Legacy compatibility when no separate month systems exist.
    selectedMonth =
      month?.name ??
      month?.lunarMonth ??
      astronomy?.lunarMonth ??
      null;
  }

  return normalizeLunarMonth(selectedMonth);
}


function getLocalDate(timestamp, timezone) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(timestamp));

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value])
    );

    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    return null;
  }
}

function getLocalDateBoundary(date, timezone) {
  if (!validateDateAndTimezone(date, timezone)) {
    return null;
  }

  const [year, month, day] = date.split("-").map(Number);

  const targetUtc = Date.UTC(
    year,
    month - 1,
    day,
    0,
    0,
    0,
    0
  );

  let guess = targetUtc;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value])
    );

    const representedUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second)
    );

    const difference = targetUtc - representedUtc;

    guess += difference;

    if (difference === 0) {
      return guess;
    }
  }

  return getLocalDate(guess, timezone) === date
    ? guess
    : null;
}

function getLocalDateRange(date, timezone) {
  const start = getLocalDateBoundary(date, timezone);

  if (start === null) {
    return null;
  }

  const [year, month, day] = date.split("-").map(Number);
  const nextDate = new Date(
    Date.UTC(year, month - 1, day + 1)
  ).toISOString().slice(0, 10);

  const end = getLocalDateBoundary(nextDate, timezone);

  if (end === null || end <= start) {
    return null;
  }

  return { start, end };
}

function validateDateAndTimezone(date, timezone) {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return false;
  }

  const parsed = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    return false;
  }

  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    }).format(parsed);

    return true;
  } catch {
    return false;
  }
}

function getRequiredData(rule) {
  const required = Array.isArray(rule.requires)
    ? rule.requires
    : [];

  return [...new Set(required)];
}

function isRequiredDataAvailable(astronomy, key) {
  if (key === "tithiStart" || key === "tithiEnd") {
    return readSpecialTimestamp(astronomy, key) !== null;
  }

  if (
    key === "sunrise" ||
    key === "sunset" ||
    key === "moonrise" ||
    key === "moonset"
  ) {
    return readEventTimestamp(astronomy, key) !== null;
  }

  if (
    key === "nishithaMuhurta" ||
    key === "pradoshaMuhurta" ||
    key === "madhyahnaMuhurta" ||
    key === "ghatasthapanaMuhurta" ||
    key === "daytimePeriod" ||
    key === "paranaWindow"
  ) {
    return readSpecialPeriod(astronomy, key) !== null;
  }

  if (
    key === "bhadraStart" ||
    key === "bhadraEnd" ||
    key === "midnight" ||
    key === "ingressTime"
  ) {
    return readSpecialTimestamp(astronomy, key) !== null;
  }

  if (key === "solarIngress") {
    return getSolarIngressSign(astronomy).valid;
  }

  if (key === "solarMonth") {
    return Boolean(astronomy?.solarMonth);
  }

  if (key === "nakshatra") {
    return Boolean(astronomy?.nakshatra);
  }

  if (key === "adhikaMasaRules") {
    return astronomy?.[SPECIAL_DATA]?.adhikaMasaRules != null;
  }

  if (key === "regionalObservance") {
    return astronomy?.[SPECIAL_DATA]?.regionalObservance != null;
  }

  return false;
}

function findMissingData(astronomy, required) {
  return required.filter(
    (key) => !isRequiredDataAvailable(astronomy, key)
  );
}

function validateRuleCriteria(
  rule,
  astronomy,
  monthSystem = "purnimanta"
) {
  if (Number.isInteger(rule.tithi)) {
    const actual = getTithiIndex(astronomy);

    if (actual === null) {
      return result(
        STATUS.PENDING,
        "TITHI_INDEX_NOT_AVAILABLE"
      );
    }

    if (actual !== rule.tithi) {
      return result(
        STATUS.NOT_APPLICABLE,
        "TITHI_DOES_NOT_MATCH"
      );
    }
  }

  if (rule.paksha) {
    const actual = getPaksha(astronomy);

    if (!actual) {
      return result(
        STATUS.PENDING,
        "PAKSHA_NOT_AVAILABLE"
      );
    }

    if (actual !== String(rule.paksha).toLowerCase()) {
      return result(
        STATUS.NOT_APPLICABLE,
        "PAKSHA_DOES_NOT_MATCH"
      );
    }
  }

   if (rule.month) {
    const actual = getLunarMonth(
      astronomy,
      monthSystem
    );

    if (!actual) {
      return result(
        STATUS.PENDING,
        "LUNAR_MONTH_NOT_AVAILABLE",
        { monthSystem }
      );
    }

    const expected = normalizeLunarMonth(rule.month);

    if (actual !== expected) {
      return result(
        STATUS.NOT_APPLICABLE,
        "LUNAR_MONTH_DOES_NOT_MATCH",
        {
          expectedMonth: expected,
          actualMonth: actual,
          monthSystem,
        }
      );
    }
  }

  return null;
}

function validateInstantDate(
  instant,
  date,
  timezone,
  reason
) {
  if (getLocalDate(instant, timezone) !== date) {
    return result(
      STATUS.NOT_APPLICABLE,
      reason
    );
  }

  return null;
}

function evaluateTithiAtInstant(
  astronomy,
  instant,
  date,
  timezone
) {
  const dateCheck = validateInstantDate(
    instant,
    date,
    timezone,
    "REQUIRED_INSTANT_IS_ON_DIFFERENT_LOCAL_DATE"
  );

  if (dateCheck) {
    return dateCheck;
  }

  const interval = getTithiInterval(astronomy);

  if (!interval) {
    return result(
      STATUS.PENDING,
      "VALID_TITHI_INTERVAL_NOT_AVAILABLE"
    );
  }

  const matches =
    instant >= interval.start &&
    instant < interval.end;

  return result(
    matches ? STATUS.CONFIRMED : STATUS.NOT_APPLICABLE,
    matches
      ? "TITHI_PRESENT_AT_REQUIRED_INSTANT"
      : "TITHI_NOT_PRESENT_AT_REQUIRED_INSTANT",
    {
      matchedInstantUtc: new Date(instant).toISOString(),
    }
  );
}

function evaluateSunsetTithiAndBhadra(
  astronomy,
  date,
  timezone
) {
  const sunset = readEventTimestamp(
    astronomy,
    "sunset"
  );

  const bhadraStart = readSpecialTimestamp(
    astronomy,
    "bhadraStart"
  );

  const bhadraEnd = readSpecialTimestamp(
    astronomy,
    "bhadraEnd"
  );

  const tithiInterval = getTithiInterval(astronomy);

  if (
    sunset === null ||
    bhadraStart === null ||
    bhadraEnd === null ||
    bhadraEnd <= bhadraStart
  ) {
    return result(
      STATUS.PENDING,
      "SUNSET_OR_VALID_BHADRA_INTERVAL_NOT_AVAILABLE"
    );
  }

  if (!tithiInterval) {
    return result(
      STATUS.PENDING,
      "VALID_TITHI_INTERVAL_NOT_AVAILABLE"
    );
  }

  const sunsetDateCheck = validateInstantDate(
    sunset,
    date,
    timezone,
    "SUNSET_IS_ON_DIFFERENT_LOCAL_DATE"
  );

  if (sunsetDateCheck) {
    return sunsetDateCheck;
  }

  const {
    start: tithiStart,
    end: tithiEnd,
  } = tithiInterval;

  // अनुष्ठान सूर्यास्त और अपेक्षित तिथि,
  // दोनों के शुरू होने के बाद ही संभव है।
  const ritualWindowStart = Math.max(
    sunset,
    tithiStart
  );

  if (ritualWindowStart >= tithiEnd) {
    return result(
      STATUS.NOT_APPLICABLE,
      "REQUIRED_TITHI_DOES_NOT_CONTINUE_AFTER_SUNSET",
      {
        sunsetUtc: new Date(sunset).toISOString(),
        tithiStartUtc: new Date(tithiStart).toISOString(),
        tithiEndUtc: new Date(tithiEnd).toISOString(),
      }
    );
  }

  const bhadraAtSunset =
    sunset >= bhadraStart &&
    sunset < bhadraEnd;

  const bhadraAtRitualWindowStart =
    ritualWindowStart >= bhadraStart &&
    ritualWindowStart < bhadraEnd;

  // यदि अपेक्षित तिथि शुरू होते समय भद्रा चल रही है,
  // तो भद्रा समाप्ति के बाद का समय जाँचें।
  const ritualInstant = bhadraAtRitualWindowStart
    ? bhadraEnd
    : ritualWindowStart;

  // भद्रा समाप्त होने तक अपेक्षित तिथि भी समाप्त हो गई,
  // तो कोई वैध अनुष्ठान समय उपलब्ध नहीं है।
  if (
    ritualInstant < tithiStart ||
    ritualInstant >= tithiEnd
  ) {
    return result(
      STATUS.NOT_APPLICABLE,
      "NO_REQUIRED_TITHI_WINDOW_AVAILABLE_AFTER_BHADRA",
      {
        bhadraAtSunset,
        bhadraAtRitualWindowStart,
        sunsetUtc: new Date(sunset).toISOString(),
        bhadraStartUtc: new Date(bhadraStart).toISOString(),
        bhadraEndUtc: new Date(bhadraEnd).toISOString(),
        tithiStartUtc: new Date(tithiStart).toISOString(),
        tithiEndUtc: new Date(tithiEnd).toISOString(),
        ritualInstantUtc: new Date(ritualInstant).toISOString(),
      }
    );
  }

  return result(
    STATUS.CONFIRMED,
    bhadraAtRitualWindowStart
      ? "TITHI_PRESENT_AFTER_BHADRA_END"
      : "TITHI_PRESENT_AFTER_SUNSET_OUTSIDE_BHADRA",
    {
      bhadraAtSunset,
      bhadraAtRitualWindowStart,
      sunsetUtc: new Date(sunset).toISOString(),
      bhadraStartUtc: new Date(bhadraStart).toISOString(),
      bhadraEndUtc: new Date(bhadraEnd).toISOString(),
      tithiStartUtc: new Date(tithiStart).toISOString(),
      tithiEndUtc: new Date(tithiEnd).toISOString(),
      ritualInstantUtc: new Date(ritualInstant).toISOString(),
      ritualInstantLocalDate: getLocalDate(
        ritualInstant,
        timezone
      ),
    }
  );
}

function evaluateMoonriseVrat(
  astronomy,
  date,
  timezone
) {
  const moonrise = readEventTimestamp(
    astronomy,
    "moonrise"
  );

  if (moonrise === null) {
    return result(
      STATUS.PENDING,
      "MOONRISE_NOT_AVAILABLE"
    );
  }

  return evaluateTithiAtInstant(
    astronomy,
    moonrise,
    date,
    timezone
  );
}

function evaluateNightVrat(
  astronomy,
  date,
  timezone
) {
  const nishitha = readSpecialPeriod(
    astronomy,
    "nishithaMuhurta"
  );

  if (!nishitha) {
    return result(
      STATUS.PENDING,
      "NISHITHA_MUHURTA_NOT_AVAILABLE"
    );
  }

  return evaluateTithiDuringPeriod(
    astronomy,
    nishitha,
    date,
    timezone
  );
}

function evaluateTithiDuringPeriod(
  astronomy,
  period,
  date,
  timezone
) {
  if (
    !period ||
    !Number.isFinite(period.start) ||
    !Number.isFinite(period.end) ||
    period.end <= period.start
  ) {
    return result(
      STATUS.PENDING,
      "VALID_REQUIRED_PERIOD_NOT_AVAILABLE"
    );
  }

  const dateRange = getLocalDateRange(date, timezone);

  if (!dateRange) {
    return result(
      STATUS.UNSUPPORTED,
      "LOCAL_DATE_BOUNDARY_COULD_NOT_BE_RESOLVED"
    );
  }

  const start = Math.max(period.start, dateRange.start);
  const end = Math.min(period.end, dateRange.end);

  if (start >= end) {
    return result(
      STATUS.NOT_APPLICABLE,
      "REQUIRED_PERIOD_IS_OUTSIDE_SELECTED_LOCAL_DATE"
    );
  }

  const interval = getTithiInterval(astronomy);

  if (!interval) {
    return result(
      STATUS.PENDING,
      "VALID_TITHI_INTERVAL_NOT_AVAILABLE"
    );
  }

  const overlapStart = Math.max(start, interval.start);
  const overlapEnd = Math.min(end, interval.end);
  const matches = overlapStart < overlapEnd;

  return result(
    matches ? STATUS.CONFIRMED : STATUS.NOT_APPLICABLE,
    matches
      ? "TITHI_OVERLAPS_REQUIRED_PERIOD"
      : "TITHI_DOES_NOT_OVERLAP_REQUIRED_PERIOD",
    {
      overlapStartUtc: matches
        ? new Date(overlapStart).toISOString()
        : null,
      overlapEndUtc: matches
        ? new Date(overlapEnd).toISOString()
        : null,
      checkedPeriodStartUtc: new Date(start).toISOString(),
      checkedPeriodEndUtc: new Date(end).toISOString(),
    }
  );
}

function evaluateSolarIngress(
  rule,
  astronomy,
  date,
  timezone
) {

  const ingress = astronomy?.[SPECIAL_DATA]?.solarIngress;

  const ingressDetails = getSolarIngressSign(astronomy);

  const ingressTime = readSpecialTimestamp(
    astronomy,
    "ingressTime"
  );

  if (!ingressDetails.valid) {
    return result(
      STATUS.PENDING,
      ingressDetails.reason
    );
  }

  if (ingressTime === null) {
    return result(
      STATUS.PENDING,
      "VERIFIED_SOLAR_INGRESS_TIME_NOT_AVAILABLE"
    );
  }

  const actualSign = ingressDetails.sign;

  const expectedSign = rule.sign ?? rule.solarIngress;

  if (
    !expectedSign ||
    actualSign !== String(expectedSign).trim().toLowerCase()
  ) {
    return result(
      STATUS.NOT_APPLICABLE,
      "SOLAR_INGRESS_SIGN_DOES_NOT_MATCH",
      { actualSign }
    );
  }

  const dateCheck = validateInstantDate(
    ingressTime,
    date,
    timezone,
    "SOLAR_INGRESS_IS_ON_DIFFERENT_LOCAL_DATE"
  );

  if (dateCheck) {
    return {
      ...dateCheck,
      ingressTimeUtc: new Date(ingressTime).toISOString(),
      sign: actualSign,
    };
  }

  return result(
    STATUS.CONFIRMED,
    "VERIFIED_SOLAR_INGRESS_MATCH",
    {
      ingressTimeUtc: new Date(ingressTime).toISOString(),
      sign: ingress.sign,
    }
  );
}

function evaluateSolarMonthNakshatra(rule, astronomy) {
  const solarMonth = astronomy?.solarMonth;
  const nakshatra = astronomy?.nakshatra;

  if (!solarMonth || !nakshatra) {
    return result(
      STATUS.PENDING,
      "SOLAR_MONTH_OR_NAKSHATRA_NOT_AVAILABLE"
    );
  }

  const actualMonth =
    typeof solarMonth === "string"
      ? solarMonth
      : solarMonth.name;

  const actualNakshatra =
    typeof nakshatra === "string"
      ? nakshatra
      : nakshatra.name ?? nakshatra.displayName;

  if (
    typeof actualMonth !== "string" ||
    typeof actualNakshatra !== "string"
  ) {
    return result(
      STATUS.PENDING,
      "SOLAR_MONTH_OR_NAKSHATRA_FORMAT_INVALID"
    );
  }

  const matches =
    actualMonth.toLowerCase() ===
      String(rule.solarMonth).toLowerCase() &&
    actualNakshatra.toLowerCase() ===
      String(rule.nakshatra).toLowerCase();

  return result(
    matches ? STATUS.CONFIRMED : STATUS.NOT_APPLICABLE,
    matches
      ? "SOLAR_MONTH_AND_NAKSHATRA_MATCH"
      : "SOLAR_MONTH_OR_NAKSHATRA_DOES_NOT_MATCH",
    {
      solarMonth: actualMonth,
      nakshatra: actualNakshatra,
    }
  );
}

function evaluateParana(rule, astronomy, date, timezone) {
  const window = astronomy?.[SPECIAL_DATA]?.paranaWindow;

  if (!window || window.status !== "FOUND") {
    return result(
      STATUS.PENDING,
      "PARANA_WINDOW_NOT_AVAILABLE"
    );
  }

  const start = parseUtc(window.startUtc);
  const end = parseUtc(window.endUtc);
  const sunrise = readEventTimestamp(astronomy, "sunrise");

  if (
    start === null ||
    end === null ||
    end <= start ||
    sunrise === null
  ) {
    return result(
      STATUS.PENDING,
      "PARANA_WINDOW_OR_SUNRISE_INVALID"
    );
  }

  if (window.basis !== "next-dwadashi-after-sunrise") {
    return result(
      STATUS.PENDING,
      "PARANA_WINDOW_BASIS_NOT_VERIFIED"
    );
  }

  const validation = window.validation;

  const requiredValidations = [
    "nextDwadashiConfirmed",
    "sunriseOnParanaDate",
    "ekadashiEndedBeforeParanaStart",
    "dwadashiPresentAtSunrise",
  ];

  const missingValidations = requiredValidations.filter(
    (key) => validation?.[key] !== true
  );

  if (missingValidations.length > 0) {
    return result(
      STATUS.PENDING,
      "PARANA_RULE_VALIDATION_INCOMPLETE",
      { missingValidations }
    );
  }

  if (getLocalDate(sunrise, timezone) !== date) {
    return result(
      STATUS.NOT_APPLICABLE,
      "PARANA_SUNRISE_IS_ON_DIFFERENT_LOCAL_DATE"
    );
  }

  if (
    getLocalDate(start, timezone) !== date ||
    getLocalDate(end - 1, timezone) !== date
  ) {
    return result(
      STATUS.PENDING,
      "PARANA_WINDOW_DATE_NOT_VERIFIED"
    );
  }

  if (start < sunrise || end <= start) {
    return result(
      STATUS.PENDING,
      "PARANA_WINDOW_BOUNDARIES_INVALID"
    );
  }

  return result(
    STATUS.CONFIRMED,
    "NEXT_DWADASHI_PARANA_WINDOW_VALIDATED",
    {
      paranaStartUtc: new Date(start).toISOString(),
      paranaEndUtc: new Date(end).toISOString(),
      sunriseUtc: new Date(sunrise).toISOString(),
      date,
      ruleId: rule.id ?? null,
    }
  );
}

function evaluateDateBasis(
  rule,
  astronomy,
  date,
  timezone
) {
  const basis = rule.dateBasis;

  const instantKeys = {
    "local-sunrise": "sunrise",
    evening: "sunset",
    sunset: "sunset",
    midnight: "midnight",
  };

  if (basis === "exact-ingress" || basis === "solar-ingress") {
    return evaluateSolarIngress(
      rule,
      astronomy,
      date,
      timezone
    );
  }

  if (instantKeys[basis]) {
    const key = instantKeys[basis];

    const instant =
      key === "midnight"
        ? readSpecialTimestamp(astronomy, key)
        : readEventTimestamp(astronomy, key);

    if (instant === null) {
      return result(
        STATUS.PENDING,
        `${key.toUpperCase()}_NOT_AVAILABLE`
      );
    }

    return evaluateTithiAtInstant(
      astronomy,
      instant,
      date,
      timezone
    );
  }

  const periodKeys = {
    nishitha: "nishithaMuhurta",
    pradosha: "pradoshaMuhurta",
    madhyahna: "madhyahnaMuhurta",
    "pratah-muhurta": "ghatasthapanaMuhurta",
  };

  if (periodKeys[basis]) {
    const period = readSpecialPeriod(
      astronomy,
      periodKeys[basis]
    );

    if (!period) {
      return result(
        STATUS.PENDING,
        "REQUIRED_MUHURTA_NOT_AVAILABLE"
      );
    }

    return evaluateTithiDuringPeriod(
      astronomy,
      period,
      date,
      timezone
    );
  }

  if (basis === "daytime-after-bhadra") {
    const sunrise = readEventTimestamp(astronomy, "sunrise");
    const bhadraEnd = readSpecialTimestamp(
      astronomy,
      "bhadraEnd"
    );
    const daytime = readSpecialPeriod(
      astronomy,
      "daytimePeriod"
    );

    if (
      sunrise === null ||
      bhadraEnd === null ||
      !daytime
    ) {
      return result(
        STATUS.PENDING,
        "DAYTIME_OR_BHADRA_BOUNDARY_NOT_AVAILABLE"
      );
    }

    const start = Math.max(
      sunrise,
      bhadraEnd,
      daytime.start
    );

    if (start >= daytime.end) {
      return result(
        STATUS.NOT_APPLICABLE,
        "NO_DAYTIME_REMAINS_AFTER_BHADRA"
      );
    }

    return evaluateTithiDuringPeriod(
      astronomy,
      { start, end: daytime.end },
      date,
      timezone
    );
  }

  return result(
    STATUS.UNSUPPORTED,
    "UNSUPPORTED_DATE_BASIS",
    { dateBasis: basis ?? null }
  );
}

function evaluateRuleType(rule, astronomy, date, timezone) {
  switch (rule.type) {
    case "parana":
      return evaluateParana(
        rule,
        astronomy,
        date,
        timezone
      );

    case "solar-ingress":
      return evaluateSolarIngress(
        rule,
        astronomy,
        date,
        timezone
      );

    case "solar-month-nakshatra":
      return evaluateSolarMonthNakshatra(
        rule,
        astronomy
      );

    case "multi-day-solar-festival":
      return result(
        STATUS.UNSUPPORTED,
        "MULTI_DAY_SEQUENCE_REQUIRES_SEQUENCE_EVALUATOR",
        {
          ruleId: rule.id ?? null,
        }
      );

    case "ekadashi-special":
      // Ekadashi date is checked at the configured date basis.
      // Sunrise is the safe default when no basis is configured.
      return evaluateDateBasis(
        {
          ...rule,
          dateBasis: rule.dateBasis ?? "local-sunrise",
        },
        astronomy,
        date,
        timezone
      );

    case "night-vrat":
      return evaluateNightVrat(
        astronomy,
        date,
        timezone
      );

    case "moonrise-vrat":
      return evaluateMoonriseVrat(
        astronomy,
        date,
        timezone
      );

    case "sunset-tithi-and-bhadra":
      return evaluateSunsetTithiAndBhadra(
        astronomy,
        date,
        timezone
      );

    case "amavasya-pradosha":
    case "midday-tithi":
    case "purnima-bhadra":
    case "pratipada-muhurta":
      return evaluateDateBasis(
        rule,
        astronomy,
        date,
        timezone
      );

    default:
      return result(
        STATUS.UNSUPPORTED,
        "UNSUPPORTED_SPECIAL_RULE_TYPE",
        { ruleType: rule.type ?? null }
      );
  }
}

export function evaluateSpecialRule({
  rule,
  astronomy,
  date,
  timezone = "Asia/Kolkata",
  monthSystem = "purnimanta",
} = {}) {
  if (!rule || typeof rule !== "object") {
    return result(
      STATUS.UNSUPPORTED,
      "SPECIAL_RULE_NOT_PROVIDED"
    );
  }

  if (!astronomy || typeof astronomy !== "object") {
    return result(
      STATUS.PENDING,
      "ASTRONOMY_RESULT_NOT_AVAILABLE"
    );
  }

  if (!validateDateAndTimezone(date, timezone)) {
    return result(
      STATUS.UNSUPPORTED,
      "INVALID_DATE_OR_TIMEZONE"
    );
  }

  if (!rule.type || typeof rule.type !== "string") {
    return result(
      STATUS.UNSUPPORTED,
      "SPECIAL_RULE_TYPE_NOT_DEFINED"
    );
  }

    const criteria = validateRuleCriteria(
    rule,
    astronomy,
    monthSystem
  );

  if (criteria) {
    return criteria;
  }

  const missing = findMissingData(
    astronomy,
    getRequiredData(rule)
  );

  if (missing.length > 0) {
    return result(
      STATUS.PENDING,
      "REQUIRED_DATA_NOT_AVAILABLE",
      { missing }
    );
  }

  return evaluateRuleType(
    rule,
    astronomy,
    date,
    timezone
  );
}

export function evaluateSpecialRules({
  rules,
  astronomy,
  date,
  timezone = "Asia/Kolkata",
    monthSystem = "purnimanta",
} = {}) {
  if (!Array.isArray(rules)) {
    return [];
  }

  return rules.map((rule) => ({
    ruleId: rule?.id ?? null,
    ...evaluateSpecialRule({
      rule,
      astronomy,
      date,
      timezone,
      monthSystem,
    }),
  }));
}

export function createSpecialRuleEvaluator({
  timezone = "Asia/Kolkata",
   monthSystem = "purnimanta",
} = {}) {
  return Object.freeze({
   evaluate(options = {}) {
      return evaluateSpecialRule({
        ...options,
        timezone: options.timezone ?? timezone,
        monthSystem: options.monthSystem ?? monthSystem,
      });
    },

        evaluateMany(options = {}) {
      return evaluateSpecialRules({
        ...options,
        timezone: options.timezone ?? timezone,
        monthSystem: options.monthSystem ?? monthSystem,
      });
    },
  });
}
