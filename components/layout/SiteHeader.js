
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import siteConfig from "@/data/siteConfig";

import {
  SiYoutube,
  SiFacebook,
  SiInstagram,
  SiWhatsapp,
  SiTelegram,
  SiX
} from "@icons-pack/react-simple-icons";

const GoogleTranslate = dynamic(
  () => import("@/components/layout/GoogleTranslate"),
  { ssr: false }
);

const socialItems = [
  { key: "youtube", label: "YouTube", Icon: SiYoutube },
  { key: "facebook", label: "Facebook", Icon: SiFacebook },
  { key: "instagram", label: "Instagram", Icon: SiInstagram },
  { key: "whatsappChannel", label: "WhatsApp", Icon: SiWhatsapp },
  { key: "telegram", label: "Telegram", Icon: SiTelegram },
  { key: "twitter", label: "X (Twitter)", Icon: SiX }
];

const navigationItems = {
  home: { label: "मुख्य पृष्ठ", href: "/" },
  kathas: { label: "कथाएँ", href: "/kathas", module: "showKathaVideos" },
  shorts: { label: "शॉर्ट्स", href: "/shorts", module: "showShorts" },
  kathavachaks: { label: "कथावाचक", href: "/kathavachaks", module: "showKathavachaks" },
  schedule: { label: "कथा कार्यक्रम", href: "/schedule", module: "showSchedule" },
  liveUpdates: { label: "लाइव अपडेट्स", href: "/live-updates", module: "showLiveUpdates" },
  blog: { label: "तथ्यलोक", href: "/blog", module: "showBlog" },
  sanatanPanchang: { label: "सनातन पंचांग", href: "/sanatan-panchang", module: "showSanatanPanchang" },
  store: { label: "धार्मिक स्टोर", href: "/store", module: "showStore" },
  library: { label: "ग्रंथशाला", href: "/library", module: "showLibrary" },
  advertise: { label: "विज्ञापन", href: "/advertise", module: "showAdvertisements" },
  contact: { label: "संपर्क", href: "/contact" }
};

export default function SiteHeader() {
  const modules = siteConfig.modules || {};
  const navOrder = siteConfig.navOrder || Object.keys(navigationItems);
  const socialLinks = siteConfig.socialLinks || {};

  const visibleNavigation = navOrder
    .map((key) => navigationItems[key])
    .filter((item) => {
      if (!item) return false;
      if (!item.module) return true;
      return modules[item.module] === true;
    });

  const activeSocialLinks = socialItems.filter(
    (item) =>
      typeof socialLinks[item.key] === "string" &&
      socialLinks[item.key].trim() !== ""
  );

  return (
    <header className="sticky top-0 z-50 border-b border-[#c9a45c]/60 bg-[#fffdf8]/95 shadow-[0_5px_24px_rgba(74,35,25,0.09)] backdrop-blur-xl">

      {/* TOP DECORATIVE GOLD LINE */}
      <div className="h-[3px] bg-gradient-to-r from-[#6f2028] via-[#c49a4b] to-[#6f2028]" />

      <div className="container">

        {/* ROW 1: BRAND AND LOGO */}
        <div className="grid min-h-[94px] grid-cols-[1fr_auto_1fr] items-center gap-2 py-3 sm:min-h-[112px] sm:gap-5 sm:py-4">

          {/* ENGLISH BRAND */}
          <Link href="/" className="group min-w-0 text-left">
            <div className="font-heading text-base font-bold tracking-wide text-[#782c2b] transition-colors duration-300 group-hover:text-[#a45b2d] sm:text-2xl lg:text-[27px]">
              AasthaPravah
            </div>

            <div className="mt-1 text-[8px] font-medium tracking-[0.12em] text-[#92764c] sm:text-[11px] sm:tracking-[0.18em]">
              BHAKTI • SANATAN • SANSKRITI
            </div>
          </Link>

          {/* CENTER LOGO */}
          <Link
            href="/"
            aria-label="AsthaPravah Home"
            title="मुख्य पृष्ठ"
            className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border border-[#b58b43] bg-[#fffaf0] p-[4px] shadow-[0_3px_12px_rgba(120,44,43,0.16)] transition-all duration-300 hover:scale-105 hover:shadow-[0_5px_18px_rgba(120,44,43,0.25)] sm:h-[90px] sm:w-[90px] sm:p-[5px] lg:h-[98px] lg:w-[98px]"
          >
            <span className="relative h-full w-full overflow-hidden rounded-full border border-[#e1c995]">
              <Image
                src={siteConfig.site.logo}
                alt="AsthaPravah Logo"
                fill
                priority
                sizes="(max-width: 640px) 72px, 98px"
                className="object-cover"
              />
            </span>
          </Link>

          {/* HINDI BRAND */}
          <Link href="/" className="group min-w-0 text-right">
            <div className="font-heading text-[17px] font-bold text-[#782c2b] transition-colors duration-300 group-hover:text-[#a45b2d] sm:text-[25px] lg:text-[29px]">
              आस्था प्रवाह
            </div>

            <div className="mt-1 text-[8px] font-medium tracking-wide text-[#92764c] sm:text-[11px] sm:tracking-wider">
              भक्ति • सनातन • संस्कृति
            </div>
          </Link>

        </div>

        {/* ROW 2: DESKTOP NAVIGATION */}
        <div className="hidden border-t border-[#d9c69e]/70 lg:block">
          <nav
            aria-label="मुख्य नेविगेशन"
            className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1 py-2"
          >
            {visibleNavigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group relative whitespace-nowrap rounded-md px-3 py-2 font-heading text-[14px] font-semibold tracking-wide text-[#542d2a] transition-all duration-300 hover:bg-[#f5ead5] hover:text-[#8b302c] xl:px-3.5 xl:text-[15px]"
              >
                {item.label}

                <span className="absolute bottom-[3px] left-1/2 h-[2px] w-0 -translate-x-1/2 rounded-full bg-[#b58b43] transition-all duration-300 group-hover:w-1/2" />
              </Link>
            ))}
          </nav>
        </div>

        {/* ROW 3: SOCIAL, LANGUAGE AND ADMIN */}
        <div className="flex min-h-[48px] items-center justify-between gap-2 border-t border-[#d9c69e]/70 py-2 sm:gap-4">

          {/* HERITAGE TAGLINE */}
          <div className="hidden items-center gap-2 text-[11px] font-medium tracking-wide text-[#92764c] md:flex">
            <span className="text-[#b58b43]">✦</span>
            <span>आस्था • अध्यात्म • आनंद</span>
          </div>

          <div className="ml-auto flex items-center justify-end gap-2 sm:gap-3">

            {/* SOCIAL MEDIA */}
            {activeSocialLinks.length > 0 && (
              <div className="hidden items-center gap-1.5 lg:flex">
                {activeSocialLinks.map((item) => {
                  const Icon = item.Icon;

                  return (
                    <a
                      key={item.key}
                      href={socialLinks[item.key]}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={item.label}
                      title={item.label}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#dfcfad] bg-[#fffaf0] text-[#78403a] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#ad8240] hover:bg-[#782c2b] hover:text-white hover:shadow-md"
                    >
                      <Icon size={15} />
                    </a>
                  );
                })}
              </div>
            )}

            {/* LANGUAGE SELECTOR */}
            <div className="shrink-0">
              <GoogleTranslate />
            </div>
              {/* ADMIN LOGIN */}
              <Link
                href="/admin"
                style={{
                  backgroundColor: "#782c2b",
                  color: "#ffffff",
                  borderColor: "#c49a4b"
                }}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border-2 px-3 py-2 text-xs font-extrabold tracking-wide shadow-[0_4px_12px_rgba(120,44,43,0.35)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(120,44,43,0.4)] sm:px-5 sm:text-sm"
              >
                <span className="lg:hidden" style={{ color: "#ffffff" }}>
                  Admin
                </span>
                <span className="hidden lg:inline" style={{ color: "#ffffff" }}>
                  Admin Login
                </span>
              </Link>

              </div>
              </div>
              </div>

              {/* BOTTOM GOLD ACCENT */}
              <div className="h-px bg-gradient-to-r from-transparent via-[#c49a4b] to-transparent" />

    </header>
  );
}
