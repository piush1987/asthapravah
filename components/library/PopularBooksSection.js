
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BookOpen, LoaderCircle } from "lucide-react";

function getBookHref(book) {
  if (book.accessMode === "internal_reader") {
    return book.readUrl || `/library/read/${encodeURIComponent(book.id)}`;
  }

  if (book.accessMode === "external_link") {
    return book.externalReadUrl || "";
  }

  return "";
}

function getAccessLabel(book) {
  return book.accessMode === "internal_reader"
    ? { hi: "वेबसाइट पर पढ़ें", en: "Read on AsthaPravah" }
    : { hi: "मूल वेबसाइट पर पढ़ें", en: "Read on source website" };
}

export default function PopularBooksSection({
  language = "hi",
  title,
  subtitle,
}) {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const isHindi = language !== "en";

  useEffect(() => {
    let active = true;

    async function loadBooks() {
      try {
        setLoading(true);
        setError(false);

        const response = await fetch("/api/library?view=homepage");
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || "Unable to load books.");
        }

        if (!active) return;

        const validBooks = (data.books || []).filter((book) => {
          if (!book || !book.id || !book.title) return false;

          if (book.accessMode === "internal_reader") {
            return Boolean(book.readUrl);
          }

          if (book.accessMode === "external_link") {
            return Boolean(book.externalReadUrl);
          }

          return false;
        });

        const internalBooks = validBooks.filter(
          (book) => book.accessMode === "internal_reader"
        );

        setBooks(internalBooks.length > 0 ? internalBooks : validBooks);
      } catch (err) {
        console.error("Popular Books Error:", err);

        if (active) {
          setBooks([]);
          setError(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadBooks();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <section className="py-10" aria-live="polite">
        <div className="flex justify-center py-8">
          <LoaderCircle className="h-7 w-7 animate-spin text-orange-700" />
        </div>
      </section>
    );
  }

  if (error || books.length === 0) return null;

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-orange-700">
              {isHindi ? "पुस्तकालय" : "Library"}
            </p>

            <h2 className="text-2xl font-bold text-stone-900 sm:text-3xl">
              {title || (isHindi ? "लोकप्रिय पुस्तकें" : "Popular Books")}
            </h2>

            {subtitle && (
              <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
                {subtitle}
              </p>
            )}
          </div>

          <Link
            href="/library"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-orange-800 hover:text-orange-950"
          >
            {isHindi ? "सभी पुस्तकें" : "All Books"}
            <ArrowUpRight size={17} />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {books.slice(0, 4).map((book) => {
            const href = getBookHref(book);
            const accessLabel = getAccessLabel(book);
            const isInternal = book.accessMode === "internal_reader";

            if (!href) return null;

            const cardContent = (
              <>
                <div className="relative aspect-[3/4] overflow-hidden rounded-t-2xl bg-orange-50">
                  {book.coverUrl ? (
                    <Image
                      src={book.coverUrl}
                      alt={book.title}
                      fill
                      sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
                      loading="lazy"
                      unoptimized
                      referrerPolicy="no-referrer"
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-orange-800">
                      <BookOpen size={38} />
                      <span className="px-3 text-center text-xs font-semibold">
                        AsthaPravah
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-3 sm:p-4">
                  <h3 className="line-clamp-2 min-h-10 text-sm font-bold leading-5 text-stone-900 sm:text-base">
                    {book.title}
                  </h3>

                  {book.author && (
                    <p className="mt-1 line-clamp-1 text-xs text-stone-500">
                      {book.author}
                    </p>
                  )}

                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-orange-800">
                    {isHindi ? accessLabel.hi : accessLabel.en}
                    <ArrowUpRight size={14} />
                  </span>
                </div>
              </>
            );

            return isInternal ? (
              <Link
                key={book.id}
                href={href}
                className="group min-w-0 overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                {cardContent}
              </Link>
            ) : (
              <a
                key={book.id}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="group min-w-0 overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                {cardContent}
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
