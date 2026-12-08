
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import InlineBookReader from "@/components/library/InlineBookReader";
import { LIBRARY_CATEGORIES, LIBRARY_LANGUAGES } from "@/data/library/categories";

const PAGE_SIZE = 24;

const CATEGORY_LABELS = {
  hi: Object.fromEntries(
    LIBRARY_CATEGORIES.map((item) => [item.id, item.label.hi])
  ),
  en: Object.fromEntries(
    LIBRARY_CATEGORIES.map((item) => [item.id, item.label.en])
  ),
};

function isInternalBook(book) {
  return book?.accessMode === "internal_reader" && book?.canRead === true;
}

function isExternalBook(book) {
  if (
    book?.accessMode !== "external_link" ||
    typeof book.externalReadUrl !== "string"
  ) {
    return false;
  }

  try {
    const url = new URL(book.externalReadUrl);

    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function getBookOrder(book) {
  const value = Number(book.displayOrder);
  return Number.isFinite(value) ? value : 999999;
}

function getDownloads(book) {
  if (!isInternalBook(book) || !book.canDownload) return [];

  return ["pdf", "epub", "txt"]
    .filter((format) => {
      const item = book.downloads?.[format];

      if (!item || item.available !== true || item.downloadAllowed !== true) {
        return false;
      }

      try {
        const url = new URL(item.url);
        return url.protocol === "https:";
      } catch {
        return false;
      }
    })
    .map((format) => ({
      format,
      url: book.downloads[format].url,
    }));
}

export default function LibraryPage() {
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [language, setLanguage] = useState("all");
  const [accessMode, setAccessMode] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedBookId, setSelectedBookId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCatalogue() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/library", {
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || "Catalogue load failed.");
        }

        const eligibleBooks = (data.books || []).filter(
          (book) => isInternalBook(book) || isExternalBook(book)
        );

        setBooks(eligibleBooks);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "पुस्तक सूची लोड नहीं हो सकी।");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadCatalogue();

    return () => controller.abort();
  }, []);

  const sortedBooks = useMemo(() => {
    return [...books].sort((a, b) => {
      const accessA = isInternalBook(a) ? 0 : 1;
      const accessB = isInternalBook(b) ? 0 : 1;

      if (accessA !== accessB) return accessA - accessB;

      const orderDifference = getBookOrder(a) - getBookOrder(b);

      if (orderDifference !== 0) return orderDifference;

      return String(a.title || "").localeCompare(
        String(b.title || ""),
        "hi"
      );
    });
  }, [books]);

  const filteredBooks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    return sortedBooks.filter((book) => {
      const searchableText = [
        book.title,
        book.titleEn,
        book.author,
        book.description,
        book.descriptionEn,
        ...(Array.isArray(book.authors) ? book.authors : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase();

      return (
        (!query || searchableText.includes(query)) &&
        (category === "all" ||
          book.category === category ||
          book.categoryId === category ||
          book.categories?.includes(category)) &&
        (language === "all" || book.language === language) &&
        (accessMode === "all" || book.accessMode === accessMode)
      );
    });
  }, [sortedBooks, search, category, language, accessMode]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredBooks.length / PAGE_SIZE)
  );

  const visibleBooks = filteredBooks.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  function changeFilter(setter, value) {
    setter(value);
    setPage(1);
  }

  if (selectedBookId) {
    return (
      <main className="min-h-screen bg-[#FFFDF9] px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <InlineBookReader
            bookId={selectedBookId}
            onClose={() => setSelectedBookId(null)}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FFFDF9] text-stone-800">
      <section className="bg-gradient-to-br from-orange-100 via-amber-50 to-[#FFFDF9] px-5 py-14 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <Link
            href="/"
            className="mb-5 inline-block text-sm font-semibold text-orange-800 hover:text-orange-600"
          >
            ← मुख्य पृष्ठ
          </Link>

          <p className="mb-3 font-semibold tracking-wide text-orange-700">
            ASTHA PRAVAH LIBRARY
          </p>

          <h1 className="text-3xl font-bold leading-tight sm:text-5xl">
            भारतीय साहित्य और ज्ञान का संग्रह
          </h1>

          <p className="mt-4 max-w-3xl text-base leading-7 text-stone-600">
            धर्म, भक्ति, दर्शन, इतिहास और साहित्य की पुस्तकें खोजें।
            AsthaPravah Reader की पुस्तकें पहले और सत्यापित मूल स्रोत
            की वेबसाइट पर उपलब्ध पुस्तकें उसके बाद दिखाई जाती हैं।
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="mb-8 rounded-2xl border border-orange-100 bg-white p-4 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="search"
              value={search}
              onChange={(event) => changeFilter(setSearch, event.target.value)}
              placeholder="पुस्तक, लेखक या विषय खोजें..."
              className="w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-4 py-3 outline-none focus:border-orange-500"
            />

            <select
              value={category}
              onChange={(event) => changeFilter(setCategory, event.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-4 py-3"
            >
              <option value="all">सभी श्रेणियाँ</option>
              {LIBRARY_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label.hi}
                </option>
              ))}
            </select>

            <select
              value={language}
              onChange={(event) => changeFilter(setLanguage, event.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-4 py-3"
            >
              <option value="all">सभी भाषाएँ</option>
              {LIBRARY_LANGUAGES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label.hi}
                </option>
              ))}
            </select>

            <select
              value={accessMode}
              onChange={(event) => changeFilter(setAccessMode, event.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-4 py-3"
            >
              <option value="all">सभी प्रकार</option>
              <option value="internal_reader">AsthaPravah Reader</option>
              <option value="external_link">मूल वेबसाइट पर पढ़ें</option>
            </select>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">पुस्तक संग्रह</h2>
          <p className="text-sm text-stone-500">
            {filteredBooks.length} पुस्तकें
          </p>
        </div>

        {loading && (
          <p className="py-12 text-center text-stone-500">
            पुस्तकें लोड हो रही हैं...
          </p>
        )}

        {!loading && error && (
          <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>
        )}

        {!loading && !error && visibleBooks.length === 0 && (
          <div className="rounded-2xl border border-dashed border-orange-200 bg-white p-12 text-center">
            <div className="mb-4 text-5xl text-orange-700">ॐ</div>
            <h3 className="text-xl font-bold">
              अभी कोई पुस्तक उपलब्ध नहीं है
            </h3>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-stone-500">
              यहाँ केवल पूर्ण और सत्यापित रूप से पढ़ने योग्य पुस्तकें दिखाई जाती हैं।
            </p>
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleBooks.map((book) => {
            const internal = isInternalBook(book);
            const downloads = getDownloads(book);

            return (
              <article
                key={book.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="relative flex h-48 items-center justify-center bg-gradient-to-br from-orange-100 to-amber-50 p-5">
                  {book.coverUrl ? (
                    <Image
                      src={book.coverUrl}
                      alt={book.title}
                      fill
                      sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 25vw"
                      loading="lazy"
                      unoptimized
                      referrerPolicy="no-referrer"
                      className="object-contain p-5"
                    />
                  ) : (
                    <div className="flex h-28 w-24 items-center justify-center rounded-lg border border-orange-200 bg-white text-4xl text-orange-700 shadow-sm">
                      ॐ
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <p className="mb-2 text-xs font-semibold text-orange-700">
                    {CATEGORY_LABELS.hi[book.category] ||
                      CATEGORY_LABELS.hi[book.categoryId] ||
                      "साहित्य"}
                  </p>

                  <h3 className="text-lg font-bold leading-7">
                    {book.title}
                  </h3>

                  <p className="mt-1 text-sm text-stone-500">
                    {book.author || "अज्ञात लेखक"}
                  </p>

                  {book.description && (
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-stone-600">
                      {book.description}
                    </p>
                  )}

                  <div className="mt-auto pt-5">
                    {internal ? (
                      <button
                        type="button"
                        onClick={() => setSelectedBookId(book.id)}
                        className="mb-2 block w-full rounded-lg bg-orange-700 px-4 py-2.5 text-center font-semibold text-white hover:bg-orange-800"
                      >
                        AsthaPravah में पढ़ें
                      </button>
                    ) : (
                      <a
                        href={book.externalReadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mb-2 block w-full rounded-lg bg-orange-700 px-4 py-2.5 text-center font-semibold text-white hover:bg-orange-800"
                      >
                        मूल वेबसाइट पर पढ़ें ↗
                      </a>
                    )}

                    {downloads.map((download) => (
                      <a
                        key={download.format}
                        href={download.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mb-2 block rounded-lg border border-orange-200 px-4 py-2 text-center text-sm font-semibold text-orange-800 hover:bg-orange-50"
                      >
                        {download.format.toUpperCase()} डाउनलोड
                      </a>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {!loading && !error && filteredBooks.length > PAGE_SIZE && (
          <div className="mt-10 flex items-center justify-center gap-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-lg border border-orange-200 px-4 py-2 disabled:opacity-40"
            >
              पिछला
            </button>

            <span className="text-sm text-stone-600">
              {page} / {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-orange-200 px-4 py-2 disabled:opacity-40"
            >
              अगला
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
