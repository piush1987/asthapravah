
const PHOTON_API = "https://photon.komoot.io/api/";
const CACHE_MAX_AGE = 60 * 60;

const INDIA_BOUNDS = {
  minLat: 6,
  maxLat: 38,
  minLon: 67,
  maxLon: 98,
};

const STATE_NAMES_HI = {
  "Andhra Pradesh": "आंध्र प्रदेश",
  "Arunachal Pradesh": "अरुणाचल प्रदेश",
  Assam: "असम",
  Bihar: "बिहार",
  Chhattisgarh: "छत्तीसगढ़",
  Goa: "गोवा",
  Gujarat: "गुजरात",
  Haryana: "हरियाणा",
  "Himachal Pradesh": "हिमाचल प्रदेश",
  Jharkhand: "झारखंड",
  Karnataka: "कर्नाटक",
  Kerala: "केरल",
  "Madhya Pradesh": "मध्य प्रदेश",
  Maharashtra: "महाराष्ट्र",
  Manipur: "मणिपुर",
  Meghalaya: "मेघालय",
  Mizoram: "मिजोरam",
  Nagaland: "नागालैंड",
  Odisha: "ओडिशा",
  Punjab: "पंजाब",
  Rajasthan: "राजस्थान",
  Sikkim: "सिक्किम",
  "Tamil Nadu": "तमिलनाडु",
  Telangana: "तेलंगाना",
  Tripura: "त्रिपुरा",
  "Uttar Pradesh": "उत्तर प्रदेश",
  Uttarakhand: "उत्तराखंड",
  "West Bengal": "पश्चिम बंगाल",
  "Andaman and Nicobar Islands": "अंडमान और निकोबार द्वीपसमूह",
  Chandigarh: "चंडीगढ़",
  "Dadra and Nagar Haveli and Daman and Diu":
    "दादरा और नगर हवेली और दमन और दीव",
  Delhi: "दिल्ली",
  "Jammu and Kashmir": "जम्मू और कश्मीर",
  Ladakh: "लद्दाख",
  Lakshadweep: "लक्षद्वीप",
  Puducherry: "पुदुचेरी",
};

function clean(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}

function getHindiStateName(state) {
  const value = clean(state);
  return STATE_NAMES_HI[value] || value;
}

function getPlaceType(properties) {
  const osmValue = clean(properties.osm_value).toLowerCase();
  const type = clean(properties.type).toLowerCase();

  if (
    ["village", "hamlet", "isolated_dwelling"].includes(osmValue) ||
    ["village", "hamlet"].includes(type)
  ) {
    return "गाँव";
  }

  if (osmValue === "town" || type === "town") {
    return "कस्बा";
  }

  if (
    ["city", "municipality"].includes(osmValue) ||
    ["city", "municipality"].includes(type)
  ) {
    return "शहर";
  }

  if (
    ["suburb", "neighbourhood", "quarter"].includes(osmValue)
  ) {
    return "क्षेत्र";
  }

  if (
    osmValue === "administrative" ||
    type === "administrative"
  ) {
    return "प्रशासनिक क्षेत्र";
  }

  return "स्थान";
}

function isInIndia(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= INDIA_BOUNDS.minLat &&
    latitude <= INDIA_BOUNDS.maxLat &&
    longitude >= INDIA_BOUNDS.minLon &&
    longitude <= INDIA_BOUNDS.maxLon
  );
}

function normalizeResult(feature) {
  const properties = feature?.properties || {};
  const coordinates = feature?.geometry?.coordinates || [];

  const longitude = Number(coordinates[0]);
  const latitude = Number(coordinates[1]);

  if (!isInIndia(latitude, longitude)) {
    return null;
  }

  const country = clean(properties.country);

  if (country && !/india|भारत/i.test(country)) {
    return null;
  }

  const name = clean(properties.name);

  if (!name) {
    return null;
  }

  const stateOriginal = clean(properties.state);
  const district = clean(properties.district);

  // केवल स्रोत में स्पष्ट रूप से उपलब्ध जानकारी लें।
  // county को जिला या तहसील नहीं मानें।
  const tehsil =
    clean(properties.tehsil) ||
    clean(properties.subdistrict);

  const state = getHindiStateName(stateOriginal);
  const type = getPlaceType(properties);

  const displayParts = [
    name,
    tehsil,
    district,
    state,
    "भारत",
  ].filter(Boolean);

  const osmType = clean(properties.osm_type);
  const osmId = properties.osm_id;

  const id =
    osmType && osmId !== undefined
      ? `${osmType}-${osmId}`
      : `${latitude.toFixed(6)}-${longitude.toFixed(6)}-${name}`;

  return {
    id,
    name,
    type,
    tehsil,
    district,
    state,
    admin1: state,
    admin2: district,
    country: "भारत",
    displayName: [...new Set(displayParts)].join(", "),
    latitude,
    longitude,

    // Photon से प्रमाणित ऊँचाई उपलब्ध नहीं है।
    elevation: null,

    source: "OpenStreetMap",
  };
}


function scoreResult(location, query) {
  const normalize = (value) =>
    String(value || "")
      .toLowerCase()
      .normalize("NFKC")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();

  const q = normalize(query);
  const name = normalize(location.name);
  const district = normalize(location.district);
  const tehsil = normalize(location.tehsil);
  const state = normalize(location.state);
  const type = normalize(location.type);

  const words = q.split(" ").filter(Boolean);
  const firstWord = words[0] || "";

  let score = 0;

  // स्थान के नाम को सबसे अधिक प्राथमिकता
  if (name === q) {
    score += 200;
  } else if (name === firstWord) {
    score += 180;
  } else if (name.startsWith(firstWord + " ")) {
    score += 150;
  } else if (name.includes(firstWord)) {
    score += 100;
  }

  // खोज के बाकी शब्दों का मिलान
  for (const word of words) {
    if (name.includes(word)) score += 20;
    if (district.includes(word)) score += 12;
    if (tehsil.includes(word)) score += 12;
    if (state.includes(word)) score += 8;
  }

  // शहर और कस्बे को सामान्य POI से ऊपर रखें
  if (type === "शहर") score += 45;
  if (type === "कस्बा") score += 35;
  if (type === "गाँव") score += 25;
  if (type === "प्रशासनिक क्षेत्र") score += 15;
  if (type === "स्थान") score -= 15;
  if (type === "क्षेत्र") score -= 5;

  // खोज में Akbarpur जैसे शहर का नाम हो तो
  // PHC, Junction, Road जैसे POI नीचे रहें।
  const poiWords = [
    "phc",
    "hospital",
    "junction",
    "railway",
    "station",
    "road",
    "police",
    "school",
    "college",
    "sugar mill",
    "airfield",
  ];

  if (poiWords.some((word) => name.includes(word))) {
    score -= 100;
  }

  // जिला और तहसील की सटीक जानकारी को अतिरिक्त महत्व
  if (district && words.some((word) => district.includes(word))) {
    score += 25;
  }

  if (tehsil && words.some((word) => tehsil.includes(word))) {
    score += 25;
  }

  return score;
}


function deduplicateResults(results) {
  const seen = new Set();

  return results.filter((item) => {
    const key = [
      item.name.toLowerCase(),
      item.latitude.toFixed(5),
      item.longitude.toFixed(5),
    ].join("|");

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      success: false,
      message: "केवल GET अनुरोध स्वीकार है।",
      results: [],
    });
  }

  const query = clean(
    Array.isArray(req.query.q)
      ? req.query.q[0]
      : req.query.q
  );

  if (query.length < 2 || query.length > 100) {
    return res.status(400).json({
      success: false,
      message:
        "कृपया 2 से 100 अक्षरों के बीच स्थान का नाम दर्ज करें।",
      results: [],
    });
  }

  try {
    const url = new URL(PHOTON_API);

    url.searchParams.set("q", `${query} India`);
    url.searchParams.set("limit", "40");

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
      },
    });

    // Error की वास्तविक जानकारी सुरक्षित रखें।
    const responseText = await response.text();

    if (!response.ok) {
      console.error("Photon API error response:", {
        status: response.status,
        body: responseText,
        requestUrl: url.toString(),
      });

      throw new Error(
        `Photon API status: ${response.status}`
      );
    }

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      throw new Error(
        "Photon API ने वैध JSON Response नहीं लौटाया।"
      );
    }

    const features = Array.isArray(data.features)
      ? data.features
      : [];

    const results = features
      .map(normalizeResult)
      .filter(Boolean);

    const uniqueResults = deduplicateResults(results);

    uniqueResults.sort(
      (a, b) =>
        scoreResult(b, query) - scoreResult(a, query)
    );

    res.setHeader(
      "Cache-Control",
      `s-maxage=${CACHE_MAX_AGE}, stale-while-revalidate=3600`
    );

    return res.status(200).json({
      success: true,
      query,
      count: uniqueResults.length,
      results: uniqueResults.slice(0, 30),
    });
  } catch (error) {
    console.error("Location search error:", error);

    return res.status(503).json({
      success: false,
      message:
        "स्थान की जानकारी अभी प्राप्त नहीं हो सकी। कृपया कुछ देर बाद पुनः प्रयास करें।",
      results: [],
    });
  }
}
