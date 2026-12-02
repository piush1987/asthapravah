
import dynamic from "next/dynamic";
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
  kathas: {
    label: "कथाएँ",
    href: "/kathas",
    module: "showKathaVideos"
  },
  shorts: {
    label: "शॉर्ट्स",
    href: "/shorts",
    module: "showShorts"
  },
  kathavachaks: {
    label: "कथावाचक",
    href: "/kathavachaks",
    module: "showKathavachaks"
  },
  schedule: {
    label: "कथा कार्यक्रम",
    href: "/schedule",
    module: "showSchedule"
  },
  blog: {
    label: "लेख",
    href: "/blog",
    module: "showBlog"
  },
  store: {
    label: "धार्मिक स्टोर",
    href: "/store",
    module: "showStore"
  },
  advertise: {
    label: "विज्ञापन",
    href: "/advertise",
    module: "showAdvertisements"
  },
  contact: {
    label: "संपर्क",
    href: "/contact"
  }
};

export default function SiteHeader() {
  const { modules, navOrder, socialLinks } = siteConfig;

  const visibleNavigation = navOrder
    .map(key => navigationItems[key])
    .filter(item => {
      if (!item) return false;
      if (!item.module) return true;
      return modules[item.module];
    });

  const activeSocialLinks = socialItems.filter(item =>
    socialLinks?.[item.key]?.trim()
  );

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--background)]/95 shadow-sm backdrop-blur-md">

      <div className="container">

        {/* ROW 1: ENGLISH BRAND - CENTER LOGO - HINDI BRAND */}
        <div className="grid min-h-[90px] grid-cols-[1fr_auto_1fr] items-center gap-2 py-3 sm:gap-4">

          {/* LEFT: ENGLISH BRAND */}
          <Link
            href="/"
            className="min-w-0 text-left"
          >
            <div className="font-heading text-base font-bold text-[var(--primary)] sm:text-2xl">
              AasthaPravah
            </div>
            <div className="text-[9px] text-[var(--muted)] sm:text-xs">
              Bhakti • Sanatan • Sanskriti
            </div>
          </Link>

          {/* CENTER: LOGO */}
          <Link
            href="/"
            aria-label="AasthaPravah Home"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[var(--secondary)] bg-orange-50 text-3xl text-[var(--primary)] shadow-sm transition-transform duration-300 hover:scale-105 sm:h-16 sm:w-16 sm:text-4xl"
          >
            ॐ
          </Link>

          {/* RIGHT: HINDI BRAND */}
          <Link
            href="/"
            className="min-w-0 text-right"
          >
            <div className="font-heading text-[18px] font-bold text-[var(--primary)] sm:text-[27px]">
              आस्था प्रवाह
            </div>
            <div className="text-[9px] text-[var(--muted)] sm:text-xs">
              भक्ति • सनातन • संस्कृति
            </div>
          </Link>
        </div>

        {/* MOBILE LANGUAGE AND ADMIN */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] py-2 lg:hidden">
          <GoogleTranslate />

          <Link
            href="/admin"
            className="rounded-full bg-orange-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-orange-700"
          >
            Admin
          </Link>
        </div>

        {/* ROW 2: DESKTOP NAVIGATION */}
        <div className="hidden min-h-12 items-center justify-center border-t border-[var(--border)] lg:flex">
          <nav
            aria-label="मुख्य नेविगेशन"
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 py-3"
          >
            {visibleNavigation.map(item => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap font-heading text-[15px] font-semibold tracking-wide text-stone-800 transition-colors duration-200 hover:text-orange-700 xl:text-base"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* ROW 3: SOCIAL LINKS, LANGUAGE AND ADMIN */}
        <div className="hidden min-h-12 items-center justify-end gap-4 border-t border-[var(--border)] py-2 lg:flex">

          {/* SOCIAL MEDIA */}
          {activeSocialLinks.length > 0 && (
            <div className="flex items-center gap-2">
              {activeSocialLinks.map(item => {
                const Icon = item.Icon;

                return (
                  <a
                    key={item.key}
                    href={socialLinks[item.key]}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={item.label}
                    title={item.label}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 text-stone-600 transition-all hover:-translate-y-0.5 hover:border-orange-400 hover:bg-orange-50 hover:text-orange-700"
                  >
                    <Icon size={16} />
                  </a>
                );
              })}
            </div>
          )}

          {/* LANGUAGE SELECTOR */}
          <div className="shrink-0">
            <GoogleTranslate />
          </div>

          {/* ADMIN LOGIN BUTTON */}
          <Link
            href="/admin"
            className="inline-flex shrink-0 items-center justify-center rounded-full border border-orange-600 bg-orange-600 px-5 py-2 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-700 hover:bg-orange-700 hover:shadow-md"
          >
            Admin Login
          </Link>
        </div>

      </div>
    </header>
  );
}
