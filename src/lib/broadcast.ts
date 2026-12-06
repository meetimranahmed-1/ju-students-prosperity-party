export type DeviceOS = 'ios' | 'android' | 'desktop';

export interface SmsBatch {
  batchIndex: number;
  start: number;
  end: number;
  phones: string[];
  uri: string;
}

export interface MailtoBatch {
  batchIndex: number;
  start: number;
  end: number;
  emails: string[];
  uri: string;
}

export const SMS_CARRIER_BATCH_SIZE = 15;
export const MAILTO_MAX_URI_LENGTH = 1800;

/**
 * Detects whether the current client is iOS, Android, or Desktop
 * so native `sms:` deep links use the right query separator (`&` vs `?`).
 */
export function detectDeviceOS(): DeviceOS {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';

  if (
    /iPad|iPhone|iPod/i.test(ua) ||
    (platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  ) {
    return 'ios';
  }

  if (/Android/i.test(ua)) {
    return 'android';
  }

  return 'desktop';
}

export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  if (chunkSize <= 0) return [items];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

/**
 * Builds OS-aware native `sms:` deep links batched into 15 numbers per chunk
 * so Ethio telecom and Safaricom Ethiopia do not block large group SMS threads.
 *  - iOS: `sms:+2519...,+2517...&body=...`
 *  - Android / Desktop: `sms:+2519...,+2517...?body=...`
 */
export function buildSmsBatches(
  phones: string[],
  message: string,
  os: DeviceOS,
  batchSize = SMS_CARRIER_BATCH_SIZE
): SmsBatch[] {
  const uniquePhones = Array.from(new Set(phones.filter(Boolean)));
  if (uniquePhones.length === 0) return [];

  const chunks = chunkArray(uniquePhones, batchSize);
  const separator = os === 'ios' ? '&' : '?';
  const encodedBody = encodeURIComponent(message);

  return chunks.map((chunk, idx) => {
    const start = idx * batchSize + 1;
    const end = start + chunk.length - 1;
    const recipients = chunk.join(',');
    const uri = `sms:${recipients}${separator}body=${encodedBody}`;

    return {
      batchIndex: idx + 1,
      start,
      end,
      phones: chunk,
      uri,
    };
  });
}

/**
 * Builds privacy-preserving `mailto:?bcc=...&subject=...&body=...` URIs,
 * automatically splitting into safe chunks if the total URI length exceeds browser limits.
 */
export function buildMailtoBatches(
  emails: string[],
  subject: string,
  body: string,
  maxUriLength = MAILTO_MAX_URI_LENGTH
): MailtoBatch[] {
  const uniqueEmails = Array.from(new Set(emails.filter(Boolean)));
  if (uniqueEmails.length === 0) return [];

  const encodedSubject = encodeURIComponent(subject);
  const encodedBody = encodeURIComponent(body);
  const basePrefix = 'mailto:?bcc=';
  const suffix = `&subject=${encodedSubject}&body=${encodedBody}`;

  const batches: MailtoBatch[] = [];
  let currentGroup: string[] = [];
  let runningOffset = 1;

  for (const email of uniqueEmails) {
    const candidateGroup = [...currentGroup, email];
    const candidateUri = `${basePrefix}${encodeURIComponent(
      candidateGroup.join(',')
    )}${suffix}`;

    if (currentGroup.length > 0 && candidateUri.length > maxUriLength) {
      const start = runningOffset;
      const end = start + currentGroup.length - 1;
      batches.push({
        batchIndex: batches.length + 1,
        start,
        end,
        emails: currentGroup,
        uri: `${basePrefix}${encodeURIComponent(currentGroup.join(','))}${suffix}`,
      });
      runningOffset = end + 1;
      currentGroup = [email];
    } else {
      currentGroup = candidateGroup;
    }
  }

  if (currentGroup.length > 0) {
    const start = runningOffset;
    const end = start + currentGroup.length - 1;
    batches.push({
      batchIndex: batches.length + 1,
      start,
      end,
      emails: currentGroup,
      uri: `${basePrefix}${encodeURIComponent(currentGroup.join(','))}${suffix}`,
    });
  }

  return batches;
}
