
import Link from "next/link";
import siteConfig from "@/data/siteConfig";
import {
  Home,
  BookOpen,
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
  advertise: { label: "विज्ञापन", href: "/advertise", icon: Megaphone, module: "showAdvertisements" },
  contact: { label: "संपर्क", href: "/contact", icon: Phone }
};

export default function MobileBottomNav() {
  const { modules, navOrder } = siteConfig;

  const visibleItems = navOrder
    .map((key) => navigationItems[key])
    .filter((item) => {
      if (!item) return false;
      return !item.module || modules[item.module];
    });

  return (
    <nav
      aria-label="मोबाइल नेविगेशन"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--border)] bg-[var(--background)] shadow-[0_-4px_15px_rgba(0,0,0,0.08)] lg:hidden"
    >
      <div className="flex min-h-[68px] items-center overflow-x-auto">
        {visibleItems.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-w-[76px] flex-1 flex-col items-center justify-center gap-1 px-2 py-2 text-stone-600 transition-colors hover:text-[var(--primary)]"
            >
              <Icon size={21} strokeWidth={1.8} />
              <span className="whitespace-nowrap text-[10px] font-semibold">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
