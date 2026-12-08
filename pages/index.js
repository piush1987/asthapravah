
import LivePlayer from "@/components/media/LivePlayer";
import YouTubeVideoCard from "@/components/media/YouTubeVideoCard";
import { useEffect, useState } from "react";
import Link from "next/link";
import Head from "next/head";
import { motion } from "framer-motion";
import { SiYoutube } from "@icons-pack/react-simple-icons";
import PopularBooksSection from "@/components/library/PopularBooksSection";
import Image from "next/image";


import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Clock3,
  Heart,
  MapPin,
  MessageCircle,
  Play,
  ShoppingBag,
  Sparkles,
  Newspaper,
  RefreshCw,
} from "lucide-react";

import siteConfig from "@/data/siteConfig";

const youtubeConfig = siteConfig.youtube || {};

// ======================================================
// SECTION 1: COMMON ANIMATION
// ======================================================

const fadeUp = {
  hidden: { opacity: 0, y: 25 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55 },
  },
};

// ======================================================
// SECTION 2: YOUTUBE VIDEO ID EXTRACTOR
// LivePlayer.js में इसका उपयोग होता है
// ======================================================

// ======================================================
// SECTION 3: SECTION HEADING
// ======================================================

function SectionHeading({
  eyebrow,
  title,
  description,
  light = false,
}) {
  return (
    <div className="mx-auto mb-12 max-w-3xl text-center">
      <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold tracking-widest text-orange-800">
        <Sparkles size={14} />
        {eyebrow}
      </span>

      <h2
        className={`font-[var(--font-heading)] text-3xl leading-tight sm:text-4xl lg:text-5xl ${
          light ? "text-white" : "text-stone-900"
        }`}
      >
        {title}
      </h2>

      <p
        className={`mx-auto mt-4 max-w-2xl text-sm leading-7 sm:text-base ${
          light ? "text-white/70" : "text-stone-600"
        }`}
      >
        {description}
      </p>

      <div className="mx-auto mt-6 flex w-28 items-center gap-2">
        <span className="h-px flex-1 bg-amber-300" />
        <span className="h-2 w-2 rotate-45 bg-orange-600" />
        <span className="h-px flex-1 bg-amber-300" />
      </div>
    </div>
  );
}

// ======================================================
// SECTION 4: EMPTY CONTENT PLACEHOLDER
// ======================================================

function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="rounded-3xl border border-dashed border-amber-300 bg-white px-6 py-12 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
        <Icon size={27} />
      </div>

      <h3 className="text-lg font-bold text-stone-900">{title}</h3>

      <p className="mx-auto mt-2 max-w-lg text-sm leading-7 text-stone-600">
        {description}
      </p>
    </div>
  );
}

// ======================================================
// SECTION 5: COMMON SECTION BUTTON
// सभी Homepage Sections में एक जैसा Button
// ======================================================

function SectionPageButton({ href, children }) {
  return (
    <div className="mt-10 text-center">
      <Link
        href={href}
        className="inline-flex items-center justify-center gap-3 rounded-full border border-orange-300 bg-white px-7 py-3.5 text-sm font-bold !text-orange-800 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-orange-500 hover:bg-orange-50 hover:!text-orange-900 hover:shadow-md"
      >
        <span className="!text-orange-800">{children}</span>
        <ArrowUpRight size={17} className="!text-orange-800" />
      </Link>
    </div>
  );
}

// ======================================================
// SECTION 6: YOUTUBE VIDEO CARD
// Thumbnail पर क्लिक करने से वीडियो वेबसाइट के अंदर चलेगा
// ======================================================

function VideoCard({ item, short = false }) {
  return (
    <motion.div variants={fadeUp} className="h-full">
      <YouTubeVideoCard item={item} short={short} />
    </motion.div>
  );
}

// ======================================================
// SECTION 7: BLOG CARD
// ======================================================

function BlogCard({ post }) {
  const category =
    post.labels?.[0] || post.category || "धर्म एवं अध्यात्म";

  return (
    <Link
      href={`/blog/post/${encodeURIComponent(post.id)}`}
      className="group overflow-hidden rounded-3xl border border-amber-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-gradient-to-br from-orange-950 to-amber-500">
  {post.thumbnail || post.image ? (
    <Image
      src={post.thumbnail || post.image}
      alt={post.title || "धार्मिक लेख"}
      fill
      sizes="(max-width: 767px) 100vw, 33vw"
      unoptimized
      className="object-cover transition duration-500 group-hover:scale-105"
    />
  ) : (
    <BookOpen size={45} className="text-amber-100" />
  )}
  </div>  
      <div className="p-6">
        <p className="text-xs font-bold text-orange-700">{category}</p>

        <h3 className="mt-3 line-clamp-2 text-xl font-bold text-stone-900 group-hover:text-orange-700">
          {post.title}
        </h3>

        <p className="mt-3 line-clamp-3 text-sm leading-7 text-stone-600">
          {post.excerpt || "इस लेख को पढ़ने के लिए आगे बढ़ें।"}
        </p>

        {post.author?.name && (
          <p className="mt-3 text-xs text-stone-500">
            लेखक: {post.author.name}
          </p>
        )}

        <span className="mt-5 inline-flex items-center gap-2 font-bold text-orange-700">
          पूरा पढ़ें <ArrowUpRight size={16} />
        </span>
      </div>
    </Link>
  );
}


// ======================================================
// SECTION 8: MAIN HOMEPAGE
// ======================================================

export default function Home({ indiaToday, panchangData, englishDate, }) {
  const home = siteConfig.homepage || {};
  const hero = home.hero || {};
  const modules = siteConfig.modules || {};
  const social = siteConfig.socialLinks || {};
  const contact = siteConfig.contact || {};
  const app = siteConfig.app || {};
  const liveStream = siteConfig.liveStream || {};

  const [videos, setVideos] = useState([]);
  const [shorts, setShorts] = useState([]);

  const [kathasLoading, setKathasLoading] = useState(true);
  const [shortsLoading, setShortsLoading] = useState(true);

  const [kathasError, setKathasError] = useState(false);
  const [shortsError, setShortsError] = useState(false);

  const speakers = (home.speakers || [])
    .filter(
      (person) =>
        person.enabled === true &&
        person.showOnHomepage === true &&
        Boolean(person.slug || person.id)
    )
    .sort((a, b) => {
      const orderA = Number(a.displayOrder);
      const orderB = Number(b.displayOrder);

      return (
        (Number.isFinite(orderA) ? orderA : 999999) -
        (Number.isFinite(orderB) ? orderB : 999999)
      );
    });

  const scheduleConfig = siteConfig.schedule || {};

  const schedule = (scheduleConfig.items || [])
    .filter(
      (event) =>
        event.enabled === true &&
        event.status === "published" &&
        event.showOnHomepage === true &&
        Boolean(event.slug) &&
        (!event.endDate || event.endDate >= indiaToday)
    )
    .sort(
      (a, b) =>
        (Number(a.homepageDisplayOrder) || 999999) -
        (Number(b.homepageDisplayOrder) || 999999)
    )
    .slice(0, Number(scheduleConfig.homepage?.limit) || 3);

  const products = home.products || [];

  const [blogPosts, setBlogPosts] = useState([]);
  const [blogLoading, setBlogLoading] = useState(true);
  const [blogError, setBlogError] = useState(false);

  const youtubeUrl = social.youtube || "https://www.youtube.com/";

  const whatsappNumber = (
    contact.whatsapp ||
    siteConfig.store?.whatsappNumber ||
    ""
  ).replace(/[^\d]/g, "");

  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber}`
    : "/contact";

  // ====================================================
  // SECTION 8.1: FETCH LATEST BLOGGER POSTS
  // ====================================================

  useEffect(() => {
    if (!modules.showBlog) {
    return undefined;
}

    let active = true;

    async function loadBlogPosts() {
      try {
        setBlogLoading(true);
        setBlogError(false);

        const response = await fetch("/api/blogger");

        if (!response.ok) {
          throw new Error("Blogger API request failed");
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error("Blogger API returned an error");
        }

        if (active) {
          setBlogPosts((data.posts || []).slice(0, 3));
        }
      } catch (error) {
        console.error("Homepage Blogger Error:", error);

        if (active) {
          setBlogError(true);
          setBlogPosts([]);
        }
      } finally {
        if (active) {
          setBlogLoading(false);
        }
      }
    }

    loadBlogPosts();

    return () => {
      active = false;
    };
  }, [modules.showBlog]);

  // ====================================================
  // SECTION 8.2: HOMEPAGE YOUTUBE VIDEOS
  // Playlist configured => only that playlist
  // No playlist => latest channel uploads
  // ====================================================

  useEffect(() => {
    let active = true;

    async function loadHomepageVideos(type, setItems, setLoading, setError) {
      const source = youtubeConfig[type];

      if (!youtubeConfig.enabled || !source?.enabled) {
        setItems([]);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(false);

        const response = await fetch(
          `/api/youtube?type=${type}&homepage=1`
        );

        if (!response.ok) {
          throw new Error(`YouTube ${type} request failed`);
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error(data.message || "YouTube API error");
        }

        if (active) {
          const limit = type === "kathas" ? 3 : 4;
          setItems((data.videos || []).slice(0, limit));
        }
      } catch (error) {
        console.error(`Homepage YouTube ${type} Error:`, error);

        if (active) {
          setItems([]);
          setError(true);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (modules.showKathaVideos) {
      loadHomepageVideos(
        "kathas",
        setVideos,
        setKathasLoading,
        setKathasError
      );
    }

    if (modules.showShorts) {
      loadHomepageVideos(
        "shorts",
        setShorts,
        setShortsLoading,
        setShortsError
      );
    }

    return () => {
      active = false;
    };
  }, [
    modules.showKathaVideos,
    modules.showShorts,
    
  ]);

  // ====================================================
  // SECTION 8.3: PAGE SEO
  // ====================================================

  const siteName = siteConfig.site?.name || "AasthaPravah";
  const pageTitle = `${siteName} | भक्ति, कथा एवं सत्संग`;

  // ====================================================
  // SECTION 9: HOMEPAGE LAYOUT
  // ====================================================

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta
          name="description"
          content={
            hero.description ||
            "श्रीमद्भागवत कथा, श्रीराम कथा, सुंदरकांड, भजन और आध्यात्मिक विचारों से जुड़िए।"
          }
        />
        <meta property="og:title" content={pageTitle} />
        <meta
          property="og:description"
          content={hero.description || "आस्था, भक्ति और सनातन संस्कृति"}
        />
      </Head>

     <main className="ap-homepage overflow-hidden bg-[#FFFDF9] text-stone-800">

       {/* ==================================================
            SECTION 10: GRAND TEMPLE HERO
        ================================================== */}

        <section
          className="relative flex min-h-[650px] items-center overflow-hidden bg-stone-950 bg-cover bg-center lg:min-h-[740px]"
          style={{
            backgroundImage: `
              linear-gradient(90deg, rgba(25,12,5,.90), rgba(40,18,5,.58), rgba(25,12,5,.20)),
              linear-gradient(0deg, rgba(20,10,4,.45), transparent),
              url("${hero.backgroundImage || "/images/temple-hero.jpg"}")
            `,
          }}
        >
          <div className="absolute -right-20 top-20 h-80 w-80 rounded-full border border-amber-200/20" />
          <div className="absolute -right-10 top-32 h-60 w-60 rounded-full border border-amber-200/20" />

          <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1.2fr_.8fr] lg:px-10">
            <motion.div
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              className="max-w-3xl text-white"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/40 bg-black/20 px-4 py-2 text-xs font-bold tracking-widest text-amber-200">
                <Sparkles size={15} />
                {hero.eyebrow || "भक्ति • श्रद्धा • सनातन संस्कृति"}
              </span>

              <h1 className="mt-7 font-[var(--font-heading)] text-4xl leading-tight text-white sm:text-5xl lg:text-7xl">
                {hero.title || "भक्ति की राह, आस्था के साथ"}

                <span className="mt-3 block text-amber-300">
                  {hero.highlight || "हर हृदय में प्रभु का वास"}
                </span>
              </h1>

              <p className="mt-7 max-w-2xl text-base leading-8 text-white/85 sm:text-lg">
                {hero.description ||
                  "श्रीमद्भागवत कथा, श्रीराम कथा, सुंदरकांड, भजन और आध्यात्मिक विचारों के माध्यम से जुड़िए भक्ति और सनातन संस्कृति की इस दिव्य यात्रा से।"}
              </p>

              <div className="mt-9 flex flex-col gap-4 sm:flex-row">
                <Link
                  href={hero.primaryButton?.href || "/kathas"}
                  className="inline-flex items-center justify-center gap-3 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 px-7 py-4 font-extrabold text-orange-950 shadow-lg transition hover:-translate-y-1"
                >
                  {hero.primaryButton?.text || "कथा एवं प्रवचन देखें"}
                  <ArrowUpRight size={19} />
                </Link>

                <Link
                  href={hero.secondaryButton?.href || "/live"}
                  className="inline-flex items-center justify-center gap-3 rounded-full border border-white/50 bg-white/10 px-7 py-4 font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  <Play size={17} fill="currentColor" />
                  {hero.secondaryButton?.text || "लाइव दर्शन"}
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap gap-6 text-sm text-white/75">
                <span className="flex items-center gap-2">
                  <Heart size={16} className="text-amber-300" />
                  प्रेम और भक्ति का संदेश
                </span>

                <span className="flex items-center gap-2">
                  <Sparkles size={16} className="text-amber-300" />
                  सनातन संस्कृति
                </span>
              </div>
            </motion.div>

            <div className="hidden lg:block">
              <div className="mx-auto flex aspect-square max-w-[420px] items-center justify-center rounded-full border border-amber-200/40 bg-white/5 p-5 shadow-2xl backdrop-blur-sm">
                <div className="flex h-full w-full flex-col items-center justify-center rounded-full border border-amber-200/30 text-center">
                  <Sparkles size={45} className="text-amber-300" />

                  <p className="mt-5 font-[var(--font-heading)] text-5xl text-amber-200">
                    ॐ
                  </p>

                  <h2 className="mt-5 font-[var(--font-heading)] text-3xl !text-white opacity-100">
                    सर्वे भवन्तु सुखिनः
                  </h2>

                  <p className="mt-4 text-xs tracking-widest text-amber-200">
                    आस्था • अध्यात्म • आनंद
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================
            SECTION 11: LIVE KATHA
            Live Player + Announcements + Upcoming Programs
        ================================================== */}

        {modules.showLiveVideo && (
          <section
            id="live"
            className="scroll-mt-28 bg-[#FFF8ED] px-5 py-20"
          >
            <div className="mx-auto max-w-7xl">
              <SectionHeading
                eyebrow="सीधा जुड़ाव"
                title="लाइव कथा एवं सत्संग"
                description="लाइव प्रसारण के माध्यम से कथा, भजन और आध्यात्मिक कार्यक्रमों से जुड़ें।"
              />

              <div className="grid items-center gap-8 lg:grid-cols-[1.35fr_.65fr]">
                <div className="overflow-hidden rounded-3xl border-4 border-white bg-stone-950 shadow-xl">
                  <LivePlayer
                    liveStream={liveStream}
                    youtubeUrl={social.youtube}
                  />
                </div>

                <div className="rounded-3xl border border-amber-100 bg-white p-8 shadow-sm">
                  <span className="inline-flex items-center gap-2 rounded-full bg-red-50 px-4 py-2 text-xs font-bold text-red-700">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />
                    LIVE UPDATES
                  </span>

                  <h3 className="mt-6 font-[var(--font-heading)] text-3xl leading-relaxed text-stone-900">
                    भक्ति के इस पावन संगम से जुड़ें
                  </h3>

                  <p className="mt-4 text-sm leading-7 text-stone-600">
                    विशेष कथा, भजन, सत्संग और आध्यात्मिक कार्यक्रमों की
                    जानकारी के लिए हमारे YouTube चैनल से जुड़ें।
                  </p>

                  <a
                    href={youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-7 inline-flex items-center gap-2 rounded-full bg-orange-700 px-6 py-3 font-bold text-white transition hover:-translate-y-1 hover:bg-orange-800"
                  >
                    चैनल से जुड़ें
                    <ArrowRight size={17} />
                  </a>

                  {modules.showLiveUpdates && siteConfig.liveUpdates?.enabled && (
                    <Link
                      href="/live-updates"
                      className="mt-4 inline-flex items-center gap-2 rounded-full border border-orange-300 bg-orange-50 px-6 py-3 font-bold text-orange-800 transition hover:-translate-y-1 hover:bg-orange-100"
                    >
                      सभी अपडेट्स देखें
                      <ArrowRight size={17} />
                    </Link>
                  )}

                  {(liveStream.announcements || [])
                    .filter((item) => item.enabled !== false)
                    .slice(0, 2)
                    .map((item) => (
                      <div
                        key={item.id || item.title}
                        className="mt-6 overflow-hidden rounded-2xl border border-amber-100 bg-[#FFFDF9]"
                      >
                          {item.poster && (
                            <div className="relative max-h-48 overflow-hidden">
                              <Image
                                src={item.poster}
                                alt={item.title || "Live Announcement"}
                                width={1200}
                                height={600}
                                unoptimized
                                className="max-h-48 w-full object-cover"
                              />
                            </div>
                          )}

                        <div className="p-5">
                          <h4 className="font-bold text-stone-900">
                            {item.title}
                          </h4>

                          {item.description && (
                            <p className="mt-2 text-sm leading-6 text-stone-600">
                              {item.description}
                            </p>
                          )}

                          {item.link && (
                            <a
                              href={item.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-orange-700 hover:text-orange-900"
                            >
                              अधिक जानकारी
                              <ArrowRight size={15} />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* UPCOMING PROGRAMS */}
              {(() => {
                const upcomingPrograms = (liveStream.upcomingPrograms || [])
                  .filter((program) => {
                    const programDate = new Date(program.dateTime).getTime();

                    return (
                      program.enabled !== false &&
                      Number.isFinite(programDate) &&
                      programDate > Date.now()
                    );
                  })
                  .sort(
                    (a, b) =>
                      new Date(a.dateTime).getTime() -
                      new Date(b.dateTime).getTime()
                  )
                  .slice(0, 2);

                if (upcomingPrograms.length === 0) {
                  return null;
                }

                return (
                  <div className="mt-16">
                    <div className="mb-9 text-center">
                      <span className="text-xs font-bold tracking-widest text-orange-700">
                        UPCOMING PROGRAMS
                      </span>

                      <h3 className="mt-3 font-[var(--font-heading)] text-3xl text-stone-900 sm:text-4xl">
                        आगामी कथा एवं कार्यक्रम
                      </h3>

                      <p className="mt-3 text-sm text-stone-600">
                        आने वाले आध्यात्मिक आयोजनों की जानकारी।
                      </p>
                    </div>

                    <div className="grid gap-7 md:grid-cols-2">
                      {upcomingPrograms.map((program) => (
                        <article
                          key={program.id || program.title}
                          className="group overflow-hidden rounded-3xl border border-amber-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                        >
                          {program.poster ? (
                              <Image
                                src={program.poster}
                                alt={program.title || "Upcoming Program"}
                                width={1200}
                                height={675}
                                unoptimized
                                className="max-h-72 w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                              />
                            ) : (
                            <div className="flex aspect-[16/7] items-center justify-center bg-gradient-to-br from-orange-100 to-amber-50">
                              <CalendarDays
                                size={48}
                                className="text-orange-700"
                              />
                            </div>
                          )}

                          <div className="p-6">
                            <h4 className="font-[var(--font-heading)] text-2xl text-stone-900">
                              {program.title}
                            </h4>

                            {program.description && (
                              <p className="mt-3 text-sm leading-7 text-stone-600">
                                {program.description}
                              </p>
                            )}

                            <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-stone-600">
                              <span className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-4 py-2">
                                <CalendarDays
                                  size={16}
                                  className="text-orange-700"
                                />

                                {new Date(program.dateTime).toLocaleString(
                                  "hi-IN",
                                  {
                                    dateStyle: "long",
                                    timeStyle: "short",
                                  }
                                )}
                              </span>

                              {program.location && (
                                <span className="rounded-full bg-amber-50 px-4 py-2">
                                  {program.location}
                                </span>
                              )}
                            </div>

                            {program.link && (
                              <a
                                href={program.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-6 inline-flex items-center gap-2 rounded-full bg-orange-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-800"
                              >
                                कार्यक्रम देखें
                                <ArrowRight size={16} />
                              </a>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <SectionPageButton href="/live">
                लाइव प्रसारण का मुख्य पृष्ठ
              </SectionPageButton>
            </div>
          </section>
        )}

        {/* ==================================================
            SECTION 12: KATHA VIDEOS
        ================================================== */}

        {modules.showKathaVideos && (
          <section id="kathas" className="scroll-mt-28 px-5 py-20">
            <div className="mx-auto max-w-7xl">
              <SectionHeading
                eyebrow="श्रवण करें"
                title="कथा एवं प्रवचन"
                description="ज्ञान, भक्ति और जीवन मूल्यों से जुड़े प्रेरक प्रवचन एवं कथा प्रसंग।"
              />

              {kathasLoading ? (
                <div className="py-12 text-center text-orange-700">
                  <RefreshCw size={30} className="mx-auto animate-spin" />
                  <p className="mt-4 text-sm font-semibold">
                    नवीनतम कथाएँ लोड हो रही हैं...
                  </p>
                </div>
              ) : kathasError ? (
                <EmptyState
                  icon={BookOpen}
                  title="कथा वीडियो अभी लोड नहीं हो सके"
                  description="कृपया कुछ समय बाद पुनः प्रयास करें या सभी कथा वीडियो देखें।"
                />
              ) : videos.length > 0 ? (
                <motion.div
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  variants={{
                    visible: { transition: { staggerChildren: 0.1 } },
                  }}
                  className="grid gap-7 md:grid-cols-2 lg:grid-cols-3"
                >
                  {videos.slice(0, 3).map((item, index) => (
                    <VideoCard
                      key={item.id || index}
                      item={item}
                    />
                  ))}
                </motion.div>
              ) : (
                <EmptyState
                  icon={BookOpen}
                  title="कथा वीडियो उपलब्ध नहीं हैं"
                  description="चयनित Playlist या YouTube चैनल पर अभी कोई कथा वीडियो उपलब्ध नहीं मिला।"
                />
              )}

              <SectionPageButton href="/kathas">
                सभी कथा एवं प्रवचन देखें
              </SectionPageButton>
            </div>
          </section>
        )}

        {/* ==================================================
            SECTION 13: DEVOTIONAL SHORTS
        ================================================== */}

        {modules.showShorts && (
          <section id="shorts" className="scroll-mt-28 bg-[#FFF8ED] px-5 py-20">
            <div className="mx-auto max-w-7xl">
              <SectionHeading
                eyebrow="छोटी प्रेरणा, गहरा संदेश"
                title="भक्ति शॉर्ट्स"
                description="भक्ति और प्रेरणादायक संदेशों के साथ अपने दिन को सकारात्मक बनाएँ।"
              />

              {shortsLoading ? (
                <div className="py-12 text-center text-orange-700">
                  <RefreshCw size={30} className="mx-auto animate-spin" />
                  <p className="mt-4 text-sm font-semibold">
                    भक्ति शॉर्ट्स लोड हो रहे हैं...
                  </p>
                </div>
              ) : shortsError ? (
                <EmptyState
                  icon={Play}
                  title="Shorts अभी लोड नहीं हो सके"
                  description="कृपया कुछ समय बाद पुनः प्रयास करें या सभी Shorts देखें।"
                />
              ) : shorts.length > 0 ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {shorts.slice(0, 4).map((item, index) => (
                    <VideoCard
                      key={item.id || index}
                      item={item}
                      short
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Play}
                  title="भक्ति शॉर्ट्स उपलब्ध नहीं हैं"
                  description="चयनित Playlist या YouTube चैनल पर अभी कोई Short उपलब्ध नहीं मिला।"
                />
              )}

              <SectionPageButton href="/shorts">
                सभी भक्ति शॉर्ट्स देखें
              </SectionPageButton>
            </div>
          </section>
        )}

        {/* ==================================================
            SECTION 14: KATHAVACHAK
        ================================================== */}

        {modules.showKathavachaks && (
          <section id="kathavachaks" className="scroll-mt-28 px-5 py-20">
            <div className="mx-auto max-w-7xl">
              <SectionHeading
                eyebrow="संत वाणी"
                title="कथावाचक एवं आध्यात्मिक मार्गदर्शक"
                description="उन संतों और वक्ताओं का परिचय, जिनकी वाणी से भक्ति और ज्ञान का प्रकाश मिलता है।"
              />

              {speakers.length > 0 ? (
  <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
    {speakers.slice(0, 3).map((person, index) => {
      const profileSlug = person.slug || person.id;

      return (
        <Link
          key={person.id || profileSlug || index}
          href={`/kathavachaks/${encodeURIComponent(profileSlug)}`}
          className="block h-full"
          aria-label={`${person.name || "कथावाचक"} का पूरा परिचय पढ़ें`}
        >
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="h-full rounded-3xl border border-amber-100 bg-white p-7 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
          >
           <div className="relative mx-auto flex h-36 w-36 items-center justify-center overflow-hidden rounded-full border-4 border-amber-100 bg-gradient-to-br from-orange-100 to-amber-300">
              {person.image ? (
                <Image
                  src={person.image}
                  alt={person.name || "कथावाचक"}
                  fill
                  sizes="144px"
                  unoptimized
                  className="object-cover"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                    const fallback = event.currentTarget.parentElement?.querySelector(
                      "[data-image-fallback]"
                    );
                    if (fallback) fallback.style.display = "flex";
                  }}
                />
              ) : null}

              <span
                data-image-fallback
                className="h-full w-full items-center justify-center font-[var(--font-heading)] text-5xl text-orange-800"
                style={{ display: person.image ? "none" : "flex" }}
              >
                ॐ
              </span>
            </div>

            <h3 className="mt-6 text-xl font-bold text-stone-900">
              {person.name || "कथावाचक"}
            </h3>

            <p className="mt-2 font-semibold text-orange-700">
              {person.title || "आध्यात्मिक वक्ता"}
            </p>

            {person.description && (
              <p className="mt-3 line-clamp-3 text-sm leading-7 text-stone-600">
                {person.description}
              </p>
            )}

            <span className="mt-5 inline-flex items-center gap-2 font-bold text-orange-700">
              पूरा परिचय पढ़ें
              <ArrowUpRight size={16} />
            </span>
          </motion.div>
        </Link>
      );
    })}
  </div>
) : (
  <EmptyState
    icon={Heart}
    title="कथावाचकों का परिचय शीघ्र उपलब्ध होगा"
    description="यहाँ कथावाचकों के फोटो, परिचय और उनकी कथाओं की जानकारी प्रदर्शित होगी।"
  />
)}

              <SectionPageButton href="/kathavachaks">
                सभी कथावाचकों का परिचय देखें
              </SectionPageButton>
            </div>
          </section>
        )}

    <PopularBooksSection />

        {/* ==================================================
            SECTION 15: EVENT SCHEDULE
        ================================================== */}

        {modules.showSchedule &&
          scheduleConfig.enabled === true &&
          scheduleConfig.homepage?.enabled === true && (
            <section
              id="schedule"
              className="scroll-mt-28 px-5 py-20"
            >
              <div className="mx-auto max-w-7xl">
                <SectionHeading
                  eyebrow="आगामी आयोजन"
                  title="कथा एवं कार्यक्रम कैलेंडर"
                  description="आगामी कथा, सत्संग, भजन संध्या और विशेष धार्मिक आयोजनों की जानकारी।"
                />

                {schedule.length > 0 ? (
                  <div className="mx-auto max-w-4xl space-y-5">
                    {schedule.map((event) => (
                      <motion.div
                        key={event.id}
                        variants={fadeUp}
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true }}
                        className="grid gap-5 rounded-3xl border border-amber-100 bg-white p-6 shadow-sm sm:grid-cols-[100px_1fr_auto] sm:items-center"
                      >
                        <div className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl bg-orange-700 text-white">
                          <span className="text-2xl font-black">
                            {new Date(
                              `${event.startDate}T12:00:00+05:30`
                            ).toLocaleDateString("hi-IN", {
                              day: "2-digit",
                              timeZone: "Asia/Kolkata",
                            })}
                          </span>

                          <span className="text-xs font-bold">
                            {new Date(
                              `${event.startDate}T12:00:00+05:30`
                            ).toLocaleDateString("hi-IN", {
                              month: "short",
                              timeZone: "Asia/Kolkata",
                            })}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-lg font-bold text-stone-900">
                            {event.title}
                          </h3>

                          <div className="mt-3 flex flex-wrap gap-4 text-sm text-stone-600">
                            <span className="flex items-center gap-2">
                              <CalendarDays size={15} />

                              {new Date(
                                `${event.startDate}T12:00:00+05:30`
                              ).toLocaleDateString("hi-IN", {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                                timeZone: "Asia/Kolkata",
                              })}

                              {event.endDate &&
                                event.endDate !== event.startDate &&
                                ` से ${new Date(
                                  `${event.endDate}T12:00:00+05:30`
                                ).toLocaleDateString("hi-IN", {
                                  day: "numeric",
                                  month: "long",
                                  year: "numeric",
                                  timeZone: "Asia/Kolkata",
                                })}`}
                            </span>

                            <span className="flex items-center gap-2">
                              <Clock3 size={15} />
                              {event.startTime || "समय शीघ्र"}
                              {event.endTime && ` - ${event.endTime}`}
                            </span>

                            {event.location && (
                              <span className="flex items-center gap-2">
                                <MapPin size={15} />
                                {event.location}
                              </span>
                            )}
                          </div>
                        </div>

                        <Link
                          href={`/schedule/${event.slug}`}
                          className="inline-flex items-center gap-2 font-bold text-orange-700 hover:text-orange-900"
                        >
                          विवरण देखें
                          <ArrowUpRight size={16} />
                        </Link>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={CalendarDays}
                    title="आगामी कार्यक्रमों की घोषणा शीघ्र होगी"
                    description="कार्यक्रम की तिथि, समय और स्थान उपलब्ध होने पर यहाँ प्रदर्शित होंगे।"
                  />
                )}

                {modules.showBookingForm && (
                  <div className="mx-auto mt-10 flex max-w-4xl flex-col items-center justify-between gap-5 rounded-3xl bg-gradient-to-r from-orange-950 to-amber-700 p-8 text-center text-white sm:flex-row sm:text-left">
                    <div>
                      <h3 className="text-xl font-bold">
                        कथा या धार्मिक आयोजन करवाना चाहते हैं?
                      </h3>
                      <p className="mt-2 text-sm text-white/70">
                        आयोजन एवं बुकिंग संबंधी जानकारी के लिए संपर्क करें।
                      </p>
                    </div>

                    <a
                      href={whatsappUrl}
                      target={whatsappNumber ? "_blank" : undefined}
                      rel={whatsappNumber ? "noopener noreferrer" : undefined}
                      className="shrink-0 rounded-full bg-amber-300 px-6 py-3 font-bold text-orange-950"
                    >
                      संपर्क करें
                    </a>
                  </div>
                )}

                <SectionPageButton href="/schedule">
                  सभी आगामी कार्यक्रम देखें
                </SectionPageButton>
              </div>
            </section>
          )}


        {/* ==================================================
            SECTION 16: BLOG
        ================================================== */}

        {modules.showBlog && (
          <section id="blog" className="scroll-mt-28 bg-[#FFF8ED] px-5 py-20">
            <div className="mx-auto max-w-7xl">
              <SectionHeading
                eyebrow="ज्ञान और विचार"
                title="धार्मिक लेख एवं प्रेरक विचार"
                description="सनातन संस्कृति, पर्व-त्योहार, भक्ति और जीवन-दर्शन से जुड़े आलेख।"
              />

              {blogLoading ? (
                <div className="flex flex-col items-center justify-center py-12 text-orange-700">
                  <RefreshCw size={30} className="animate-spin" />
                  <p className="mt-4 text-sm font-semibold">
                    नवीनतम लेख लोड हो रहे हैं...
                  </p>
                </div>
              ) : blogError ? (
                <EmptyState
                  icon={Newspaper}
                  title="लेख अभी लोड नहीं हो सके"
                  description="कृपया ब्लॉग के मुख्य पृष्ठ पर जाकर लेख पढ़ें।"
                />
              ) : blogPosts.length > 0 ? (
                <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
                  {blogPosts.map((post, index) => (
                    <motion.div
                      key={post.id || index}
                      variants={fadeUp}
                      initial="hidden"
                      whileInView="visible"
                      viewport={{ once: true }}
                    >
                      <BlogCard post={post} />
                    </motion.div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={BookOpen}
                  title="धार्मिक लेख जल्द प्रकाशित होंगे"
                  description="इस स्थान पर ब्लॉग और धार्मिक आलेख प्रदर्शित होंगे।"
                />
              )}

              <SectionPageButton href="/blog">
                सभी धार्मिक लेख पढ़ें
              </SectionPageButton>
            </div>
          </section>
        )}

      {/* ==================================================
            SECTION 17: DEVOTIONAL STORE
        ================================================== */}

        {modules.showStore && (
          <section id="store" className="scroll-mt-28 px-5 py-20">
            <div className="mx-auto max-w-7xl">
              <SectionHeading
                eyebrow="भक्ति सामग्री"
                title="आस्था स्टोर"
                description="पूजा, भक्ति और आध्यात्मिक जीवन से जुड़ी उपयोगी सामग्री।"
              />

              {products.length > 0 ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {products.slice(0, 4).map((product, index) => (
                    <motion.div
                      key={product.id || index}
                      variants={fadeUp}
                      initial="hidden"
                      whileInView="visible"
                      viewport={{ once: true }}
                      className="overflow-hidden rounded-3xl border border-amber-100 bg-white shadow-sm"
                    >
                     <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-gradient-to-br from-amber-100 to-orange-200">
                        {product.image ? (
                          <Image
                            src={product.image}
                            alt={product.name || "भक्ति सामग्री"}
                            fill
                            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 25vw"
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <ShoppingBag size={45} className="text-orange-800" />
                        )}
                      </div>

                      <div className="p-5">
                        <h3 className="font-bold text-stone-900">
                          {product.name}
                        </h3>

                        <p className="mt-2 text-lg font-black text-orange-800">
                          {product.price
                            ? `₹${product.price}`
                            : "मूल्य हेतु संपर्क करें"}
                        </p>

                        <a
                          href={whatsappUrl}
                          target={whatsappNumber ? "_blank" : undefined}
                          rel={whatsappNumber ? "noopener noreferrer" : undefined}
                          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-orange-700 px-4 py-3 text-sm font-bold text-white"
                        >
                          ऑर्डर करें <ArrowUpRight size={15} />
                        </a>
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={ShoppingBag}
                  title="आस्था स्टोर जल्द शुरू होगा"
                  description="भक्ति सामग्री, पुस्तकें और अन्य उत्पाद उपलब्ध होने पर यहाँ प्रदर्शित होंगे।"
                />
              )}

              <SectionPageButton href="/store">
                आस्था स्टोर देखें
              </SectionPageButton>
            </div>
          </section>
        )}

           {/* ==================================================
            SECTION 18: ADVERTISEMENT AND SPONSORSHIP
        ================================================== */}

        {modules.showAdvertisements && (
          <section id="advertise" className="px-5 py-20">
            <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-stone-950 via-orange-950 to-orange-800 px-7 py-14 text-white shadow-xl sm:px-12">
              <div className="absolute -right-16 -top-20 h-72 w-72 rounded-full border border-amber-200/15" />

              <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/30 bg-white/10 px-4 py-2 text-xs font-bold tracking-widest text-amber-200">
                    <Sparkles size={14} />
                    सहयोग एवं प्रायोजन
                  </span>

                  <h2 className="mt-6 font-[var(--font-heading)] text-3xl leading-tight sm:text-4xl">
                    अपने ब्रांड को भक्ति के मंच से जोड़ें
                  </h2>

                  <p className="mt-5 text-sm leading-7 text-white/75">
                    धार्मिक एवं सांस्कृतिक दर्शकों तक अपने व्यवसाय, सेवा या
                    आयोजन की जानकारी पहुँचाने के लिए विज्ञापन और प्रायोजन
                    संबंधी जानकारी प्राप्त करें।
                  </p>

                  <Link
                    href="/advertise"
                    className="mt-7 inline-flex items-center gap-2 rounded-full bg-amber-300 px-6 py-3 font-bold text-orange-950"
                  >
                    विज्ञापन हेतु जानकारी <ArrowUpRight size={17} />
                  </Link>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  {(siteConfig.advertisement?.packages || []).map((pack) => (
                    <div
                      key={pack.id}
                      className="rounded-2xl border border-white/15 bg-white/10 p-5 text-center"
                    >
                      <p className="font-bold text-amber-200">{pack.name}</p>

                      <p className="mt-3 text-2xl font-black">
                        {pack.price ? `₹${pack.price}` : "Custom"}
                      </p>

                      <p className="mt-2 text-xs text-white/65">
                        विज्ञापन पैकेज
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <SectionPageButton href="/advertise">
                विज्ञापन एवं प्रायोजन विवरण
              </SectionPageButton>
            </div>
          </section>
        )}

        {/* ==================================================
            SECTION 19: MOBILE APP
        ================================================== */}

        {modules.showAppDownload && app.enabled && (
          <section id="app" className="px-5 pb-20">
            <div className="mx-auto grid max-w-7xl items-center gap-8 rounded-[2rem] border border-amber-100 bg-gradient-to-r from-amber-50 to-orange-100 p-8 sm:p-12 lg:grid-cols-[1fr_auto]">
              <div>
                <span className="flex items-center gap-2 text-xs font-bold tracking-widest text-orange-800">
                  <Heart size={16} />
                  आस्था प्रवाह मोबाइल अनुभव
                </span>

                <h2 className="mt-5 font-[var(--font-heading)] text-3xl leading-tight text-stone-900 sm:text-4xl">
                  भक्ति और सत्संग अब आपके साथ
                </h2>

                <p className="mt-5 max-w-2xl text-sm leading-7 text-stone-600">
                  मोबाइल ऐप उपलब्ध होने पर कथा, प्रवचन और आध्यात्मिक अपडेट
                  अपने फोन पर प्राप्त करें।
                </p>

                {app.downloadUrl ? (
                  <a
                    href={app.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-7 inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-3 font-bold text-white"
                  >
                    ऐप डाउनलोड करें <ArrowUpRight size={17} />
                  </a>
                ) : (
                  <span className="mt-7 inline-flex rounded-full border border-orange-200 bg-white px-5 py-3 text-sm font-bold text-orange-800">
                    मोबाइल ऐप जल्द उपलब्ध होगा
                  </span>
                )}
              </div>

              <div className="mx-auto flex h-48 w-48 flex-col items-center justify-center rounded-[2.5rem] border-8 border-white bg-gradient-to-br from-orange-700 to-amber-500 text-white shadow-xl">
                <Sparkles size={38} />
                <p className="mt-3 font-[var(--font-heading)] text-3xl">ॐ</p>
                <p className="mt-2 text-xs font-bold tracking-widest">
                  ASTHAPRAVAH
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ==================================================
            SECTION 20: CONTACT AND SOCIAL LINKS
        ================================================== */}

        <section id="contact" className="scroll-mt-28 bg-stone-950 px-5 pt-20 pb-0">
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-2">
            <div className="text-white">
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/25 bg-white/5 px-4 py-2 text-xs font-bold tracking-widest text-amber-200">
                <Heart size={14} />
                जुड़े रहें
              </span>

              <h2 className="mt-6 font-[var(--font-heading)] text-3xl leading-tight sm:text-4xl">
                आस्था के इस परिवार का हिस्सा बनें
              </h2>

              <p className="mt-5 max-w-xl text-sm leading-7 text-white/65">
                कथा, सत्संग, धार्मिक आयोजन, सहयोग या अन्य जानकारी के लिए
                हमसे संपर्क करें। हमारे सोशल मीडिया चैनलों से भी जुड़े रहें।
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                {social.youtube && (
                  <a
                    href={social.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="YouTube"
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:bg-red-600"
                  >
                    <SiYoutube size={21} />
                  </a>
                )}

                {social.facebook && (
                  <a
                    href={social.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:bg-blue-600"
                  >
                    <span className="text-xl font-black">f</span>
                  </a>
                )}

                {social.instagram && (
                  <a
                    href={social.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:bg-pink-600"
                  >
                    <span className="text-xl">◎</span>
                  </a>
                )}

                {social.whatsappChannel && (
                  <a
                    href={social.whatsappChannel}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:bg-green-600"
                  >
                    <MessageCircle size={21} />
                  </a>
                )}
              </div>

              <SectionPageButton href="/contact">
                संपर्क पृष्ठ देखें
              </SectionPageButton>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[.06] p-8 text-white">
              <h3 className="font-[var(--font-heading)] text-2xl text-amber-200">
                संपर्क विवरण
              </h3>

              <div className="mt-7 space-y-5 text-sm">
                {contact.phone && (
                  <p className="flex items-center gap-3 text-white/80">
                    <MessageCircle className="text-amber-300" size={18} />
                    <a href={`tel:${contact.phone}`}>{contact.phone}</a>
                  </p>
                )}

                {contact.email && (
                  <p className="flex items-center gap-3 text-white/80">
                    <span className="text-amber-300">✉</span>
                    <a href={`mailto:${contact.email}`}>{contact.email}</a>
                  </p>
                )}

                {contact.address && (
                  <p className="flex items-start gap-3 text-white/80">
                    <MapPin className="mt-1 text-amber-300" size={18} />
                    {contact.address}
                  </p>
                )}

                {!contact.phone && !contact.email && !contact.address && (
                  <p className="leading-7 text-white/60">
                    संपर्क नंबर, ईमेल और पता उपलब्ध होने पर यहाँ प्रदर्शित होंगे।
                  </p>
                )}
              </div>

              {whatsappNumber && (
                <a
                  href={`https://wa.me/${whatsappNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full bg-green-600 px-6 py-3 font-bold text-white hover:bg-green-700"
                >
                  <MessageCircle size={18} />
                  WhatsApp पर संपर्क करें
                </a>
              )}

              {contact.mapUrl && (
                <a
                  href={contact.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3 font-bold text-white hover:bg-white/10"
                >
                  <MapPin size={17} />
                  लोकेशन देखें
                </a>
              )}
            </div>
          </div>

          <div className="mx-auto mt-8 max-w-7xl border-t border-white/10 pt-5 text-center text-xs leading-7 text-white/45">
            <p>॥ जय श्रीराम ॥ जय हनुमान ॥ हरि ॐ ॥</p>
            <p>आस्था, भक्ति और सनातन संस्कृति का डिजिटल मंच</p>
          </div>
        </section>
        
      </main>
    </>
  );
}

export async function getServerSideProps() {
  const indiaToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return {
    props: {
      indiaToday,
    },
  };
}
