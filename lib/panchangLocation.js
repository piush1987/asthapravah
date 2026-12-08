
export const PANCHANG_LOCATION_STORAGE_KEY =
  "asthapravah-panchang-location";

export const PANCHANG_LOCATION_EVENT =
  "asthapravah:panchang-location-changed";

export const DEFAULT_PANCHANG_LOCATION = {
  id: "ambedkar-nagar-default",
  name: "अंबेडकर नगर",
  type: "जिला",
  tehsil: "",
  district: "अंबेडकर नगर",
  admin1: "उत्तर प्रदेश",
  admin2: "अंबेडकर नगर",
  state: "उत्तर प्रदेश",
  country: "भारत",
  displayName: "अंबेडकर नगर, उत्तर प्रदेश",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  source: "AsthaPravah Default",
};

function cleanText(value, maxLength = 100) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

export function normalizeClientLocation(location) {
  if (!location || typeof location !== "object") {
    return { ...DEFAULT_PANCHANG_LOCATION };
  }

  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);

  const elevation =
    location.elevation === null ||
    location.elevation === undefined ||
    location.elevation === ""
      ? null
      : Number(location.elevation);

  if (
    !Number.isFinite(latitude) ||
    latitude < 6 ||
    latitude > 38 ||
    !Number.isFinite(longitude) ||
    longitude < 68 ||
    longitude > 98 ||
    (elevation !== null &&
      (!Number.isFinite(elevation) ||
        elevation < -500 ||
        elevation > 9000))
  ) {
    return { ...DEFAULT_PANCHANG_LOCATION };
  }

  const name =
    cleanText(location.name) ||
    DEFAULT_PANCHANG_LOCATION.name;

  const state =
    cleanText(location.state) ||
    cleanText(location.admin1);

  const district =
    cleanText(location.district) ||
    cleanText(location.admin2);

  const tehsil = cleanText(location.tehsil);
  const type = cleanText(location.type, 60);
  const country = "भारत";

  const displayName =
    cleanText(location.displayName, 250) ||
    [name, tehsil, district, state, country]
      .filter(Boolean)
      .filter((value, index, array) =>
        array.indexOf(value) === index
      )
      .join(", ");

  return {
    id: cleanText(location.id, 100),
    name,
    type,
    tehsil,
    district,
    state,

    // पुराने कोड के साथ अनुकूलता
    admin1: state,
    admin2: district,

    country,
    displayName,
    latitude,
    longitude,
    elevation,
    source: cleanText(location.source, 80),
  };
}

export function getSavedPanchangLocation() {
  if (typeof window === "undefined") {
    return { ...DEFAULT_PANCHANG_LOCATION };
  }

  try {
    const saved = window.localStorage.getItem(
      PANCHANG_LOCATION_STORAGE_KEY
    );

    if (!saved) {
      return { ...DEFAULT_PANCHANG_LOCATION };
    }

    return normalizeClientLocation(JSON.parse(saved));
  } catch {
    return { ...DEFAULT_PANCHANG_LOCATION };
  }
}

export function savePanchangLocation(location) {
  if (typeof window === "undefined") return;

  const normalized = normalizeClientLocation(location);

  window.localStorage.setItem(
    PANCHANG_LOCATION_STORAGE_KEY,
    JSON.stringify(normalized)
  );

  window.dispatchEvent(
    new CustomEvent(PANCHANG_LOCATION_EVENT, {
      detail: normalized,
    })
  );
}
