import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function normalizeEthiopianPhone(rawInput) {
  const cleaned = String(rawInput || '').replace(/[\s\-().]/g, '');
  if (!cleaned) return { valid: false, error: 'Phone number is required.' };
  let local = '';
  if (/^\+251[79]\d{8}$/.test(cleaned)) local = cleaned.slice(4);
  else if (/^00251[79]\d{8}$/.test(cleaned)) local = cleaned.slice(5);
  else if (/^251[79]\d{8}$/.test(cleaned)) local = cleaned.slice(3);
  else if (/^0[79]\d{8}$/.test(cleaned)) local = cleaned.slice(1);
  else if (/^[79]\d{8}$/.test(cleaned)) local = cleaned;
  else {
    return {
      valid: false,
      error: 'Enter a valid Ethiopian mobile number (Ethio telecom 09/+2519 or Safaricom 07/+2517).',
    };
  }
  const carrier = local.startsWith('9') ? 'Ethio telecom' : 'Safaricom Ethiopia';
  return { valid: true, normalized: `+251${local}`, carrier };
}

function buildSmsBatches(phones, message, os, batchSize = 15) {
  const unique = Array.from(new Set(phones.filter(Boolean)));
  if (!unique.length) return [];
  const sep = os === 'ios' ? '&' : '?';
  const body = encodeURIComponent(message);
  const batches = [];
  for (let i = 0; i < unique.length; i += batchSize) {
    const chunk = unique.slice(i, i + batchSize);
    batches.push({
      batchIndex: batches.length + 1,
      start: i + 1,
      end: i + chunk.length,
      phones: chunk,
      uri: `sms:${chunk.join(',')}${sep}body=${body}`,
    });
  }
  return batches;
}

function buildMailtoBatches(emails, subject, body, maxUriLength = 1800) {
  const unique = Array.from(new Set(emails.filter(Boolean)));
  if (!unique.length) return [];
  const suffix = `&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const batches = [];
  let current = [];
  let offset = 1;
  for (const email of unique) {
    const candidate = [...current, email];
    const uri = `mailto:?bcc=${encodeURIComponent(candidate.join(','))}${suffix}`;
    if (current.length > 0 && uri.length > maxUriLength) {
      batches.push({
        batchIndex: batches.length + 1,
        start: offset,
        end: offset + current.length - 1,
        emails: current,
        uri: `mailto:?bcc=${encodeURIComponent(current.join(','))}${suffix}`,
      });
      offset += current.length;
      current = [email];
    } else {
      current = candidate;
    }
  }
  if (current.length) {
    batches.push({
      batchIndex: batches.length + 1,
      start: offset,
      end: offset + current.length - 1,
      emails: current,
      uri: `mailto:?bcc=${encodeURIComponent(current.join(','))}${suffix}`,
    });
  }
  return batches;
}

test('Ethiopian phone normalization handles Ethio telecom & Safaricom formats', () => {
  const r1 = normalizeEthiopianPhone('0911 22 33 44');
  assert.equal(r1.valid, true);
  assert.equal(r1.normalized, '+251911223344');
  assert.equal(r1.carrier, 'Ethio telecom');

  const r2 = normalizeEthiopianPhone('0712-345-678');
  assert.equal(r2.valid, true);
  assert.equal(r2.normalized, '+251712345678');
  assert.equal(r2.carrier, 'Safaricom Ethiopia');

  assert.equal(normalizeEthiopianPhone('0811223344').valid, false);
  assert.equal(normalizeEthiopianPhone('091122').valid, false);
});

test('SMS batch builder enforces 15-number carrier batches and OS separators', () => {
  const phones = Array.from({ length: 32 }, (_, i) => `+2519110000${String(i).padStart(2, '0')}`);

  const androidBatches = buildSmsBatches(phones, 'Hello JU!', 'android', 15);
  assert.equal(androidBatches.length, 3);
  assert.equal(androidBatches[0].phones.length, 15);
  assert.equal(androidBatches[2].phones.length, 2);
  assert.ok(androidBatches[0].uri.includes('?body=Hello%20JU!'));

  const iosBatches = buildSmsBatches(phones, 'Hello JU!', 'ios', 15);
  assert.ok(iosBatches[0].uri.includes('&body=Hello%20JU!'));
});

test('Mailto BCC builder chunks safely when URI exceeds max length', () => {
  const emails = Array.from({ length: 80 }, (_, i) => `student${i}@ju-campus.example.edu.et`);
  const batches = buildMailtoBatches(emails, 'Subject', 'Body text', 600);
  assert.ok(batches.length > 1);
  for (const b of batches) {
    assert.ok(b.uri.startsWith('mailto:?bcc='));
    assert.ok(b.uri.length <= 600);
  }
});

test('Repository contains 14 exact departments, RLS schema, 3D logo, and GravityEngine', () => {
  const typesSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/types.ts'), 'utf8');
  const requiredDepartments = [
    'Architecture and Urban Planning',
    'Civil Engineering',
    'Hydraulics and Water Resources Engineering (HWRE)',
    'Water Supply and Environmental Engineering (WSEE)',
    'Computer Science (CS)',
    'Information Science (IS)',
    'Information Technology (IT)',
    'Software Engineering',
    'Electrical and Computer Engineering (ECE)',
    'Mechanical Engineering',
    'Material Science and Engineering',
    'Biomedical Engineering',
    'Chemical Engineering',
    'Aviation Science and Aerospace Engineering',
  ];
  for (const dept of requiredDepartments) {
    assert.ok(typesSrc.includes(dept), `Missing department: ${dept}`);
  }

  const schemaSql = fs.readFileSync(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8');
  for (const tbl of ['members', 'announcements', 'proposals', 'educational_resources', 'broadcast_logs', 'admin_profiles', 'audit_logs']) {
    assert.ok(schemaSql.includes(`CREATE TABLE IF NOT EXISTS public.${tbl}`), `Missing table: ${tbl}`);
    assert.ok(schemaSql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY`), `Missing RLS: ${tbl}`);
  }

  assert.ok(fs.existsSync(path.join(process.cwd(), 'public/images/prosperity-logo.png')), 'Missing prosperity-logo.png');

  const gravitySrc = fs.readFileSync(path.join(process.cwd(), 'src/components/motion/GravityEngine.tsx'), 'utf8');
  for (const sym of ['GravityProvider', 'MagneticLink', 'MagneticButton', 'GravityElement', 'ParallaxSection', 'FloatingLogo', 'useReducedMotion']) {
    assert.ok(gravitySrc.includes(sym), `Missing GravityEngine symbol: ${sym}`);
  }

  const logo3dSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/motion/Interactive3DLogo.tsx'), 'utf8');
  assert.ok(logo3dSrc.includes('isWebGLSupported'), 'Missing WebGL fallback check');
});
