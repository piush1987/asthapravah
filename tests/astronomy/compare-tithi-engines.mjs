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

const norm = (x) => ((x % 360) + 360) % 360;
const signedDiff = (a, b) => ((a - b + 540) % 360) - 180;

for (const value of dates) {
  const date = new Date(value);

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

  const ephemeraElongation = norm(moon.longitude - sun.longitude);

  const astronomySun = Astronomy.SunPosition(date).elon;
  const astronomyMoon = Astronomy.EclipticGeoMoon(date).lon;
  const astronomyElongation = norm(astronomyMoon - astronomySun);

  const difference = signedDiff(
    ephemeraElongation,
    astronomyElongation
  );

  console.log({
    date: value,
    ephemeraElongation,
    astronomyElongation,
    differenceDegrees: difference,
    differenceArcseconds: difference * 3600,
  });
}
