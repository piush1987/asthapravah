
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  List,
  Minus,
  Plus,
} from "lucide-react";

const MIN_FONT_SIZE = 15;
const MAX_FONT_SIZE = 28;
const DEFAULT_FONT_SIZE = 19;

export default function InlineBookReader({ bookId, onClose }) {
  const [book, setBook] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [fontSize, setFontSize] = useState(DEFAULT_FONT_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showContents, setShowContents] = useState(true);

  const currentChapter = chapters[chapterIndex] || null;

  const progressKey = useMemo(
    () => `asthapravah-library-progress-${bookId}`,
    [bookId]
  );

  const progress =
    chapters.length > 0
      ? Math.round(((chapterIndex + 1) / chapters.length) * 100)
      : 0;

  const displayError = !bookId
    ? "पुस्तक की पहचान उपलब्ध नहीं है।"
    : error;

  useEffect(() => {
    if (!bookId) return undefined;

    const controller = new AbortController();

    async function loadBook() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `/api/library/read/${encodeURIComponent(bookId)}`,
          {
            signal: controller.signal,
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.error || "यह पुस्तक Reader में उपलब्ध नहीं है।"
          );
        }

        const receivedChapters = data.reader?.chapters;

        if (
          data.reader?.schema !== "chapters-v1" ||
          data.reader?.completeness !== "complete" ||
          !Array.isArray(receivedChapters) ||
          receivedChapters.length === 0
        ) {
          throw new Error("पुस्तक की पूरी सामग्री उपलब्ध नहीं है।");
        }

        setBook(data.book);
        setChapters(receivedChapters);

        try {
          const saved = JSON.parse(
            window.localStorage.getItem(progressKey) || "{}"
          );

          const savedIndex = Number(saved.chapterIndex);

          if (
            Number.isInteger(savedIndex) &&
            savedIndex >= 0 &&
            savedIndex < receivedChapters.length
          ) {
            setChapterIndex(savedIndex);
          } else {
            setChapterIndex(0);
          }
        } catch {
          setChapterIndex(0);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "पुस्तक लोड नहीं हो सकी।");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadBook();

    return () => controller.abort();
  }, [bookId, progressKey]);

  useEffect(() => {
    if (!bookId || chapters.length === 0) return;

    try {
      window.localStorage.setItem(
        progressKey,
        JSON.stringify({
          chapterIndex,
          percentage: progress,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // Reading remains usable when browser storage is unavailable.
    }
  }, [bookId, chapterIndex, chapters.length, progress, progressKey]);

  function changeFontSize(amount) {
    setFontSize((current) =>
      Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, current + amount))
    );
  }

  function goToChapter(index) {
    if (index < 0 || index >= chapters.length) return;

    setChapterIndex(index);

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (bookId && loading) {
    return (
      <div className="rounded-2xl border border-orange-100 bg-white p-10 text-center">
        <BookOpen className="mx-auto mb-3 h-8 w-8 animate-pulse text-orange-700" />
        <p className="text-stone-600">पुस्तक लोड हो रही है...</p>
      </div>
    );
  }

  if (displayError) {
    return (
      <div className="rounded-2xl border border-red-100 bg-white p-8">
        <p className="font-semibold text-red-700">{displayError}</p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 rounded-lg bg-orange-700 px-5 py-2.5 font-semibold text-white"
        >
          पुस्तक सूची पर वापस जाएँ
        </button>
      </div>
    );
  }

  if (!book || !currentChapter) return null;

  return (
    <section className="overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-sm">
      <header className="border-b border-orange-100 bg-orange-50/70 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-sm font-semibold text-orange-800 hover:text-orange-950"
          >
            <ArrowLeft size={17} />
            पुस्तक सूची
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeFontSize(-1)}
              disabled={fontSize <= MIN_FONT_SIZE}
              aria-label="फ़ॉन्ट छोटा करें"
              className="rounded-lg border border-orange-200 bg-white p-2 disabled:opacity-40"
            >
              <Minus size={17} />
            </button>

            <span className="min-w-12 text-center text-sm font-semibold">
              {fontSize}px
            </span>

            <button
              type="button"
              onClick={() => changeFontSize(1)}
              disabled={fontSize >= MAX_FONT_SIZE}
              aria-label="फ़ॉन्ट बड़ा करें"
              className="rounded-lg border border-orange-200 bg-white p-2 disabled:opacity-40"
            >
              <Plus size={17} />
            </button>
          </div>
        </div>

        <h1 className="mt-5 text-2xl font-bold leading-tight text-stone-900 sm:text-3xl">
          {book.title}
        </h1>

        {book.author && (
          <p className="mt-2 text-sm text-stone-600">{book.author}</p>
        )}

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs text-stone-500">
            <span>पढ़ने की प्रगति</span>
            <span>{progress}%</span>
          </div>

          <div
            className="h-2 overflow-hidden rounded-full bg-orange-100"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-orange-700 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </header>

      <div className="grid md:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="border-b border-orange-100 bg-[#FFFDF9] md:border-b-0 md:border-r">
          <button
            type="button"
            onClick={() => setShowContents((value) => !value)}
            className="flex w-full items-center justify-between p-4 text-left font-bold text-stone-800"
          >
            <span className="inline-flex items-center gap-2">
              <List size={18} />
              विषय-सूची
            </span>
            <span className="text-xs text-stone-500">
              {showContents ? "छिपाएँ" : "दिखाएँ"}
            </span>
          </button>

          {showContents && (
            <nav className="max-h-[65vh] overflow-y-auto px-3 pb-4">
              {chapters.map((chapter, index) => (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => goToChapter(index)}
                  aria-current={chapterIndex === index ? "page" : undefined}
                  className={`mb-1 w-full rounded-lg px-3 py-2.5 text-left text-sm leading-5 transition ${
                    chapterIndex === index
                      ? "bg-orange-100 font-bold text-orange-900"
                      : "text-stone-600 hover:bg-orange-50"
                  }`}
                >
                  <span className="mr-2 text-xs text-stone-400">
                    {index + 1}.
                  </span>
                  {chapter.title}
                </button>
              ))}
            </nav>
          )}
        </aside>

        <article className="min-w-0 p-5 sm:p-8 lg:p-10">
          <div className="mb-7 border-b border-orange-100 pb-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">
              अध्याय {chapterIndex + 1} / {chapters.length}
            </p>

            <h2 className="mt-2 text-2xl font-bold leading-snug text-stone-900">
              {currentChapter.title}
            </h2>
          </div>

          <div
            className="reader-content max-w-none break-words leading-[1.95] text-stone-800 [&_a]:text-orange-800 [&_blockquote]:my-5 [&_blockquote]:border-l-4 [&_blockquote]:border-orange-300 [&_blockquote]:pl-4 [&_h2]:mb-4 [&_h2]:mt-8 [&_h2]:font-bold [&_h3]:mb-3 [&_h3]:mt-6 [&_h3]:font-bold [&_li]:my-2 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-5 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6"
            style={{ fontSize: `${fontSize}px` }}
            dangerouslySetInnerHTML={{
              __html: currentChapter.contentHtml,
            }}
          />

          <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-orange-100 pt-6">
            <button
              type="button"
              onClick={() => goToChapter(chapterIndex - 1)}
              disabled={chapterIndex === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-orange-200 px-4 py-2.5 text-sm font-semibold text-orange-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft size={17} />
              पिछला अध्याय
            </button>

            <button
              type="button"
              onClick={() => goToChapter(chapterIndex + 1)}
              disabled={chapterIndex === chapters.length - 1}
              className="inline-flex items-center gap-2 rounded-lg bg-orange-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              अगला अध्याय
              <ArrowRight size={17} />
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
