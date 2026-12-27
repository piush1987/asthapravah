
const SUPPORTED_OPERATORS = new Set([
  "equals",
  "notEquals",
  "in",
  "notIn",
  "greaterThan",
  "greaterThanOrEqual",
  "lessThan",
  "lessThanOrEqual",
  "exists",
]);

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function readPath(source, path) {
  if (!source || typeof path !== "string" || !path.trim()) {
    return undefined;
  }

  return path.split(".").reduce((current, key) => {
    if (
      current === null ||
      current === undefined ||
      !Object.prototype.hasOwnProperty.call(current, key)
    ) {
      return undefined;
    }

    return current[key];
  }, source);
}

function compareValues(actual, operator, expected) {
  switch (operator) {
    case "equals":
      return actual === expected;

    case "notEquals":
      return actual !== expected;

    case "in":
      return Array.isArray(expected) && expected.includes(actual);

    case "notIn":
      return Array.isArray(expected) && !expected.includes(actual);

    case "greaterThan":
      return typeof actual === "number" &&
        typeof expected === "number" &&
        actual > expected;

    case "greaterThanOrEqual":
      return typeof actual === "number" &&
        typeof expected === "number" &&
        actual >= expected;

    case "lessThan":
      return typeof actual === "number" &&
        typeof expected === "number" &&
        actual < expected;

    case "lessThanOrEqual":
      return typeof actual === "number" &&
        typeof expected === "number" &&
        actual <= expected;

    case "exists":
      return expected === false
        ? actual === undefined || actual === null
        : actual !== undefined && actual !== null;

    default:
      throw new Error(`Unsupported observance operator: ${operator}`);
  }
}

function evaluateCondition(condition, astronomy) {
  if (!isPlainObject(condition)) {
    throw new TypeError("Observance condition must be an object.");
  }

  if (Array.isArray(condition.all)) {
    return condition.all.every((item) =>
      evaluateCondition(item, astronomy)
    );
  }

  if (Array.isArray(condition.any)) {
    return condition.any.some((item) =>
      evaluateCondition(item, astronomy)
    );
  }

  if (condition.not) {
    return !evaluateCondition(condition.not, astronomy);
  }

  const { field, operator, value } = condition;

  if (
    typeof field !== "string" ||
    !SUPPORTED_OPERATORS.has(operator)
  ) {
    throw new TypeError("Invalid observance condition.");
  }

  const actual = readPath(astronomy, field);

  return compareValues(actual, operator, value);
}

function getRule(event) {
  return event.observanceRule ??
    event.rules?.observance ??
    null;
}

function normalizeEvent(event, date) {
  return {
    eventId: event.id ?? event.eventId,
    name: event.name ?? event.title,
    date,
    category: event.category ?? "observance",
    priority: Number.isFinite(event.priority)
      ? event.priority
      : null,
    symbolKey: event.symbolKey ?? event.symbol_key ?? null,
    imageUrl: event.imageUrl ?? event.image_url ?? null,
    description: event.description ?? "",
    pujaMuhurat: event.pujaMuhurat ?? null,
    paranaMuhurat: event.paranaMuhurat ?? null,
    source: "unified-astronomical-event-service",
  };
}

function validateMetadata(metadata) {
  if (!Array.isArray(metadata)) {
    throw new TypeError("Festival metadata must be an array.");
  }

  const ids = new Set();

  for (const event of metadata) {
    if (!isPlainObject(event)) {
      throw new TypeError("Festival metadata contains an invalid record.");
    }

    const id = event.id ?? event.eventId;

    if (typeof id !== "string" || !id.trim()) {
      throw new TypeError("Every festival record requires a stable ID.");
    }

    if (ids.has(id)) {
      throw new Error(`Duplicate festival event ID: ${id}`);
    }

    ids.add(id);
  }

  return metadata;
}

/**
 * Resolves observances from Decorator-produced astronomy data.
 *
 * Metadata rule format:
 * {
 *   id: "example-event",
 *   name: "Example",
 *   observanceRule: {
 *     all: [
 *       { field: "tithiIndex", operator: "equals", value: 15 },
 *       { field: "paksha", operator: "equals", value: "shukla" }
 *     ]
 *   }
 * }
 *
 * Rule field paths refer to the normalized astronomy result.
 * No astronomical calculations are performed in this module.
 */
export function resolvePanchangObservances({
  date,
  astronomy,
  metadata,
}) {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    throw new TypeError("A valid YYYY-MM-DD date is required.");
  }

  if (!isPlainObject(astronomy)) {
    throw new TypeError(
      `Decorator astronomy result is missing for ${date}.`
    );
  }

  const records = validateMetadata(metadata);
  const resolved = [];

  for (const event of records) {
    const rule = getRule(event);

    // No rule means no guessed observance date.
    if (!rule) {
      continue;
    }

    if (!evaluateCondition(rule, astronomy)) {
      continue;
    }

    resolved.push(normalizeEvent(event, date));
  }

  const ids = new Set();

  for (const event of resolved) {
    if (ids.has(event.eventId)) {
      throw new Error(
        `Duplicate observance ${event.eventId} on ${date}.`
      );
    }

    ids.add(event.eventId);
  }

  return resolved;
}
