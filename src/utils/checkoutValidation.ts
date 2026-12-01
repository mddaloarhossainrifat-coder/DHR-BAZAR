import { Language } from '../types';

const BANGLA_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/**
 * Converts Bangla numerals (০-৯) to ASCII digits without altering punctuation.
 */
export function normalizeNumericChars(raw: string): string {
  return (raw || '').replace(/[০-৯]/g, (ch) => BANGLA_DIGIT_MAP[ch] ?? ch);
}

/**
 * Normalizes Bangladesh mobile numbers from 01XXXXXXXXX, +8801XXXXXXXXX, or 8801XXXXXXXXX
 * into a clean 11-digit local mobile string starting with `01` when complete.
 */
export function normalizeBdPhone(raw: string): string {
  const ascii = normalizeNumericChars(raw);
  const digits = ascii.replace(/[^0-9]/g, '');
  if (digits.startsWith('88001') && digits.length === 14) {
    return digits.slice(3);
  }
  if (digits.startsWith('8801')) {
    return digits.slice(2);
  }
  return digits;
}

export interface FieldValidationResult {
  valid: boolean;
  normalized: string;
  error: string;
}

/**
 * Validates customer name:
 * - Accepts legitimate Bangla (\u0980-\u09FF), Latin letters, spaces, dots, hyphens, apostrophes
 * - Rejects empty/whitespace, < 2 letter characters, or digits/symbols only
 */
export function validateCustomerName(raw: string, lang: Language = 'bn'): FieldValidationResult {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      error: lang === 'bn' ? 'অনুগ্রহ করে আপনার পুরো নাম লিখুন।' : 'Please enter your full name.',
    };
  }
  // Must contain at least 2 actual letters (Bangla or English)
  const letters = trimmed.match(/[\u0980-\u09FFA-Za-z]/g) || [];
  // Disallow control chars or obvious gibberish-only digits/symbols
  const hasDisallowedChars = /[<>{}\[\]=+*/\\|~`^$%@#]/.test(trimmed);
  if (letters.length < 2 || hasDisallowedChars) {
    return {
      valid: false,
      normalized: trimmed,
      error:
        lang === 'bn'
          ? 'সঠিক নাম লিখুন (কমপক্ষে ২টি বাংলা বা ইংরেজি অক্ষর)।'
          : 'Please enter a valid name (at least 2 letters).',
    };
  }
  return {
    valid: true,
    normalized: trimmed,
    error: '',
  };
}

/**
 * Validates Bangladesh mobile numbers:
 * Accepts 01XXXXXXXXX, +8801XXXXXXXXX, 8801XXXXXXXXX where operator digit is 3–9.
 */
export function validateBdPhone(raw: string, lang: Language = 'bn'): FieldValidationResult {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      error: lang === 'bn' ? 'সঠিক ১১ সংখ্যার নম্বর দিন।' : 'Please enter your mobile number.',
    };
  }
  const normalized = normalizeBdPhone(trimmed);
  const bdRegex = /^01[3-9]\d{8}$/;
  if (!bdRegex.test(normalized)) {
    const isShort = normalized.length > 0 && normalized.length < 11;
    const errorBn = isShort
      ? 'সঠিক ১১ সংখ্যার নম্বর দিন (যেমন: 017XXXXXXXX)।'
      : 'মোবাইল নম্বরটি সঠিক নয় (013–019 দিয়ে শুরু ১১ সংখ্যা দিন)।';
    const errorEn = isShort
      ? 'Enter a complete 11-digit mobile number (e.g. 017XXXXXXXX).'
      : 'Mobile number is invalid (must start with 013–019, 11 digits).';
    return {
      valid: false,
      normalized,
      error: lang === 'bn' ? errorBn : errorEn,
    };
  }
  return {
    valid: true,
    normalized,
    error: '',
  };
}

export function validateDetailedAddress(raw: string, lang: Language = 'bn'): FieldValidationResult {
  const trimmed = (raw || '').trim();
  if (trimmed.length < 4) {
    return {
      valid: false,
      normalized: trimmed,
      error:
        lang === 'bn'
          ? 'বিস্তারিত বাসা, রোড নম্বর বা এলাকার তথ্য দিন।'
          : 'Please enter your detailed house/road address.',
    };
  }
  return {
    valid: true,
    normalized: trimmed,
    error: '',
  };
}
