
const sadhanaConfig = {
  enabled: true,

  title: "सनातन पंचांग",
  subtitle: "सनातन परंपरा का ज्ञान",

  homepage: {
    enabled: true,
    showStrip: true,
    title: "साधना",
    subtitle: "सनातन ज्ञान और आध्यात्मिक सुविधाएँ",
    href: "/sanatan-panchang"
  },

  page: {
    enabled: true,
    title: "सनातन पंचांग",
    description:
      "भारतीय सनातन परंपरा में समय, तिथि, पर्व और शुभ अवसरों से जुड़ी आवश्यक जानकारियाँ और उपयोगी सुविधाएँ।"
  },

  cards: [
    {
      id: "dainik-panchang",
      number: "01",
      title: "दैनिक पंचांग",
      subtitle: "DAILY PANCHANG",
      description:
        "प्रतिदिन की तिथि, वार, नक्षत्र, योग, करण, सूर्योदय और सूर्यास्त सहित विस्तृत पंचांग जानकारी प्राप्त करें।",
      image: "/images/sanatan-panchang/dainik-panchang.webp",
      href: "/sadhana/panchang",
      enabled: true,
      available: true,
      displayOrder: 1
    },
    {
      id: "hindu-calendar",
      number: "02",
      title: "हिंदू कैलेंडर",
      subtitle: "HINDU CALENDAR",
      description:
        "हिंदू मास, पक्ष, तिथि और महत्वपूर्ण धार्मिक तिथियों की जानकारी एक ही स्थान पर देखें।",
      image: "/images/sanatan-panchang/hindu-calendar.webp",
      href: "/sadhana/hindu-calendar",
      enabled: true,
      available: true,
      displayOrder: 2
    },
      {
      id: "vrat-tyohar",
      number: "03",
      title: "व्रत एवं त्योहार",
      subtitle: "VRAT & FESTIVALS",
      description:
        "वर्षभर के प्रमुख व्रत, पर्व, त्योहार और धार्मिक उत्सवों की जानकारी प्राप्त करें।",
      image: "/images/sanatan-panchang/vrat-tyohar.webp",
      href: "/sadhana/vrat-tyohar",
      enabled: true,
      available: true,
      displayOrder: 3
    },
    {
  id: "shubh-muhurat",
  number: "04",
  title: "शुभ मुहूर्त",
  subtitle: "AUSPICIOUS TIMINGS",
  description:
    "विवाह, गृह प्रवेश, नामकरण और अन्य शुभ कार्यों के लिए स्थानीय पंचांग एवं ज्योतिषीय गणनाओं के आधार पर शुभ मुहूर्त की जानकारी प्राप्त करें।",
  image: "/images/sanatan-panchang/shubh-muhurat.webp",
  href: "/sadhana/shubh-muhurat",
  enabled: true,
  available: true,
  displayOrder: 4
},
    {
      id: "janam-kundali",
      number: "05",
      title: "जन्म कुंडली",
      subtitle: "BIRTH KUNDALI",
      description:
        "जन्म की तारीख, समय और स्थान के आधार पर जन्म कुंडली तैयार करने की सुविधा।",
      image: "/images/sanatan-panchang/janam-kundali.webp",
      href: "",
      enabled: true,
      available: false,
      displayOrder: 5
    },
    {
      id: "kundali-milan",
      number: "06",
      title: "कुंडली मिलान",
      subtitle: "KUNDALI MATCHING",
      description:
        "विवाह के लिए वर-वधू की जन्म कुंडली और गुण मिलान की सुविधा।",
      image: "/images/sanatan-panchang/kundali-milan.webp",
      href: "",
      enabled: true,
      available: false,
      displayOrder: 6
    }
  ],

  closingSection: {
    enabled: true,
    title: "सनातन संस्कृति से जुड़ें",
    description:
      "भारतीय संस्कृति, धार्मिक परंपराओं और आध्यात्मिक ज्ञान को सरलता से जानने और समझने की एक सार्थक पहल।",
    brandText: "ASTHAPRAVAH"
  }
};

export default sadhanaConfig;
