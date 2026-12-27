import * as Astronomy from "astronomy-engine";
import { createEphemera, Body } from "@astrologer/ephemera";

const eph = await createEphemera();

const dates = [
  "2020-01-15T00:00:00.000Z",
  "2024-04-08T18:00:00.000Z",
  "2026-12-07T12:00:00.000Z",
  "2030-06-21T06:00:00.000Z",
  "2050-03-20T12:00:00.000Z",
];

const DAY_MS = 86400000;
const STEP_MS = 30 * 60 * 1000;

const norm = (x) => ((x % 360) + 360) % 360;

function ephemeraAngle(date) {
  const jd = eph.utcToJd(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds() + date.getUTCMilliseconds() / 1000
  );

  const sun = eph.position(Body.Sun, jd.jdUt, { apparent: true });
  const moon = eph.position(Body.Moon, jd.jdUt, { apparent: true });

  return norm(moon.longitude - sun.longitude);
}

function astronomyAngle(date) {
  const sun = Astronomy.SunPosition(date).elon;
  const moon = Astronomy.EclipticGeoMoon(date).lon;
  return norm(moon - sun);
}

function findCrossing(startDate, target, getAngle) {
  const start = startDate.getTime();
  const initial = getAngle(startDate);
  const index = Math.floor(initial / 12);

  let low = start;
  let high = null;

  for (
    let t = start + STEP_MS;
    t <= start + 3 * DAY_MS;
    t += STEP_MS
  ) {
    if (Math.floor(getAngle(new Date(t)) / 12) !== index) {
      high = t;
      break;
    }
    low = t;
  }

  if (high === null) {
    throw new Error("Boundary not found within 3 days.");
  }

  while (high - low > 100) {
    const mid = Math.floor((low + high) / 2);
    const angle = getAngle(new Date(mid));

    if (Math.floor(angle / 12) === index) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return new Date(high);
}

for (const value of dates) {
  const start = new Date(value);
  const angle = ephemeraAngle(start);
  const target = (Math.floor(angle / 12) + 1) * 12 % 360;

  const ephemeraTransition = findCrossing(
    start,
    target,
    ephemeraAngle
  );

  const astronomyTransition = findCrossing(
    start,
    target,
    astronomyAngle
  );

  console.log({
    date: value,
    targetBoundaryDegrees: target,
    ephemeraTransitionUTC: ephemeraTransition.toISOString(),
    astronomyTransitionUTC: astronomyTransition.toISOString(),
    differenceSeconds:
      (ephemeraTransition.getTime() -
        astronomyTransition.getTime()) / 1000,
  });
}
