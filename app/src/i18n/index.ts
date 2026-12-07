import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';
import { te } from './te';
import { tenglish } from './tenglish';

// Three modes: English (default), Telugu, and Telugu-English mix ("Tenglish").
// Tenglish only overrides playful strings; essential, security and error
// strings always fall back to clear English.
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, te: { translation: te }, tenglish: { translation: tenglish } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
