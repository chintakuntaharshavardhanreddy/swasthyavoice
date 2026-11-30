import type { LanguageCode, LanguageOption } from '../types/consultation.ts';

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    bcp47: 'te-IN',
    isPrimary: true,
    sampleGreeting: 'నమస్కారం, మీ సమస్యను చెప్పండి.',
  },
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    bcp47: 'en-IN',
    isPrimary: true,
    sampleGreeting: 'Hello, please tell me what symptoms you are experiencing.',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    bcp47: 'hi-IN',
    sampleGreeting: 'नमस्ते, कृपया अपने लक्षण बताएं।',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    bcp47: 'ta-IN',
    sampleGreeting: 'வணக்கம், உங்கள் அறிகுறிகளைக் கூறுங்கள்.',
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    bcp47: 'kn-IN',
    sampleGreeting: 'ನಮಸ್ಕಾರ, ದಯವಿಟ್ಟು ನಿಮ್ಮ ಲಕ್ಷಣಗಳನ್ನು ತಿಳಿಸಿ.',
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    bcp47: 'ml-IN',
    sampleGreeting: 'നമസ്കാരം, നിങ്ങളുടെ ലക്ഷണങ്ങൾ പറയൂ.',
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    bcp47: 'mr-IN',
    sampleGreeting: 'नमस्कार, कृपया तुमची लक्षणे सांगा.',
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    bcp47: 'bn-IN',
    sampleGreeting: 'নমস্কার, অনুগ্রহ করে আপনার উপসর্গগুলো বলুন।',
  },
];

export const LANGUAGE_MAP: Record<LanguageCode, LanguageOption> = SUPPORTED_LANGUAGES.reduce(
  (acc, lang) => {
    acc[lang.code] = lang;
    return acc;
  },
  {} as Record<LanguageCode, LanguageOption>,
);

export function getLanguageLabel(code: LanguageCode): string {
  const lang = LANGUAGE_MAP[code];
  return lang ? `${lang.name} (${lang.nativeName})` : code;
}

export function getLanguageShortName(code: LanguageCode): string {
  return LANGUAGE_MAP[code]?.name ?? code;
}

export function isValidLanguageCode(code: unknown): code is LanguageCode {
  return typeof code === 'string' && code in LANGUAGE_MAP;
}
