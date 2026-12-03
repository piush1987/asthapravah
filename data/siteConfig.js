
const siteConfig = {

  // ======================================================
  // SECTION 1: SITE IDENTITY
  // ======================================================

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


  // ======================================================
  // SECTION 2: BRAND THEME
  // ======================================================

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


  // ======================================================
  // SECTION 3: SOCIAL MEDIA LINKS
  // ======================================================

  socialLinks: {
    youtube: "https://www.youtube.com/@AasthaPravahTv",

    facebook:
      "https://www.facebook.com/profile.php?id=61551091409569&mibextid=kFxxJD",

    instagram:
      "https://www.instagram.com/aasthapravahtv?igsh=M2c1dWppMm01ejJw",

    whatsappChannel: "",
    telegram: "",
    twitter: ""
  },


  // ======================================================
  // SECTION 4: YOUTUBE AUTOMATIC VIDEO INTEGRATION
  // ======================================================

  youtube: {
    enabled: true,

    // KATHA VIDEOS
    kathas: {
      enabled: true,

      channelUrl: "https://www.youtube.com/@AasthaPravahTv",
      channelId: "",

      // Dedicated Katha Playlist
      playlistId: "PLJBf3aTY0f8tVHgYM6OFECgQzhkRljx7u",

      // Show remaining channel videos after playlist videos
      includeChannelVideos: true,

      // Admin-controlled featured video ordering
      featuredVideoIds: [],

      maxResults: 50,

      classification: "duration",
      excludeShortsMaxDurationSeconds: 180
    },

    // YOUTUBE SHORTS
    shorts: {
      enabled: true,

      channelUrl: "https://www.youtube.com/@AasthaPravahTv",
      channelId: "",

      // Dedicated Shorts Playlist
      playlistId: "",

      // Show remaining channel Shorts after playlist Shorts
      includeChannelVideos: true,

      // Admin-controlled featured Shorts ordering
      featuredVideoIds: [],

      maxResults: 50,

      classification: "duration",
      maxDurationSeconds: 180
    },

    cacheSeconds: 1800
  },


  // ======================================================
  // SECTION 5: LIVE STREAM SETTINGS
  // ======================================================

  liveStream: {
    enabled: true,

    // auto = Automatically detect YouTube channel Live
    // manual = Play configured YouTube video ID or URL
    // custom = Use an external/custom stream URL
    mode: "auto",

    liveStreamType: "youtube",

    // Public YouTube Channel
    channelUrl: "https://www.youtube.com/@AasthaPravahTv",
    channelId: "",

    // Manual YouTube Live Video ID or URL
    liveYoutubeId: "",

    // Custom stream URL
    customStreamUrl: "",

    // Browser Live API polling interval
    pollIntervalSeconds: 90,

    // Server-side Live API cache
    cacheSeconds: 60,

    // --------------------------------------------------
    // OFFLINE BANNER SETTINGS
    // --------------------------------------------------

    offlineTitle: "अगला लाइव प्रसारण",

    offlineMessage:
      "लाइव प्रसारण उपलब्ध होते ही यहाँ दिखाई देगा। आगामी कार्यक्रमों की जानकारी के लिए नीचे देखें।",

    // --------------------------------------------------
    // UPCOMING LIVE PROGRAMS
    // --------------------------------------------------

    upcomingPrograms: [
      /*
      {
        id: "program-1",
        enabled: true,

        title: "श्रीमद्भागवत कथा",

        description:
          "सात दिवसीय श्रीमद्भागवत कथा एवं सत्संग।",

        // Date and time with India timezone
        dateTime: "2026-12-10T18:00:00+05:30",

        location: "अयोध्या",

        poster:
          "/images/live/posters/bhagwat-katha.jpg",

        link: ""
      }
      */
    ],

    // --------------------------------------------------
    // LIVE ANNOUNCEMENTS AND POSTERS
    // --------------------------------------------------

    announcements: [
      /*
      {
        id: "announcement-1",
        enabled: true,

        title: "विशेष सत्संग",

        description:
          "विशेष आध्यात्मिक कार्यक्रम की सूचना।",

        poster:
          "/images/live/banners/satsang.jpg",

        link: ""
      }
      */
    ],

    // --------------------------------------------------
    // PREVIOUS LIVE RECORDINGS
    // --------------------------------------------------

    previousRecordings: [
      /*
      {
        id: "recording-1",
        enabled: true,

        title: "श्रीमद्भागवत कथा",

        description:
          "पिछले कार्यक्रम की रिकॉर्डिंग।",

        videoId: "YOUTUBE_VIDEO_ID",

        youtubeUrl: "",

        thumbnail: ""
      }
      */
    ]
  },

 // ======================================================
  // SECTION : LIVE UPDATE
  // ======================================================

  liveUpdates: {
  enabled: true,
  homepageLimit: 3,
  items: [
    {
      id: "demo-live-update-001",
      enabled: true,
      title: "श्रीमद्भागवत कथा का भव्य आयोजन",
      description:
        "आस्था प्रवाह पर श्रीमद्भागवत कथा के विशेष आयोजन से जुड़ी जानकारी। कथा, भक्ति और आध्यात्मिक ज्ञान से जुड़ने के लिए हमारे साथ बने रहें।",
      date: "2026-12-04",
      category: "कथा आयोजन",
      image: "/images/live-updates/bhagwat-katha.jpg",
      link: "/kathas",
      displayOrder: 1,
    },
    {
      id: "demo-live-update-002",
      enabled: true,
      title: "आज का विशेष भक्ति संदेश",
      description:
        "भगवान के नाम-स्मरण, सत्संग और भक्ति के महत्व को समझने का एक सुंदर अवसर। प्रतिदिन सकारात्मक आध्यात्मिक विचारों से जुड़ें।",
      date: "2026-12-04",
      category: "भक्ति संदेश",
      image: "/images/live-updates/bhakti-sandesh.jpg",
      link: "/blog",
      displayOrder: 2,
    },
    {
      id: "demo-live-update-003",
      enabled: true,
      title: "आगामी राम कथा की तैयारी",
      description:
        "आगामी राम कथा कार्यक्रम से संबंधित तैयारियों और नई जानकारियों के लिए आस्था प्रवाह के साथ जुड़े रहें।",
      date: "2026-12-05",
      category: "आगामी कार्यक्रम",
      image: "/images/live-updates/ram-katha.jpg",
      link: "/schedule",
      displayOrder: 3,
    },
  ],
},

  // ======================================================
  // SECTION 6: HOMEPAGE MODULE VISIBILITY
  // ======================================================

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
    showAppDownload: true,
    showLiveUpdates: true
  },


  // ======================================================
  // SECTION 7: NAVIGATION ORDER
  // ======================================================

  navOrder: [
    "home",
    "kathas",
    "shorts",
    "kathavachaks",
    "schedule",
    "liveUpdates",
    "blog",
    "store",
    "advertise",
    "contact"
  ],


  // ======================================================
  // SECTION 8: ANNOUNCEMENT TICKER
  // ======================================================

  announcement: {
    enabled: true,
    text: "",
    link: ""
  },


  // ======================================================
  // SECTION 9: HOMEPAGE CONTENT
  // ======================================================

  homepage: {

    // --------------------------------------------------
    // HERO SECTION
    // --------------------------------------------------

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


    // --------------------------------------------------
    // KATHA VIDEO CONTENT
    // --------------------------------------------------

    videos: [
      {
        id: "katha-1",

        title:
          "श्रीमद्भागवत कथा — भक्ति और ज्ञान का अमृत",

        category: "श्रीमद्भागवत कथा",

        description:
          "भागवत कथा के दिव्य प्रसंगों से जीवन में भक्ति और सदाचार का संदेश।",

        duration: "",
        label: "कथा",
        image: "",
        youtubeUrl: ""
      },

      {
        id: "katha-2",

        title:
          "श्रीराम कथा — मर्यादा और आदर्श जीवन",

        category: "श्रीराम कथा",

        description:
          "प्रभु श्रीराम के जीवन से आदर्श, सेवा और मर्यादा की प्रेरणा।",

        duration: "",
        label: "प्रवचन",
        image: "",
        youtubeUrl: ""
      },

      {
        id: "katha-3",

        title:
          "सुंदरकांड — श्री हनुमान जी की असीम भक्ति",

        category: "सुंदरकांड",

        description:
          "हनुमान भक्ति, साहस और प्रभु के प्रति समर्पण का पावन पाठ।",

        duration: "",
        label: "भक्ति",
        image: "",
        youtubeUrl: ""
      }
    ],


    // --------------------------------------------------
    // YOUTUBE SHORTS CONTENT
    // --------------------------------------------------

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
   speakers: [
  {
    id: "demo-kathavachak-001",
    slug: "demo-bhagwat-acharya",
    enabled: true,
    showOnHomepage: true,
    featured: true,
    displayOrder: 1,
    name: "आचार्य श्री हरिदास जी ",
    title: "श्रीमद्भागवत कथा प्रवक्ता",
    image: "/images/kathavachaks/demo-bhagwat-acharya.jpg",
    description: "श्रीमद्भागवत कथा, भक्ति और सनातन संस्कृति पर आधारित डेमो परिचय।",
    fullBio: "यह एक काल्पनिक डेमो परिचय है। यहाँ कथावाचक की जीवन यात्रा, आध्यात्मिक शिक्षा, कथा अनुभव, सेवा कार्य और उपलब्धियों का विस्तृत विवरण लिखें।",
    specialties: [
      "श्रीमद्भागवत कथा",
      "भक्ति संगीत",
      "सनातन संस्कृति"
    ],
    youtubeUrl: "",
    website: "",
    socialLinks: {
      youtube: "",
      facebook: "",
      instagram: "",
      whatsapp: "",
      website: ""
    }
  },
  {
    id: "demo-kathavachak-002",
    slug: "demo-ram-katha-vachak",
    enabled: true,
    showOnHomepage: true,
    featured: true,
    displayOrder: 3,
    name: "संत श्री रामानंद जी ",
    title: "राम कथा एवं आध्यात्मिक वक्ता",
    image: "/images/kathavachaks/demo-ram-katha-vachak.jpg",
    description: "श्रीराम कथा, रामचरितमानस और आदर्श जीवन मूल्यों पर आधारित डेमो परिचय।",
    fullBio: "यह एक काल्पनिक डेमो परिचय है। यहाँ कथावाचक की जीवनी, राम कथा से जुड़ाव, प्रवचन शैली, आध्यात्मिक विचार और सामाजिक सेवा का विवरण लिखें।",
    specialties: [
      "श्रीराम कथा",
      "रामचरितमानस",
      "आदर्श जीवन मूल्य"
    ],
    youtubeUrl: "",
    website: "",
    socialLinks: {
      youtube: "",
      facebook: "",
      instagram: "",
      whatsapp: "",
      website: ""
    }
  },
  {
    id: "demo-kathavachak-003",
    slug: "demo-shiv-katha-vachak",
    enabled: true,
    showOnHomepage: true,
    featured: false,
    displayOrder: 2,
    name: "स्वामी श्री शिवानंद जी ",
    title: "शिव महापुराण एवं आध्यात्मिक प्रवक्ता",
    image: "/images/kathavachaks/demo-shiv-katha-vachak.jpg",
    description: "शिव महापुराण, ध्यान, साधना और आध्यात्मिक जीवन पर आधारित डेमो परिचय।",
    fullBio: "यह एक काल्पनिक डेमो परिचय है। यहाँ कथावाचक की साधना, आध्यात्मिक अनुभव, शिव कथा, धार्मिक अध्ययन और सेवा गतिविधियों का विस्तृत विवरण लिखें।",
    specialties: [
      "शिव महापुराण",
      "ध्यान एवं साधना",
      "आध्यात्मिक प्रवचन"
    ],
    youtubeUrl: "",
    website: "",
    socialLinks: {
      youtube: "",
      facebook: "",
      instagram: "",
      whatsapp: "",
      website: ""
    }
  }
],


    // HOMEPAGE EVENT SCHEDULE
    schedule: [],


    // BLOG ARTICLES
    blogPosts: [],


    // STORE PRODUCTS
    products: []
  },


  // ======================================================
  // SECTION 10: SEO SETTINGS
  // ======================================================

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


  // ======================================================
  // SECTION 11: THIRD-PARTY INTEGRATIONS
  // ======================================================

  integrations: {
    googleAnalyticsId: "",
    oneSignalAppId: ""
  },


  // ======================================================
  // SECTION 12: FOOTER CREDITS
  // ======================================================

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


  // ======================================================
  // SECTION 13: CONTACT DETAILS
  // ======================================================

  contact: {
    email: "",
    phone: "",
    whatsapp: "",
    address: "",
    mapUrl: ""
  },


  // ======================================================
  // SECTION 14: MOBILE APP SETTINGS
  // ======================================================

  app: {
    enabled: true,
    downloadUrl: "",
    version: ""
  },


  // ======================================================
  // SECTION 15: BLOG INTEGRATION
  // ======================================================

  blog: {
    bloggerFeedUrl:
      "https://tathyalok.blogspot.com/feeds/posts/default?alt=json&max-results=100",

    bloggerWebsiteUrl:
      "https://tathyalok.blogspot.com/",

    syncIntervalMinutes: 5
  },


  // ======================================================
  // SECTION 16: STORE SETTINGS
  // ======================================================

  store: {
    currency: "INR",
    orderMethod: "whatsapp",
    whatsappNumber: ""
  },


  // ======================================================
  // SECTION 17: ADVERTISEMENT PACKAGES
  // ======================================================

  advertisement: {
    packages: [
      {
        id: "silver",
        name: "Silver",
        price: 0
      },

      {
        id: "gold",
        name: "Gold",
        price: 0
      },

      {
        id: "platinum",
        name: "Platinum",
        price: 0
      }
    ]
  },


  // ======================================================
  // SECTION 18: CUSTOM PAGES
  // ======================================================

  customPages: []

};

export default siteConfig;
