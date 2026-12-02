const siteConfig = {

  // SECTION 1: SITE IDENTITY
  site: {
    name: "AsthaPravah",
    tagline: "भक्ति • श्रद्धा • सनातन संस्कृति",
    description: "कथा, भजन, सत्संग और आध्यात्मिक विचारों का डिजिटल मंच।",
    baseUrl: "",
    logo: "/images/logo.png",
    favicon: "/images/favicon.ico",
    language: "hi",
    supportedLanguages: ["hi", "en"]
  },

  // SECTION 2: BRAND THEME
  theme: {
    colors: {
      background: "#FFFDF9",
      primary: "#EA580C",
      secondary: "#D97706",
      text: "#292524",
      muted: "#78716C",
      border: "#E7C99A",
      white: "#FFFFFF"
    },
    fonts: {
      heading: "Yatra One",
      body: "Noto Sans Devanagari"
    }
  },

  // SECTION 3: SOCIAL MEDIA LINKS
  socialLinks: {
    youtube: "https://www.youtube.com/@AasthaPravahTv",
    facebook: "https://www.facebook.com/profile.php?id=61551091409569&mibextid=kFxxJD",
    instagram: "https://www.instagram.com/aasthapravahtv?igsh=M2c1dWppMm01ejJw",
    whatsappChannel: "",
    telegram: "",
    twitter: ""
  },


// ======================================================
// YOUTUBE AUTOMATIC VIDEO INTEGRATION
// Each website can use different YouTube sources
// ======================================================

youtube: {
  enabled: true,

  kathas: {
    enabled: true,
    channelUrl: "https://www.youtube.com/@AasthaPravahTv",
    channelId: "",
    playlistId: "",
    maxResults: 50,
    excludeShortsMaxDurationSeconds: 180,
  },

  shorts: {
    enabled: true,
    channelUrl: "https://www.youtube.com/@AasthaPravahTv",
    channelId: "",
    playlistId: "",
    classification: "duration",
    maxDurationSeconds: 180,
    maxResults: 50,
  },

  cacheSeconds: 1800,
},


  // SECTION 4: LIVE STREAM SETTINGS
  liveStream: {
    liveStreamType: "youtube",
    liveYoutubeId: "",
    customStreamUrl: ""
  },

  // SECTION 5: HOMEPAGE MODULE VISIBILITY
  modules: {
    showAnnouncement: true,
    showLiveVideo: true,
    showAdvertisements: true,
    showKathaVideos: true,
    showShorts: true,
    showKathavachaks: true,
    showSchedule: true,
    showBlog: true,
    showStore: true,
    showBookingForm: true,
    showAppDownload: true
  },

  // SECTION 6: NAVIGATION ORDER
  navOrder: [
    "home",
    "kathas",
    "shorts",
    "kathavachaks",
    "schedule",
    "blog",
    "store",
    "advertise",
    "contact"
  ],

  // SECTION 7: ANNOUNCEMENT TICKER
  announcement: {
    enabled: true,
    text: "",
    link: ""
  },

  // SECTION 8: HOMEPAGE CONTENT
  homepage: {

    // HERO SECTION CONTENT
    hero: {
      eyebrow: "भक्ति • श्रद्धा • सनातन संस्कृति",
      title: "भक्ति की राह, आस्था के साथ",
      highlight: "हर हृदय में प्रभु का वास",

      description:
        "श्रीमद्भागवत कथा, श्रीराम कथा, सुंदरकांड, भजन और आध्यात्मिक विचारों के माध्यम से जुड़िए भक्ति और सनातन संस्कृति की इस दिव्य यात्रा से।",

      backgroundImage: "/images/temple-hero.jpg",

      primaryButton: {
        text: "कथा एवं प्रवचन देखें",
        href: "#kathas"
      },

      secondaryButton: {
        text: "लाइव दर्शन",
        href: "#live"
      }
    },

    // KATHA VIDEO CONTENT
    videos: [
      {
        id: "katha-1",
        title: "श्रीमद्भागवत कथा — भक्ति और ज्ञान का अमृत",
        category: "श्रीमद्भागवत कथा",
        description: "भागवत कथा के दिव्य प्रसंगों से जीवन में भक्ति और सदाचार का संदेश।",
        duration: "",
        label: "कथा",
        image: "",
        youtubeUrl: ""
      },
      {
        id: "katha-2",
        title: "श्रीराम कथा — मर्यादा और आदर्श जीवन",
        category: "श्रीराम कथा",
        description: "प्रभु श्रीराम के जीवन से आदर्श, सेवा और मर्यादा की प्रेरणा।",
        duration: "",
        label: "प्रवचन",
        image: "",
        youtubeUrl: ""
      },
      {
        id: "katha-3",
        title: "सुंदरकांड — श्री हनुमान जी की असीम भक्ति",
        category: "सुंदरकांड",
        description: "हनुमान भक्ति, साहस और प्रभु के प्रति समर्पण का पावन पाठ।",
        duration: "",
        label: "भक्ति",
        image: "",
        youtubeUrl: ""
      }
    ],

    // YOUTUBE SHORTS CONTENT
    shorts: [
      {
        id: "short-1",
        title: "प्रभु का स्मरण ही सबसे बड़ा संबल है",
        category: "भक्ति संदेश",
        image: "",
        youtubeUrl: ""
      },
      {
        id: "short-2",
        title: "हनुमान भक्ति से मिलता है साहस",
        category: "हनुमत भक्ति",
        image: "",
        youtubeUrl: ""
      },
      {
        id: "short-3",
        title: "राम नाम की महिमा",
        category: "श्रीराम नाम",
        image: "",
        youtubeUrl: ""
      },
      {
        id: "short-4",
        title: "सेवा और संस्कार का महत्व",
        category: "प्रेरक विचार",
        image: "",
        youtubeUrl: ""
      }
    ],

    // KATHAVACHAK DETAILS
    speakers: [],

    // UPCOMING EVENT SCHEDULE
    schedule: [],

    // BLOG ARTICLES
    blogPosts: [],

    // STORE PRODUCTS
    products: []
  },

  // SECTION 9: SEO SETTINGS
  seo: {
    title: "AsthaPravah | कथा, भजन और सत्संग",

    description:
      "श्रीमद्भागवत कथा, श्रीराम कथा, सुंदरकांड, भजन और आध्यात्मिक विचारों से जुड़ें।",

    keywords: [
      "AsthaPravah",
      "श्रीमद्भागवत कथा",
      "श्रीराम कथा",
      "भजन",
      "सत्संग",
      "सनातन धर्म"
    ],

    googleSiteVerification: "",
    ogImage: "/images/og-image.jpg"
  },

  // SECTION 10: THIRD-PARTY INTEGRATIONS
  integrations: {
    googleAnalyticsId: "",
    oneSignalAppId: ""
  },

  // SECTION 11: FOOTER CREDITS
  footer: {
    inspiration: {
      title: "प्रेरणा से",
      text: "माता-पिता और संकटमोचन हनुमान"
    },

    copyright: {
      title: "कॉपीराइट",
      year: 2026,
      name: "विद्यार्थी",
      text: "सर्वाधिकार सुरक्षित।"
    },

    designCredit: {
      title: "अभिकल्पित, विकसित एवं प्रबंधित",
      name: "शशांक पाण्डेय"
    }
  },

  // SECTION 12: CONTACT DETAILS
  contact: {
    email: "",
    phone: "",
    whatsapp: "",
    address: "",
    mapUrl: ""
  },

  // SECTION 13: MOBILE APP SETTINGS
  app: {
    enabled: true,
    downloadUrl: "",
    version: ""
  },

  // SECTION 14: BLOG INTEGRATION
  blog: {
  bloggerFeedUrl:
    "https://tathyalok.blogspot.com/feeds/posts/default?alt=json&max-results=100",

  bloggerWebsiteUrl: "https://tathyalok.blogspot.com/",

  syncIntervalMinutes: 5
},

  // SECTION 15: STORE SETTINGS
  store: {
    currency: "INR",
    orderMethod: "whatsapp",
    whatsappNumber: ""
  },

  // SECTION 16: ADVERTISEMENT PACKAGES
  advertisement: {
    packages: [
      { id: "silver", name: "Silver", price: 0 },
      { id: "gold", name: "Gold", price: 0 },
      { id: "platinum", name: "Platinum", price: 0 }
    ]
  },

  // SECTION 17: CUSTOM PAGES
  customPages: []

};

export default siteConfig;