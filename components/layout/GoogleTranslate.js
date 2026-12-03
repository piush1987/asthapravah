
import { useEffect } from "react";

export default function GoogleTranslate() {
  useEffect(() => {
    const container = document.getElementById(
      "google_translate_element"
    );

    if (!container) return;

    let observer;

    const applyDropdownStyle = () => {
      const dropdown = container.querySelector(".goog-te-combo");
      const gadget = container.querySelector(".goog-te-gadget");

      if (dropdown) {
        dropdown.style.setProperty("display", "block", "important");
        dropdown.style.setProperty("width", "145px", "important");
        dropdown.style.setProperty("min-width", "145px", "important");
        dropdown.style.setProperty("max-width", "145px", "important");
        dropdown.style.setProperty("height", "36px", "important");
        dropdown.style.setProperty("margin", "0", "important");
        dropdown.style.setProperty("box-sizing", "border-box", "important");
        dropdown.style.setProperty("font-size", "12px", "important");
      }

      if (gadget) {
        gadget.style.setProperty("display", "flex", "important");
        gadget.style.setProperty("align-items", "center", "important");
        gadget.style.setProperty("flex-direction", "row", "important");
        gadget.style.setProperty("flex-wrap", "nowrap", "important");
        gadget.style.setProperty("gap", "8px", "important");
        gadget.style.setProperty("white-space", "nowrap", "important");
      }
    };

    const initializeGoogleTranslate = () => {
      if (
        !window.google?.translate?.TranslateElement ||
        container.dataset.initialized === "true"
      ) {
        return;
      }

      try {
        observer = new MutationObserver(applyDropdownStyle);

        observer.observe(container, {
          childList: true,
          subtree: true
        });

        new window.google.translate.TranslateElement(
          {
            pageLanguage: "hi",
            autoDisplay: false
          },
          "google_translate_element"
        );

        container.dataset.initialized = "true";

        applyDropdownStyle();
      } catch (error) {
        console.error("Google Translate initialization failed:", error);
      }
    };

    // Google callback
    window.googleTranslateElementInit = initializeGoogleTranslate;

    // Google already available
    if (window.google?.translate?.TranslateElement) {
      initializeGoogleTranslate();
    } else {
      let script = document.getElementById("google-translate-script");

      // Load Google Translate script only once
      if (!script) {
        script = document.createElement("script");
        script.id = "google-translate-script";
        script.src =
          "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
        script.async = true;

        document.body.appendChild(script);
      }
    }

    return () => {
      observer?.disconnect();

      if (
        window.googleTranslateElementInit === initializeGoogleTranslate
      ) {
        delete window.googleTranslateElementInit;
      }
    };
  }, []);

  return (
    <div
      className="google-translate-wrapper shrink-0"
      aria-label="भाषा चुनें"
    >
      <div id="google_translate_element" />
    </div>
  );
}
