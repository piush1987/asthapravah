
import { useRouter } from "next/router";
import Head from "next/head";
import Link from "next/link";
import InlineBookReader from "@/components/library/InlineBookReader";

export default function LibraryReadPage() {
  const router = useRouter();

  const queryId = router.query.id;

  const bookId =
    router.isReady &&
    typeof queryId === "string" &&
    /^[a-zA-Z0-9_-]{1,150}$/.test(queryId)
      ? queryId
      : "";

  return (
    <>
      <Head>
        <title>पुस्तक Reader | AsthaPravah</title>
        <meta
          name="robots"
          content="noindex, nofollow"
        />
      </Head>

      <main className="min-h-screen bg-[#FFFDF9] px-4 py-6 text-stone-800 sm:px-8 sm:py-10">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/library"
              className="text-sm font-semibold text-orange-800 hover:text-orange-950"
            >
              ← पुस्तक सूची पर वापस जाएँ
            </Link>

            <Link
              href="/"
              className="text-sm font-semibold text-stone-500 hover:text-orange-800"
            >
              AsthaPravah Home
            </Link>
          </div>

          {!router.isReady ? (
            <div className="rounded-2xl border border-orange-100 bg-white p-10 text-center text-stone-500">
              Reader लोड हो रहा है...
            </div>
          ) : !bookId ? (
            <div className="rounded-2xl border border-red-100 bg-white p-8">
              <h1 className="text-xl font-bold text-red-700">
                अमान्य पुस्तक लिंक
              </h1>
              <p className="mt-2 text-sm text-stone-600">
                इस पुस्तक का पहचान क्रमांक सही नहीं है।
              </p>
              <Link
                href="/library"
                className="mt-5 inline-flex rounded-lg bg-orange-700 px-5 py-2.5 font-semibold text-white"
              >
                पुस्तक सूची खोलें
              </Link>
            </div>
          ) : (
            <InlineBookReader
              key={bookId}
              bookId={bookId}
              onClose={() => router.push("/library")}
            />
          )}
        </div>
      </main>
    </>
  );
}
