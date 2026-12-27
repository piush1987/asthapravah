import * as Astronomy from "astronomy-engine";

const dates = [
  "2020-01-15T00:00:00.000Z",
  "2024-04-08T18:00:00.000Z",
  "2026-12-07T12:00:00.000Z",
  "2030-06-21T06:00:00.000Z",
  "2050-03-20T12:00:00.000Z",
];

const norm = (x) => ((x % 360) + 360) % 360;

for (const value of dates) {
  const date = new Date(value);

  const moonPhase = norm(Astronomy.MoonPhase(date));
  const sunLongitude = Astronomy.SunPosition(date).elon;
  const moonLongitude = Astronomy.EclipticGeoMoon(date).lon;
  const longitudeDifference = norm(moonLongitude - sunLongitude);

  const difference = ((moonPhase - longitudeDifference + 540) % 360) - 180;

  console.log({
    date: value,
    moonPhase,
    longitudeDifference,
    angularDifferenceDegrees: difference,
    angularDifferenceArcseconds: difference * 3600,
  });
}
