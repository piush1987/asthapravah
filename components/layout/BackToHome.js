
import Link from "next/link";
import { useRouter } from "next/router";
import { ArrowLeft, Home } from "lucide-react";

export default function BackToHome() {
  const router = useRouter();

  // Homepage पर यह बटन दिखाई नहीं देगा।
  const currentPath = router.asPath.split("?")[0];

  if (currentPath === "/") {
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-5 pt-5 sm:px-8 lg:px-10">
      <Link
        href="/"
        aria-label="मुख्य पृष्ठ पर वापस जाएँ"
        className="group inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-5 py-2.5 text-sm font-bold text-orange-800 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-orange-400 hover:bg-orange-50 hover:shadow-md"
      >
        <ArrowLeft
          size={17}
          className="transition-transform group-hover:-translate-x-1"
        />

        <Home size={16} />

        <span>मुख्य पृष्ठ पर वापस जाएँ</span>
      </Link>
    </div>
  );
}
