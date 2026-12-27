
import { getCommonAstronomy } from "./createCommonAstronomy.js";
import { getIndiaDayUtcRange } from "./timeUtils.js";

const TIME_ZONE = "Asia/Kolkata";


const REQUESTED_DATA = {
  sunrise: true,
  sunset: true,
  moonrise: true,
  moonset: true,
};

const REQUESTED_RULES = {};

function validateInput({ localDate, location }) {
  if (
    typeof localDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(localDate)
  ) {
    throw new TypeError("A valid localDate in YYYY-MM-DD format is required.");
  }

  const parsedDate = new Date(`${localDate}T00:00:00.000Z`);

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== localDate
  ) {
    throw new RangeError("Invalid local calendar date.");
  }

  if (!location || typeof location !== "object") {
    throw new TypeError("A geographic location is required.");
  }

  const { latitude, longitude, elevation = 0 } = location;

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new RangeError("Location latitude must be between -90 and 90.");
  }

  if (
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new RangeError("Location longitude must be between -180 and 180.");
  }

  if (!Number.isFinite(elevation)) {
    throw new TypeError("Location elevation must be a finite number.");
  }
}

function unwrapResult(envelope) {
  if (envelope?.result && typeof envelope.result === "object") {
    return envelope.result;
  }

  if (envelope?.data && typeof envelope.data === "object") {
    return envelope.data;
  }

  return envelope;
}


function getEvent(result, eventName) {
  const event = result?.events?.[eventName];

  const eventStatus =
    result?.events?.eventStatus?.[eventName];

  // Common Astronomy currently returns event timestamps
  // as ISO strings and their status separately.
  if (typeof event === "string") {
    const timestamp = new Date(event);

    if (
      eventStatus?.status !== "FOUND" ||
      !Number.isFinite(timestamp.getTime())
    ) {
      return {
        status: eventStatus?.status ?? "NOT_AVAILABLE",
        utc: null,
        reason:
          eventStatus?.reason ??
          "EVENT_NOT_AVAILABLE",
      };
    }

    return {
      status: "FOUND",
      utc: timestamp.toISOString(),
      reason: null,
    };
  }

  // Preserve compatibility with object-shaped event results.
  if (!event || typeof event !== "object") {
    return {
      status: eventStatus?.status ?? "NOT_AVAILABLE",
      utc: null,
      reason:
        eventStatus?.reason ??
        "EVENT_NOT_RETURNED",
    };
  }

  const utc =
    event.utc ??
    event.timestampUtc ??
    event.time ??
    event.date ??
    event.value ??
    null;

  const status =
    event.status ??
    eventStatus?.status ??
    (utc ? "FOUND" : "NOT_AVAILABLE");

  if (status !== "FOUND" || !utc) {
    return {
      status,
      utc: null,
      reason:
        event.reason ??
        eventStatus?.reason ??
        "EVENT_NOT_AVAILABLE",
    };
  }

  const timestamp = new Date(utc);

  if (!Number.isFinite(timestamp.getTime())) {
    return {
      status: "NOT_AVAILABLE",
      utc: null,
      reason: "INVALID_EVENT_TIMESTAMP",
    };
  }

  return {
    status: "FOUND",
    utc: timestamp.toISOString(),
    reason: null,
  };
}

function getLocalDateTime(utc) {
  const date = new Date(utc);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  const localDate =
    `${values.year}-${values.month}-${values.day}`;

  const localTime =
    `${values.hour}:${values.minute}:${values.second}`;

  return {
    localDate,
    localTime,
    localDateTime: `${localDate}T${localTime}`,
  };
}

function formatEvent(event, requestedDate) {
  if (event.status !== "FOUND" || !event.utc) {
    return {
      found: false,
      time: null,
      localDate: null,
      localTime: null,
      localDateTime: null,
      reason: event.reason ?? "EVENT_NOT_AVAILABLE",
    };
  }

  const local = getLocalDateTime(event.utc);

  if (local.localDate !== requestedDate) {
    return {
      found: false,
      time: null,
      localDate: null,
      localTime: null,
      localDateTime: null,
      reason: "EVENT_OUTSIDE_REQUESTED_LOCAL_DATE",
    };
  }

  return {
    found: true,
    time: event.utc,
    localDate: local.localDate,
    localTime: local.localTime,
    localDateTime: local.localDateTime,
    reason: null,
  };
}

export async function getDailyAstronomy({ localDate, location }) {
  validateInput({ localDate, location });

  const utcRange = getIndiaDayUtcRange(localDate);

  const astronomy = getCommonAstronomy();
  const service = astronomy?.service;

  if (!service || typeof service.calculateDailyPanchang !== "function") {
    throw new Error(
      "Common Astronomy service does not provide calculateDailyPanchang()."
    );
  }

  const envelope = await service.calculateDailyPanchang({
    timestampUtc: utcRange.startUtc,
    timezone: TIME_ZONE,
    location: {
      latitude: location.latitude,
      longitude: location.longitude,
      elevation: location.elevation ?? 0,
    },
    requestedData: { ...REQUESTED_DATA },
    requestedRules: { ...REQUESTED_RULES },
  });

  const result = unwrapResult(envelope);

  if (!result || typeof result !== "object") {
    throw new Error("Common Astronomy returned an invalid result.");
  }

  return {
    date: localDate,
    timeZone: TIME_ZONE,
    utcRange,

    sunrise: formatEvent(getEvent(result, "sunrise"), localDate),
    sunset: formatEvent(getEvent(result, "sunset"), localDate),
    moonrise: formatEvent(getEvent(result, "moonrise"), localDate),
    moonset: formatEvent(getEvent(result, "moonset"), localDate),
  };
}
