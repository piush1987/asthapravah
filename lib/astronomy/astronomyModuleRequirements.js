
/**
 * AsthaPravah - Astronomy Module Requirements
 *
 * Central definition of the six modules' calculation requirements.
 *
 * Important:
 * - This file defines what each module needs.
 * - It does NOT claim that any current engine supports these calculations.
 * - Astronomy calculations and religious/astrological rules are kept separate.
 * - No engine results may be merged to fabricate a complete result.
 */

export const ASTRONOMY_MODULE_REQUIREMENTS = Object.freeze({
  dailyPanchang: {
    module: "dailyPanchang",
    profile: "PANCHANG",

    requiredInput: [
      "timestampUtc",
      "timezone",
      "location.latitude",
      "location.longitude",
      "location.elevation",
    ],

    astronomy: {
      requiredBodies: ["sun", "moon"],
      requiredData: [
        "sunPosition",
        "moonPosition",
        "tithi",
        "karana",
        "nakshatra",
        "yoga",
        "sunrise",
        "sunset",
        "moonrise",
        "moonset",
        "tithiBoundaries",
        "karanaBoundaries",
        "nakshatraBoundaries",
        "yogaBoundaries",
        "ayanamsa",
      ],
    },

    rules: {
      requiredData: [
        "paksha",
        "lunarMonth",
      ],
      configurable: [
        "monthSystem",
        "regionalRuleSet",
      ],
    },
  },

  hinduCalendar: {
    module: "hinduCalendar",
    profile: "PANCHANG",

    requiredInput: [
      "timestampUtc",
      "timezone",
      "location.latitude",
      "location.longitude",
      "location.elevation",
    ],

    astronomy: {
      requiredBodies: ["sun", "moon"],
      requiredData: [
        "sunPosition",
        "moonPosition",
        "tithi",
        "karana",
        "nakshatra",
        "yoga",
        "sunrise",
        "sunset",
        "tithiBoundaries",
        "nakshatraBoundaries",
        "yogaBoundaries",
        "newMoonEvents",
        "fullMoonEvents",
        "ayanamsa",
      ],
    },

    rules: {
      requiredData: [
        "lunarMonth",
        "paksha",
        "hinduYear",
        "adhikaMasa",
        "kshayaMasa",
        "monthClassification",
      ],
      configurable: [
        "monthSystem",
        "regionalRuleSet",
        "calendarRuleSet",
      ],
    },
  },

  vratFestivals: {
    module: "vratFestivals",
    profile: "PANCHANG",

    requiredInput: [
      "timestampUtc",
      "timezone",
      "location.latitude",
      "location.longitude",
      "location.elevation",
    ],

    astronomy: {
      requiredBodies: ["sun", "moon"],
      requiredData: [
  "sunPosition",
  "moonPosition",
  "tithi",
  "karana",
  "karanaBoundaries",
  "nakshatra",
  "yoga",
  "sunrise",
  "sunset",
  "moonrise",
  "moonset",
  "tithiBoundaries",
  "nakshatraBoundaries",
  "yogaBoundaries",
  "localDayBoundaries",
  "bhadraStart",
  "bhadraEnd",
  "solarIngress",
  "ingressTime",
  "ayanamsa",
],
    },

    rules: {
      requiredData: [
        "vratRules",
        "festivalRules",
        "udayaTithi",
        "madhyahnaPeriod",
        "pradoshaPeriod",
        "nishitaPeriod",
        "adhikaMasaRules",
        "regionalObservance",
      ],
      configurable: [
        "regionalRuleSet",
        "festivalRuleSet",
        "vratRuleSet",
      ],
    },
  },

  shubhMuhurta: {
    module: "shubhMuhurta",
    profile: "MUHURTA",

    requiredInput: [
      "timeWindow.startUtc",
      "timeWindow.endUtc",
      "timezone",
      "location.latitude",
      "location.longitude",
      "location.elevation",
      "muhurtaType",
    ],

    astronomy: {
      requiredBodies: [
        "sun",
        "moon",
        "mars",
        "mercury",
        "jupiter",
        "venus",
        "saturn",
        "rahu",
        "ketu",
      ],

      requiredData: [
        "planetaryPositions",
        "planetarySpeeds",
        "retrogradeStatus",
        "planetaryAspects",
        "combustionStatus",
        "ascendant",
        "tithi",
        "karana",
        "nakshatra",
        "yoga",
        "sunrise",
        "sunset",
        "timeWindowBoundaries",
        "ayanamsa",
      ],
    },

    rules: {
      requiredData: [
        "muhurtaSelectionRules",
        "activitySpecificRules",
        "inauspiciousPeriods",
        "auspiciousPeriods",
        "regionalRuleSet",
      ],
      configurable: [
        "muhurtaType",
        "muhurtaRuleSet",
        "regionalRuleSet",
      ],
    },
  },

  janamKundali: {
    module: "janamKundali",
    profile: "BIRTH_CHART",

    requiredInput: [
            "timestampUtc",
            "timezone",
            "location.latitude",
            "location.longitude",
            "location.elevation",
            "nodeMode",
            ],

    astronomy: {
      requiredBodies: [
        "sun",
        "moon",
        "mars",
        "mercury",
        "jupiter",
        "venus",
        "saturn",
        "rahu",
        "ketu",
      ],

      requiredData: [
        "allNinePlanetPositions",
        "planetaryLatitude",
        "planetaryDistance",
        "planetarySpeed",
        "retrogradeStatus",
        "ayanamsa",
        "ascendant",
        "midheaven",
        "houseCusps",
        "allTwelveHouses",
      ],
    },

    rules: {
      requiredData: [
        "rashi",
        "nakshatra",
        "nakshatraPada",
        "planetaryAspects",
        "houseLords",
        "planetaryDignity",
        "divisionalCharts",
        "mahadasha",
        "antardasha",
      ],

      configurable: [
        "houseSystem",
        "dashaSystem",
        "divisionalCharts",
        "nodeMode",
      ],
    },
  },


  kundaliMilan: {
    module: "kundaliMilan",
    profile: "BIRTH_CHART",

    // Each person's birth details are sent as
    // a separate BIRTH_CHART request.
    requiredInput: [
      "timestampUtc",
      "timezone",
      "location.latitude",
      "location.longitude",
      "location.elevation",
      "nodeMode",
    ],

    astronomy: {
      requiredBodies: [
        "sun",
        "moon",
        "mars",
        "mercury",
        "jupiter",
        "venus",
        "saturn",
        "rahu",
        "ketu",
      ],

      requiredData: [
        "completeBirthChart",
        "moonPosition",
        "nakshatra",
        "ascendant",
        "ayanamsa",
      ],
    },

    rules: {
      requiredData: [
        "ashtakoota",
        "varna",
        "vashya",
        "tara",
        "yoni",
        "grahaMaitri",
        "gana",
        "bhakoot",
        "nadi",
        "manglikAnalysis",
        "matchingScore",
        "matchingInterpretation",
      ],

      configurable: [
        "matchingRuleSet",
        "manglikRuleSet",
        "nodeMode",
        "houseSystem",
      ],
    },
  },

});

export const getAstronomyModuleRequirements = (moduleName) => {
  const requirements = ASTRONOMY_MODULE_REQUIREMENTS[moduleName];

  if (!requirements) {
    throw new Error(
      `Unknown astronomy module: ${moduleName}`
    );
  }

  return requirements;
};

export const getRegisteredAstronomyModules = () =>
  Object.keys(ASTRONOMY_MODULE_REQUIREMENTS);
