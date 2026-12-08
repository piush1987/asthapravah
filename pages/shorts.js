
import { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import siteConfig from "@/data/siteConfig";
import YouTubeVideoCard from "@/components/media/YouTubeVideoCard";
import { Play, LoaderCircle, RefreshCw } from "lucide-react";

export default function ShortsPage() {
  const [shorts, setShorts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");
  const [nextPageToken, setNextPageToken] = useState(null);

  // शुरुआती 50 Shorts प्राप्त करना
  const fetchShorts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setLoadMoreError("");

      const response = await fetch("/api/youtube?type=shorts");
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Shorts लोड नहीं हो सके।");
      }

      setShorts(data.videos || []);
      setNextPageToken(data.nextPageToken || null);
    } catch (err) {
      console.error("Shorts Fetch Error:", err);
      setError(err.message || "Shorts लोड करने में समस्या हुई।");
    } finally {
      setLoading(false);
    }
  }, []);

  // अगले 50 Shorts प्राप्त करना
  async function loadMoreShorts() {
    if (!nextPageToken || loadingMore) return;

    try {
      setLoadingMore(true);
      setLoadMoreError("");

      const response = await fetch(
        `/api/youtube?type=shorts&pageToken=${encodeURIComponent(
          nextPageToken
        )}`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "अगले Shorts लोड नहीं हो सके।");
      }

      const newVideos = data.videos || [];

      // पहले से दिख रहे वीडियो दोबारा न जोड़ें
      setShorts((currentVideos) => {
        const existingIds = new Set(
          currentVideos.map((video) => video.id)
        );

        const uniqueVideos = newVideos.filter(
          (video) => !existingIds.has(video.id)
        );

        return [...currentVideos, ...uniqueVideos];
      });

      setNextPageToken(data.nextPageToken || null);
    } catch (err) {
      console.error("Load More Shorts Error:", err);
      setLoadMoreError(
        err.message || "अगले Shorts लोड करने में समस्या हुई।"
      );
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    const timerId = setTimeout(() => {
      fetchShorts();
    }, 0);

    return () => {
      clearTimeout(timerId);
    };
  }, [fetchShorts]);

  return (
    <>
      <Head>
        <title>भक्ति Shorts | {siteConfig.site?.name || "आस्था प्रवाह"}</title>
        <meta
          name="description"
          content="राम भक्ति, हनुमान भक्ति और सनातन संस्कृति से जुड़े छोटे प्रेरणादायक वीडियो देखें।"
        />
      </Head>

      <main className="min-h-screen bg-[#FFFDF9] py-10 sm:py-14">
        <section className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mb-10 text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-bold text-orange-800">
              <Play size={17} />
              भक्ति Shorts
            </div>

            <h1 className="text-3xl font-extrabold text-orange-900 sm:text-4xl">
              भक्ति के अनमोल संदेश
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
              छोटे वीडियो के माध्यम से प्रभु भक्ति, सकारात्मक विचार और
              सनातन संस्कृति के प्रेरणादायक संदेश प्राप्त करें।
            </p>
          </div>

          {/* Initial Loading */}
          {loading && (
            <div className="py-16 text-center">
              <LoaderCircle
                size={42}
                className="mx-auto animate-spin text-orange-600"
              />
              <p className="mt-4 text-sm font-medium text-stone-600">
                नवीनतम Shorts लोड हो रहे हैं...
              </p>
            </div>
          )}

          {/* Initial Error */}
          {!loading && error && (
            <div className="rounded-2xl border border-red-100 bg-white px-5 py-12 text-center shadow-sm">
              <Play size={42} className="mx-auto text-red-500" />

              <h2 className="mt-4 text-xl font-bold text-stone-800">
                Shorts लोड नहीं हो सके
              </h2>

              <p className="mt-2 text-sm text-stone-600">{error}</p>

              <button
                type="button"
                onClick={fetchShorts}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-orange-700"
              >
                <RefreshCw size={16} />
                दोबारा प्रयास करें
              </button>
            </div>
          )}

          {/* Shorts Grid */}
          {!loading && !error && shorts.length > 0 && (
            <>
              <div className="mb-6 flex items-center justify-between">
                <p className="text-sm font-semibold text-stone-600">
                  कुल {shorts.length} Shorts दिखाए जा रहे हैं
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {shorts.map((item, index) => (
                  <YouTubeVideoCard
                    key={item.id || `short-${index}`}
                    item={item}
                    short
                  />
                ))}
              </div>

              {/* Load More Error */}
              {loadMoreError && (
                <div className="mt-8 text-center">
                  <p className="mb-3 text-sm text-red-600">
                    {loadMoreError}
                  </p>

                  <button
                    type="button"
                    onClick={loadMoreShorts}
                    className="rounded-full border border-orange-200 bg-white px-5 py-2.5 text-sm font-bold text-orange-700 hover:bg-orange-50"
                  >
                    फिर से प्रयास करें
                  </button>
                </div>
              )}

              {/* Load More Button */}
              {nextPageToken && !loadMoreError && (
                <div className="mt-12 text-center">
                  <button
                    type="button"
                    onClick={loadMoreShorts}
                    disabled={loadingMore}
                    className="inline-flex items-center justify-center gap-3 rounded-full bg-orange-600 px-8 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loadingMore ? (
                      <>
                        <LoaderCircle
                          size={18}
                          className="animate-spin"
                        />
                        Shorts लोड हो रहे हैं...
                      </>
                    ) : (
                      <>
                        <RefreshCw size={17} />
                        Load More Shorts
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* End of Videos */}
              {!nextPageToken && !loadingMore && (
                <p className="mt-12 text-center text-sm text-stone-500">
                  सभी उपलब्ध Shorts दिखाए जा चुके हैं।
                </p>
              )}
            </>
          )}

          {/* Empty State */}
          {!loading && !error && shorts.length === 0 && (
            <div className="rounded-2xl border border-amber-100 bg-white px-5 py-16 text-center shadow-sm">
              <Play size={42} className="mx-auto text-amber-600" />

              <h2 className="mt-4 text-xl font-bold text-stone-800">
                Shorts शीघ्र उपलब्ध होंगे
              </h2>

              <p className="mt-2 text-sm text-stone-600">
                कृपया कुछ समय बाद पुनः आएँ।
              </p>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
