import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import en from "./locales/en.json";
import fr from "./locales/fr.json";

i18n
  .use(LanguageDetector)
  .use(initReactI18next);

void i18n.init({
    resources: {
      en: { translation: en },
      fr: { translation: fr },
    },
    fallbackLng: "en",
    supportedLngs: ["en", "fr"],
    // Browsers report regional codes ("fr-FR", "fr-CA"); Safari reports
    // nothing else. Only the language part selects a translation here.
    load: "languageOnly",
    nonExplicitSupportedLngs: true,
    detection: {
      // No "htmlTag": index.html is served with lang="en" to everyone, and an
      // exact "en" would win over a regional code such as "fr-FR". The locale
      // in the URL is applied by the router, not detected here.
      order: ["querystring", "localStorage", "sessionStorage", "navigator"],
      caches: ["localStorage"],
      // "fr-FR" is detected, used and stored as "fr".
      convertDetectedLanguage: (language: string) => language.split("-")[0] ?? language,
    },
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
