
import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/router";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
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

export default function BlogCategoryPage() {
  const router = useRouter();
  const { label } = router.query;

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!router.isReady || !label) return;

    let active = true;

    async function loadCategoryPosts() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/blogger");

        if (!response.ok) {
          throw new Error("Articles प्राप्त नहीं हो पाए।");
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error(data.message || "Blogger API Error");
        }

        const selectedLabel = Array.isArray(label) ? label[0] : label;

        const filteredPosts = (data.posts || []).filter((post) =>
          (post.labels || []).includes(selectedLabel)
        );

        if (active) {
          setPosts(filteredPosts);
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

    loadCategoryPosts();

    return () => {
      active = false;
    };
  }, [router.isReady, label]);

  const categoryName = Array.isArray(label) ? label[0] : label || "";

  return (
    <>
      <Head>
        <title>{`${categoryName} | ${siteConfig.site.name}`}</title>

        <meta
          name="description"
          content={`${categoryName} से संबंधित सभी लेख पढ़ें।`}
        />
      </Head>

      <main className="min-h-screen bg-[var(--background)]">
        {/* CATEGORY HERO */}
        <section className="border-b border-[var(--border)] bg-gradient-to-br from-orange-50 via-[var(--background)] to-amber-50 py-14 md:py-16">
          <div className="container mx-auto px-4">
            <Link
              href="/blog"
              className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)] hover:gap-3"
            >
              <ArrowLeft size={17} />
              सभी Categories
            </Link>

            <p className="mb-3 text-sm font-semibold tracking-wider text-[var(--secondary)]">
              BLOG CATEGORY
            </p>

            <h1 className="font-heading text-3xl leading-relaxed text-[var(--primary)] md:text-5xl">
              {categoryName}
            </h1>

            <p className="mt-4 text-stone-600">
              इस विषय से संबंधित सभी प्रकाशित लेख।
            </p>

            {!loading && !error && (
              <p className="mt-5 inline-flex rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-stone-600">
                {posts.length} लेख उपलब्ध
              </p>
            )}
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
                Articles लोड हो रहे हैं...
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
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] px-5 py-3 text-white"
              >
                <RefreshCw size={17} />
                दोबारा प्रयास करें
              </button>
            </div>
          )}

          {/* ARTICLES */}
          {!loading && !error && (
            <>
              {posts.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {posts.map((post) => (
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
                        <div className="mb-3">
                          <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-[var(--primary)]">
                            {categoryName}
                          </span>
                        </div>

                        <Link href={`/blog/post/${encodeURIComponent(post.id)}`}>
                          <h2 className="line-clamp-3 text-lg font-bold leading-8 text-stone-800 transition group-hover:text-[var(--primary)]">
                            {post.title}
                          </h2>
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
                <div className="rounded-2xl border border-[var(--border)] bg-white px-6 py-16 text-center">
                  <div className="mb-4 text-5xl">📚</div>

                  <h2 className="text-xl font-bold text-stone-800">
                    इस Category में कोई लेख नहीं मिला।
                  </h2>

                  <Link
                    href="/blog"
                    className="mt-6 inline-flex items-center gap-2 font-semibold text-[var(--primary)]"
                  >
                    <ArrowLeft size={17} />
                    सभी लेख देखें
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
