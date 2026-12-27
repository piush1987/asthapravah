
/*
 * AsthaPravah — Vrat & Festival Master Data
 * File: data/vratFestivals.js
 *
 * Master catalog only. Astronomy calculations are owned by
 * Common Astronomy / Unified Panchang Observance Resolver.
 *
 * Date resolution:
 * - fixed-civil-date: fixed national civil dates
 * - astronomy: explicit normal/special astronomy rule
 * - external-schedule: fairs, seasonal events and administration-
 *   scheduled events without a supported astronomical date rule
 *
 * No event without a supported rule is treated as astronomy-resolved.
 */

export const VRAT_FESTIVAL_CATALOG_VERSION = "2.2.0";

export const DEFAULT_LOCATION_PROFILE = Object.freeze({
  stateCode: "UP",
  stateName: "Uttar Pradesh",
  region: "north",
  timezone: "Asia/Kolkata",
  monthSystem: "purnimanta",
});

/* ------------------------------------------------------------------
 * 1. CATEGORIES
 * ------------------------------------------------------------------ */

export const FESTIVAL_CATEGORIES = Object.freeze([
  { id: "vrat", name: "व्रत", nameEn: "Fasts and Vrats", order: 1 },
  { id: "parva", name: "पर्व", nameEn: "Hindu Festivals", order: 2 },
  { id: "jayanti", name: "जयंती", nameEn: "Jayantis", order: 3 },
  { id: "sankranti", name: "संक्रांति", nameEn: "Sankrantis", order: 4 },
  { id: "regional", name: "क्षेत्रीय उत्सव", nameEn: "Regional Festivals", order: 5 },
  { id: "seasonal", name: "ऋतु एवं कृषि पर्व", nameEn: "Seasonal Festivals", order: 6 },
  { id: "national", name: "राष्ट्रीय दिवस", nameEn: "National Observances", order: 7 },
  { id: "religious-mela", name: "धार्मिक मेले", nameEn: "Religious Fairs", order: 8 },
]);

/* ------------------------------------------------------------------
 * 2. STATE / UNION TERRITORY MASTER
 * ------------------------------------------------------------------ */

export const INDIAN_STATE_PROFILES = Object.freeze([
  { code: "AP", name: "Andhra Pradesh", nameHi: "आंध्र प्रदेश", region: "south" },
  { code: "AR", name: "Arunachal Pradesh", nameHi: "अरुणाचल प्रदेश", region: "northeast" },
  { code: "AS", name: "Assam", nameHi: "असम", region: "northeast" },
  { code: "BR", name: "Bihar", nameHi: "बिहार", region: "east" },
  { code: "CG", name: "Chhattisgarh", nameHi: "छत्तीसगढ़", region: "central" },
  { code: "GA", name: "Goa", nameHi: "गोवा", region: "west" },
  { code: "GJ", name: "Gujarat", nameHi: "गुजरात", region: "west" },
  { code: "HR", name: "Haryana", nameHi: "हरियाणा", region: "north" },
  { code: "HP", name: "Himachal Pradesh", nameHi: "हिमाचल प्रदेश", region: "north" },
  { code: "JH", name: "Jharkhand", nameHi: "झारखंड", region: "east" },
  { code: "KA", name: "Karnataka", nameHi: "कर्नाटक", region: "south" },
  { code: "KL", name: "Kerala", nameHi: "केरल", region: "south" },
  { code: "MP", name: "Madhya Pradesh", nameHi: "मध्य प्रदेश", region: "central" },
  { code: "MH", name: "Maharashtra", nameHi: "महाराष्ट्र", region: "west" },
  { code: "MN", name: "Manipur", nameHi: "मणिपुर", region: "northeast" },
  { code: "ML", name: "Meghalaya", nameHi: "मेघालय", region: "northeast" },
  { code: "MZ", name: "Mizoram", nameHi: "मिजोरम", region: "northeast" },
  { code: "NL", name: "Nagaland", nameHi: "नागालैंड", region: "northeast" },
  { code: "OD", name: "Odisha", nameHi: "ओडिशा", region: "east" },
  { code: "PB", name: "Punjab", nameHi: "पंजाब", region: "north" },
  { code: "RJ", name: "Rajasthan", nameHi: "राजस्थान", region: "north" },
  { code: "SK", name: "Sikkim", nameHi: "सिक्किम", region: "northeast" },
  { code: "TN", name: "Tamil Nadu", nameHi: "तमिलनाडु", region: "south" },
  { code: "TS", name: "Telangana", nameHi: "तेलंगाना", region: "south" },
  { code: "TR", name: "Tripura", nameHi: "त्रिपुरा", region: "northeast" },
  { code: "UP", name: "Uttar Pradesh", nameHi: "उत्तर प्रदेश", region: "north" },
  { code: "UK", name: "Uttarakhand", nameHi: "उत्तराखंड", region: "north" },
  { code: "WB", name: "West Bengal", nameHi: "पश्चिम बंगाल", region: "east" },
  { code: "AN", name: "Andaman and Nicobar Islands", nameHi: "अंडमान और निकोबार द्वीपसमूह", region: "island" },
  { code: "CH", name: "Chandigarh", nameHi: "चंडीगढ़", region: "north" },
  { code: "DN", name: "Dadra and Nagar Haveli and Daman and Diu", nameHi: "दादरा और नगर हवेली और दमन और दीव", region: "west" },
  { code: "DL", name: "Delhi", nameHi: "दिल्ली", region: "north" },
  { code: "JK", name: "Jammu and Kashmir", nameHi: "जम्मू और कश्मीर", region: "north" },
  { code: "LA", name: "Ladakh", nameHi: "लद्दाख", region: "north" },
  { code: "LD", name: "Lakshadweep", nameHi: "लक्षद्वीप", region: "island" },
  { code: "PY", name: "Puducherry", nameHi: "पुडुचेरी", region: "south" },
]);

export const REGIONAL_PROFILES = Object.freeze([
  { id: "north", name: "उत्तर भारत", states: ["UP", "UK", "HP", "HR", "PB", "RJ", "JK", "LA", "DL", "CH"] },
  { id: "south", name: "दक्षिण भारत", states: ["AP", "KA", "KL", "TN", "TS", "PY"] },
  { id: "east", name: "पूर्वी भारत", states: ["BR", "JH", "OD", "WB"] },
  { id: "west", name: "पश्चिम भारत", states: ["GA", "GJ", "MH", "DN"] },
  { id: "central", name: "मध्य भारत", states: ["MP", "CG"] },
  { id: "northeast", name: "पूर्वोत्तर भारत", states: ["AR", "AS", "MN", "ML", "MZ", "NL", "SK", "TR"] },
  { id: "island", name: "द्वीपीय क्षेत्र", states: ["AN", "LD"] },
]);

/* ------------------------------------------------------------------
 * 3. TITHI RULE CATALOG
 *
 * Canonical absolute tithi index:
 * - Shukla: 0–14
 * - Krishna: 15–29
 *
 * Display tithi number remains 1–15 within each paksha.
 * ------------------------------------------------------------------ */

const TITHI_NAMES = Object.freeze({
  0: "pratipada",
  1: "dwitiya",
  2: "tritiya",
  3: "chaturthi",
  4: "panchami",
  5: "shashthi",
  6: "saptami",
  7: "ashtami",
  8: "navami",
  9: "dashami",
  10: "ekadashi",
  11: "dwadashi",
  12: "trayodashi",
  13: "chaturdashi",
  14: "purnima",
  15: "pratipada",
  16: "dwitiya",
  17: "tritiya",
  18: "chaturthi",
  19: "panchami",
  20: "shashthi",
  21: "saptami",
  22: "ashtami",
  23: "navami",
  24: "dashami",
  25: "ekadashi",
  26: "dwadashi",
  27: "trayodashi",
  28: "chaturdashi",
  29: "amavasya",
});

function createTithiRule(id, paksha, tithi, dateBasis = "local-sunrise") {
  return Object.freeze({
    id,
    type: "lunar-tithi",
    paksha,
    tithi,
    dateBasis,
  });
}

const NORMAL_RULES = {};

for (let tithi = 0; tithi <= 14; tithi += 1) {
  const name = TITHI_NAMES[tithi];

  NORMAL_RULES[`tithi-shukla-${name}`] = createTithiRule(
    `tithi-shukla-${name}`,
    "shukla",
    tithi
  );
}

for (let tithi = 15; tithi <= 29; tithi += 1) {
  const name = TITHI_NAMES[tithi];

  NORMAL_RULES[`tithi-krishna-${name}`] = createTithiRule(
    `tithi-krishna-${name}`,
    "krishna",
    tithi
  );
}

export const NORMAL_RULE_CATALOG = Object.freeze({
  ...NORMAL_RULES,

  "purnima-night": createTithiRule(
    "purnima-night",
    "shukla",
    14,
    "sunset"
  ),

  "amavasya-sunrise": createTithiRule(
    "amavasya-sunrise",
    "krishna",
    29,
    "local-sunrise"
  ),

  "solar-ingress": Object.freeze({
    id: "solar-ingress",
    type: "solar-ingress",
    dateBasis: "exact-ingress",
  }),

  "fixed-national-day": Object.freeze({
    id: "fixed-national-day",
    type: "fixed-civil-date",
    dateBasis: "india-local-date",
  }),
});

/* ------------------------------------------------------------------
 * 4. SPECIAL RULE CATALOG
 *
 * Do not add a rule here unless the resolver supports its type.
 * ------------------------------------------------------------------ */

export const SPECIAL_RULE_CATALOG = Object.freeze({
  "ekadashi-parana": {
    id: "ekadashi-parana",
    type: "parana",
    resolve: "next-dwadashi-after-sunrise",
    requires: ["tithiStart", "tithiEnd", "sunrise"],
  },

  "nirjala-ekadashi": {
    id: "nirjala-ekadashi",
    type: "ekadashi-special",
    paksha: "shukla",
    tithi: 10,
    month: "jyeshtha",
    dateBasis: "local-sunrise",
    paranaRuleId: "ekadashi-parana",
  },

  "mahashivratri": {
    id: "mahashivratri",
    type: "night-vrat",
    paksha: "krishna",
    tithi: 28,
    month: "phalguna",
    dateBasis: "nishitha",
    requires: ["sunset", "nishithaMuhurta", "tithiStart", "tithiEnd"],
  },

  "janmashtami": {
    id: "janmashtami",
    type: "night-vrat",
    paksha: "krishna",
    tithi: 22,
    month: "bhadrapada",
    dateBasis: "midnight",
    requires: ["midnight", "tithiStart", "tithiEnd"],
  },

  "karwa-chauth": {
    id: "karwa-chauth",
    type: "moonrise-vrat",
    paksha: "krishna",
    tithi: 18,
    month: "kartika",
    dateBasis: "evening",
    requires: ["sunset", "moonrise", "tithiStart", "tithiEnd"],
  },

  "holika-dahan": {
    id: "holika-dahan",
    type: "sunset-tithi-and-bhadra",
    paksha: "shukla",
    tithi: 14,
    month: "phalguna",
    dateBasis: "sunset",
    requires: ["sunset", "tithiStart", "tithiEnd", "bhadraStart", "bhadraEnd"],
  },

  "diwali-lakshmi-puja": {
    id: "diwali-lakshmi-puja",
    type: "amavasya-pradosha",
    paksha: "krishna",
    tithi: 29,
    month: "kartika",
    dateBasis: "pradosha",
    requires: ["sunset", "pradoshaMuhurta", "tithiStart", "tithiEnd"],
  },

  "ganesh-chaturthi": {
    id: "ganesh-chaturthi",
    type: "midday-tithi",
    paksha: "shukla",
    tithi: 3,
    month: "bhadrapada",
    dateBasis: "madhyahna",
    requires: ["madhyahnaMuhurta", "tithiStart", "tithiEnd"],
  },

  "raksha-bandhan": {
    id: "raksha-bandhan",
    type: "purnima-bhadra",
    paksha: "shukla",
    tithi: 14,
    month: "shravana",
    dateBasis: "daytime-after-bhadra",
    requires: ["sunrise", "tithiStart", "tithiEnd", "bhadraStart", "bhadraEnd"],
  },

  "navratri-ghatasthapana": {
    id: "navratri-ghatasthapana",
    type: "pratipada-muhurta",
    paksha: "shukla",
    tithi: 0,
    dateBasis: "pratah-muhurta",
    requires: ["sunrise", "ghatasthapanaMuhurta", "tithiStart", "tithiEnd"],
  },

  "makar-sankranti-ingress": {
    id: "makar-sankranti-ingress",
    type: "solar-ingress",
    sign: "capricorn",
    dateBasis: "exact-ingress",
    requires: ["solarIngress", "ingressTime"],
  },

  "vishu-solar-ingress": {
    id: "vishu-solar-ingress",
    type: "solar-ingress",
    sign: "aries",
    dateBasis: "exact-ingress",
    requires: ["solarIngress", "ingressTime"],
  },

  "onam-thiruvonam": {
    id: "onam-thiruvonam",
    type: "solar-month-nakshatra",
    solarMonth: "chingam",
    nakshatra: "shravana",
    dateBasis: "local-sunrise",
    requires: ["solarMonth", "nakshatra", "sunrise"],
  },

  "pongal-sequence": {
    id: "pongal-sequence",
    type: "multi-day-solar-festival",
    solarIngress: "capricorn",
    dateBasis: "solar-ingress",
    requires: ["solarIngress", "ingressTime"],
  },
});

/* ------------------------------------------------------------------
 * 5. DETAIL CONTENT
 *
 * Keep content fields consistent for every event.
 * Unverified stories/mantras/ritual instructions are not fabricated.
 * ------------------------------------------------------------------ */

const EMPTY_DETAILS = Object.freeze({
  importance: { hi: "", en: "" },
  story: { hi: "", en: "" },
  pujaMaterials: { hi: [], en: [] },
  pujaVidhi: { hi: [], en: [] },
  vratRules: { hi: [], en: [] },
  mantra: { hi: [], en: [] },
  traditions: { hi: [], en: [] },
  muhurta: {
    type: "astronomy-dependent",
    descriptionHi: "स्थानीय पंचांग और संबंधित पर्व के नियम के अनुसार निर्धारित होगा।",
    descriptionEn: "To be determined using the local Panchang and the observance-specific rule.",
  },
  parana: {
    applicable: false,
    descriptionHi: "",
    descriptionEn: "",
  },
  contentStatus: "needs-source-validation",
});

/*
 * Curated introductory details for major observances.
 * These are descriptive summaries, not a substitute for a sourced
 * religious publication or a location-specific Panchang.
 */

const EVENT_DETAILS = Object.freeze({
  "mahashivratri": {
    importance: {
      hi: "महाशिवरात्रि भगवान शिव की आराधना का प्रमुख पर्व है। भक्त उपवास, रात्रि-जागरण और शिवलिंग पूजन करते हैं।",
      en: "Maha Shivaratri is a major observance dedicated to Lord Shiva, traditionally marked by fasting, night vigil and Shiva worship.",
    },
    story: {
      hi: "इस पर्व से शिव-पार्वती विवाह, शिवलिंग के प्राकट्य और शिव की अनंत सत्ता से जुड़ी विभिन्न पुराणपरंपराएँ संबंधित हैं।",
      en: "Different Puranic traditions associate the observance with the divine marriage of Shiva and Parvati and the manifestation of the infinite Shiva principle.",
    },
    pujaMaterials: {
      hi: ["शिवलिंग या भगवान शिव का चित्र", "जल", "बेलपत्र", "फल", "धूप", "दीप", "पुष्प"],
      en: ["Shiva lingam or image", "Water", "Bilva leaves", "Fruits", "Incense", "Lamp", "Flowers"],
    },
    pujaVidhi: {
      hi: ["प्रातः स्नान कर व्रत का संकल्प लें।", "शिवलिंग पर जल अर्पित करें।", "बेलपत्र और पुष्प अर्पित करें।", "रात्रि में शिव आराधना और मंत्र-जप करें।"],
      en: ["Bathe and take the fasting vow.", "Offer water to the Shiva lingam.", "Offer bilva leaves and flowers.", "Worship Shiva and recite prayers during the night."],
    },
    vratRules: {
      hi: ["व्रत का स्वरूप अपनी स्वास्थ्य स्थिति और पारिवारिक परंपरा के अनुसार रखें।", "रात्रि-जागरण परंपरागत है, अनिवार्य स्वास्थ्य नियम नहीं।"],
      en: ["Choose a fasting observance suitable to your health and family tradition.", "The night vigil is traditional, not a medical requirement."],
    },
    mantra: {
      hi: ["ॐ नमः शिवाय"],
      en: ["Om Namah Shivaya"],
    },
    traditions: {
      hi: ["रात्रि के चार प्रहरों में पूजा की परंपरा।", "शिवलिंग पर जलाभिषेक।"],
      en: ["Worship during the four traditional night watches.", "Abhisheka of the Shiva lingam."],
    },
    contentStatus: "introductory-content",
  },

  "holi": {
    importance: {
      hi: "होली वसंत ऋतु, उल्लास, सामाजिक मेल-मिलाप और अधर्म पर धर्म की विजय का लोकप्रिय पर्व है।",
      en: "Holi is a spring festival associated with joy, community celebration and the victory of righteousness.",
    },
    story: {
      hi: "होली की धार्मिक पृष्ठभूमि भक्त प्रह्लाद और होलिका की कथा से जुड़ी है।",
      en: "The religious background of Holi is associated with the story of Prahlada and Holika.",
    },
    pujaMaterials: {
      hi: ["प्राकृतिक रंग", "गुलाल", "पुष्प", "मिठाई"],
      en: ["Natural colours", "Gulal", "Flowers", "Sweets"],
    },
    pujaVidhi: {
      hi: ["परिवार और समुदाय के साथ परंपरानुसार उत्सव मनाएँ।", "सुरक्षित और त्वचा-अनुकूल प्राकृतिक रंगों का प्रयोग करें।"],
      en: ["Celebrate according to family and community traditions.", "Use safe, skin-friendly natural colours."],
    },
    traditions: {
      hi: ["रंगोत्सव", "फाग और लोकगीत", "मिलन और शुभकामनाएँ"],
      en: ["Colour celebrations", "Phag songs and folk music", "Community gatherings and greetings"],
    },
    contentStatus: "introductory-content",
  },

  "holika-dahan": {
    importance: {
      hi: "होलिका दहन बुराई पर अच्छाई और अहंकार पर भक्ति की विजय का प्रतीकात्मक अनुष्ठान है।",
      en: "Holika Dahan symbolically represents the victory of devotion and righteousness over evil.",
    },
    story: {
      hi: "यह अनुष्ठान भक्त प्रह्लाद, हिरण्यकशिपु और होलिका की कथा से जुड़ा है।",
      en: "The ritual is associated with the story of Prahlada, Hiranyakashipu and Holika.",
    },
    pujaMaterials: {
      hi: ["रोली", "अक्षत", "पुष्प", "नारियल", "नई फसल की बालियाँ"],
      en: ["Roli", "Akshata", "Flowers", "Coconut", "New harvest grains"],
    },
    pujaVidhi: {
      hi: ["स्थानीय परंपरा के अनुसार होलिका पूजन करें।", "भद्रा और स्थानीय पंचांग से निर्धारित शुभ समय का ध्यान रखें।", "सुरक्षित स्थान पर नियंत्रित अग्नि अनुष्ठान करें।"],
      en: ["Perform Holika worship according to local tradition.", "Observe the auspicious timing determined using Bhadra and the local Panchang.", "Conduct the bonfire ritual safely in an appropriate location."],
    },
    traditions: {
      hi: ["होलिका पूजन", "अग्नि की परिक्रमा की क्षेत्रीय परंपरा", "नई फसल अर्पित करना"],
      en: ["Holika worship", "Regional circumambulation traditions", "Offering new harvest grains"],
    },
    muhurta: {
      type: "sunset-tithi-and-bhadra",
      descriptionHi: "पूर्णिमा तिथि, सूर्यास्त और भद्रा की स्थिति के आधार पर निर्धारित होगा।",
      descriptionEn: "Determined from Purnima tithi, sunset and Bhadra timings.",
    },
    contentStatus: "introductory-content",
  },

  "krishna-janmashtami": {
    importance: {
      hi: "श्रीकृष्ण जन्माष्टमी भगवान श्रीकृष्ण के जन्मोत्सव के रूप में मनाई जाती है।",
      en: "Krishna Janmashtami celebrates the birth of Lord Krishna.",
    },
    story: {
      hi: "यह पर्व देवकी-वसुदेव के पुत्र श्रीकृष्ण के जन्म और कंस के अत्याचार से मुक्ति की कथा से संबंधित है।",
      en: "The observance is associated with Krishna's birth to Devaki and Vasudeva and the deliverance from Kamsa's tyranny.",
    },
    pujaMaterials: {
      hi: ["बालकृष्ण की प्रतिमा", "पंचामृत", "तुलसी दल", "माखन-मिश्री", "फल", "पुष्प", "दीप"],
      en: ["Child Krishna image", "Panchamrita", "Tulsi leaves", "Butter and sugar", "Fruits", "Flowers", "Lamp"],
    },
    pujaVidhi: {
      hi: ["व्रत का संकल्प लें।", "मध्यरात्रि में जन्मोत्सव और पूजन करें।", "बालकृष्ण को स्नान और भोग अर्पित करें।", "आरती और नाम-स्मरण करें।"],
      en: ["Take the fasting vow.", "Perform the birth celebration and worship at midnight.", "Bathe the child Krishna image and offer food.", "Perform arati and devotional remembrance."],
    },
    vratRules: {
      hi: ["उपवास का प्रकार अपनी क्षमता और परंपरा के अनुसार रखें।", "पारण स्थानीय परंपरा और व्रत नियम के अनुसार करें।"],
      en: ["Choose a fast suitable to your capacity and tradition.", "Break the fast according to the applicable local observance rules."],
    },
    mantra: {
      hi: ["ॐ नमो भगवते वासुदेवाय"],
      en: ["Om Namo Bhagavate Vasudevaya"],
    },
    traditions: {
      hi: ["मध्यरात्रि जन्मोत्सव", "झाँकी", "भजन-कीर्तन", "दही-हांडी की क्षेत्रीय परंपरा"],
      en: ["Midnight birth celebration", "Decorated tableaux", "Devotional singing", "Regional Dahi Handi celebrations"],
    },
    contentStatus: "introductory-content",
  },

  "ganesh-chaturthi": {
    importance: {
      hi: "गणेश चतुर्थी भगवान गणेश के जन्मोत्सव और विघ्न-विनाशक रूप की उपासना का पर्व है।",
      en: "Ganesh Chaturthi celebrates the birth of Lord Ganesha and his worship as the remover of obstacles.",
    },
    story: {
      hi: "यह पर्व माता पार्वती और भगवान गणेश से जुड़ी जन्मकथा तथा गणेश की प्रथम पूज्य परंपरा से संबंधित है।",
      en: "The observance is associated with the birth narratives of Ganesha and his place as the first deity traditionally worshipped.",
    },
    pujaMaterials: {
      hi: ["गणेश प्रतिमा", "दूर्वा", "लाल पुष्प", "मोदक", "फल", "धूप", "दीप"],
      en: ["Ganesha image", "Durva grass", "Red flowers", "Modaka", "Fruits", "Incense", "Lamp"],
    },
    pujaVidhi: {
      hi: ["मध्याह्न पूजा का संकल्प लें।", "प्रतिमा स्थापित कर आवाहन करें।", "दूर्वा, पुष्प और मोदक अर्पित करें।", "आरती और मंत्र-जप करें।"],
      en: ["Prepare for the midday worship.", "Install the image and perform the invocation.", "Offer durva, flowers and modaka.", "Perform arati and mantra recitation."],
    },
    mantra: {
      hi: ["ॐ गं गणपतये नमः"],
      en: ["Om Gam Ganapataye Namah"],
    },
    traditions: {
      hi: ["सार्वजनिक गणेशोत्सव", "घरों में गणेश स्थापना", "क्षेत्रीय परंपरा के अनुसार विसर्जन"],
      en: ["Community Ganesh festivals", "Home installation of Ganesha", "Immersion according to local tradition"],
    },
    muhurta: {
      type: "madhyahna-tithi",
      descriptionHi: "मध्याह्न काल में चतुर्थी तिथि की उपस्थिति के आधार पर निर्धारित होगा।",
      descriptionEn: "Determined by the presence of Chaturthi tithi during Madhyahna.",
    },
    contentStatus: "introductory-content",
  },

  "diwali": {
    importance: {
      hi: "दीपावली प्रकाश, समृद्धि, मंगल और अंधकार पर प्रकाश की विजय का प्रमुख पर्व है।",
      en: "Diwali is a major festival of light, prosperity and the triumph of light over darkness.",
    },
    story: {
      hi: "दीपावली से श्रीराम के अयोध्या आगमन, लक्ष्मी पूजन और अन्य क्षेत्रीय धार्मिक परंपराएँ जुड़ी हैं।",
      en: "Diwali is associated with the return of Rama to Ayodhya, Lakshmi worship and several regional religious traditions.",
    },
    pujaMaterials: {
      hi: ["दीपक", "घी या तेल", "बाती", "पुष्प", "मिठाई", "धूप", "अक्षत", "लक्ष्मी-गणेश प्रतिमा"],
      en: ["Lamps", "Ghee or oil", "Wicks", "Flowers", "Sweets", "Incense", "Rice grains", "Lakshmi-Ganesha images"],
    },
    pujaVidhi: {
      hi: ["घर और पूजा स्थल स्वच्छ करें।", "स्थानीय पंचांग के अनुसार लक्ष्मी-गणेश पूजन करें।", "दीप प्रज्वलित करें।", "आरती और प्रसाद वितरण करें।"],
      en: ["Clean the home and worship area.", "Worship Lakshmi and Ganesha according to the local Panchang.", "Light lamps.", "Perform arati and distribute prasad."],
    },
    mantra: {
      hi: ["ॐ श्रीं महालक्ष्म्यै नमः"],
      en: ["Om Shreem Mahalakshmyai Namah"],
    },
    traditions: {
      hi: ["दीप प्रज्वलन", "लक्ष्मी-गणेश पूजन", "परिवार और समुदाय के साथ उत्सव"],
      en: ["Lighting lamps", "Lakshmi-Ganesha worship", "Family and community celebrations"],
    },
    muhurta: {
      type: "amavasya-pradosha",
      descriptionHi: "अमावस्या तिथि और प्रदोष काल के आधार पर लक्ष्मी पूजन का समय निर्धारित होगा।",
      descriptionEn: "Lakshmi Puja timing is determined using Amavasya tithi and Pradosha period.",
    },
    contentStatus: "introductory-content",
  },

  "raksha-bandhan": {
    importance: {
      hi: "रक्षाबंधन भाई-बहन के स्नेह, मंगलकामना और पारिवारिक संबंधों का पर्व है।",
      en: "Raksha Bandhan celebrates affection, goodwill and family bonds between siblings.",
    },
    story: {
      hi: "रक्षाबंधन से संबंधित अनेक पौराणिक और लोकपरंपराएँ प्रचलित हैं; अलग-अलग क्षेत्रों में कथाओं के रूप भिन्न हैं।",
      en: "Several Puranic and folk traditions are associated with Raksha Bandhan, with variations across regions.",
    },
    pujaMaterials: {
      hi: ["राखी", "रोली", "अक्षत", "दीप", "मिठाई"],
      en: ["Rakhi thread", "Roli", "Rice grains", "Lamp", "Sweets"],
    },
    pujaVidhi: {
      hi: ["स्थानीय शुभ समय में पूजा की थाली तैयार करें।", "तिलक लगाकर राखी बाँधें।", "मंगलकामना और मिठाई का आदान-प्रदान करें।"],
      en: ["Prepare the worship plate for the locally determined auspicious time.", "Apply tilak and tie the rakhi.", "Exchange blessings and sweets."],
    },
    muhurta: {
      type: "purnima-bhadra",
      descriptionHi: "पूर्णिमा और भद्रा की स्थिति देखकर राखी बाँधने का समय निर्धारित होगा।",
      descriptionEn: "The tying time is determined from Purnima and Bhadra timings.",
    },
    contentStatus: "introductory-content",
  },

  "chhath-puja": {
    importance: {
      hi: "छठ पूजा सूर्यदेव और छठी मैया की उपासना का प्रमुख लोकपर्व है। इसमें सूर्य को संध्या और प्रातः अर्घ्य दिया जाता है।",
      en: "Chhath is a major folk observance dedicated to the Sun and Chhathi Maiya, with offerings at sunset and sunrise.",
    },
    story: {
      hi: "छठ से जुड़ी लोककथाएँ और धार्मिक मान्यताएँ क्षेत्र के अनुसार भिन्न हैं।",
      en: "Chhath has several regional folk narratives and religious traditions.",
    },
    pujaMaterials: {
      hi: ["बाँस का सूप", "दौरा", "फल", "ठेकुआ", "गन्ना", "नारियल", "दीप", "जल"],
      en: ["Bamboo winnowing basket", "Offering basket", "Fruits", "Thekua", "Sugarcane", "Coconut", "Lamp", "Water"],
    },
    pujaVidhi: {
      hi: ["नहाय-खाय से पर्व की शुरुआत होती है।", "खरना के दिन प्रसाद तैयार किया जाता है।", "संध्या में अस्ताचलगामी सूर्य को अर्घ्य दिया जाता है।", "प्रातः उदीयमान सूर्य को अर्घ्य देकर व्रत पूर्ण किया जाता है।"],
      en: ["The observance begins with Nahay-Khay.", "Prasad is prepared on Kharna.", "Offer arghya to the setting Sun.", "Complete the observance by offering arghya to the rising Sun."],
    },
    vratRules: {
      hi: ["छठ का कठोर निर्जल व्रत स्वास्थ्य की दृष्टि से चुनौतीपूर्ण हो सकता है।", "व्रत का पालन अपनी स्वास्थ्य स्थिति और परंपरा के अनुसार करें।"],
      en: ["The strict waterless fast can be physically demanding.", "Observe the fast according to health needs and family tradition."],
    },
    traditions: {
      hi: ["नहाय-खाय", "खरना", "संध्या अर्घ्य", "उषा अर्घ्य"],
      en: ["Nahay-Khay", "Kharna", "Evening arghya", "Morning arghya"],
    },
    contentStatus: "introductory-content",
  },

  "nirjala-ekadashi": {
    importance: {
      hi: "निर्जला एकादशी ज्येष्ठ शुक्ल पक्ष की एकादशी है। इसे भीमसेनी एकादशी भी कहा जाता है।",
      en: "Nirjala Ekadashi falls on the Shukla Ekadashi of Jyeshtha and is also known as Bhimseni Ekadashi.",
    },
    story: {
      hi: "लोकप्रिय वैष्णव परंपरा में इसका संबंध भीम और व्यासजी की कथा से बताया जाता है।",
      en: "Vaishnava tradition commonly associates this observance with the story of Bhima and Vyasa.",
    },
    pujaMaterials: {
      hi: ["भगवान विष्णु का चित्र", "तुलसी दल", "फल", "जल", "पुष्प", "दीप"],
      en: ["Image of Vishnu", "Tulsi leaves", "Fruits", "Water", "Flowers", "Lamp"],
    },
    pujaVidhi: {
      hi: ["एकादशी व्रत का संकल्प लें।", "भगवान विष्णु का पूजन करें।", "सामर्थ्य और स्वास्थ्य के अनुसार उपवास करें।", "द्वादशी के पारण नियम का पालन करें।"],
      en: ["Take the Ekadashi vow.", "Worship Lord Vishnu.", "Fast according to health and personal capacity.", "Observe the Dwadashi parana rules."],
    },
    vratRules: {
      hi: ["निर्जल उपवास सभी के लिए उपयुक्त नहीं है।", "बीमारी, गर्भावस्था, वृद्धावस्था या दवा लेने की स्थिति में कठोर उपवास न करें।"],
      en: ["A waterless fast is not suitable for everyone.", "People who are ill, pregnant, elderly or taking medication should avoid a strict fast."],
    },
    mantra: {
      hi: ["ॐ नमो भगवते वासुदेवाय"],
      en: ["Om Namo Bhagavate Vasudevaya"],
    },
    parana: {
      applicable: true,
      descriptionHi: "द्वादशी तिथि में स्थानीय सूर्योदय और पारण नियम के अनुसार।",
      descriptionEn: "On Dwadashi according to local sunrise and the applicable parana rule.",
    },
    contentStatus: "introductory-content",
  },

  "makara-sankranti": {
    importance: {
      hi: "मकर संक्रांति सूर्य के मकर राशि में प्रवेश से संबंधित सौर पर्व है।",
      en: "Makara Sankranti is a solar observance marking the Sun's ingress into Capricorn.",
    },
    story: {
      hi: "इस पर्व से उत्तरायण, दान, स्नान और नई ऋतु के आरंभ से जुड़ी परंपराएँ संबंधित हैं।",
      en: "The observance is associated with Uttarayana, charity, ritual bathing and seasonal traditions.",
    },
    pujaMaterials: {
      hi: ["तिल", "गुड़", "अन्न", "वस्त्र", "दीप"],
      en: ["Sesame", "Jaggery", "Grains", "Clothing", "Lamp"],
    },
    pujaVidhi: {
      hi: ["स्नान और सूर्य को अर्घ्य दें।", "तिल और अन्न का दान स्थानीय परंपरा के अनुसार करें।", "परिवार और समुदाय के साथ पर्व मनाएँ।"],
      en: ["Bathe and offer arghya to the Sun.", "Donate sesame and grains according to local tradition.", "Celebrate with family and community."],
    },
    traditions: {
      hi: ["तिल-गुड़ का सेवन", "दान-पुण्य", "पतंगोत्सव की क्षेत्रीय परंपरा"],
      en: ["Sesame and jaggery foods", "Charity", "Regional kite-flying traditions"],
    },
    muhurta: {
      type: "solar-ingress",
      descriptionHi: "सूर्य के मकर राशि में वास्तविक प्रवेश समय से संबंधित पुण्यकाल निर्धारित होगा।",
      descriptionEn: "The auspicious period is determined from the actual solar ingress into Capricorn.",
    },
    contentStatus: "introductory-content",
  },


  // --------------------------------------------------
// CHAITRA NAVRATRI - NINE DAYS
// --------------------------------------------------

"chaitra-navratri": {
  importance: {
    hi: "चैत्र नवरात्रि के प्रथम दिन माँ शैलपुत्री की पूजा की जाती है। वे शक्ति, धैर्य और दृढ़ संकल्प की प्रतीक हैं। इसी दिन घटस्थापना के साथ नौ दिवसीय देवी आराधना आरंभ होती है।",
    en: "The first day of Chaitra Navratri is dedicated to Maa Shailputri, symbolizing strength, patience and determination. Ghatasthapana marks the beginning of nine days of worship.",
  },
  story: {
    hi: "माँ शैलपुत्री को पर्वतराज हिमालय की पुत्री और देवी पार्वती का स्वरूप माना जाता है। वे वृषभ पर विराजमान रहती हैं और उनके हाथों में त्रिशूल तथा कमल होता है।",
    en: "Maa Shailputri is regarded as the daughter of the Himalayas and a form of Goddess Parvati. She rides a bull and holds a trident and lotus.",
  },
  pujaMaterials: {
    hi: ["माँ की प्रतिमा या चित्र", "कलश और शुद्ध जल", "मिट्टी और जौ", "लाल या पीले पुष्प", "अक्षत और रोली", "धूप और दीप", "फल और नैवेद्य"],
    en: ["Image or idol of the Goddess", "Kalash and clean water", "Soil and barley seeds", "Red or yellow flowers", "Rice grains and roli", "Incense and lamp", "Fruits and food offering"],
  },
  pujaVidhi: {
    hi: ["पूजा स्थान की सफाई करें।", "परंपरा के अनुसार घटस्थापना करें।", "माँ शैलपुत्री का ध्यान और पूजन करें।", "पुष्प, अक्षत, धूप और दीप अर्पित करें।", "मंत्र जप और आरती करें।"],
    en: ["Clean the worship area.", "Perform Ghatasthapana according to family tradition.", "Meditate upon and worship Maa Shailputri.", "Offer flowers, rice, incense and a lamp.", "Chant the mantra and perform aarti."],
  },
  vratRules: {
    hi: ["व्रत अपनी शारीरिक क्षमता और पारिवारिक परंपरा के अनुसार रखें।", "सात्त्विक भोजन करें।", "स्वच्छता और संयम बनाए रखें।", "फलाहार या उपवास का प्रकार अपनी परंपरा के अनुसार चुनें।"],
    en: ["Observe fasting according to health and family tradition.", "Prefer sattvic food.", "Maintain cleanliness and self-discipline.", "Choose the fasting method according to your tradition."],
  },
  mantra: {
    hi: ["ॐ देवी शैलपुत्र्यै नमः।"],
    en: ["Om Devi Shailaputryai Namah."],
  },
  traditions: {
    hi: ["घटस्थापना", "जौ बोना", "अखंड ज्योति प्रज्वलित करना", "दुर्गा सप्तशती या देवी स्तुति का पाठ"],
    en: ["Ghatasthapana", "Sowing barley seeds", "Lighting an Akhand Jyoti", "Recitation of Durga Saptashati or devotional hymns"],
  },
  muhurta: {
    type: "astronomy-dependent",
    descriptionHi: "घटस्थापना का मुहूर्त स्थानीय सूर्योदय, तिथि और मान्य शास्त्रीय नियमों के अनुसार निर्धारित किया जाता है।",
    descriptionEn: "The Ghatasthapana muhurta is determined using local sunrise, tithi and applicable traditional rules.",
  },
  contentStatus: "needs-source-validation",
},

"chaitra-navratri-dwitiya": {
  importance: {
    hi: "दूसरे दिन माँ ब्रह्मचारिणी की पूजा होती है। उनका स्वरूप तपस्या, संयम, साधना और अटूट संकल्प का प्रतीक है।",
    en: "The second day honours Maa Brahmacharini, symbolizing penance, discipline, spiritual practice and unwavering determination.",
  },
  story: {
    hi: "माँ ब्रह्मचारिणी को देवी पार्वती के तपस्विनी स्वरूप के रूप में पूजा जाता है। वे हाथों में जपमाला और कमंडल धारण करती हैं।",
    en: "Maa Brahmacharini is worshipped as the ascetic form of Goddess Parvati. She carries a rosary and a water pot.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "सफेद पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और मिश्री"],
    en: ["Image of the Goddess", "White flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and rock sugar"],
  },
  pujaVidhi: {
    hi: ["स्नान करके स्वच्छ वस्त्र धारण करें।", "माँ ब्रह्मचारिणी का ध्यान करें।", "पुष्प, चंदन और अक्षत अर्पित करें।", "मंत्र जप और आरती करें।"],
    en: ["Bathe and wear clean clothes.", "Meditate upon Maa Brahmacharini.", "Offer flowers, sandalwood and rice grains.", "Chant the mantra and perform aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक भोजन करें।", "वाणी और व्यवहार में संयम रखें।", "व्रत अपनी क्षमता और परंपरा के अनुसार रखें।"],
    en: ["Prefer sattvic food.", "Maintain discipline in speech and conduct.", "Observe fasting according to health and tradition."],
  },
  mantra: {
    hi: ["ॐ देवी ब्रह्मचारिण्यै नमः।"],
    en: ["Om Devi Brahmacharinyai Namah."],
  },
  traditions: {
    hi: ["देवी की आराधना", "मंत्र जप", "ध्यान और स्वाध्याय", "भजन-कीर्तन"],
    en: ["Worship of the Goddess", "Mantra chanting", "Meditation and spiritual study", "Devotional singing"],
  },
  contentStatus: "needs-source-validation",
},

"chaitra-navratri-tritiya": {
  importance: {
    hi: "तीसरे दिन माँ चंद्रघंटा की आराधना होती है। वे साहस, शौर्य और नकारात्मक शक्तियों से रक्षा की प्रतीक हैं।",
    en: "The third day is dedicated to Maa Chandraghanta, symbolizing courage, valour and protection against negative forces.",
  },
  story: {
    hi: "माँ चंद्रघंटा के मस्तक पर घंटे के आकार का अर्धचंद्र सुशोभित है। उन्हें देवी दुर्गा का वीर और रक्षक स्वरूप माना जाता है।",
    en: "Maa Chandraghanta bears a crescent shaped like a bell on her forehead. She is revered as a courageous and protective form of Durga.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "पीले या लाल पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और नैवेद्य"],
    en: ["Image of the Goddess", "Yellow or red flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and food offering"],
  },
  pujaVidhi: {
    hi: ["पूजा स्थान को स्वच्छ करें।", "माँ चंद्रघंटा का ध्यान करें।", "पुष्प और अक्षत अर्पित करें।", "मंत्र जप और आरती करें।"],
    en: ["Clean the worship area.", "Meditate upon Maa Chandraghanta.", "Offer flowers and rice grains.", "Chant the mantra and perform aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक आहार ग्रहण करें।", "क्रोध और कटु वाणी से बचें।", "व्रत में स्वास्थ्य और पारिवारिक परंपरा का ध्यान रखें।"],
    en: ["Follow a sattvic diet.", "Avoid anger and harsh speech.", "Observe fasting with regard to health and family tradition."],
  },
  mantra: {
    hi: ["ॐ देवी चन्द्रघण्टायै नमः।"],
    en: ["Om Devi Chandraghantayai Namah."],
  },
  traditions: {
    hi: ["देवी पूजन", "दुर्गा स्तुति", "मंत्र जप", "आरती और भजन"],
    en: ["Goddess worship", "Durga hymns", "Mantra chanting", "Aarti and devotional songs"],
  },
  contentStatus: "needs-source-validation",
},

"chaitra-navratri-chaturthi": {
  importance: {
    hi: "चौथे दिन माँ कूष्माण्डा की पूजा की जाती है। उन्हें सृष्टि की आदिशक्ति और ब्रह्मांड की रचनात्मक ऊर्जा का स्वरूप माना जाता है।",
    en: "The fourth day honours Maa Kushmanda, traditionally associated with primordial creative energy and the universe.",
  },
  story: {
    hi: "धार्मिक मान्यता के अनुसार माँ कूष्माण्डा ने अपनी दिव्य मुस्कान से ब्रह्मांड की रचना की। वे ऊर्जा, प्रकाश और सृजन की प्रतीक हैं।",
    en: "According to traditional belief, Maa Kushmanda created the universe through her divine smile. She symbolizes energy, light and creation.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "लाल या पीले पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और मालपुआ या अन्य नैवेद्य"],
    en: ["Image of the Goddess", "Red or yellow flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and malpua or another traditional offering"],
  },
  pujaVidhi: {
    hi: ["स्नान करके पूजा की तैयारी करें।", "माँ कूष्माण्डा का ध्यान करें।", "पुष्प, अक्षत और नैवेद्य अर्पित करें।", "मंत्र जप और आरती करें।"],
    en: ["Bathe and prepare for worship.", "Meditate upon Maa Kushmanda.", "Offer flowers, rice grains and food.", "Chant the mantra and perform aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक भोजन करें।", "पूजा और जप में नियमितता रखें।", "व्रत अपनी क्षमता के अनुसार करें।"],
    en: ["Prefer sattvic food.", "Maintain regularity in worship and chanting.", "Fast according to personal capacity."],
  },
  mantra: {
    hi: ["ॐ देवी कूष्माण्डायै नमः।"],
    en: ["Om Devi Kushmandayai Namah."],
  },
  traditions: {
    hi: ["देवी आराधना", "भोग अर्पण", "दुर्गा सप्तशती पाठ", "आरती"],
    en: ["Goddess worship", "Food offering", "Recitation of Durga Saptashati", "Aarti"],
  },
  contentStatus: "needs-source-validation",
},

"chaitra-navratri-panchami": {
  importance: {
    hi: "पाँचवें दिन माँ स्कंदमाता की आराधना होती है। वे मातृत्व, करुणा और वात्सल्य की प्रतीक हैं।",
    en: "The fifth day honours Maa Skandamata, symbolizing motherhood, compassion and loving care.",
  },
  story: {
    hi: "माँ स्कंदमाता भगवान स्कंद की माता हैं। उनका स्वरूप मातृप्रेम, संरक्षण और करुणा का संदेश देता है।",
    en: "Maa Skandamata is the mother of Lord Skanda. Her form represents maternal love, protection and compassion.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "पीले पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और केले का भोग"],
    en: ["Image of the Goddess", "Yellow flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and bananas as an offering"],
  },
  pujaVidhi: {
    hi: ["माँ स्कंदमाता का ध्यान करें।", "पुष्प, अक्षत और फल अर्पित करें।", "मंत्र जप करें।", "देवी की आरती करें।"],
    en: ["Meditate upon Maa Skandamata.", "Offer flowers, rice grains and fruits.", "Chant the mantra.", "Perform the Goddess's aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक भोजन करें।", "परिवार में प्रेम और सद्भाव बनाए रखें।", "व्रत अपनी क्षमता के अनुसार रखें।"],
    en: ["Prefer sattvic food.", "Maintain love and harmony within the family.", "Observe fasting according to personal capacity."],
  },
  mantra: {
    hi: ["ॐ देवी स्कन्दमातायै नमः।"],
    en: ["Om Devi Skandamatayai Namah."],
  },
  traditions: {
    hi: ["मातृशक्ति की पूजा", "फल और नैवेद्य अर्पण", "परिवार के कल्याण की प्रार्थना", "आरती"],
    en: ["Worship of the Divine Mother", "Offering fruits and food", "Prayers for family welfare", "Aarti"],
  },
  contentStatus: "needs-source-validation",
},

"chaitra-navratri-shashthi": {
  importance: {
    hi: "छठे दिन माँ कात्यायनी की पूजा होती है। वे साहस, शक्ति और धर्म की रक्षा का स्वरूप हैं।",
    en: "The sixth day honours Maa Katyayani, associated with courage, strength and the protection of righteousness.",
  },
  story: {
    hi: "पौराणिक परंपरा में माँ कात्यायनी को ऋषि कात्यायन की तपस्या से प्रकट हुई देवी माना जाता है। वे दुर्गा का पराक्रमी स्वरूप हैं।",
    en: "In traditional accounts, Maa Katyayani manifested through the devotion of Sage Katyayana. She is a powerful form of Durga.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "लाल पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और नैवेद्य"],
    en: ["Image of the Goddess", "Red flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and food offering"],
  },
  pujaVidhi: {
    hi: ["माँ कात्यायनी का ध्यान करें।", "पुष्प, अक्षत और नैवेद्य अर्पित करें।", "मंत्र जप करें।", "आरती और देवी स्तुति करें।"],
    en: ["Meditate upon Maa Katyayani.", "Offer flowers, rice grains and food.", "Chant the mantra.", "Perform aarti and recite devotional hymns."],
  },
  vratRules: {
    hi: ["सात्त्विक भोजन करें।", "सत्य और सदाचार का पालन करें।", "व्रत अपनी क्षमता के अनुसार रखें।"],
    en: ["Prefer sattvic food.", "Follow truthfulness and righteous conduct.", "Observe fasting according to personal capacity."],
  },
  mantra: {
    hi: ["ॐ देवी कात्यायन्यै नमः।"],
    en: ["Om Devi Katyayanyai Namah."],
  },
  traditions: {
    hi: ["देवी दुर्गा का विशेष पूजन", "दुर्गा सप्तशती पाठ", "मंत्र जप", "आरती"],
    en: ["Special worship of Goddess Durga", "Recitation of Durga Saptashati", "Mantra chanting", "Aarti"],
  },
  contentStatus: "needs-source-validation",
},

"chaitra-navratri-saptami": {
  importance: {
    hi: "सातवें दिन माँ कालरात्रि की उपासना होती है। वे भय, अज्ञान और अंधकार का नाश करने वाली शक्ति की प्रतीक हैं।",
    en: "The seventh day honours Maa Kalaratri, symbolizing the power that destroys fear, ignorance and darkness.",
  },
  story: {
    hi: "माँ कालरात्रि को देवी दुर्गा का उग्र और रक्षक स्वरूप माना जाता है। उनकी आराधना निर्भयता और संकटों से रक्षा की भावना से की जाती है।",
    en: "Maa Kalaratri is revered as a fierce and protective form of Durga. Her worship is associated with fearlessness and protection.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "लाल पुष्प", "अक्षत", "धूप और दीप", "गुड़ या पारंपरिक नैवेद्य", "फल"],
    en: ["Image of the Goddess", "Red flowers", "Rice grains", "Incense and lamp", "Jaggery or traditional food offering", "Fruits"],
  },
  pujaVidhi: {
    hi: ["माँ कालरात्रि का ध्यान करें।", "पुष्प और नैवेद्य अर्पित करें।", "मंत्र जप करें।", "देवी की आरती करें।"],
    en: ["Meditate upon Maa Kalaratri.", "Offer flowers and food.", "Chant the mantra.", "Perform the Goddess's aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक आहार रखें।", "मन में साहस और सकारात्मकता बनाए रखें।", "व्रत स्वास्थ्य और परंपरा के अनुसार करें।"],
    en: ["Follow a sattvic diet.", "Maintain courage and a positive outlook.", "Observe fasting according to health and tradition."],
  },
  mantra: {
    hi: ["ॐ देवी कालरात्र्यै नमः।"],
    en: ["Om Devi Kalaratryai Namah."],
  },
  traditions: {
    hi: ["देवी की विशेष आराधना", "दुर्गा स्तुति", "मंत्र जप", "आरती"],
    en: ["Special worship of the Goddess", "Durga hymns", "Mantra chanting", "Aarti"],
  },
  contentStatus: "needs-source-validation",
},

"chaitra-durga-ashtami": {
  importance: {
    hi: "चैत्र नवरात्रि के आठवें दिन दुर्गाष्टमी मनाई जाती है और माँ महागौरी की पूजा होती है। कन्या पूजन और विशेष देवी आराधना की परंपरा अनेक क्षेत्रों में प्रचलित है।",
    en: "The eighth day is observed as Durga Ashtami and honours Maa Mahagauri. Kanya Pujan and special Goddess worship are practised in many regions.",
  },
  story: {
    hi: "माँ महागौरी को पवित्रता, शांति और करुणा का स्वरूप माना जाता है। उनकी आराधना से मन की शुद्धि और सद्भाव की कामना की जाती है।",
    en: "Maa Mahagauri represents purity, peace and compassion. Devotees worship her with prayers for inner purity and harmony.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "सफेद पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल", "कन्या पूजन हेतु पारंपरिक सामग्री"],
    en: ["Image of the Goddess", "White flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits", "Traditional items for Kanya Pujan"],
  },
  pujaVidhi: {
    hi: ["माँ महागौरी का पूजन करें।", "पुष्प, अक्षत और नैवेद्य अर्पित करें।", "परंपरा के अनुसार कन्या पूजन करें।", "आरती और प्रार्थना करें।"],
    en: ["Worship Maa Mahagauri.", "Offer flowers, rice grains and food.", "Perform Kanya Pujan according to family tradition.", "Perform aarti and offer prayers."],
  },
  vratRules: {
    hi: ["व्रत का पालन अपनी क्षमता के अनुसार करें।", "कन्या पूजन में सम्मान और शुद्धता का ध्यान रखें।", "सात्त्विक भोजन करें।"],
    en: ["Observe fasting according to personal capacity.", "Maintain respect and cleanliness during Kanya Pujan.", "Prefer sattvic food."],
  },
  mantra: {
    hi: ["ॐ देवी महागौर्यै नमः।"],
    en: ["Om Devi Mahagauryai Namah."],
  },
  traditions: {
    hi: ["दुर्गाष्टमी पूजन", "कन्या पूजन", "भोग अर्पण", "दुर्गा सप्तशती पाठ और आरती"],
    en: ["Durga Ashtami worship", "Kanya Pujan", "Food offering", "Durga Saptashati recitation and aarti"],
  },
  muhurta: {
    type: "astronomy-dependent",
    descriptionHi: "अष्टमी पूजन और कन्या पूजन का समय स्थानीय तिथि तथा पारिवारिक और क्षेत्रीय परंपरा के अनुसार निर्धारित किया जाता है।",
    descriptionEn: "Ashtami worship and Kanya Pujan timings depend on the local tithi and family or regional tradition.",
  },
  contentStatus: "needs-source-validation",
},

"chaitra-navratri-navami": {
  importance: {
    hi: "नौवें दिन महानवमी पर माँ सिद्धिदात्री की पूजा होती है। इस दिन नवरात्रि साधना के समापन, हवन और कन्या पूजन की परंपरा अनेक क्षेत्रों में प्रचलित है।",
    en: "The ninth day, Mahanavami, honours Maa Siddhidatri. Havan, Kanya Pujan and the conclusion of Navratri worship are traditional observances in many regions.",
  },
  story: {
    hi: "माँ सिद्धिदात्री को सिद्धि, ज्ञान और आध्यात्मिक पूर्णता प्रदान करने वाली देवी माना जाता है। वे नवदुर्गा का नौवाँ स्वरूप हैं।",
    en: "Maa Siddhidatri is revered as the goddess associated with spiritual accomplishments, wisdom and fulfilment. She is the ninth form of Navadurga.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और नैवेद्य", "हवन सामग्री"],
    en: ["Image of the Goddess", "Flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and food offering", "Havan materials"],
  },
  pujaVidhi: {
    hi: ["माँ सिद्धिदात्री का ध्यान करें।", "पुष्प और नैवेद्य अर्पित करें।", "परंपरा के अनुसार हवन करें।", "कन्या पूजन और आरती करें।"],
    en: ["Meditate upon Maa Siddhidatri.", "Offer flowers and food.", "Perform havan according to tradition.", "Perform Kanya Pujan and aarti."],
  },
  vratRules: {
    hi: ["व्रत का समापन अपनी पारिवारिक परंपरा के अनुसार करें।", "हवन और कन्या पूजन में शुद्धता रखें।", "पारण का समय स्थानीय नियम के अनुसार निर्धारित करें।"],
    en: ["Conclude the fast according to family tradition.", "Maintain cleanliness during havan and Kanya Pujan.", "Determine the fast-breaking time according to applicable local rules."],
  },
  mantra: {
    hi: ["ॐ देवी सिद्धिदात्र्यै नमः।"],
    en: ["Om Devi Siddhidatryai Namah."],
  },
  traditions: {
    hi: ["महानवमी पूजन", "हवन", "कन्या पूजन", "नवरात्रि साधना का समापन"],
    en: ["Mahanavami worship", "Havan", "Kanya Pujan", "Conclusion of Navratri observances"],
  },
  contentStatus: "needs-source-validation",
},

// --------------------------------------------------
// SHARAD NAVRATRI - NINE DAYS
// --------------------------------------------------

"sharad-navratri": {
  importance: {
    hi: "शारदीय नवरात्रि के प्रथम दिन माँ शैलपुत्री की पूजा और घटस्थापना की जाती है। यह पर्व शक्ति की उपासना और आत्मशुद्धि का प्रतीक है।",
    en: "The first day of Sharad Navratri honours Maa Shailputri and marks Ghatasthapana. The festival represents devotion to divine power and inner purification.",
  },
  story: {
    hi: "माँ शैलपुत्री को हिमालय की पुत्री और देवी पार्वती का स्वरूप माना जाता है। वे वृषभ पर विराजमान होकर भक्तों को धैर्य और शक्ति का संदेश देती हैं।",
    en: "Maa Shailputri is regarded as the daughter of the Himalayas and a form of Parvati. She rides a bull and represents patience and strength.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "कलश", "शुद्ध जल", "मिट्टी और जौ", "पुष्प", "अक्षत", "धूप और दीप", "फल"],
    en: ["Image of the Goddess", "Kalash", "Clean water", "Soil and barley seeds", "Flowers", "Rice grains", "Incense and lamp", "Fruits"],
  },
  pujaVidhi: {
    hi: ["पूजा स्थान की सफाई करें।", "स्थानीय मान्य मुहूर्त में घटस्थापना करें।", "माँ शैलपुत्री का पूजन करें।", "मंत्र जप और आरती करें।"],
    en: ["Clean the worship area.", "Perform Ghatasthapana during the locally applicable muhurta.", "Worship Maa Shailputri.", "Chant the mantra and perform aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक आहार रखें।", "व्रत अपनी क्षमता और परंपरा के अनुसार करें।", "नियमित पूजा और स्वच्छता बनाए रखें।"],
    en: ["Prefer sattvic food.", "Observe fasting according to health and tradition.", "Maintain regular worship and cleanliness."],
  },
  mantra: {
    hi: ["ॐ देवी शैलपुत्र्यै नमः।"],
    en: ["Om Devi Shailaputryai Namah."],
  },
  traditions: {
    hi: ["घटस्थापना", "जौ बोना", "अखंड ज्योति", "दुर्गा सप्तशती पाठ"],
    en: ["Ghatasthapana", "Sowing barley seeds", "Akhand Jyoti", "Durga Saptashati recitation"],
  },
  muhurta: {
    type: "astronomy-dependent",
    descriptionHi: "घटस्थापना का मुहूर्त स्थानीय सूर्योदय, तिथि और निर्धारित शास्त्रीय नियमों के अनुसार निकाला जाता है।",
    descriptionEn: "Ghatasthapana muhurta is calculated using local sunrise, tithi and applicable traditional rules.",
  },
  contentStatus: "needs-source-validation",
},

"sharad-navratri-dwitiya": {
  importance: {
    hi: "दूसरे दिन माँ ब्रह्मचारिणी की आराधना होती है। वे तप, त्याग, संयम और अटूट भक्ति की प्रतीक हैं।",
    en: "The second day honours Maa Brahmacharini, symbolizing penance, sacrifice, discipline and unwavering devotion.",
  },
  story: {
    hi: "माँ ब्रह्मचारिणी देवी पार्वती का तपस्विनी स्वरूप हैं। वे जपमाला और कमंडल धारण करती हैं तथा साधना और धैर्य का संदेश देती हैं।",
    en: "Maa Brahmacharini is the ascetic form of Parvati. She carries a rosary and water pot and represents spiritual discipline and patience.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "सफेद पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और मिश्री"],
    en: ["Image of the Goddess", "White flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and rock sugar"],
  },
  pujaVidhi: {
    hi: ["माँ ब्रह्मचारिणी का ध्यान करें।", "पुष्प और अक्षत अर्पित करें।", "मंत्र जप करें।", "आरती करें।"],
    en: ["Meditate upon Maa Brahmacharini.", "Offer flowers and rice grains.", "Chant the mantra.", "Perform aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक भोजन करें।", "संयम और सदाचार का पालन करें।", "व्रत अपनी क्षमता के अनुसार रखें।"],
    en: ["Prefer sattvic food.", "Practise self-discipline and righteous conduct.", "Fast according to personal capacity."],
  },
  mantra: {
    hi: ["ॐ देवी ब्रह्मचारिण्यै नमः।"],
    en: ["Om Devi Brahmacharinyai Namah."],
  },
  traditions: {
    hi: ["देवी पूजन", "ध्यान", "मंत्र जप", "भजन और आरती"],
    en: ["Goddess worship", "Meditation", "Mantra chanting", "Devotional songs and aarti"],
  },
  contentStatus: "needs-source-validation",
},

"sharad-navratri-tritiya": {
  importance: {
    hi: "तीसरे दिन माँ चंद्रघंटा की उपासना होती है। वे साहस, वीरता और अन्याय के विरुद्ध शक्ति का प्रतीक हैं।",
    en: "The third day honours Maa Chandraghanta, symbolizing courage, valour and strength against injustice.",
  },
  story: {
    hi: "माँ चंद्रघंटा के मस्तक पर अर्धचंद्र घंटे के आकार में सुशोभित है। उन्हें साहस और रक्षा प्रदान करने वाली देवी माना जाता है।",
    en: "Maa Chandraghanta bears a crescent shaped like a bell on her forehead. She is revered as a goddess of courage and protection.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "पीले पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और नैवेद्य"],
    en: ["Image of the Goddess", "Yellow flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and food offering"],
  },
  pujaVidhi: {
    hi: ["माँ चंद्रघंटा का ध्यान करें।", "पुष्प, अक्षत और नैवेद्य अर्पित करें।", "मंत्र जप करें।", "आरती करें।"],
    en: ["Meditate upon Maa Chandraghanta.", "Offer flowers, rice grains and food.", "Chant the mantra.", "Perform aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक भोजन करें।", "वाणी और व्यवहार में संयम रखें।", "व्रत अपनी परंपरा के अनुसार करें।"],
    en: ["Prefer sattvic food.", "Maintain discipline in speech and conduct.", "Observe fasting according to tradition."],
  },
  mantra: {
    hi: ["ॐ देवी चन्द्रघण्टायै नमः।"],
    en: ["Om Devi Chandraghantayai Namah."],
  },
  traditions: {
    hi: ["देवी आराधना", "दुर्गा स्तुति", "मंत्र जप", "आरती"],
    en: ["Goddess worship", "Durga hymns", "Mantra chanting", "Aarti"],
  },
  contentStatus: "needs-source-validation",
},

"sharad-navratri-chaturthi": {
  importance: {
    hi: "चौथे दिन माँ कूष्माण्डा की पूजा की जाती है। उन्हें सृष्टि की रचनात्मक शक्ति और ब्रह्मांडीय ऊर्जा का स्वरूप माना जाता है।",
    en: "The fourth day honours Maa Kushmanda, associated with the creative power and cosmic energy of the universe.",
  },
  story: {
    hi: "परंपरागत मान्यता के अनुसार माँ कूष्माण्डा की दिव्य मुस्कान से ब्रह्मांड की उत्पत्ति हुई। वे प्रकाश और सृजन की प्रतीक हैं।",
    en: "According to traditional belief, the universe originated through Maa Kushmanda's divine smile. She symbolizes light and creation.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "पीले या लाल पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और नैवेद्य"],
    en: ["Image of the Goddess", "Yellow or red flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and food offering"],
  },
  pujaVidhi: {
    hi: ["माँ कूष्माण्डा का ध्यान करें।", "पुष्प और नैवेद्य अर्पित करें।", "मंत्र जप करें।", "आरती करें।"],
    en: ["Meditate upon Maa Kushmanda.", "Offer flowers and food.", "Chant the mantra.", "Perform aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक आहार रखें।", "पूजा और जप में नियमितता रखें।", "व्रत अपनी क्षमता के अनुसार करें।"],
    en: ["Prefer sattvic food.", "Maintain regularity in worship and chanting.", "Fast according to personal capacity."],
  },
  mantra: {
    hi: ["ॐ देवी कूष्माण्डायै नमः।"],
    en: ["Om Devi Kushmandayai Namah."],
  },
  traditions: {
    hi: ["देवी पूजन", "भोग अर्पण", "दुर्गा सप्तशती पाठ", "आरती"],
    en: ["Goddess worship", "Food offering", "Durga Saptashati recitation", "Aarti"],
  },
  contentStatus: "needs-source-validation",
},

"sharad-navratri-panchami": {
  importance: {
    hi: "पाँचवें दिन माँ स्कंदमाता की आराधना होती है। वे मातृत्व, प्रेम, करुणा और संरक्षण की प्रतीक हैं।",
    en: "The fifth day honours Maa Skandamata, symbolizing motherhood, love, compassion and protection.",
  },
  story: {
    hi: "माँ स्कंदमाता भगवान स्कंद की माता हैं। उनका स्वरूप मातृप्रेम और भक्तों के संरक्षण का प्रतीक है।",
    en: "Maa Skandamata is the mother of Lord Skanda. Her form symbolizes maternal love and protection of devotees.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "पीले पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और केले का भोग"],
    en: ["Image of the Goddess", "Yellow flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and bananas as an offering"],
  },
  pujaVidhi: {
    hi: ["माँ स्कंदमाता का ध्यान करें।", "पुष्प और फल अर्पित करें।", "मंत्र जप और स्तुति करें।", "आरती करें।"],
    en: ["Meditate upon Maa Skandamata.", "Offer flowers and fruits.", "Chant the mantra and devotional hymns.", "Perform aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक भोजन करें।", "परिवार में प्रेम और सद्भाव बनाए रखें।", "व्रत अपनी क्षमता के अनुसार रखें।"],
    en: ["Prefer sattvic food.", "Maintain love and harmony within the family.", "Observe fasting according to personal capacity."],
  },
  mantra: {
    hi: ["ॐ देवी स्कन्दमातायै नमः।"],
    en: ["Om Devi Skandamatayai Namah."],
  },
  traditions: {
    hi: ["माँ की आराधना", "फल और नैवेद्य अर्पण", "परिवार के कल्याण की प्रार्थना", "आरती"],
    en: ["Worship of the Goddess", "Offering fruits and food", "Prayers for family welfare", "Aarti"],
  },
  contentStatus: "needs-source-validation",
},

"sharad-navratri-shashthi": {
  importance: {
    hi: "छठे दिन माँ कात्यायनी की पूजा होती है। वे पराक्रम, शक्ति और धर्म की रक्षा का स्वरूप हैं।",
    en: "The sixth day honours Maa Katyayani, representing valour, strength and the protection of righteousness.",
  },
  story: {
    hi: "माँ कात्यायनी को ऋषि कात्यायन की आराधना से प्रकट हुई देवी माना जाता है। वे दुर्गा के पराक्रमी स्वरूप के रूप में पूजित हैं।",
    en: "Maa Katyayani is traditionally believed to have manifested through the worship of Sage Katyayana. She is revered as a valiant form of Durga.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "लाल पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और नैवेद्य"],
    en: ["Image of the Goddess", "Red flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and food offering"],
  },
  pujaVidhi: {
    hi: ["माँ कात्यायनी का ध्यान करें।", "पुष्प और नैवेद्य अर्पित करें।", "मंत्र जप करें।", "आरती और स्तुति करें।"],
    en: ["Meditate upon Maa Katyayani.", "Offer flowers and food.", "Chant the mantra.", "Perform aarti and devotional hymns."],
  },
  vratRules: {
    hi: ["सात्त्विक भोजन करें।", "सत्य और सदाचार का पालन करें।", "व्रत अपनी क्षमता के अनुसार करें।"],
    en: ["Prefer sattvic food.", "Follow truthfulness and righteous conduct.", "Observe fasting according to personal capacity."],
  },
  mantra: {
    hi: ["ॐ देवी कात्यायन्यै नमः।"],
    en: ["Om Devi Katyayanyai Namah."],
  },
  traditions: {
    hi: ["देवी का विशेष पूजन", "दुर्गा सप्तशती पाठ", "मंत्र जप", "आरती"],
    en: ["Special Goddess worship", "Durga Saptashati recitation", "Mantra chanting", "Aarti"],
  },
  contentStatus: "needs-source-validation",
},

"sharad-navratri-saptami": {
  importance: {
    hi: "सातवें दिन माँ कालरात्रि की पूजा होती है। वे भय, अज्ञान और नकारात्मक शक्तियों के विनाश का प्रतीक हैं।",
    en: "The seventh day honours Maa Kalaratri, symbolizing the destruction of fear, ignorance and negative forces.",
  },
  story: {
    hi: "माँ कालरात्रि को देवी दुर्गा का उग्र और रक्षक स्वरूप माना जाता है। उनकी आराधना निर्भयता और सुरक्षा की भावना से की जाती है।",
    en: "Maa Kalaratri is revered as a fierce and protective form of Durga. Her worship is associated with fearlessness and protection.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "लाल पुष्प", "अक्षत", "धूप और दीप", "गुड़ या पारंपरिक नैवेद्य", "फल"],
    en: ["Image of the Goddess", "Red flowers", "Rice grains", "Incense and lamp", "Jaggery or traditional food offering", "Fruits"],
  },
  pujaVidhi: {
    hi: ["माँ कालरात्रि का ध्यान करें।", "पुष्प और नैवेद्य अर्पित करें।", "मंत्र जप करें।", "आरती करें।"],
    en: ["Meditate upon Maa Kalaratri.", "Offer flowers and food.", "Chant the mantra.", "Perform aarti."],
  },
  vratRules: {
    hi: ["सात्त्विक आहार रखें।", "मन में साहस और सकारात्मकता बनाए रखें।", "व्रत स्वास्थ्य और परंपरा के अनुसार करें।"],
    en: ["Follow a sattvic diet.", "Maintain courage and positivity.", "Observe fasting according to health and tradition."],
  },
  mantra: {
    hi: ["ॐ देवी कालरात्र्यै नमः।"],
    en: ["Om Devi Kalaratryai Namah."],
  },
  traditions: {
    hi: ["देवी की विशेष आराधना", "दुर्गा स्तुति", "मंत्र जप", "आरती"],
    en: ["Special Goddess worship", "Durga hymns", "Mantra chanting", "Aarti"],
  },
  contentStatus: "needs-source-validation",
},

"sharad-navratri-ashtami": {
  importance: {
    hi: "शारदीय नवरात्रि के आठवें दिन दुर्गाष्टमी मनाई जाती है। माँ महागौरी की पूजा, कन्या पूजन और दुर्गा सप्तशती पाठ की परंपरा अनेक क्षेत्रों में प्रचलित है।",
    en: "The eighth day is celebrated as Durga Ashtami and honours Maa Mahagauri. Kanya Pujan and Durga Saptashati recitation are observed in many regions.",
  },
  story: {
    hi: "माँ महागौरी पवित्रता, शांति और करुणा का स्वरूप हैं। उनकी आराधना से शुद्धता और सद्भाव की कामना की जाती है।",
    en: "Maa Mahagauri represents purity, peace and compassion. Devotees worship her with prayers for purity and harmony.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "सफेद पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल", "कन्या पूजन की सामग्री"],
    en: ["Image of the Goddess", "White flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits", "Items for Kanya Pujan"],
  },
  pujaVidhi: {
    hi: ["माँ महागौरी का पूजन करें।", "पुष्प और नैवेद्य अर्पित करें।", "क्षेत्रीय परंपरा के अनुसार कन्या पूजन करें।", "दुर्गा स्तुति और आरती करें।"],
    en: ["Worship Maa Mahagauri.", "Offer flowers and food.", "Perform Kanya Pujan according to regional tradition.", "Recite Durga hymns and perform aarti."],
  },
  vratRules: {
    hi: ["व्रत अपनी क्षमता के अनुसार रखें।", "कन्या पूजन में सम्मान और शुद्धता का ध्यान रखें।", "सात्त्विक भोजन करें।"],
    en: ["Fast according to personal capacity.", "Maintain respect and cleanliness during Kanya Pujan.", "Prefer sattvic food."],
  },
  mantra: {
    hi: ["ॐ देवी महागौर्यै नमः।"],
    en: ["Om Devi Mahagauryai Namah."],
  },
  traditions: {
    hi: ["दुर्गाष्टमी पूजन", "कन्या पूजन", "भोग अर्पण", "दुर्गा सप्तशती पाठ"],
    en: ["Durga Ashtami worship", "Kanya Pujan", "Food offering", "Durga Saptashati recitation"],
  },
  muhurta: {
    type: "astronomy-dependent",
    descriptionHi: "अष्टमी पूजन और कन्या पूजन का समय स्थानीय तिथि और क्षेत्रीय परंपरा के अनुसार निर्धारित किया जाता है।",
    descriptionEn: "Ashtami worship and Kanya Pujan timings depend on the local tithi and regional tradition.",
  },
  contentStatus: "needs-source-validation",
},

"sharad-navratri-navami": {
  importance: {
    hi: "नौवें दिन महानवमी पर माँ सिद्धिदात्री की पूजा होती है। हवन, कन्या पूजन और नवरात्रि साधना के समापन की परंपरा अनेक क्षेत्रों में प्रचलित है।",
    en: "The ninth day, Mahanavami, honours Maa Siddhidatri. Havan, Kanya Pujan and the conclusion of Navratri worship are traditional observances in many regions.",
  },
  story: {
    hi: "माँ सिद्धिदात्री को सिद्धि, ज्ञान और आध्यात्मिक पूर्णता की देवी माना जाता है। वे नवदुर्गा का नौवाँ स्वरूप हैं।",
    en: "Maa Siddhidatri is revered as the goddess of spiritual accomplishment, wisdom and fulfilment. She is the ninth form of Navadurga.",
  },
  pujaMaterials: {
    hi: ["माँ का चित्र", "पुष्प", "अक्षत", "चंदन", "धूप और दीप", "फल और नैवेद्य", "हवन सामग्री"],
    en: ["Image of the Goddess", "Flowers", "Rice grains", "Sandalwood paste", "Incense and lamp", "Fruits and food offering", "Havan materials"],
  },
  pujaVidhi: {
    hi: ["माँ सिद्धिदात्री का ध्यान करें।", "पुष्प और नैवेद्य अर्पित करें।", "परंपरा के अनुसार हवन करें।", "कन्या पूजन और आरती करें।"],
    en: ["Meditate upon Maa Siddhidatri.", "Offer flowers and food.", "Perform havan according to tradition.", "Perform Kanya Pujan and aarti."],
  },
  vratRules: {
    hi: ["व्रत का समापन पारिवारिक परंपरा के अनुसार करें।", "हवन और कन्या पूजन में शुद्धता रखें।", "पारण का समय स्थानीय नियम के अनुसार निर्धारित करें।"],
    en: ["Conclude the fast according to family tradition.", "Maintain cleanliness during havan and Kanya Pujan.", "Determine the fast-breaking time according to applicable local rules."],
  },
  mantra: {
    hi: ["ॐ देवी सिद्धिदात्र्यै नमः।"],
    en: ["Om Devi Siddhidatryai Namah."],
  },
  traditions: {
    hi: ["महानवमी पूजन", "हवन", "कन्या पूजन", "नवरात्रि साधना का समापन"],
    en: ["Mahanavami worship", "Havan", "Kanya Pujan", "Conclusion of Navratri observances"],
  },
  contentStatus: "needs-source-validation",
},

});

/* ------------------------------------------------------------------
 * 6. EVENT FACTORY AND RULE HELPERS
 * ------------------------------------------------------------------ */

function createEvent({
  id,
  categoryId,
  subcategoryId = "general",
  nameHi,
  nameEn,
  aliases = [],
  regionalNames = [],
  eventType = "religious",
  scope = "national",
  stateCodes = [],
  regions = [],
  normalRuleId = null,
  specialRuleId = null,
  month = null,
  paksha = null,
  tithi = null,
  tithiIndices = null,
  nakshatra = null,
  solarIngress = null,
  sequenceId = null,
  priority = 50,
  descriptionHi = "",
  descriptionEn = "",
  sourceIds = [],
  verificationStatus = "traditional-rule-needs-source-validation",
  dateResolutionType = null,
  active = true,
  canonicalEventId = null,
  details = null,
}) {
  const resolvedDateType =
    dateResolutionType ||
    (eventType === "national-civil"
      ? "fixed-civil-date"
      : normalRuleId || specialRuleId
        ? "astronomy"
        : "external-schedule");

  const eventDetails = {
    ...EMPTY_DETAILS,
    ...(details || {}),
    importance: {
      ...EMPTY_DETAILS.importance,
      ...(details?.importance || {}),
    },
    story: {
      ...EMPTY_DETAILS.story,
      ...(details?.story || {}),
    },
    pujaMaterials: {
      ...EMPTY_DETAILS.pujaMaterials,
      ...(details?.pujaMaterials || {}),
    },
    pujaVidhi: {
      ...EMPTY_DETAILS.pujaVidhi,
      ...(details?.pujaVidhi || {}),
    },
    vratRules: {
      ...EMPTY_DETAILS.vratRules,
      ...(details?.vratRules || {}),
    },
    mantra: {
      ...EMPTY_DETAILS.mantra,
      ...(details?.mantra || {}),
    },
    traditions: {
      ...EMPTY_DETAILS.traditions,
      ...(details?.traditions || {}),
    },
    muhurta: {
      ...EMPTY_DETAILS.muhurta,
      ...(details?.muhurta || {}),
    },
    parana: {
      ...EMPTY_DETAILS.parana,
      ...(details?.parana || {}),
    },
  };

  const curatedDetails = EVENT_DETAILS[id];

  if (curatedDetails) {
    Object.assign(eventDetails, {
      ...curatedDetails,
      importance: {
        ...eventDetails.importance,
        ...(curatedDetails.importance || {}),
      },
      story: {
        ...eventDetails.story,
        ...(curatedDetails.story || {}),
      },
      pujaMaterials: {
        ...eventDetails.pujaMaterials,
        ...(curatedDetails.pujaMaterials || {}),
      },
      pujaVidhi: {
        ...eventDetails.pujaVidhi,
        ...(curatedDetails.pujaVidhi || {}),
      },
      vratRules: {
        ...eventDetails.vratRules,
        ...(curatedDetails.vratRules || {}),
      },
      mantra: {
        ...eventDetails.mantra,
        ...(curatedDetails.mantra || {}),
      },
      traditions: {
        ...eventDetails.traditions,
        ...(curatedDetails.traditions || {}),
      },
      muhurta: {
        ...eventDetails.muhurta,
        ...(curatedDetails.muhurta || {}),
      },
      parana: {
        ...eventDetails.parana,
        ...(curatedDetails.parana || {}),
      },
    });
  }

  return Object.freeze({
    id,
    slug: id,
    categoryId,
    subcategoryId,
    eventType,
    scope,
    stateCodes: [...stateCodes],
    regions: [...new Set(regions)],
    name: { hi: nameHi, en: nameEn },
    aliases: [...aliases],
    regionalNames: [...regionalNames],
    month,
    paksha,
    tithi,
    tithiIndices: tithiIndices ? Object.freeze([...tithiIndices]) : null,
    nakshatra,
    solarIngress,
    normalRuleId,
    specialRuleId,
    sequenceId,
    priority,
    active,
    canonicalEventId,
    dateResolutionType: resolvedDateType,
    description: {
      hi: descriptionHi || eventDetails.importance.hi || "",
      en: descriptionEn || eventDetails.importance.en || "",
    },
    details: eventDetails,
    media: {
      image: `/images/festivals/${id}.webp`,
      fallbackImage: "/images/festivals/festival-default.webp",
      imageAlt: nameHi,
    },
    sourceIds: [...sourceIds],
    verificationStatus,
  });
}


function getNormalRuleId(paksha, tithi) {
  if (!paksha || !Number.isInteger(tithi)) {
    return null;
  }

  if (paksha !== "shukla" && paksha !== "krishna") {
    return null;
  }

  // Catalog tithi uses zero-based absolute index 0–29.
  if (tithi < 0 || tithi > 29) {
    return null;
  }

  const ruleName = TITHI_NAMES[tithi];

  if (!ruleName) {
    return null;
  }

  const id = `tithi-${paksha}-${ruleName}`;

  return Object.prototype.hasOwnProperty.call(
    NORMAL_RULE_CATALOG,
    id,
  )
    ? id
    : null;
}

/* ------------------------------------------------------------------
 * 7. NATIONAL OBSERVANCES
 * ------------------------------------------------------------------ */

const NATIONAL_EVENTS = [
  createEvent({
    id: "republic-day",
    categoryId: "national",
    nameHi: "गणतंत्र दिवस",
    nameEn: "Republic Day",
    eventType: "national-civil",
    normalRuleId: "fixed-national-day",
    priority: 100,
    descriptionHi: "भारत का गणतंत्र दिवस।",
    descriptionEn: "India's Republic Day, commemorating the commencement of the Constitution.",
  }),
  createEvent({
    id: "independence-day",
    categoryId: "national",
    nameHi: "स्वतंत्रता दिवस",
    nameEn: "Independence Day",
    eventType: "national-civil",
    normalRuleId: "fixed-national-day",
    priority: 100,
    descriptionHi: "भारत का स्वतंत्रता दिवस।",
    descriptionEn: "India's Independence Day.",
  }),
  createEvent({
    id: "gandhi-jayanti",
    categoryId: "national",
    nameHi: "गांधी जयंती",
    nameEn: "Gandhi Jayanti",
    eventType: "national-civil",
    normalRuleId: "fixed-national-day",
    priority: 100,
    descriptionHi: "महात्मा गांधी की जयंती।",
    descriptionEn: "The birth anniversary of Mahatma Gandhi.",
  }),
];

/* ------------------------------------------------------------------
 * 8. TWENTY-FOUR EKADASHI VRATS
 * ------------------------------------------------------------------ */

const EKADASHI_EVENTS = [
  ["utpanna-ekadashi", "उत्पन्ना एकादशी", "Utpanna Ekadashi", "margashirsha", "krishna"],
  ["mokshada-ekadashi", "मोक्षदा एकादशी", "Mokshada Ekadashi", "margashirsha", "shukla"],
  ["saphala-ekadashi", "सफला एकादशी", "Saphala Ekadashi", "pausha", "krishna"],
  ["putrada-ekadashi-pausha", "पुत्रदा एकादशी", "Pausha Putrada Ekadashi", "pausha", "shukla"],
  ["shattila-ekadashi", "षटतिला एकादशी", "Shattila Ekadashi", "magha", "krishna"],
  ["jaya-ekadashi", "जया एकादशी", "Jaya Ekadashi", "magha", "shukla"],
  ["vijaya-ekadashi", "विजया एकादशी", "Vijaya Ekadashi", "phalguna", "krishna"],
  ["amalaki-ekadashi", "आमलकी एकादशी", "Amalaki Ekadashi", "phalguna", "shukla"],
  ["papamochani-ekadashi", "पापमोचनी एकादशी", "Papamochani Ekadashi", "chaitra", "krishna"],
  ["kamada-ekadashi", "कामदा एकादशी", "Kamada Ekadashi", "chaitra", "shukla"],
  ["varuthini-ekadashi", "वरुथिनी एकादशी", "Varuthini Ekadashi", "vaishakha", "krishna"],
  ["mohini-ekadashi", "मोहिनी एकादशी", "Mohini Ekadashi", "vaishakha", "shukla"],
  ["apara-ekadashi", "अपरा एकादशी", "Apara Ekadashi", "jyeshtha", "krishna"],
  ["nirjala-ekadashi", "निर्जला एकादशी", "Nirjala Ekadashi", "jyeshtha", "shukla"],
  ["yogini-ekadashi", "योगिनी एकादशी", "Yogini Ekadashi", "ashadha", "krishna"],
  ["devshayani-ekadashi", "देवशयनी एकादशी", "Devshayani Ekadashi", "ashadha", "shukla"],
  ["kamika-ekadashi", "कामिका एकादशी", "Kamika Ekadashi", "shravana", "krishna"],
  ["shravana-putrada-ekadashi", "श्रावण पुत्रदा एकादशी", "Shravana Putrada Ekadashi", "shravana", "shukla"],
  ["aja-ekadashi", "अजा एकादशी", "Aja Ekadashi", "bhadrapada", "krishna"],
  ["parivartini-ekadashi", "परिवर्तिनी एकादशी", "Parivartini Ekadashi", "bhadrapada", "shukla"],
  ["indira-ekadashi", "इंदिरा एकादशी", "Indira Ekadashi", "ashwin", "krishna"],
  ["papankusha-ekadashi", "पापांकुशा एकादशी", "Papankusha Ekadashi", "ashwin", "shukla"],
  ["rama-ekadashi", "रमा एकादशी", "Rama Ekadashi", "kartika", "krishna"],
  ["prabodhini-ekadashi", "देवउठनी एकादशी", "Prabodhini Ekadashi", "kartika", "shukla"],
].map(([id, nameHi, nameEn, month, paksha]) =>
  createEvent({
    id,
    categoryId: "vrat",
    subcategoryId: "ekadashi",
    nameHi,
    nameEn,
    aliases: id === "nirjala-ekadashi" ? ["भीमसेनी एकादशी"] : [],
    normalRuleId: getNormalRuleId(paksha, paksha === "shukla" ? 10 : 25),
    specialRuleId: id === "nirjala-ekadashi"
      ? "nirjala-ekadashi"
      : "ekadashi-parana",
    month,
    paksha,
    tithi: paksha === "shukla" ? 10 : 25,
    priority: 85,
    details: {
      parana: {
        applicable: true,
        descriptionHi: "द्वादशी तिथि में स्थानीय सूर्योदय और संबंधित एकादशी पारण नियम के अनुसार।",
        descriptionEn: "On Dwadashi according to local sunrise and the applicable Ekadashi parana rule.",
      },
    },
  })
);

/* ------------------------------------------------------------------
 * 9. TWELVE SOLAR SANKRANTIS
 * ------------------------------------------------------------------ */

const SANKRANTI_EVENTS = [
  ["makara-sankranti", "मकर संक्रांति", "Makara Sankranti", "capricorn"],
  ["kumbha-sankranti", "कुंभ संक्रांति", "Kumbha Sankranti", "aquarius"],
  ["meena-sankranti", "मीन संक्रांति", "Meena Sankranti", "pisces"],
  ["mesha-sankranti", "मेष संक्रांति", "Mesha Sankranti", "aries"],
  ["vrishabha-sankranti", "वृषभ संक्रांति", "Vrishabha Sankranti", "taurus"],
  ["mithuna-sankranti", "मिथुन संक्रांति", "Mithuna Sankranti", "gemini"],
  ["karka-sankranti", "कर्क संक्रांति", "Karka Sankranti", "cancer"],
  ["simha-sankranti", "सिंह संक्रांति", "Simha Sankranti", "leo"],
  ["kanya-sankranti", "कन्या संक्रांति", "Kanya Sankranti", "virgo"],
  ["tula-sankranti", "तुला संक्रांति", "Tula Sankranti", "libra"],
  ["vrishchika-sankranti", "वृश्चिक संक्रांति", "Vrishchika Sankranti", "scorpio"],
  ["dhanu-sankranti", "धनु संक्रांति", "Dhanu Sankranti", "sagittarius"],
].map(([id, nameHi, nameEn, solarIngress]) =>
  createEvent({
    id,
    categoryId: "sankranti",
    nameHi,
    nameEn,
    normalRuleId: "solar-ingress",
    specialRuleId: id === "makara-sankranti"
      ? "makar-sankranti-ingress"
      : null,
    solarIngress,
    priority: 80,
    descriptionHi: `${nameHi} सूर्य के ${solarIngress} राशि में प्रवेश से संबंधित सौर पर्व है।`,
    descriptionEn: `${nameEn} marks the Sun's ingress into ${solarIngress}.`,
  })
);

/* ------------------------------------------------------------------
 * 10. NATIONAL HINDU VRATS AND FESTIVALS
 * ------------------------------------------------------------------ */

const NATIONAL_RELIGIOUS_EVENTS = [
  ["mahashivratri", "महाशिवरात्रि", "Maha Shivaratri", "vrat", "phalguna", "krishna", 29, "mahashivratri"],
  ["holi", "होली", "Holi", "parva", "phalguna", "shukla", 15, null],
  ["holika-dahan", "होलिका दहन", "Holika Dahan", "parva", "phalguna", "shukla", 15, "holika-dahan"],
  ["chaitra-navratri", "चैत्र नवरात्रि", "Chaitra Navratri", "parva", "chaitra", "shukla", 1, "navratri-ghatasthapana"],
  // ==========================================
  // Chaitra Navratri: Day 2 to Day 9
  // ==========================================

  ["chaitra-navratri-dwitiya", "चैत्र नवरात्रि द्वितीया (माँ ब्रह्मचारिणी)", "Chaitra Navratri Day 2 - Maa Brahmacharini", "parva", "chaitra", "shukla", 2, null],
  ["chaitra-navratri-tritiya", "चैत्र नवरात्रि तृतीया (माँ चंद्रघंटा)", "Chaitra Navratri Day 3 - Maa Chandraghanta", "parva", "chaitra", "shukla", 3, null],
  ["chaitra-navratri-chaturthi", "चैत्र नवरात्रि चतुर्थी (माँ कूष्माण्डा)", "Chaitra Navratri Day 4 - Maa Kushmanda", "parva", "chaitra", "shukla", 4, null],
  ["chaitra-navratri-panchami", "चैत्र नवरात्रि पंचमी (माँ स्कंदमाता)", "Chaitra Navratri Day 5 - Maa Skandamata", "parva", "chaitra", "shukla", 5, null],
  ["chaitra-navratri-shashthi", "चैत्र नवरात्रि षष्ठी (माँ कात्यायनी)", "Chaitra Navratri Day 6 - Maa Katyayani", "parva", "chaitra", "shukla", 6, null],
  ["chaitra-navratri-saptami", "चैत्र नवरात्रि सप्तमी (माँ कालरात्रि)", "Chaitra Navratri Day 7 - Maa Kalaratri", "parva", "chaitra", "shukla", 7, null],
  ["chaitra-durga-ashtami", "चैत्र दुर्गाष्टमी (माँ महागौरी)", "Chaitra Navratri Day 8 - Maa Mahagauri", "parva", "chaitra", "shukla", 8, null],
  ["chaitra-navratri-navami", "चैत्र नवरात्रि नवमी (माँ सिद्धिदात्री)", "Chaitra Navratri Day 9 - Maa Siddhidatri", "parva", "chaitra", "shukla", 9, null],


  // ==========================================
  // Sharad Navratri: Day 2 to Day 9
  // ==========================================

  ["sharad-navratri-dwitiya", "शारदीय नवरात्रि द्वितीया (माँ ब्रह्मचारिणी)", "Sharad Navratri Day 2 - Maa Brahmacharini", "parva", "ashwin", "shukla", 2, null],
  ["sharad-navratri-tritiya", "शारदीय नवरात्रि तृतीया (माँ चंद्रघंटा)", "Sharad Navratri Day 3 - Maa Chandraghanta", "parva", "ashwin", "shukla", 3, null],
  ["sharad-navratri-chaturthi", "शारदीय नवरात्रि चतुर्थी (माँ कूष्माण्डा)", "Sharad Navratri Day 4 - Maa Kushmanda", "parva", "ashwin", "shukla", 4, null],
  ["sharad-navratri-panchami", "शारदीय नवरात्रि पंचमी (माँ स्कंदमाता)", "Sharad Navratri Day 5 - Maa Skandamata", "parva", "ashwin", "shukla", 5, null],
  ["sharad-navratri-shashthi", "शारदीय नवरात्रि षष्ठी (माँ कात्यायनी)", "Sharad Navratri Day 6 - Maa Katyayani", "parva", "ashwin", "shukla", 6, null],
  ["sharad-navratri-saptami", "शारदीय नवरात्रि सप्तमी (माँ कालरात्रि)", "Sharad Navratri Day 7 - Maa Kalaratri", "parva", "ashwin", "shukla", 7, null],
  ["sharad-navratri-ashtami", "शारदीय दुर्गाष्टमी (माँ महागौरी)", "Sharad Navratri Day 8 - Durga Ashtami - Maa Mahagauri", "parva", "ashwin", "shukla", 8, null],
  ["sharad-navratri-navami", "शारदीय महानवमी (माँ सिद्धिदात्री)", "Sharad Navratri Day 9 - Maha Navami - Maa Siddhidatri", "parva", "ashwin", "shukla", 9, null],
  ["ram-navami", "राम नवमी", "Rama Navami", "parva", "chaitra", "shukla", 9, null],
  ["vijayadashami", "विजयादशमी", "Vijayadashami", "parva", "ashwin", "shukla", 10, null],
  ["hanuman-jayanti", "हनुमान जयंती", "Hanuman Jayanti", "jayanti", "chaitra", "shukla", 15, null],
  ["akshaya-tritiya", "अक्षय तृतीया", "Akshaya Tritiya", "parva", "vaishakha", "shukla", 3, null],
  ["vat-savitri-vrat", "वट सावित्री व्रत", "Vat Savitri Vrat", "vrat", "jyeshtha", "krishna", 30, null],
  ["guru-purnima", "गुरु पूर्णिमा", "Guru Purnima", "parva", "ashadha", "shukla", 15, null],
  ["nag-panchami", "नाग पंचमी", "Nag Panchami", "parva", "shravana", "shukla", 5, null],
  ["raksha-bandhan", "रक्षाबंधन", "Raksha Bandhan", "parva", "shravana", "shukla", 15, "raksha-bandhan"],
  ["krishna-janmashtami", "श्रीकृष्ण जन्माष्टमी", "Krishna Janmashtami", "parva", "bhadrapada", "krishna", 23, "janmashtami"],
  ["ganesh-chaturthi", "गणेश चतुर्थी", "Ganesh Chaturthi", "parva", "bhadrapada", "shukla", 4, "ganesh-chaturthi"],
  ["anant-chaturdashi", "अनंत चतुर्दशी", "Anant Chaturdashi", "parva", "bhadrapada", "shukla", 14, null],
  ["sharad-navratri", "शारदीय नवरात्रि", "Sharad Navratri", "parva", "ashwin", "shukla", 1, "navratri-ghatasthapana"],
  ["durga-ashtami", "दुर्गा अष्टमी", "Durga Ashtami", "parva", "ashwin", "shukla", 8, null],
  ["maha-navami", "महानवमी", "Maha Navami", "parva", "ashwin", "shukla", 9, null],
  ["karwa-chauth", "करवा चौथ", "Karwa Chauth", "vrat", "kartika", "krishna", 19, "karwa-chauth"],
  ["dhanteras", "धनतेरस", "Dhanteras", "parva", "kartika", "krishna", 28, null],
  ["naraka-chaturdashi", "नरक चतुर्दशी", "Naraka Chaturdashi", "parva", "kartika", "krishna", 29, null],
  ["diwali", "दीपावली", "Diwali", "parva", "kartika", "krishna", 30, "diwali-lakshmi-puja"],
  ["govardhan-puja", "गोवर्धन पूजा", "Govardhan Puja", "parva", "kartika", "shukla", 1, null],
  ["bhai-dooj", "भाई दूज", "Bhai Dooj", "parva", "kartika", "shukla", 2, null],

  // Compatibility records retained but disabled to prevent duplicate display.
  ["devutthana-ekadashi-parva", "देवउठनी एकादशी", "Devutthana Ekadashi", "parva", "kartika", "shukla", 11, null],
  ["tulsi-vivah", "तुलसी विवाह", "Tulsi Vivah", "parva", "kartika", "shukla", 12, null],
  ["dev-diwali", "देव दीपावली", "Dev Deepawali", "parva", "kartika", "shukla", 15, null],
  ["geeta-jayanti", "गीता जयंती", "Gita Jayanti", "jayanti", "margashirsha", "shukla", 11, null],
  ["dattatreya-jayanti", "दत्तात्रेय जयंती", "Dattatreya Jayanti", "jayanti", "margashirsha", "shukla", 15, null],
  ["pausha-putrada-vrat", "पौष पुत्रदा व्रत", "Pausha Putrada Vrat", "vrat", "pausha", "shukla", 11, null],
  ["vasant-panchami", "वसंत पंचमी", "Vasant Panchami", "parva", "magha", "shukla", 5, null],
  ["ratha-saptami", "रथ सप्तमी", "Ratha Saptami", "parva", "magha", "shukla", 7, null],
  ["bhishma-ashtami", "भीष्म अष्टमी", "Bhishma Ashtami", "parva", "magha", "shukla", 8, null],
  ["mauni-amavasya", "मौनी अमावस्या", "Mauni Amavasya", "vrat", "magha", "krishna", 30, null],

  // Compatibility record; the canonical Ekadashi record remains active.
  ["vijaya-ekadashi-parva", "विजया एकादशी", "Vijaya Ekadashi", "vrat", "phalguna", "krishna", 26, null],

  ["amla-navami", "आंवला नवमी", "Amla Navami", "parva", "kartika", "shukla", 9, null],
  ["pradosh-vrat", "प्रदोष व्रत", "Pradosh Vrat", "vrat", null, null, 13, null],
  ["sankashti-chaturthi", "संकष्टी चतुर्थी", "Sankashti Chaturthi", "vrat", null, "krishna", 19, null],
  ["vinayaka-chaturthi", "विनायक चतुर्थी", "Vinayaka Chaturthi", "vrat", null, "shukla", 4, null],
  ["purnima-vrat", "पूर्णिमा व्रत", "Purnima Vrat", "vrat", null, "shukla", 15, null],
   ["amavasya-vrat", "अमावस्या व्रत", "Amavasya Vrat", "vrat", null, "krishna", 30, null],
].map(
  ([id, nameHi, nameEn, categoryId, month, paksha, tithi, specialRuleId]) => [
    id,
    nameHi,
    nameEn,
    categoryId,
    month,
    paksha,
    id === "pradosh-vrat"
      ? null
      : Number.isInteger(tithi)
        ? tithi - 1
        : tithi,
    specialRuleId,
  ],
);

const NATIONAL_RELIGIOUS_RECORDS = NATIONAL_RELIGIOUS_EVENTS.map(
  ([id, nameHi, nameEn, categoryId, month, paksha, tithi, specialRuleId]) => {
    const compatibilityDuplicate =
      id === "devutthana-ekadashi-parva" ||
      id === "vijaya-ekadashi-parva";

const tithiIndices =
  id === "pradosh-vrat"
    ? [12, 27]
    : null;

    const normalRuleId =
      id === "pradosh-vrat"
        ? null
        : getNormalRuleId(paksha, tithi);

    return createEvent({
      id,
      nameHi,
      nameEn,
      categoryId,
      subcategoryId: categoryId,
      month,
       paksha,
      tithi,
      tithiIndices,
      normalRuleId,
      specialRuleId,
      active: !compatibilityDuplicate,
      canonicalEventId:
        id === "devutthana-ekadashi-parva"
          ? "prabodhini-ekadashi"
          : id === "vijaya-ekadashi-parva"
            ? "vijaya-ekadashi"
            : null,
      priority: categoryId === "vrat" ? 75 : 80,
      descriptionHi:
        id === "pradosh-vrat"
          ? "प्रदोष व्रत शुक्ल और कृष्ण पक्ष की त्रयोदशी को सूर्यास्त के आसपास किया जाता है। इसकी तिथि और पूजा-समय सूर्यास्त तथा स्थानीय पंचांग के आधार पर निर्धारित होते हैं।"
          : "",
      descriptionEn:
        id === "pradosh-vrat"
          ? "Pradosh Vrat is observed on Trayodashi of both lunar fortnights around sunset. Its date and worship period depend on sunset and the local Panchang."
          : "",
    });
  }
);

/* ------------------------------------------------------------------
 * 11. JAYANTIS
 * ------------------------------------------------------------------ */

const JAYANTI_EVENTS = [
  ["parashurama-jayanti", "परशुराम जयंती", "Parashurama Jayanti", "vaishakha", "shukla", 3],
  ["buddha-purnima", "बुद्ध पूर्णिमा", "Buddha Purnima", "vaishakha", "shukla", 15],
  ["narada-jayanti", "नारद जयंती", "Narada Jayanti", "vaishakha", "krishna", 16],
  ["shankaracharya-jayanti", "आदि शंकराचार्य जयंती", "Adi Shankaracharya Jayanti", "vaishakha", "shukla", 5],
  ["sita-navami", "सीता नवमी", "Sita Navami", "vaishakha", "shukla", 9],
  ["savitri-jayanti", "सावित्री जयंती", "Savitri Jayanti", "jyeshtha", "shukla", 15],
  ["kabir-jayanti", "कबीर जयंती", "Kabir Jayanti", "jyeshtha", "shukla", 15],
  ["guru-purnima-vyas", "व्यास जयंती", "Vyasa Jayanti", "ashadha", "shukla", 15],
  ["tulsidas-jayanti", "गोस्वामी तुलसीदास जयंती", "Tulsidas Jayanti", "shravana", "shukla", 7],
  ["balram-jayanti", "बलराम जयंती", "Balarama Jayanti", "shravana", "shukla", 15],
  ["radha-ashtami", "राधाष्टमी", "Radha Ashtami", "bhadrapada", "shukla", 8],
  ["vishwakarma-puja", "विश्वकर्मा पूजा", "Vishwakarma Puja", null, null, null],
  ["valmiki-jayanti", "महर्षि वाल्मीकि जयंती", "Valmiki Jayanti", "ashwin", "shukla", 15],
  ["ahoi-ashtami", "अहोई अष्टमी", "Ahoi Ashtami", "kartika", "krishna", 23],
  ["guru-nanak-jayanti", "गुरु नानक जयंती", "Guru Nanak Jayanti", "kartika", "shukla", 15],
  ["ramanujacharya-jayanti", "रामानुजाचार्य जयंती", "Ramanujacharya Jayanti", "vaishakha", "shukla", 5],
  ["chaitanya-mahaprabhu-jayanti", "चैतन्य महाप्रभु जयंती", "Chaitanya Mahaprabhu Jayanti", "phalguna", "shukla", 15],
  ["swaminarayan-jayanti", "स्वामिनारायण जयंती", "Swaminarayan Jayanti", "chaitra", "shukla", 9],
  ["shirdi-sai-baba-punyatithi", "शिरडी साईं बाबा पुण्यतिथि", "Sai Baba Punyatithi", "ashwin", "shukla", 10],
].map(([id, nameHi, nameEn, month, paksha, tithi]) => {
  const isVishwakarma = id === "vishwakarma-puja";

  const normalizedTithi = Number.isInteger(tithi)
    ? tithi - 1
    : tithi;


  return createEvent({
    id,
    categoryId: "jayanti",
    nameHi,
    nameEn,
    month,
    paksha,
    tithi: normalizedTithi,
    normalRuleId: isVishwakarma
      ? null
    : getNormalRuleId(paksha, normalizedTithi),
    priority: 65,
    descriptionHi: isVishwakarma
      ? "विश्वकर्मा पूजा शिल्प, निर्माण, औजारों और तकनीकी कार्यों से जुड़ी परंपरा है। अनेक स्थानों पर इसे कन्या संक्रांति के अवसर पर मनाया जाता है।"
      : "",
    descriptionEn: isVishwakarma
      ? "Vishwakarma Puja honours the divine architect and is associated with crafts, tools and technical work. In many places it is observed around Kanya Sankranti."
      : "",
    verificationStatus: isVishwakarma
      ? "regional-date-convention-needs-validation"
      : "traditional-rule-needs-source-validation",
  });
});

/* ------------------------------------------------------------------
 * 12. STATE-WISE AND REGIONAL FESTIVALS
 *
 * Regional events without a confirmed date rule remain external-schedule.
 * ------------------------------------------------------------------ */

const REGIONAL_EVENT_DEFINITIONS = [
  ["ugadi", "उगादि", "Ugadi", "AP TS KA", "south", "parva", "chaitra", "shukla", 1],
  ["tirumala-brahmotsavam", "तिरुमला ब्रह्मोत्सव", "Tirumala Brahmotsavam", "AP", "south", "religious-mela"],
  ["sri-rama-navami-bhadrachalam", "भद्राचलम श्रीराम नवमी", "Bhadrachalam Rama Navami", "TS", "south", "religious-mela"],
  ["solung", "सोलुंग", "Solung", "AR", "northeast", "seasonal"],
  ["nyokum", "न्योकुम", "Nyokum", "AR", "northeast", "regional"],
  ["si-donyi", "सी-दोन्यी", "Si-Donyi", "AR", "northeast", "regional"],
  ["rongali-bihu", "रंगाली बिहू", "Rongali / Bohag Bihu", "AS", "northeast", "seasonal"],
  ["kongali-bihu", "कोंगाली बिहू", "Kongali / Kati Bihu", "AS", "northeast", "seasonal"],
  ["bhogali-bihu", "भोगाली बिहू", "Bhogali / Magh Bihu", "AS", "northeast", "seasonal"],
  ["ambubachi-mela", "अंबुबाची मेला", "Ambubachi Mela", "AS", "northeast", "religious-mela"],
  ["chhath-puja", "छठ पूजा", "Chhath Puja", "BR JH UP", "east", "vrat", "kartika", "shukla", 6],
  ["sama-chakeva", "सामा-चकेवा", "Sama Chakeva", "BR", "east", "regional"],
  ["jitiya-vrat", "जीवित्पुत्रिका व्रत", "Jitiya / Jivitputrika Vrat", "BR JH UP", "east", "vrat", "ashwin", "krishna", 23],
  ["bastar-dussehra", "बस्तर दशहरा", "Bastar Dussehra", "CG", "central", "religious-mela"],
  ["hareli", "हरेली", "Hareli", "CG", "central", "seasonal"],
  ["teeja-chhattisgarh", "तीजा", "Teeja", "CG", "central", "vrat"],
  ["goa-shigmo", "शिगमो", "Shigmo", "GA", "west", "seasonal"],
  ["goa-narali-purnima", "नारळी पूर्णिमा", "Narali Purnima", "GA MH", "west", "parva", "shravana", "shukla", 15],
  ["gujarati-new-year", "गुजराती नववर्ष", "Gujarati New Year / Bestu Varas", "GJ", "west", "parva"],
  ["uttarayan", "उत्तरायण", "Uttarayan", "GJ", "west", "seasonal", null, null, null, "makar-sankranti-ingress"],
  ["janmashtami-dwarka", "द्वारका जन्माष्टमी", "Dwarka Janmashtami", "GJ", "west", "religious-mela", "bhadrapada", "krishna", 23, "janmashtami"],
  ["rath-yatra-ahmedabad", "अहमदाबाद रथयात्रा", "Ahmedabad Rath Yatra", "GJ", "west", "religious-mela", "ashadha", "shukla", 2],
  ["teej-haryana", "हरियाली तीज", "Hariyali Teej", "HR RJ PB", "north", "vrat", "shravana", "shukla", 3],
  ["lohri", "लोहड़ी", "Lohri", "PB HR", "north", "seasonal"],
  ["baisakhi", "बैसाखी", "Baisakhi", "PB HR", "north", "seasonal"],
  ["maghi-punjab", "माघी", "Maghi", "PB", "north", "seasonal"],
  ["kullu-dussehra", "कुल्लू दशहरा", "Kullu Dussehra", "HP", "north", "religious-mela"],
  ["minjar-mela", "मिंजर मेला", "Minjar Mela", "HP", "north", "religious-mela"],
  ["shivratri-mandi", "मंडी शिवरात्रि", "Mandi Shivaratri", "HP", "north", "religious-mela"],
  ["sarhul", "सरहुल", "Sarhul", "JH", "east", "seasonal"],
  ["karma-puja", "करम पूजा", "Karma Puja", "JH CG OD WB", "east", "seasonal"],
  ["tusu-parab", "टुसू परब", "Tusu Parab", "JH WB OD", "east", "seasonal"],
  ["mysuru-dasara", "मैसूर दशहरा", "Mysuru Dasara", "KA", "south", "religious-mela"],
  ["karaga-festival", "बेंगलुरु करगा", "Bengaluru Karaga", "KA", "south", "religious-mela"],
  ["basava-jayanti", "बसव जयंती", "Basava Jayanti", "KA", "south", "jayanti"],
  ["kambala", "कंबाला", "Kambala", "KA", "south", "seasonal"],
  ["vishu", "विशु", "Vishu", "KL", "south", "parva", null, null, null, "vishu-solar-ingress"],
  ["onam", "ओणम", "Onam", "KL", "south", "seasonal", null, null, null, "onam-thiruvonam"],
  ["thrissur-pooram", "त्रिशूर पूरम", "Thrissur Pooram", "KL", "south", "religious-mela"],
  ["attukal-pongala", "अट्टुकल पोंगाला", "Attukal Pongala", "KL", "south", "religious-mela"],
  ["ujjain-simhastha", "उज्जैन सिंहस्थ", "Ujjain Simhastha", "MP", "central", "religious-mela"],
  ["khajuraho-dance-festival", "खजुराहो उत्सव", "Khajuraho Festival", "MP", "central", "regional"],
  ["bhagoria", "भगोरिया", "Bhagoria", "MP", "central", "seasonal"],
  ["ganeshotsav-maharashtra", "महाराष्ट्र गणेशोत्सव", "Maharashtra Ganeshotsav", "MH", "west", "parva", "bhadrapada", "shukla", 4, "ganesh-chaturthi"],
  ["gudi-padwa", "गुड़ी पड़वा", "Gudi Padwa", "MH GA", "west", "parva", "chaitra", "shukla", 1],
  ["ashadhi-ekadashi-pandharpur", "आषाढ़ी वारी", "Ashadhi Wari / Pandharpur Yatra", "MH", "west", "religious-mela", "ashadha", "shukla", 11, "ekadashi-parana"],
  ["narali-purnima", "नारळी पूर्णिमा", "Narali Purnima", "MH GA", "west", "parva", "shravana", "shukla", 15],
  ["pola", "पोला", "Pola", "MH MP CG", "central", "seasonal"],
  ["yaoshang", "याओशांग", "Yaoshang", "MN", "northeast", "seasonal"],
  ["lai-haraoba", "लाई हराओबा", "Lai Haraoba", "MN", "northeast", "regional"],
  ["kut-festival", "कुट पर्व", "Kut Festival", "MN", "northeast", "seasonal"],
  ["wangala", "वांगला", "Wangala", "ML", "northeast", "seasonal"],
  ["nongkrem-dance", "नोंगक्रेम नृत्य उत्सव", "Nongkrem Dance Festival", "ML", "northeast", "regional"],
  ["chapchar-kut", "चपचार कुट", "Chapchar Kut", "MZ", "northeast", "seasonal"],
  ["mim-kut", "मिम कुट", "Mim Kut", "MZ", "northeast", "seasonal"],
  ["hornbill-festival", "हॉर्नबिल उत्सव", "Hornbill Festival", "NL", "northeast", "regional"],
  ["sekrenyi", "सेक्रेन्यी", "Sekrenyi", "NL", "northeast", "seasonal"],
  ["rath-yatra-puri", "पुरी रथयात्रा", "Puri Rath Yatra", "OD", "east", "religious-mela", "ashadha", "shukla", 2],
  ["snana-yatra", "स्नान यात्रा", "Snana Yatra", "OD", "east", "religious-mela", "jyeshtha", "shukla", 15],
  ["nuakhai", "नुआखाई", "Nuakhai", "OD", "east", "seasonal"],
  ["raja-parba", "रज पर्व", "Raja Parba", "OD", "east", "seasonal"],
  ["boita-bandana", "बोइता बंदाना", "Boita Bandana", "OD", "east", "regional", "kartika", "shukla", 15],
  ["gangaur", "गणगौर", "Gangaur", "RJ", "north", "parva", "chaitra", "shukla", 3],
  ["teej-jaipur", "तीज", "Teej", "RJ", "north", "parva", "shravana", "shukla", 3],
  ["pushkar-fair", "पुष्कर मेला", "Pushkar Fair", "RJ", "north", "religious-mela"],
  ["baba-ramdevra-mela", "रामदेवरा मेला", "Ramdevra Fair", "RJ", "north", "religious-mela"],
  ["losoong", "लोसूंग", "Losoong", "SK", "northeast", "seasonal"],
  ["saga-dawa", "सागा दावा", "Saga Dawa", "SK", "northeast", "parva"],
  ["pang-lhabsol", "पांग ल्हाबसोल", "Pang Lhabsol", "SK", "northeast", "regional"],
  ["thai-pongal", "थाई पोंगल", "Thai Pongal", "TN", "south", "seasonal", null, null, null, "pongal-sequence"],
  ["maattu-pongal", "मट्टू पोंगल", "Mattu Pongal", "TN", "south", "seasonal"],
  ["kaanum-pongal", "काणुम पोंगल", "Kaanum Pongal", "TN", "south", "seasonal"],
  ["tamil-puthandu", "तमिल पुथांडु", "Tamil Puthandu", "TN PY", "south", "parva"],
  ["karthigai-deepam", "कार्तिगई दीपम", "Karthigai Deepam", "TN", "south", "parva"],
  ["thaipusam", "थाईपूसम", "Thaipusam", "TN", "south", "vrat"],
  ["bonalu", "बोनालु", "Bonalu", "TS", "south", "regional"],
  ["bathukamma", "बथुकम्मा", "Bathukamma", "TS", "south", "seasonal"],
  ["medaram-sammakka-saralamma", "मेदारम सम्मक्का-सरलम्मा जातरा", "Medaram Sammakka Saralamma Jatara", "TS", "south", "religious-mela"],
  ["kharchi-puja", "खार्ची पूजा", "Kharchi Puja", "TR", "northeast", "religious-mela"],
  ["ker-puja", "केर पूजा", "Ker Puja", "TR", "northeast", "regional"],
  ["garia-puja", "गरिया पूजा", "Garia Puja", "TR", "northeast", "seasonal"],
  ["ayodhya-ram-navami", "अयोध्या राम नवमी मेला", "Ayodhya Rama Navami Mela", "UP", "north", "religious-mela", "chaitra", "shukla", 9],
  ["ayodhya-deepotsav", "अयोध्या दीपोत्सव", "Ayodhya Deepotsav", "UP", "north", "regional"],
  ["mathura-krishna-janmashtami", "मथुरा जन्माष्टमी", "Mathura Janmashtami", "UP", "north", "religious-mela", "bhadrapada", "krishna", 23, "janmashtami"],
  ["vrindavan-holi", "वृंदावन होली", "Vrindavan Holi", "UP", "north", "regional", "phalguna", "shukla", 15],
  ["prayagraj-magh-mela", "प्रयागराज माघ मेला", "Prayagraj Magh Mela", "UP", "north", "religious-mela"],
  ["varanasi-dev-deepawali", "काशी देव दीपावली", "Kashi Dev Deepawali", "UP", "north", "religious-mela", "kartika", "shukla", 15],
  ["kajari-teej", "कजरी तीज", "Kajari Teej", "UP MP", "north", "vrat", "bhadrapada", "krishna", 18],
  ["harela", "हरेला", "Harela", "UK", "north", "seasonal"],
  ["phool-dei", "फूलदेई", "Phool Dei", "UK", "north", "seasonal"],
  ["nanda-devi-raj-jat", "नंदा देवी राजजात", "Nanda Devi Raj Jat", "UK", "north", "religious-mela"],
  ["uttarakhand-kumbh", "हरिद्वार कुंभ", "Haridwar Kumbh", "UK", "north", "religious-mela"],
  ["durga-puja-bengal", "बंगाल दुर्गा पूजा", "Durga Puja", "WB", "east", "parva", "ashwin", "shukla", 6],
  ["kali-puja", "काली पूजा", "Kali Puja", "WB", "east", "parva", "kartika", "krishna", 30],
  ["lakshmi-puja-bengal", "कोजागरी लक्ष्मी पूजा", "Kojagari Lakshmi Puja", "WB", "east", "parva", "ashwin", "shukla", 15],
  ["poila-boishakh", "पोइला बोइशाख", "Poila Boishakh", "WB", "east", "parva"],
  ["jagaddhatri-puja", "जगद्धात्री पूजा", "Jagaddhatri Puja", "WB", "east", "parva", "kartika", "shukla", 9],
  ["rash-yatra-bengal", "रास यात्रा", "Rash Yatra", "WB", "east", "religious-mela", "kartika", "shukla", 15],
  ["leh-losar", "लद्दाख लोसार", "Ladakh Losar", "LA", "north", "seasonal"],
  ["amarnath-yatra", "अमरनाथ यात्रा", "Amarnath Yatra", "JK", "north", "religious-mela"],
  ["vaishno-devi-navratri", "वैष्णो देवी नवरात्रि", "Vaishno Devi Navratri", "JK", "north", "religious-mela", "ashwin", "shukla", 1, "navratri-ghatasthapana"],
  ["jammu-bahu-mela", "बाहु मेला", "Bahu Mela", "JK", "north", "religious-mela"],
  ["chandigarh-rose-festival", "चंडीगढ़ उत्सव", "Chandigarh Festival", "CH", "north", "regional"],
  ["puducherry-masi-magam", "मासी मघम", "Masi Magam", "PY", "south", "religious-mela"],
  ["puducherry-villianur-car-festival", "विल्लियानूर रथ उत्सव", "Villianur Car Festival", "PY", "south", "religious-mela"],
  ["lakshadweep-minicoy-festivals", "मिनिकॉय सांस्कृतिक उत्सव", "Minicoy Cultural Festivals", "LD", "island", "regional"],
  ["andaman-island-festival", "द्वीप महोत्सव", "Island Tourism Festival", "AN", "island", "regional"],
];

const REGIONAL_EVENTS = REGIONAL_EVENT_DEFINITIONS.map((row) => {
  const [
    id,
    nameHi,
    nameEn,
    stateList,
    _declaredRegion,
    categoryId,
    month = null,
    paksha = null,
    tithi = null,
    specialRuleId = null,
  ] = row;

  const stateCodes = stateList.split(/\s+/).filter(Boolean);
    // Regional catalog tithi uses zero-based absolute index 0–29.
  const normalizedTithi = Number.isInteger(tithi)
    ? tithi - 1
    : tithi;

  const regions = [
    ...new Set(
      stateCodes
        .map((code) =>
          INDIAN_STATE_PROFILES.find((state) => state.code === code)?.region
        )
        .filter(Boolean)
    ),
  ];

  const normalRuleId =
    id === "uttarayan"
      ? "solar-ingress"
      : getNormalRuleId(paksha, normalizedTithi);




  const solarIngress =
    id === "uttarayan"
      ? "capricorn"
      : null;

  return createEvent({
    id,
    nameHi,
    nameEn,
    categoryId,
    subcategoryId: "regional-tradition",
    scope: "state",
    stateCodes,
    regions,
    month,
    paksha,
    tithi: normalizedTithi,
    normalRuleId,
    specialRuleId,
    solarIngress,
    priority: categoryId === "religious-mela" ? 70 : 65,
  });
});

/* ------------------------------------------------------------------
 * 13. MULTI-DAY FESTIVAL SEQUENCES
 * ------------------------------------------------------------------ */

export const MULTI_DAY_SEQUENCES = Object.freeze({
  "diwali-sequence": {
    id: "diwali-sequence",
    nameHi: "दीपावली पर्व क्रम",
    nameEn: "Diwali Festival Sequence",
    eventIds: [
      "dhanteras",
      "naraka-chaturdashi",
      "diwali",
      "govardhan-puja",
      "bhai-dooj",
    ],
  },

  "navratri-sequence": {
    id: "navratri-sequence",
    nameHi: "नवरात्रि पर्व क्रम",
    nameEn: "Navratri Sequence",
    eventIds: [
      "sharad-navratri",
      "durga-ashtami",
      "maha-navami",
      "vijayadashami",
    ],
  },

  "pongal-sequence": {
    id: "pongal-sequence",
    nameHi: "पोंगल पर्व क्रम",
    nameEn: "Pongal Sequence",
    eventIds: [
      "thai-pongal",
      "maattu-pongal",
      "kaanum-pongal",
    ],
  },

  "chhath-sequence": {
    id: "chhath-sequence",
    nameHi: "छठ पूजा क्रम",
    nameEn: "Chhath Puja Sequence",
    eventIds: ["chhath-puja"],
    days: [
      { id: "nahay-khay", nameHi: "नहाय-खाय", order: 1 },
      { id: "kharna", nameHi: "खरना", order: 2 },
      { id: "sandhya-arghya", nameHi: "संध्या अर्घ्य", order: 3 },
      { id: "usha-arghya", nameHi: "उषा अर्घ्य", order: 4 },
    ],
  },
 "chaitra-navratri-sequence": {
    id: "chaitra-navratri-sequence",
    nameHi: "चैत्र नवरात्रि एवं राम नवमी पर्व क्रम",
    nameEn: "Chaitra Navratri and Rama Navami Sequence",
    eventIds: [
      "chaitra-navratri",              // दिन 1 - माँ शैलपुत्री
      "chaitra-navratri-dwitiya",      // दिन 2 - माँ ब्रह्मचारिणी
      "chaitra-navratri-tritiya",      // दिन 3 - माँ चंद्रघंटा
      "chaitra-navratri-chaturthi",    // दिन 4 - माँ कूष्माण्डा
      "chaitra-navratri-panchami",     // दिन 5 - माँ स्कंदमाता
      "chaitra-navratri-shashthi",     // दिन 6 - माँ कात्यायनी
      "chaitra-navratri-saptami",      // दिन 7 - माँ कालरात्रि
      "chaitra-durga-ashtami",         // दिन 8 - माँ महागौरी
      "chaitra-navratri-navami",       // दिन 9 - माँ सिद्धिदात्री
      "ram-navami",                    // अलग पर्व - राम नवमी
    ],
  },

  "sharad-navratri-sequence": {
    id: "sharad-navratri-sequence",
    nameHi: "शारदीय नवरात्रि एवं विजयादशमी पर्व क्रम",
    nameEn: "Sharad Navratri and Vijayadashami Sequence",
    eventIds: [
      "sharad-navratri",               // दिन 1 - माँ शैलपुत्री
      "sharad-navratri-dwitiya",       // दिन 2 - माँ ब्रह्मचारिणी
      "sharad-navratri-tritiya",       // दिन 3 - माँ चंद्रघंटा
      "sharad-navratri-chaturthi",     // दिन 4 - माँ कूष्माण्डा
      "sharad-navratri-panchami",      // दिन 5 - माँ स्कंदमाता
      "sharad-navratri-shashthi",      // दिन 6 - माँ कात्यायनी
      "sharad-navratri-saptami",       // दिन 7 - माँ कालरात्रि
      "sharad-navratri-ashtami",      // दिन 8 - दुर्गाष्टमी, माँ महागौरी
      "sharad-navratri-navami",       // दिन 9 - महानवमी, माँ सिद्धिदात्री
      "vijayadashami",                 // दिन 10 - विजयादशमी / दशहरा
    ],
  },
});

/* ------------------------------------------------------------------
 * 14. MASTER CATALOG
 * ------------------------------------------------------------------ */

export const VRAT_FESTIVAL_MASTER = Object.freeze([
  ...NATIONAL_EVENTS,
  ...EKADASHI_EVENTS,
  ...SANKRANTI_EVENTS,
  ...NATIONAL_RELIGIOUS_RECORDS,
  ...JAYANTI_EVENTS,
  ...REGIONAL_EVENTS,
]);

/* ------------------------------------------------------------------
 * 15. NATIONAL CIVIL DATE RESOLUTION
 * ------------------------------------------------------------------ */

export const NATIONAL_CIVIL_DATES = Object.freeze({
  "republic-day": { month: 1, day: 26 },
  "independence-day": { month: 8, day: 15 },
  "gandhi-jayanti": { month: 10, day: 2 },
});

export function resolveNationalCivilDate(eventId, year) {
  const rule = NATIONAL_CIVIL_DATES[eventId];
  const numericYear = Number(year);

  if (
    !rule ||
    !Number.isInteger(numericYear) ||
    numericYear < 1 ||
    numericYear > 9999
  ) {
    return null;
  }

  const month = String(rule.month).padStart(2, "0");
  const day = String(rule.day).padStart(2, "0");

  return `${String(numericYear).padStart(4, "0")}-${month}-${day}`;
}

/* ------------------------------------------------------------------
 * 16. LOCATION MATCHING
 * ------------------------------------------------------------------ */

function normalizeStateCode(value) {
  if (!value) return null;
  return String(value).trim().toUpperCase();
}

export function getStateProfile(stateCode) {
  const code = normalizeStateCode(stateCode);

  return INDIAN_STATE_PROFILES.find(
    (item) => item.code === code
  ) || null;
}

export function getRegionalProfile(stateCode) {
  const code = normalizeStateCode(stateCode);

  return REGIONAL_PROFILES.find(
    (profile) => profile.states.includes(code)
  ) || null;
}

export function createLocationProfile({
  stateCode,
  city = null,
  latitude = null,
  longitude = null,
  timezone = "Asia/Kolkata",
  monthSystem = "purnimanta",
} = {}) {
  const code = normalizeStateCode(stateCode);
  const state = getStateProfile(code);
  const region = getRegionalProfile(code);

  if (!state || !region) {
    throw new Error(`Unknown Indian state/UT code: ${stateCode}`);
  }

  if (
    latitude !== null &&
    (!Number.isFinite(Number(latitude)) ||
      Number(latitude) < -90 ||
      Number(latitude) > 90)
  ) {
    throw new Error("Invalid latitude.");
  }

  if (
    longitude !== null &&
    (!Number.isFinite(Number(longitude)) ||
      Number(longitude) < -180 ||
      Number(longitude) > 180)
  ) {
    throw new Error("Invalid longitude.");
  }

  return Object.freeze({
    stateCode: code,
    stateName: state.name,
    stateNameHi: state.nameHi,
    region: region.id,
    regionName: region.name,
    city,
    latitude: latitude === null ? null : Number(latitude),
    longitude: longitude === null ? null : Number(longitude),
    timezone,
    monthSystem: monthSystem === "amanta" ? "amanta" : "purnimanta",
  });
}

/*
 * Coordinates must first be resolved through a trusted reverse-geocoder
 * or India state-boundary dataset. This function intentionally does not
 * guess a state from latitude/longitude.
 */

/* ------------------------------------------------------------------
 * 17. CATEGORY HELPERS
 * ------------------------------------------------------------------ */

export function getVratFestivalCategories({
  includeEmpty = false,
  events = VRAT_FESTIVAL_MASTER,
} = {}) {
  if (includeEmpty) return [...FESTIVAL_CATEGORIES];

  const used = new Set(
    events.filter((event) => event.active).map((event) => event.categoryId)
  );

  return FESTIVAL_CATEGORIES.filter(
    (category) => used.has(category.id)
  );
}

export function getVratFestivalCategoriesWithCounts({
  events = VRAT_FESTIVAL_MASTER,
} = {}) {
  return getVratFestivalCategories({ events }).map((category) => ({
    ...category,
    count: events.filter(
      (event) => event.active && event.categoryId === category.id
    ).length,
  }));
}

/* ------------------------------------------------------------------
 * 18. LOCATION-BASED EVENT QUERY
 * ------------------------------------------------------------------ */

export function getVratFestivalsForLocation({
  location = DEFAULT_LOCATION_PROFILE,
  categoryId = null,
  includeNational = true,
  includeRegional = true,
  includeState = true,
  events = VRAT_FESTIVAL_MASTER,
} = {}) {
  const stateCode = normalizeStateCode(location?.stateCode);
  const profile = getRegionalProfile(stateCode);

  if (!stateCode || !profile) return [];

  return events.filter((event) => {
    if (!event.active) return false;

    if (categoryId && event.categoryId !== categoryId) {
      return false;
    }

    if (event.scope === "national") {
      return includeNational;
    }

    if (event.scope === "state") {
      const matchesState = event.stateCodes?.includes(stateCode) === true;
      const matchesRegion = event.regions?.includes(profile.id) === true;

      if (!matchesState || !matchesRegion) return false;

      if (event.subcategoryId === "regional-tradition") {
        return includeRegional;
      }

      return includeState;
    }

    if (event.scope === "regional") {
      return includeRegional && event.regions?.includes(profile.id) === true;
    }

    return false;
  });
}

export function getVratFestivalsByCategory(categoryId, options = {}) {
  if (options.location) {
    return getVratFestivalsForLocation({
      ...options,
      categoryId,
    });
  }

  return VRAT_FESTIVAL_MASTER.filter(
    (event) => event.active && event.categoryId === categoryId
  );
}

export function getVratFestivalsByRegion(regionId) {
  return VRAT_FESTIVAL_MASTER.filter(
    (event) =>
      event.active &&
      (event.scope === "national" || event.regions?.includes(regionId))
  );
}

export function getVratFestivalsByState(stateCode) {
  const location = createLocationProfile({ stateCode });

  return getVratFestivalsForLocation({ location });
}

export function getVratFestivalById(id) {
  return VRAT_FESTIVAL_MASTER.find(
    (event) => event.id === id
  ) || null;
}

export function searchVratFestivals(query, {
  location = null,
  categoryId = null,
  includeInactive = false,
} = {}) {
  const normalized = String(query || "")
    .trim()
    .toLocaleLowerCase("hi");

  if (!normalized) return [];

  const source = location
    ? getVratFestivalsForLocation({ location, categoryId })
    : VRAT_FESTIVAL_MASTER.filter(
        (event) =>
          (includeInactive || event.active) &&
          (!categoryId || event.categoryId === categoryId)
      );

  return source.filter((event) => {
    const values = [
      event.name.hi,
      event.name.en,
      ...event.aliases,
      ...event.regionalNames,
      event.id,
      event.canonicalEventId,
    ];

    return values.some((value) =>
      String(value || "").toLocaleLowerCase("hi").includes(normalized)
    );
  });
}

/* ------------------------------------------------------------------
 * 19. RULE LOOKUP FOR ASTRONOMY / OBSERVANCE RESOLVER
 * ------------------------------------------------------------------ */


export function getVratFestivalRule(eventOrId) {
  const event = typeof eventOrId === "string"
    ? getVratFestivalById(eventOrId)
    : eventOrId;

  if (!event || typeof event !== "object") {
    return null;
  }

  const normalRule = event.normalRuleId
    ? NORMAL_RULE_CATALOG[event.normalRuleId] ?? null
    : null;

  const specialRule = event.specialRuleId
    ? SPECIAL_RULE_CATALOG[event.specialRuleId] ?? null
    : null;

  const paranaRuleId =
    specialRule?.type === "parana"
      ? specialRule.id
      : specialRule?.paranaRuleId ?? null;

  const paranaRule = paranaRuleId
    ? SPECIAL_RULE_CATALOG[paranaRuleId] ?? null
    : null;

  return {
    event,

    normalRule,
    specialRule,

    paranaRuleId,
    paranaRule,

    monthSystem: "location-selected",

    requiresAstronomyResolution:
      ![
        "national-civil",
        "national-civil-jayanti",
      ].includes(event.eventType),
  };
}


/* ------------------------------------------------------------------
 * 20. MATCHING CALCULATED OBSERVANCES
 *
 * This catalog does not calculate astronomy itself.
 * External-schedule events are intentionally not fabricated here.
 * ------------------------------------------------------------------ */

export function getVratFestivalMatches({
  location = DEFAULT_LOCATION_PROFILE,
  calculatedObservances = [],
  year = null,
  categoryId = null,
} = {}) {
  const eligibleEvents = getVratFestivalsForLocation({
    location,
    categoryId,
  });

  const matches = [];

  for (const event of eligibleEvents) {
    if (event.dateResolutionType === "fixed-civil-date") {
      const date = resolveNationalCivilDate(event.id, year);

      if (date) {
        matches.push({
          ...event,
          resolved: {
            date,
            dateType: "fixed-civil-date",
            calculationStatus: "resolved",
          },
        });
      }

      continue;
    }

    if (event.dateResolutionType !== "astronomy") {
      continue;
    }

    const calculated = calculatedObservances.filter(
      (item) => item.eventId === event.id
    );

    for (const result of calculated) {
      matches.push({
        ...event,
        resolved: {
          ...result,
          calculationStatus: "astronomy-resolved",
        },
      });
    }
  }

  return matches.sort((a, b) => {
    const dateA = a.resolved?.date || "";
    const dateB = b.resolved?.date || "";

    return dateA.localeCompare(dateB) ||
      (b.priority || 0) - (a.priority || 0);
  });
}

/* ------------------------------------------------------------------
 * 21. VALIDATION
 * ------------------------------------------------------------------ */

export function validateVratFestivalCatalog(events = VRAT_FESTIVAL_MASTER) {
  const errors = [];
  const warnings = [];
  const ids = new Set();
  const categories = new Set(FESTIVAL_CATEGORIES.map((item) => item.id));
  const stateCodes = new Set(INDIAN_STATE_PROFILES.map((item) => item.code));
  const allowedDateTypes = new Set([
    "astronomy",
    "fixed-civil-date",
    "external-schedule",
  ]);

  for (const event of events) {
    if (!event.id) {
      errors.push("Event without id");
      continue;
    }

    if (ids.has(event.id)) {
      errors.push(`Duplicate event id: ${event.id}`);
    }

    ids.add(event.id);

    if (!categories.has(event.categoryId)) {
      errors.push(`${event.id}: unknown category ${event.categoryId}`);
    }

    if (!event.name?.hi || !event.name?.en) {
      errors.push(`${event.id}: Hindi/English name missing`);
    }

    if (!["national", "state", "regional"].includes(event.scope)) {
      errors.push(`${event.id}: invalid scope ${event.scope}`);
    }

    if (event.scope === "state" && !event.stateCodes?.length) {
      errors.push(`${event.id}: state-scoped event has no stateCodes`);
    }

    for (const code of event.stateCodes || []) {
      if (!stateCodes.has(code)) {
        errors.push(`${event.id}: unknown state code ${code}`);
      }
    }

    for (const regionId of event.regions || []) {
      if (!REGIONAL_PROFILES.some((profile) => profile.id === regionId)) {
        errors.push(`${event.id}: unknown region ${regionId}`);
      }
    }

    if (
      event.normalRuleId &&
      !NORMAL_RULE_CATALOG[event.normalRuleId]
    ) {
      errors.push(`${event.id}: missing normal rule ${event.normalRuleId}`);
    }

    if (
      event.specialRuleId &&
      !SPECIAL_RULE_CATALOG[event.specialRuleId]
    ) {
      errors.push(`${event.id}: missing special rule ${event.specialRuleId}`);
    }

    if (
      event.normalRuleId &&
      event.specialRuleId &&
      !NORMAL_RULE_CATALOG[event.normalRuleId]
    ) {
      errors.push(`${event.id}: invalid combined rule configuration`);
    }

    if (
      event.dateResolutionType === "astronomy" &&
      !event.normalRuleId &&
      !event.specialRuleId
    ) {
      errors.push(`${event.id}: astronomy date type has no astronomy rule`);
    }

    if (
      event.dateResolutionType === "fixed-civil-date" &&
      !NATIONAL_CIVIL_DATES[event.id]
    ) {
      errors.push(`${event.id}: fixed civil date is not registered`);
    }

    if (
      event.dateResolutionType === "external-schedule" &&
      (event.normalRuleId || event.specialRuleId)
    ) {
      errors.push(`${event.id}: external-schedule event has astronomy rules`);
    }

    if (!allowedDateTypes.has(event.dateResolutionType)) {
      errors.push(`${event.id}: invalid dateResolutionType`);
    }

    if (
      event.dateResolutionType === "astronomy" &&
      event.month &&
      ![
        "chaitra",
        "vaishakha",
        "jyeshtha",
        "ashadha",
        "shravana",
        "bhadrapada",
        "ashwin",
        "kartika",
        "margashirsha",
        "pausha",
        "magha",
        "phalguna",
      ].includes(event.month)
    ) {
      errors.push(`${event.id}: unsupported canonical month "${event.month}"`);
    }

    if (
      event.paksha &&
      !["shukla", "krishna"].includes(event.paksha)
    ) {
      errors.push(`${event.id}: invalid paksha "${event.paksha}"`);
    }

        const isValidTithiIndex = (value) =>
      Number.isInteger(value) && value >= 0 && value <= 29;

    if (
      event.tithi !== null &&
      event.tithi !== undefined &&
      !isValidTithiIndex(event.tithi)
    ) {
      errors.push(`${event.id}: invalid absolute tithi (expected 0–29)`);
    }

    if (
      event.tithiIndices !== null &&
      event.tithiIndices !== undefined
    ) {
      if (!Array.isArray(event.tithiIndices)) {
        errors.push(`${event.id}: tithiIndices must be an array`);
      } else {
        for (const tithiIndex of event.tithiIndices) {
          if (!isValidTithiIndex(tithiIndex)) {
            errors.push(
              `${event.id}: invalid tithiIndices entry "${tithiIndex}" (expected 0–29)`,
            );
            continue;
          }

          if (
            event.paksha === "shukla" &&
            tithiIndex > 14
          ) {
            errors.push(
              `${event.id}: Shukla paksha tithiIndices must be 0–14`,
            );
          }

          if (
            event.paksha === "krishna" &&
            tithiIndex < 15
          ) {
            errors.push(
              `${event.id}: Krishna paksha tithiIndices must be 15–29`,
            );
          }
        }
      }
    }

    if (
      event.paksha === "shukla" &&
      event.tithi !== null &&
      event.tithi !== undefined &&
      isValidTithiIndex(event.tithi) &&
      event.tithi > 14
    ) {
      errors.push(`${event.id}: Shukla paksha tithi must be 0–14`);
    }

    if (
      event.paksha === "krishna" &&
      event.tithi !== null &&
      event.tithi !== undefined &&
      isValidTithiIndex(event.tithi) &&
      event.tithi < 15
    ) {
      errors.push(`${event.id}: Krishna paksha tithi must be 15–29`);
    }

    if (!event.media?.image || !event.media?.fallbackImage) {
      errors.push(`${event.id}: media paths missing`);
    }

    if (
      !event.media?.image?.startsWith("/images/festivals/") ||
      !event.media?.fallbackImage?.startsWith("/images/festivals/")
    ) {
      errors.push(`${event.id}: invalid festival image path`);
    }

    if (!event.details) {
      errors.push(`${event.id}: event details object missing`);
    } else {
      const requiredDetailFields = [
        "importance",
        "story",
        "pujaMaterials",
        "pujaVidhi",
        "vratRules",
        "mantra",
        "traditions",
        "muhurta",
        "parana",
        "contentStatus",
      ];

      for (const field of requiredDetailFields) {
        if (!(field in event.details)) {
          errors.push(`${event.id}: details.${field} missing`);
        }
      }
    }

    if (
      event.canonicalEventId &&
      !events.some((item) => item.id === event.canonicalEventId)
    ) {
      errors.push(
        `${event.id}: canonical event "${event.canonicalEventId}" does not exist`
      );
    }

    if (
      event.scope === "state" &&
      event.stateCodes?.length &&
      event.regions?.length
    ) {
      for (const code of event.stateCodes) {
        const state = INDIAN_STATE_PROFILES.find(
          (item) => item.code === code
        );

        if (state && !event.regions.includes(state.region)) {
          errors.push(
            `${event.id}: region mapping does not include ${code} (${state.region})`
          );
        }
      }
    }

    if (
      event.verificationStatus === "traditional-rule-needs-source-validation" ||
      event.details?.contentStatus === "needs-source-validation"
    ) {
      warnings.push(`${event.id}: source/content verification pending`);
    }

    if (event.dateResolutionType === "external-schedule") {
      warnings.push(`${event.id}: external annual schedule required`);
    }

    if (!event.active && !event.canonicalEventId) {
      warnings.push(`${event.id}: inactive event has no canonical event mapping`);
    }
  }

  for (const [sequenceId, sequence] of Object.entries(MULTI_DAY_SEQUENCES)) {
    for (const eventId of sequence.eventIds || []) {
      if (!events.some((event) => event.id === eventId)) {
        errors.push(
          `${sequenceId}: referenced event "${eventId}" does not exist`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    totalEvents: events.length,
    activeEvents: events.filter((event) => event.active).length,
    inactiveCompatibilityEvents: events.filter((event) => !event.active).length,
    totalCategories: categories.size,
    totalStatesAndUTs: INDIAN_STATE_PROFILES.length,
    errors,
    warnings,
  };
}

/* ------------------------------------------------------------------
 * 22. CATALOG METADATA AND DEFAULT EXPORT
 * ------------------------------------------------------------------ */

export const VRAT_FESTIVAL_CATALOG_META = Object.freeze({
  version: VRAT_FESTIVAL_CATALOG_VERSION,
  country: "IN",
  timezone: "Asia/Kolkata",
  defaultLocation: DEFAULT_LOCATION_PROFILE,
  defaultMonthSystem: "purnimanta",
  supportedMonthSystems: ["purnimanta", "amanta"],
  eventCount: VRAT_FESTIVAL_MASTER.length,
  activeEventCount: VRAT_FESTIVAL_MASTER.filter((event) => event.active).length,
  stateAndUTCount: INDIAN_STATE_PROFILES.length,
  categories: FESTIVAL_CATEGORIES.length,
  sourcePolicy: {
    nationalCivilDays: "fixed-civil-date",
    hinduObservances: "astronomy-resolved",
    stateTraditions: "state-and-region-profile",
    externalSchedules: "year-specific-or-administration-scheduled",
    officialHolidayNotifications: "separate-year-specific-registry",
    sourceVerification: "pending-until-source-record-is-attached",
    eventDetails: "source-validation-required-before-final-publication",
  },
});

export default VRAT_FESTIVAL_MASTER;
