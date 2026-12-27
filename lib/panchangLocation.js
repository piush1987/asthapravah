
export const PANCHANG_LOCATION_STORAGE_KEY =
  "asthapravah-panchang-location";

export const PANCHANG_LOCATION_EVENT =
  "asthapravah:panchang-location-changed";

const DEFAULT_TIMEZONE = "Asia/Kolkata";
const DEFAULT_MONTH_SYSTEM = "purnimanta";

export const DEFAULT_PANCHANG_LOCATION = Object.freeze({
  id: "ambedkar-nagar-default",
  name: "अंबेडकर नगर",
  type: "जिला",
  tehsil: "",
  district: "अंबेडकर नगर",
  admin1: "उत्तर प्रदेश",
  admin2: "अंबेडकर नगर",
  state: "उत्तर प्रदेश",
  stateCode: "UP",
  stateName: "Uttar Pradesh",
  region: "north",
  country: "भारत",
  timezone: DEFAULT_TIMEZONE,
  monthSystem: DEFAULT_MONTH_SYSTEM,
  displayName: "अंबेडकर नगर, उत्तर प्रदेश",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  source: "AsthaPravah Default",
});

/* ------------------------------------------------------------------
 * 1. INDIAN STATE / UNION TERRITORY PROFILES
 * ------------------------------------------------------------------ */

export const PANCHANG_STATE_PROFILES = Object.freeze([
  { code: "AP", name: "Andhra Pradesh", hi: "आंध्र प्रदेश", region: "south" },
  { code: "AR", name: "Arunachal Pradesh", hi: "अरुणाचल प्रदेश", region: "northeast" },
  { code: "AS", name: "Assam", hi: "असम", region: "northeast" },
  { code: "BR", name: "Bihar", hi: "बिहार", region: "east" },
  { code: "CG", name: "Chhattisgarh", hi: "छत्तीसगढ़", region: "central" },
  { code: "GA", name: "Goa", hi: "गोवा", region: "west" },
  { code: "GJ", name: "Gujarat", hi: "गुजरात", region: "west" },
  { code: "HR", name: "Haryana", hi: "हरियाणा", region: "north" },
  { code: "HP", name: "Himachal Pradesh", hi: "हिमाचल प्रदेश", region: "north" },
  { code: "JH", name: "Jharkhand", hi: "झारखंड", region: "east" },
  { code: "KA", name: "Karnataka", hi: "कर्नाटक", region: "south" },
  { code: "KL", name: "Kerala", hi: "केरल", region: "south" },
  { code: "MP", name: "Madhya Pradesh", hi: "मध्य प्रदेश", region: "central" },
  { code: "MH", name: "Maharashtra", hi: "महाराष्ट्र", region: "west" },
  { code: "MN", name: "Manipur", hi: "मणिपुर", region: "northeast" },
  { code: "ML", name: "Meghalaya", hi: "मेघालय", region: "northeast" },
  { code: "MZ", name: "Mizoram", hi: "मिजोरम", region: "northeast" },
  { code: "NL", name: "Nagaland", hi: "नागालैंड", region: "northeast" },
  { code: "OD", name: "Odisha", hi: "ओडिशा", region: "east" },
  { code: "PB", name: "Punjab", hi: "पंजाब", region: "north" },
  { code: "RJ", name: "Rajasthan", hi: "राजस्थान", region: "north" },
  { code: "SK", name: "Sikkim", hi: "सिक्किम", region: "northeast" },
  { code: "TN", name: "Tamil Nadu", hi: "तमिलनाडु", region: "south" },
  { code: "TS", name: "Telangana", hi: "तेलंगाना", region: "south" },
  { code: "TR", name: "Tripura", hi: "त्रिपुरा", region: "northeast" },
  { code: "UP", name: "Uttar Pradesh", hi: "उत्तर प्रदेश", region: "north" },
  { code: "UK", name: "Uttarakhand", hi: "उत्तराखंड", region: "north" },
  { code: "WB", name: "West Bengal", hi: "पश्चिम बंगाल", region: "east" },

  // Union Territories

  { code: "AN", name: "Andaman and Nicobar Islands", hi: "अंडमान और निकोबार द्वीपसमूह", region: "south" },
  { code: "CH", name: "Chandigarh", hi: "चंडीगढ़", region: "north" },
  { code: "DH", name: "Dadra and Nagar Haveli and Daman and Diu", hi: "दादरा और नगर हवेली और दमन और दीव", region: "west" },
  { code: "DL", name: "Delhi", hi: "दिल्ली", region: "north" },
  { code: "JK", name: "Jammu and Kashmir", hi: "जम्मू और कश्मीर", region: "north" },
  { code: "LA", name: "Ladakh", hi: "लद्दाख", region: "north" },
  { code: "LD", name: "Lakshadweep", hi: "लक्षद्वीप", region: "south" },
  { code: "PY", name: "Puducherry", hi: "पुदुचेरी", region: "south" },
]);

/* ------------------------------------------------------------------
 * 2. LOCATION NORMALIZATION HELPERS
 * ------------------------------------------------------------------ */

function cleanText(value, maxLength = 100) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

function normalizeStateLookup(value) {
  return cleanText(value, 150)
    .normalize("NFC")
    .toLocaleLowerCase("en")
    .replace(/[.,]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function findStateProfile(stateCode, stateName) {
  const code = cleanText(stateCode, 10).toUpperCase();

  if (code) {
    const profile = PANCHANG_STATE_PROFILES.find(
      (item) => item.code === code
    );

    if (profile) return profile;
  }

  const lookup = normalizeStateLookup(stateName);

  if (!lookup) return null;

  return (
    PANCHANG_STATE_PROFILES.find((item) => {
      return (
        normalizeStateLookup(item.name) === lookup ||
        normalizeStateLookup(item.hi) === lookup ||
        normalizeStateLookup(item.code) === lookup
      );
    }) || null
  );
}

function normalizeMonthSystem(value) {
  const normalized = cleanText(value, 20).toLowerCase();

  return normalized === "amanta" || normalized === "purnimanta"
    ? normalized
    : DEFAULT_MONTH_SYSTEM;
}

/* ------------------------------------------------------------------
 * 3. CLIENT LOCATION NORMALIZATION
 * ------------------------------------------------------------------ */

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
    (
      elevation !== null &&
      (
        !Number.isFinite(elevation) ||
        elevation < -500 ||
        elevation > 9000
      )
    )
  ) {
    return { ...DEFAULT_PANCHANG_LOCATION };
  }

  const state =
    cleanText(location.state) ||
    cleanText(location.stateName) ||
    cleanText(location.admin1);

  const stateProfile = findStateProfile(
    location.stateCode,
    state
  );

  const stateCode = stateProfile?.code || "";
  const stateName = stateProfile?.name || state;
  const region = stateProfile?.region || "";

  const name =
    cleanText(location.name) ||
    DEFAULT_PANCHANG_LOCATION.name;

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

    // Original display name retained.
    state,

    // Canonical state metadata.
    stateCode,
    stateName,
    region,

    // Backward compatibility.
    admin1: state,
    admin2: district,

    country,

    // India uses one civil timezone.
    timezone: DEFAULT_TIMEZONE,

    // Retain the selected month system.
    monthSystem: normalizeMonthSystem(
      location.monthSystem
    ),

    displayName,
    latitude,
    longitude,
    elevation,
    source: cleanText(location.source, 80),
  };
}

/* ------------------------------------------------------------------
 * 4. READ SAVED LOCATION
 * ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------
 * 5. SAVE LOCATION AND NOTIFY LISTENERS
 * ------------------------------------------------------------------ */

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
