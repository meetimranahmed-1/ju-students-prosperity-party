export type EthiopianCarrier = 'Ethio telecom' | 'Safaricom Ethiopia';

export type PhoneNormalizationResult =
  | {
      valid: true;
      normalized: string;
      carrier: EthiopianCarrier;
    }
  | {
      valid: false;
      error: string;
    };

/**
 * Normalizes any Ethiopian mobile number format into canonical E.164 (+2519XXXXXXXX or +2517XXXXXXXX).
 * Accepted inputs:
 *  - 09XXXXXXXX / 07XXXXXXXX
 *  - 9XXXXXXXX / 7XXXXXXXX
 *  - 2519XXXXXXXX / 2517XXXXXXXX
 *  - +2519XXXXXXXX / +2517XXXXXXXX
 *  - 002519XXXXXXXX / 002517XXXXXXXX
 * Spaces, hyphens, and parentheses are automatically stripped.
 */
export function normalizeEthiopianPhone(rawInput: string): PhoneNormalizationResult {
  const cleaned = rawInput.replace(/[\s\-().]/g, '');

  if (!cleaned) {
    return { valid: false, error: 'Phone number is required.' };
  }

  let localNineDigits = '';

  if (/^\+251[79]\d{8}$/.test(cleaned)) {
    localNineDigits = cleaned.slice(4);
  } else if (/^00251[79]\d{8}$/.test(cleaned)) {
    localNineDigits = cleaned.slice(5);
  } else if (/^251[79]\d{8}$/.test(cleaned)) {
    localNineDigits = cleaned.slice(3);
  } else if (/^0[79]\d{8}$/.test(cleaned)) {
    localNineDigits = cleaned.slice(1);
  } else if (/^[79]\d{8}$/.test(cleaned)) {
    localNineDigits = cleaned;
  } else {
    return {
      valid: false,
      error:
        'Enter a valid Ethiopian mobile number (Ethio telecom 09/+2519 or Safaricom 07/+2517).',
    };
  }

  const carrier: EthiopianCarrier =
    localNineDigits.startsWith('9') ? 'Ethio telecom' : 'Safaricom Ethiopia';

  return {
    valid: true,
    normalized: `+251${localNineDigits}`,
    carrier,
  };
}

/**
 * Formats +251911223344 as +251 91 122 3344 for clean UI display.
 */
export function formatEthiopianPhoneDisplay(e164Phone: string): string {
  const match = /^\+251([79]\d)(\d{3})(\d{4})$/.exec(e164Phone);
  if (!match) return e164Phone;
  return `+251 ${match[1]} ${match[2]} ${match[3]}`;
}
