
import siteConfig from "@/data/siteConfig";

export default function SiteFooter() {
  const { footer } = siteConfig;

  return (
    <footer className="mt-0 border-t border-stone-700 bg-stone-900 text-stone-200">

      <div className="container py-8">

        {/* FOOTER MAIN THREE-COLUMN LAYOUT */}
        <div className="grid grid-cols-1 items-center gap-7 text-center md:grid-cols-3 md:gap-4">

          {/* LEFT: INSPIRATION */}
          <div className="md:text-left">
            <h3 className="text-sm font-semibold text-amber-400">
              {footer.inspiration.title}
            </h3>

            <p className="mt-2 text-sm text-stone-300">
              {footer.inspiration.text}
            </p>
          </div>

          {/* CENTER: COPYRIGHT */}
          <div className="md:text-center">
            <h3 className="text-sm text-stone-400">
              {footer.copyright.title}
            </h3>

            <p className="mt-2 text-sm text-stone-300">
              ©{footer.copyright.year} {footer.copyright.name},{" "}
              {footer.copyright.text}
            </p>
          </div>

          {/* RIGHT: DESIGN CREDIT */}
          <div className="md:text-right">
            <p className="text-xs text-stone-400">
              {footer.designCredit.title}
            </p>

            <p className="mt-2 text-sm font-semibold text-amber-400">
              {footer.designCredit.name}
            </p>
          </div>

        </div>

      </div>
    </footer>
  );
}
