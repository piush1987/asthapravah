
import { useEffect } from "react";

// ======================================================
// SECTION 1: GOOGLE TRANSLATE COMPONENT
// Browser में Language Selector दिखाना
// ======================================================

export default function GoogleTranslate() {
  useEffect(() => {
    // ==================================================
    // SECTION 2: GOOGLE TRANSLATE INITIALIZATION
    // Google Translate Widget Initialize करना
    // ==================================================

    window.googleTranslateElementInit = () => {
      if (
        !window.google ||
        !window.google.translate ||
        !window.google.translate.TranslateElement
      ) {
        return;
      }

      const container = document.getElementById(
        "google_translate_element"
      );

      if (!container || container.dataset.initialized === "true") {
        return;
      }

      new window.google.translate.TranslateElement(
        {
          pageLanguage: "hi",
          autoDisplay: false
        },
        "google_translate_element"
      );

      container.dataset.initialized = "true";

      // ==================================================
      // SECTION 3: LANGUAGE DROPDOWN SIZE
      // Dropdown की Width और Height नियंत्रित करना
      // ==================================================

      const applyDropdownStyle = () => {
        const dropdown = container.querySelector(".goog-te-combo");

        if (!dropdown) return;

        dropdown.style.setProperty("display", "block", "important");
        dropdown.style.setProperty("width", "145px", "important");
        dropdown.style.setProperty("min-width", "145px", "important");
        dropdown.style.setProperty("max-width", "145px", "important");
        dropdown.style.setProperty("height", "36px", "important");
        dropdown.style.setProperty("margin", "0", "important");
        dropdown.style.setProperty("box-sizing", "border-box", "important");
        dropdown.style.setProperty("font-size", "12px", "important");

        // Google Translate Gadget को Horizontal Layout देना
        const gadget = container.querySelector(".goog-te-gadget");

        if (gadget) {
          gadget.style.setProperty("display", "flex", "important");
          gadget.style.setProperty("align-items", "center", "important");
          gadget.style.setProperty("flex-direction", "row", "important");
          gadget.style.setProperty("flex-wrap", "nowrap", "important");
          gadget.style.setProperty("gap", "8px", "important");
          gadget.style.setProperty("white-space", "nowrap", "important");
        }
      };

      // Dropdown बनने के बाद Styling लागू करना
      applyDropdownStyle();
      window.setTimeout(applyDropdownStyle, 500);
      window.setTimeout(applyDropdownStyle, 1500);
    };

    // ==================================================
    // SECTION 4: GOOGLE TRANSLATE SCRIPT
    // Script Load करना या पहले से Loaded Script इस्तेमाल करना
    // ==================================================

    let script = document.getElementById("google-translate-script");

    if (!script) {
      script = document.createElement("script");
      script.id = "google-translate-script";
      script.src =
        "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
      script.async = true;

      document.body.appendChild(script);
    } else if (window.google?.translate?.TranslateElement) {
      window.googleTranslateElementInit();
    }

    // Component Cleanup
    return () => {
      delete window.googleTranslateElementInit;
    };
  }, []);

  // ==================================================
  // SECTION 5: LANGUAGE SELECTOR HTML
  // ==================================================

  return (
    <div className="google-translate-wrapper" aria-label="भाषा चुनें">
      <div id="google_translate_element" />
    </div>
  );
}
