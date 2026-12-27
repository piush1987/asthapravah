
const PENDING = "PENDING";
const FOUND = "FOUND";

function parseUtc(value, fieldName) {
  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    throw new TypeError(
      `${fieldName} must be a valid UTC date-time string.`
    );
  }

  return timestamp;
}

/**
 * Builds observance periods from one canonical Panchang result.
 *
 * Ghatasthapana convention:
 * First one-third of the daytime duration, beginning at sunrise.
 *
 * This module derives periods only. It does not calculate sunrise,
 * sunset, Tithi, or select an astronomy provider.
 */
export function buildObservancePeriods({
  sunriseUtc,
  sunsetUtc,
}) {
  if (!sunriseUtc || !sunsetUtc) {
    return {
      ghatasthapanaMuhurta: {
        status: PENDING,
        reason: "SUNRISE_OR_SUNSET_NOT_AVAILABLE",
      },
    };
  }

  let sunrise;
  let sunset;

  try {
    sunrise = parseUtc(sunriseUtc, "sunriseUtc");
    sunset = parseUtc(sunsetUtc, "sunsetUtc");
  } catch {
    return {
      ghatasthapanaMuhurta: {
        status: PENDING,
        reason: "INVALID_SUNRISE_OR_SUNSET",
      },
    };
  }

  const daytimeDuration = sunset - sunrise;

  if (daytimeDuration <= 0) {
    return {
      ghatasthapanaMuhurta: {
        status: PENDING,
        reason: "INVALID_DAYTIME_INTERVAL",
      },
    };
  }

  const firstThirdDuration = Math.floor(
    daytimeDuration / 3
  );

  const ghatasthapanaEnd = sunrise + firstThirdDuration;

  if (ghatasthapanaEnd <= sunrise) {
    return {
      ghatasthapanaMuhurta: {
        status: PENDING,
        reason: "INVALID_GHATASTHAPANA_INTERVAL",
      },
    };
  }

  return {
    ghatasthapanaMuhurta: {
      status: FOUND,
      startUtc: new Date(sunrise).toISOString(),
      endUtc: new Date(ghatasthapanaEnd).toISOString(),
    },
  };
}

/**
 * Adds derived observance periods without discarding existing
 * specialRuleData.
 */
export function attachObservancePeriods({
  astronomy,
}) {
  if (!astronomy || typeof astronomy !== "object") {
    throw new TypeError(
      "astronomy must be an object."
    );
  }

   const periods = buildObservancePeriods({
    sunriseUtc:
      astronomy?.sunrise?.utc ??
      astronomy?.events?.sunrise?.utc,

    sunsetUtc:
      astronomy?.sunset?.utc ??
      astronomy?.events?.sunset?.utc,
  });

  return {
    ...astronomy,
    specialRuleData: {
      ...(
        astronomy.specialRuleData &&
        typeof astronomy.specialRuleData === "object"
          ? astronomy.specialRuleData
          : {}
      ),
      ...periods,
    },
  };
}
