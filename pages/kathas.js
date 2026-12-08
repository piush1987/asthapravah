
import { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import siteConfig from "@/data/siteConfig";
import YouTubeVideoCard from "@/components/media/YouTubeVideoCard";
import { BookOpen, LoaderCircle, RefreshCw } from "lucide-react";

export default function KathasPage() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");
  const [nextPageToken, setNextPageToken] = useState(null);

  // First page: Load Kathas
  const fetchKathas = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setLoadMoreError("");
      setVideos([]);
      setNextPageToken(null);

      const response = await fetch("/api/youtube?type=kathas");
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "कथाएँ लोड नहीं हो सकीं।");
      }

      setVideos(data.videos || []);
      setNextPageToken(data.nextPageToken || null);
    } catch (err) {
      console.error("Kathas Fetch Error:", err);
      setError(err.message || "कथाएँ लोड करने में समस्या हुई।");
    } finally {
      setLoading(false);
    }
  }, []);

  // Load next page and append videos
  async function loadMoreKathas() {
    if (!nextPageToken || loadingMore) return;

    try {
      setLoadingMore(true);
      setLoadMoreError("");

      const response = await fetch(
        `/api/youtube?type=kathas&pageToken=${encodeURIComponent(nextPageToken)}`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "अगली कथाएँ लोड नहीं हो सकीं।");
      }

      const newVideos = data.videos || [];

      setVideos((previousVideos) => {
        const existingIds = new Set(previousVideos.map((video) => video.id));

        const uniqueNewVideos = newVideos.filter(
          (video) => video.id && !existingIds.has(video.id)
        );

        return [...previousVideos, ...uniqueNewVideos];
      });

      setNextPageToken(data.nextPageToken || null);
    } catch (err) {
      console.error("Load More Kathas Error:", err);
      setLoadMoreError(
        err.message || "अगली कथाएँ लोड करने में समस्या हुई।"
      );
    } finally {
      setLoadingMore(false);
    }
  }

  // Initial fetch: defer state updates outside the effect body
  useEffect(() => {
    const timerId = setTimeout(() => {
      fetchKathas();
    }, 0);

    return () => {
      clearTimeout(timerId);
    };
  }, [fetchKathas]);

  return (
    <>
      <Head>
        <title>सभी कथाएँ | {siteConfig.site?.name || "आस्था प्रवाह"}</title>
        <meta
          name="description"
          content="श्रीमद्भागवत कथा, श्रीराम कथा, सुंदरकांड और अन्य भक्ति कथाएँ देखें।"
        />
      </Head>

      <main className="min-h-screen bg-[#FFFDF9] py-10 sm:py-14">
        <section className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mb-10 text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-bold text-orange-800">
              <BookOpen size={17} />
              कथा संग्रह
            </div>

            <h1 className="text-3xl font-extrabold text-orange-900 sm:text-4xl">
              सभी कथाएँ
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
              भक्ति, ज्ञान और आध्यात्मिकता से जुड़ी कथाओं का आनंद लें।
              अपनी पसंद की कथा चुनें और वेबसाइट पर ही देखें।
            </p>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="py-16 text-center">
              <LoaderCircle
                size={42}
                className="mx-auto animate-spin text-orange-600"
              />
              <p className="mt-4 text-sm font-medium text-stone-600">
                कथाएँ लोड हो रही हैं...
              </p>
            </div>
          )}

          {/* Error State */}
          {!loading && error && (
            <div className="rounded-2xl border border-red-100 bg-white px-5 py-12 text-center shadow-sm">
              <BookOpen size={42} className="mx-auto text-red-500" />

              <h2 className="mt-4 text-xl font-bold text-stone-800">
                कथाएँ लोड नहीं हो सकीं
              </h2>

              <p className="mt-2 text-sm text-stone-600">{error}</p>

              <button
                type="button"
                onClick={fetchKathas}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-orange-700"
              >
                <RefreshCw size={16} />
                दोबारा प्रयास करें
              </button>
            </div>
          )}

          {/* Videos */}
          {!loading && !error && videos.length > 0 && (
            <>
              <div className="mb-6 flex items-center justify-between">
                <p className="text-sm font-semibold text-stone-600">
                  कुल {videos.length} कथाएँ लोड हुईं
                </p>
              </div>

              <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
                {videos.map((item, index) => (
                  <YouTubeVideoCard
                    key={item.id || `katha-${index}`}
                    item={item}
                  />
                ))}
              </div>

              {/* Load More */}
              {nextPageToken && (
                <div className="mt-10 text-center">
                  {loadMoreError && (
                    <p className="mb-4 text-sm text-red-600">
                      {loadMoreError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={loadMoreKathas}
                    disabled={loadingMore}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-orange-600 px-8 py-3 text-sm font-bold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loadingMore ? (
                      <>
                        <LoaderCircle size={18} className="animate-spin" />
                        कथाएँ लोड हो रही हैं...
                      </>
                    ) : (
                      <>
                        <RefreshCw size={17} />
                        और कथाएँ देखें
                      </>
                    )}
                  </button>
                </div>
              )}

              {!nextPageToken && (
                <p className="mt-10 text-center text-sm font-medium text-stone-500">
                  सभी उपलब्ध कथाएँ दिखाई जा चुकी हैं।
                </p>
              )}
            </>
          )}

          {/* Empty State */}
          {!loading && !error && videos.length === 0 && (
            <div className="rounded-2xl border border-amber-100 bg-white px-5 py-16 text-center shadow-sm">
              <BookOpen size={42} className="mx-auto text-amber-600" />

              <h2 className="mt-4 text-xl font-bold text-stone-800">
                कथाएँ शीघ्र उपलब्ध होंगी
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
