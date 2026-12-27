import test from "node:test";
import assert from "node:assert/strict";

import { getPanchang } from "../../lib/panchang.js";
import { getTithiAt } from "../../lib/astronomy/tithiEngine.js";
import {
  getNakshatraAt,
  getYogaKaranaAt,
} from "../../lib/astronomy/nakshatraEngine.js";

const TIME_ZONE = "Asia/Kolkata";
const BOUNDARY_TOLERANCE_MS = 1000;

const OPTIONS = {
  date: "2026-12-07",
  location: {
    latitude: 26.7922,
    longitude: 82.1998,
    elevation: 100,
  },
};

let panchang;
let sunrise;
let independentTithi;
let independentNakshatra;
let independentYogaKarana;

function getIndianDate(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function assertValidFutureTransition(transition, referenceTime, label) {
  assert.ok(transition, `${label}: transition must exist`);
  assert.ok(transition.utc, `${label}: UTC time must exist`);

  const transitionTime = new Date(transition.utc);

  assert.ok(
    Number.isFinite(transitionTime.getTime()),
    `${label}: UTC time must be valid`
  );

  assert.ok(
    transitionTime.getTime() > referenceTime.getTime(),
    `${label}: transition must occur after sunrise`
  );

  assert.match(
    transition.localTime,
    /^\d{2}:\d{2}$/,
    `${label}: local time must use HH:mm format`
  );

  assert.match(
    transition.localDate,
    /^\d{4}-\d{2}-\d{2}$/,
    `${label}: local date must use YYYY-MM-DD format`
  );

  assert.equal(
    getIndianDate(transitionTime),
    transition.localDate,
    `${label}: UTC and Indian local date must agree`
  );
}

function assertBoundaryAgreement(
  panchangTransition,
  independentTransition,
  referenceTime,
  label,
  expectedType
) {
  assert.ok(
    panchangTransition,
    `${label}: Panchang transition must exist`
  );

  assert.ok(
    independentTransition,
    `${label}: independent transition must exist`
  );

  assert.equal(
    panchangTransition.type,
    expectedType,
    `${label}: Panchang transition type must match`
  );

  assert.equal(
    panchangTransition.status,
    "FOUND",
    `${label}: Panchang transition must be FOUND`
  );

  assert.ok(
    panchangTransition.utc,
    `${label}: Panchang UTC timestamp must exist`
  );

  assert.ok(
    independentTransition.utc,
    `${label}: independent UTC timestamp must exist`
  );

  const panchangTime = new Date(panchangTransition.utc);
  const independentTime = new Date(independentTransition.utc);

  assert.ok(
    Number.isFinite(panchangTime.getTime()),
    `${label}: Panchang UTC timestamp must be valid`
  );

  assert.ok(
    Number.isFinite(independentTime.getTime()),
    `${label}: independent UTC timestamp must be valid`
  );

  assert.ok(
    panchangTime.getTime() > referenceTime.getTime(),
    `${label}: Panchang transition must occur after sunrise`
  );

  assert.ok(
    independentTime.getTime() > referenceTime.getTime(),
    `${label}: independent transition must occur after sunrise`
  );

  const differenceMs = Math.abs(
    panchangTime.getTime() - independentTime.getTime()
  );

  assert.ok(
    differenceMs <= BOUNDARY_TOLERANCE_MS,
    `${label}: boundary difference ${differenceMs}ms exceeds ${BOUNDARY_TOLERANCE_MS}ms`
  );

  assert.equal(
    panchangTransition.localDate,
    independentTransition.localDate,
    `${label}: both calculations must agree on Indian local date`
  );

  assert.equal(
    getIndianDate(panchangTime),
    panchangTransition.localDate,
    `${label}: Panchang UTC and local date must agree`
  );

  assert.equal(
    getIndianDate(independentTime),
    independentTransition.localDate,
    `${label}: independent UTC and local date must agree`
  );
}

test.before(async () => {
  panchang = await getPanchang(
    OPTIONS.date,
    OPTIONS.location
  );

  assert.ok(
    panchang.calculation?.nakshatraCalculationTime,
    "Sunrise calculation UTC time must exist"
  );

  sunrise = new Date(
    panchang.calculation.nakshatraCalculationTime
  );

  assert.ok(
    Number.isFinite(sunrise.getTime()),
    "Sunrise calculation UTC time must be valid"
  );

  assert.equal(
    sunrise.toISOString(),
    panchang.calculation.nakshatraCalculationTime,
    "Sunrise calculation time must be a valid ISO UTC timestamp"
  );

  independentTithi = await getTithiAt(
    sunrise,
    TIME_ZONE
  );

  independentNakshatra = await getNakshatraAt(
    sunrise,
    TIME_ZONE
  );

  independentYogaKarana = await getYogaKaranaAt(
    sunrise,
    TIME_ZONE
  );
});

test("Panchang API returns the requested date and location", () => {
  assert.equal(panchang.date, OPTIONS.date);
  assert.equal(panchang.timeZone, TIME_ZONE);

  assert.equal(
    panchang.selectedLocation.latitude,
    OPTIONS.location.latitude
  );

  assert.equal(
    panchang.selectedLocation.longitude,
    OPTIONS.location.longitude
  );

  assert.equal(
    panchang.calculation.locationElevation,
    OPTIONS.location.elevation
  );

  assert.equal(
    panchang.calculation.locationElevationKnown,
    true
  );
});

test("Sunrise calculation belongs to the requested Indian date", () => {
  assert.equal(
    getIndianDate(sunrise),
    OPTIONS.date
  );

  assert.match(
    panchang.sunrise,
    /^\d{1,2}:\d{2}\s?(AM|PM|पूर्वाह्न|अपराह्न|am|pm)?$/i
  );
});

test("Tithi is calculated at the exact sunrise instant", () => {
  assert.equal(
    independentTithi.utc,
    sunrise.toISOString()
  );

  assert.equal(
    panchang.paksha,
    independentTithi.paksha
  );

  assert.equal(
    panchang.tithi.name,
    independentTithi.name
  );

  assert.equal(
    panchang.tithiIndex,
    independentTithi.tithiIndex
  );

  assert.equal(
    panchang.tithiNumber,
    independentTithi.tithiNumber
  );

  assert.equal(
    panchang.tithiDisplayName,
    independentTithi.displayName
  );

  assertBoundaryAgreement(
    panchang.tithiNextTransition,
    independentTithi.nextTransition,
    sunrise,
    "Tithi",
    "tithi"
  );
});

test("Vara matches the requested Indian calendar date", () => {
  const expectedEnglishDay = new Intl.DateTimeFormat(
    "en-US",
    {
      weekday: "long",
      timeZone: TIME_ZONE,
    }
  ).format(
    new Date(`${OPTIONS.date}T00:00:00+05:30`)
  );

  const expectedNames = {
    Sunday: ["रविवार", "Sunday"],
    Monday: ["सोमवार", "Monday"],
    Tuesday: ["मंगलवार", "Tuesday"],
    Wednesday: ["बुधवार", "Wednesday"],
    Thursday: ["गुरुवार", "Thursday"],
    Friday: ["शुक्रवार", "Friday"],
    Saturday: ["शनिवार", "Saturday"],
  };

  const expectedIndex = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ].indexOf(expectedEnglishDay);

  assert.equal(panchang.vara.index, expectedIndex);
  assert.equal(
    panchang.vara.name,
    expectedNames[expectedEnglishDay][0]
  );

  assert.equal(
    panchang.vara.nameEnglish,
    expectedNames[expectedEnglishDay][1]
  );
});

test("Yoga is calculated at the exact sunrise instant", () => {
  assert.equal(
    independentYogaKarana.utc,
    sunrise.toISOString()
  );

  assert.equal(
    panchang.yoga.index,
    independentYogaKarana.yoga.index
  );

  assert.equal(
    panchang.yoga.number,
    independentYogaKarana.yoga.number
  );

  assert.equal(
    panchang.yoga.name,
    independentYogaKarana.yoga.name
  );

  assert.equal(
    panchang.yoga.angle,
    independentYogaKarana.yoga.angle
  );

  assertBoundaryAgreement(
    panchang.yoga.nextTransition,
    independentYogaKarana.yoga.nextTransition,
    sunrise,
    "Yoga",
    "yoga"
  );
});

test("Karana is calculated at the exact sunrise instant", () => {
  assert.equal(
    independentYogaKarana.utc,
    sunrise.toISOString()
  );

  assert.equal(
    panchang.karana.index,
    independentYogaKarana.karana.index
  );

  assert.equal(
    panchang.karana.number,
    independentYogaKarana.karana.number
  );

  assert.equal(
    panchang.karana.name,
    independentYogaKarana.karana.name
  );

  assert.equal(
    panchang.karana.elongation,
    independentYogaKarana.karana.elongation
  );

  assertBoundaryAgreement(
    panchang.karana.nextTransition,
    independentYogaKarana.karana.nextTransition,
    sunrise,
    "Karana",
    "karana"
  );
});

test("Nakshatra and Pada are calculated at the exact sunrise instant", () => {
  assert.equal(
    independentNakshatra.utc,
    sunrise.toISOString()
  );

  assert.equal(
    panchang.nakshatra.index,
    independentNakshatra.nakshatraIndex
  );

  assert.equal(
    panchang.nakshatra.number,
    independentNakshatra.nakshatraNumber
  );

  assert.equal(
    panchang.nakshatra.nameHindi,
    independentNakshatra.nameHindi
  );

  assert.equal(
    panchang.nakshatra.nameEnglish,
    independentNakshatra.nameEnglish
  );

  assert.equal(
    panchang.nakshatra.pada,
    independentNakshatra.pada
  );

  assert.equal(
    panchang.nakshatra.siderealLongitude,
    independentNakshatra.siderealLongitude
  );

  assert.equal(
    panchang.nakshatra.ayanamsa,
    independentNakshatra.ayanamsa
  );

  assertBoundaryAgreement(
    panchang.nakshatra.nextPadaTransition,
    independentNakshatra.nextPadaTransition,
    sunrise,
    "Nakshatra Pada",
    "pada"
  );

  assertBoundaryAgreement(
    panchang.nakshatra.nextNakshatraTransition,
    independentNakshatra.nextNakshatraTransition,
    sunrise,
    "Nakshatra",
    "nakshatra"
  );
});

test("All four changing Panchang limbs have valid future transitions", () => {
  assertValidFutureTransition(
    panchang.tithiNextTransition,
    sunrise,
    "Tithi"
  );

  assertValidFutureTransition(
    panchang.nakshatra.nextPadaTransition,
    sunrise,
    "Nakshatra Pada"
  );

  assertValidFutureTransition(
    panchang.nakshatra.nextNakshatraTransition,
    sunrise,
    "Nakshatra"
  );

  assertValidFutureTransition(
    panchang.yoga.nextTransition,
    sunrise,
    "Yoga"
  );

  assertValidFutureTransition(
    panchang.karana.nextTransition,
    sunrise,
    "Karana"
  );
});

test("Panchang display contains the calculated Tithi and Paksha", () => {
  assert.ok(panchang.display.includes(panchang.paksha));
  assert.ok(panchang.display.includes(panchang.tithiDisplayName));
});

test("Sunrise-based calculation metadata matches the actual sunrise", () => {
  assert.equal(
    panchang.calculation.nakshatraCalculationTime,
    sunrise.toISOString()
  );

  assert.equal(
    panchang.calculation.locationLatitude,
    OPTIONS.location.latitude
  );

  assert.equal(
    panchang.calculation.locationLongitude,
    OPTIONS.location.longitude
  );
});