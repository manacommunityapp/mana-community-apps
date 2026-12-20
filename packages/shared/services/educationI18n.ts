import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type EducationLocale = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'mr';

export const EDUCATION_LOCALES: { code: EducationLocale; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'mr', label: 'मराठी' },
];

const MESSAGES: Record<EducationLocale, Record<string, string>> = {
  en: { title: 'Mana Education', diary: 'Digital Diary', gallery: 'Event Gallery', modules: 'SaaS Module Gating', microsite: 'Guest Micro-site' },
  te: { title: 'మన ఎడ్యుకేషన్', diary: 'డిజిటల్ డైరీ', gallery: 'ఈవెంట్ గ్యాలరీ', modules: 'SaaS మాడ్యూల్స్', microsite: 'పబ్లిక్ మైక్రో-సైట్' },
  hi: { title: 'मना एजुकेशन', diary: 'डिजिटल डायरी', gallery: 'इवेंट गैलरी', modules: 'SaaS मॉड्यूल', microsite: 'पब्लिक माइक्रो-साइट' },
  ta: { title: 'மனா கல்வி', diary: 'டிஜிட்டல் டைரி', gallery: 'நிகழ்வு காட்சியகம்', modules: 'SaaS தொகுதிகள்', microsite: 'பொது மைக்ரோ-தளம்' },
  kn: { title: 'ಮನ ಶಿಕ್ಷಣ', diary: 'ಡಿಜಿಟಲ್ ಡೈರಿ', gallery: 'ಕಾರ್ಯಕ್ರಮ ಗ್ಯಾಲರಿ', modules: 'SaaS ಮಾಡ್ಯೂಲ್‌ಗಳು', microsite: 'ಸಾರ್ವಜನಿಕ ಮೈಕ್ರೋ-ಸೈಟ್' },
  mr: { title: 'मना एज्युकेशन', diary: 'डिजिटल डायरी', gallery: 'कार्यक्रम गॅलरी', modules: 'SaaS मॉड्यूल्स', microsite: 'पब्लिक मायक्रो-साइट' },
};

const STORAGE_KEY = 'mana.education.locale.v1';

export function useEducationI18n() {
  const [locale, setLocaleState] = useState<EducationLocale>('en');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved && saved in MESSAGES) setLocaleState(saved as EducationLocale);
      })
      .catch(() => {});
  }, []);

  const setLocale = (next: EducationLocale) => {
    setLocaleState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  };

  const t = (key: string) => MESSAGES[locale]?.[key] ?? MESSAGES.en[key] ?? key;

  return { locale, setLocale, t };
}
