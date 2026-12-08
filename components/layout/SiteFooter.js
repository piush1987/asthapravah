
import siteConfig from "@/data/siteConfig";

export default function SiteFooter() {
  const { footer } = siteConfig;

  return (
    <footer className="mt-0 border-t border-[#b58b43]/60 bg-[#351d20] text-[#fff8e9]">
      <div className="container py-8">

        {/* FOOTER MAIN THREE-COLUMN LAYOUT */}
        <div className="grid grid-cols-1 items-center gap-7 text-center md:grid-cols-3 md:gap-4">

          {/* LEFT: INSPIRATION */}
          <div className="md:text-left">
            <h3 className="text-base font-semibold text-[#e8c77e]">
              {footer.inspiration.title}
            </h3>

            <p className="mt-2 text-base text-[#f0e5d2]">
              {footer.inspiration.text}
            </p>
          </div>

          {/* CENTER: COPYRIGHT */}
          <div className="md:text-center">
            <h3 className="text-base text-[#d9c6a0]">
              {footer.copyright.title}
            </h3>

            <p className="mt-2 text-base text-[#f0e5d2]">
              ©{footer.copyright.year} {footer.copyright.name},{" "}
              {footer.copyright.text}
            </p>
          </div>

          {/* RIGHT: DESIGN CREDIT */}
          <div className="md:text-right">
            <p className="text-sm text-[#d9c6a0]">
              {footer.designCredit.title}
            </p>

            <p className="mt-2 text-base font-semibold text-[#e8c77e]">
              {footer.designCredit.name}
            </p>
          </div>

        </div>
      </div>
    </footer>
  );
}
