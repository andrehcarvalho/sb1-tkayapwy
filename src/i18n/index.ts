import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
 
// Import translation files
import enCommon from '../locales/en/common.json'
import ptCommon from '../locales/pt/common.json'
import esCommon from '../locales/es/common.json'

const resources = {
  en: {
    common: enCommon
  },
  pt: {
    common: ptCommon
  },
  es: {
    common: esCommon
  }
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    // lng: 'pt', // Let LanguageDetector set the initial language
    fallbackLng: 'en',
    supportedLngs: ['pt', 'en', 'es'],
    debug: false,
    
    // Language detection options
    detection: {
      order: ['querystring', 'localStorage', 'navigator', 'htmlTag'],
      lookupQuerystring: 'lang',
      lookupLocalStorage: 'i18nextLng',
      caches: ['localStorage'],
      // Custom language mapping to base language codes
      convertDetectedLng: (lng: string) => {
        const lowerLng = lng.toLowerCase();
        if (lowerLng.startsWith('pt')) return 'pt';
        if (lowerLng.startsWith('en')) return 'en';
        if (lowerLng.startsWith('es')) return 'es';
        return 'pt'; // Default to pt if not recognized
      }
    },

    interpolation: {
      escapeValue: false // React already does escaping
    },

    defaultNS: 'common', // Default namespace
    ns: ['common'], // All namespaces to load
    load: 'currentOnly' // Only load the current language
  })

export default i18n