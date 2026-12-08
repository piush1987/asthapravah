
import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  FolderOpen,
  RefreshCw,
} from "lucide-react";
import siteConfig from "@/data/siteConfig";

function formatDate(date) {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  return parsedDate.toLocaleDateString("hi-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function BlogPage() {
  const [blogData, setBlogData] = useState({
    categories: [],
    posts: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadBlog() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/blogger");

        if (!response.ok) {
          throw new Error("Blog content प्राप्त नहीं हो पाया।");
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error(data.message || "Blogger API Error");
        }

        if (active) {
          setBlogData({
            categories: data.categories || [],
            posts: data.posts || [],
          });
        }
      } catch (err) {
        if (active) {
          setError(err.message || "कुछ समस्या हुई है।");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadBlog();

    return () => {
      active = false;
    };
  }, []);

  const categoryIcons = {
    "Darshan Desk": "📿",
    "Health Desk": "🌿",
    "Poltical Desk": "🏛️",
    "Science Desk": "🔬",
    "Sports Desk": "🏆",
    "Technology Desk": "💻",
    "Travel Desk": "✈️",
  };

  const latestPosts = blogData.posts.slice(0, 6);

  return (
    <>
      <Head>
        <title>तथ्यलोक | {siteConfig.site.name}</title>
        <meta
          name="description"
          content="दर्शन, स्वास्थ्य, राजनीति, विज्ञान, खेल, तकनीक और यात्रा से जुड़े ज्ञानवर्धक लेख पढ़ें।"
        />
      </Head>

      <main className="min-h-screen bg-[var(--background)]">
        {/* PAGE HERO */}
        <section className="relative overflow-hidden border-b border-[var(--border)] bg-gradient-to-br from-orange-50 via-[var(--background)] to-amber-50 py-16 md:py-20">
          <div className="container relative z-10 mx-auto px-4 text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--primary)]">
              <BookOpen size={17} />
              ज्ञान • विचार • विमर्श
            </div>

            <h1 className="font-heading text-3xl leading-relaxed text-[var(--primary)] md:text-5xl">
              तथ्यलोक
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-stone-600 md:text-lg">
              दर्शन से विज्ञान तक, स्वास्थ्य से तकनीक तक —
              विभिन्न विषयों पर जानकारीपूर्ण लेख और गहन विचार।
            </p>

            <div className="mt-7 flex flex-wrap justify-center gap-3 text-sm text-stone-600">
              <span className="rounded-full border border-[var(--border)] bg-white px-4 py-2">
                {blogData.categories.length} Categories
              </span>

              <span className="rounded-full border border-[var(--border)] bg-white px-4 py-2">
                {blogData.posts.length} Articles
              </span>
            </div>
          </div>
        </section>

        <div className="container mx-auto px-4 py-12 md:py-16">
          {/* LOADING */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <RefreshCw
                className="mb-4 animate-spin text-[var(--primary)]"
                size={32}
              />
              <p className="text-stone-600">
                Blogger से लेख प्राप्त किए जा रहे हैं...
              </p>
            </div>
          )}

          {/* ERROR */}
          {!loading && error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <p className="font-semibold text-red-700">{error}</p>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] px-5 py-3 text-white transition hover:opacity-90"
              >
                <RefreshCw size={17} />
                दोबारा प्रयास करें
              </button>
            </div>
          )}

          {!loading && !error && (
            <>
              {/* BLOG CATEGORIES */}
              <section>
                <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="mb-2 text-sm font-semibold tracking-wider text-[var(--secondary)]">
                      EXPLORE TOPICS
                    </p>

                    <h2 className="font-heading text-2xl text-stone-800 md:text-3xl">
                      विषय के अनुसार पढ़ें
                    </h2>

                    <p className="mt-2 text-sm text-stone-500">
                      अपनी रुचि की Category चुनें।
                    </p>
                  </div>
                </div>

                {blogData.categories.length > 0 ? (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {blogData.categories.map((category) => (
                      <Link
                        key={category.label}
                        href={`/blog/category/${encodeURIComponent(category.label)}`}
                        className="group rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                      >
                        <div className="mb-5 flex items-center justify-between">
                          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-3xl">
                            {categoryIcons[category.label] || "📚"}
                          </div>

                          <ArrowRight
                            size={20}
                            className="text-stone-400 transition group-hover:translate-x-1 group-hover:text-[var(--primary)]"
                          />
                        </div>

                        <h3 className="text-lg font-bold text-stone-800 transition group-hover:text-[var(--primary)]">
                          {category.label}
                        </h3>

                        <div className="mt-3 flex items-center gap-2 text-sm text-stone-500">
                          <FolderOpen size={15} />
                          {category.count} लेख
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-[var(--border)] p-6 text-center text-stone-500">
                    अभी कोई Category उपलब्ध नहीं है।
                  </p>
                )}
              </section>

              {/* LATEST ARTICLES */}
              <section className="mt-16">
                <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="mb-2 text-sm font-semibold tracking-wider text-[var(--secondary)]">
                      RECENT PUBLICATIONS
                    </p>

                    <h2 className="font-heading text-2xl text-stone-800 md:text-3xl">
                      नवीनतम लेख
                    </h2>

                    <p className="mt-2 text-sm text-stone-500">
                      Blogger पर प्रकाशित नवीनतम Articles।
                    </p>
                  </div>
                </div>

                {latestPosts.length > 0 ? (
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {latestPosts.map((post) => (
                      <article
                        key={post.id}
                        className="group overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                      >
                        <Link href={`/blog/post/${encodeURIComponent(post.id)}`}>
                          <div className="relative aspect-[16/9] overflow-hidden bg-orange-50">
                            {post.thumbnail ? (
                              <Image
                                src={post.thumbnail}
                                alt={post.title || "Blog article"}
                                fill
                                sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                                unoptimized
                                className="object-cover transition duration-500 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-5xl">
                                📖
                              </div>
                            )}
                          </div>
                        </Link>

                        <div className="p-5">
                          {post.labels?.length > 0 && (
                            <div className="mb-3 flex flex-wrap gap-2">
                              {post.labels.map((label) => (
                                <Link
                                  key={label}
                                  href={`/blog/category/${encodeURIComponent(label)}`}
                                  className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-[var(--primary)] hover:bg-orange-100"
                                >
                                  {label}
                                </Link>
                              ))}
                            </div>
                          )}

                          <Link href={`/blog/post/${encodeURIComponent(post.id)}`}>
                            <h3 className="line-clamp-3 text-lg font-bold leading-8 text-stone-800 transition group-hover:text-[var(--primary)]">
                              {post.title}
                            </h3>
                          </Link>

                          {post.excerpt && (
                            <p className="mt-3 line-clamp-3 text-sm leading-7 text-stone-600">
                              {post.excerpt}
                            </p>
                          )}

                          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                            <span className="flex items-center gap-2 text-xs text-stone-500">
                              <CalendarDays size={14} />
                              {formatDate(post.published)}
                            </span>

                            <Link
                              href={`/blog/post/${encodeURIComponent(post.id)}`}
                              className="inline-flex items-center gap-2 text-sm font-bold text-[var(--primary)] hover:gap-3"
                            >
                              पूरा पढ़ें
                              <ArrowRight size={16} />
                            </Link>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-[var(--border)] p-6 text-center text-stone-500">
                    अभी कोई लेख उपलब्ध नहीं है।
                  </p>
                )}
              </section>

              {/* ORIGINAL BLOG LINK */}
              {siteConfig.blog?.bloggerWebsiteUrl && (
                <div className="mt-12 text-center">
                  <a
                    href={siteConfig.blog.bloggerWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-6 py-3 font-semibold text-stone-700 transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
                  >
                    मूल Blogspot वेबसाइट देखें
                    <ArrowRight size={17} />
                  </a>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
