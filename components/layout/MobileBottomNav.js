
import Link from "next/link";
import { useRouter } from "next/router";
import siteConfig from "@/data/siteConfig";

import {
  Home,
  BookOpen,
  BookOpenText,
  Clapperboard,
  Mic2,
  CalendarDays,
  Newspaper,
  ShoppingBag,
  Megaphone,
  Phone,
  BellRing
} from "lucide-react";

const navigationItems = {
  home: { label: "होम", href: "/", icon: Home },
  kathas: { label: "कथाएँ", href: "/kathas", icon: BookOpen, module: "showKathaVideos" },
  shorts: { label: "शॉर्ट्स", href: "/shorts", icon: Clapperboard, module: "showShorts" },
  kathavachaks: { label: "वाचक", href: "/kathavachaks", icon: Mic2, module: "showKathavachaks" },
  liveUpdates: { label: "अपडेट्स", href: "/live-updates", icon: BellRing, module: "showLiveUpdates" },
  schedule: { label: "कार्यक्रम", href: "/schedule", icon: CalendarDays, module: "showSchedule" },
  blog: { label: "लेख", href: "/blog", icon: Newspaper, module: "showBlog" },
  store: { label: "स्टोर", href: "/store", icon: ShoppingBag, module: "showStore" },
  library: { label: "ग्रंथशाला", href: "/library", icon: BookOpenText, module: "showLibrary" },
  advertise: { label: "विज्ञापन", href: "/advertise", icon: Megaphone, module: "showAdvertisements" },
  contact: { label: "संपर्क", href: "/contact", icon: Phone }
};

export default function MobileBottomNav() {
  const router = useRouter();
  const { modules = {}, navOrder } = siteConfig;

  const visibleItems = (navOrder || Object.keys(navigationItems))
    .map((key) => navigationItems[key])
    .filter((item) => {
      if (!item) return false;
      return !item.module || modules[item.module] === true;
    });

  return (
    <nav
      aria-label="मोबाइल नेविगेशन"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#b58b43]/70 bg-[#fffdf8] shadow-[0_-5px_18px_rgba(74,35,25,0.12)] lg:hidden"
    >
      {/* GOLD ACCENT */}
      <div className="h-px bg-gradient-to-r from-transparent via-[#b58b43] to-transparent" />

      <div className="flex min-h-[68px] items-center overflow-x-auto overscroll-x-contain">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? router.pathname === "/"
              : router.pathname === item.href ||
                router.pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-w-[76px] flex-1 flex-col items-center justify-center gap-1 px-2 py-2 transition-all duration-200 ${
                isActive
                  ? "bg-[#f4ead7] text-[#782c2b]"
                  : "text-[#80624c] hover:bg-[#f9f1e4] hover:text-[#782c2b]"
              }`}
            >
              <Icon
                size={21}
                strokeWidth={isActive ? 2.2 : 1.8}
                className={isActive ? "text-[#8b302c]" : ""}
              />

              <span
                className={`whitespace-nowrap text-[10px] ${
                  isActive ? "font-bold text-[#782c2b]" : "font-semibold"
                }`}
              >
                {item.label}
              </span>

              {isActive && (
                <span className="absolute bottom-0 left-1/2 h-[2px] w-7 -translate-x-1/2 rounded-full bg-[#b58b43]" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
