
const DEFAULT_TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MINUTES = 330;

/**
 * Validate an IANA timezone.
 */
export function validateTimeZone(timeZone = DEFAULT_TIME_ZONE) {
  if (typeof timeZone !== "string" || !timeZone.trim()) {
    throw new Error("A valid timezone string is required.");
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
  } catch {
    throw new Error(`Invalid timezone: ${timeZone}`);
  }

  return timeZone;
}

/**
 * Convert any valid date input into a Date object.
 */
function toValidDate(value) {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date/time value.");
  }

  return date;
}

/**
 * Parse and validate YYYY-MM-DD.
 */
function parseDateOnly(value) {
  if (typeof value !== "string") {
    throw new Error("Date must be a YYYY-MM-DD string.");
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    throw new Error("Date must use YYYY-MM-DD format.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const check = new Date(Date.UTC(year, month - 1, day));

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error("Invalid calendar date.");
  }

  return { year, month, day };
}

function pad(value) {
  return String(value).padStart(2, "0");
}

/**
 * Get calendar date parts in the requested timezone.
 */
export function getDateParts(date, timeZone = DEFAULT_TIME_ZONE) {
  const validDate = toValidDate(date);
  const zone = validateTimeZone(timeZone);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(validDate);

  const result = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return {
    year: Number(result.year),
    month: Number(result.month),
    day: Number(result.day),
  };
}

/**
 * Format an instant in a timezone.
 */
export function formatInTimeZone(date, timeZone = DEFAULT_TIME_ZONE) {
  const validDate = toValidDate(date);
  const zone = validateTimeZone(timeZone);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(validDate);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}:${values.second}`,
    dateTime: `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}:${values.second}`,
    timeZone: zone,
    utc: validDate.toISOString(),
  };
}

/**
 * Convert Indian local midnight to UTC.
 */
export function indiaMidnightToUtc(localDate) {
  const { year, month, day } = parseDateOnly(localDate);

  const utcMilliseconds =
    Date.UTC(year, month - 1, day) -
    IST_OFFSET_MINUTES * 60 * 1000;

  return new Date(utcMilliseconds).toISOString();
}

/**
 * Calculate the next Indian local midnight in UTC.
 */
export function nextIndiaMidnightToUtc(localDate) {
  const { year, month, day } = parseDateOnly(localDate);

  const nextDay = new Date(Date.UTC(year, month - 1, day + 1));

  const nextDate = [
    nextDay.getUTCFullYear(),
    pad(nextDay.getUTCMonth() + 1),
    pad(nextDay.getUTCDate()),
  ].join("-");

  return indiaMidnightToUtc(nextDate);
}

/**
 * Get complete UTC interval of an Indian calendar day.
 */
export function getIndiaDayUtcRange(localDate) {
  return {
    startUtc: indiaMidnightToUtc(localDate),
    endUtc: nextIndiaMidnightToUtc(localDate),
  };
}

/**
 * Get today's date in the requested timezone.
 */
export function getTodayInTimeZone(
  timeZone = DEFAULT_TIME_ZONE,
  now = new Date()
) {
  return formatInTimeZone(now, timeZone).date;
}
