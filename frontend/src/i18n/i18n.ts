import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import HttpBackend from 'i18next-http-backend'

i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: 'ru',
    supportedLngs: ['ru', 'en', 'de'],
    defaultNS: 'common',
    ns: ['common', 'auth', 'property', 'booking', 'chat', 'analytics'],
    backend: {
      loadPath: '/locales/{{lng}}/{{ns}}.json',
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'rentfolio_lang',
    },
    interpolation: {
      escapeValue: false, // React сам экранирует
    },
    react: {
      useSuspense: true,
    },
  })

export default i18n
