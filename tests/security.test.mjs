import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (file) =>
  fs.readFileSync(path.join(process.cwd(), file), 'utf8');

test('admin authorization is backed by the current admin_profiles row', () => {
  const schema = read('supabase/schema.sql');
  const migration = read(
    'supabase/migrations/20261206013000_secure_admin_authorization.sql'
  );
  const authorization = read('src/lib/auth/require-admin.ts');
  const adminPage = read('src/app/admin/page.tsx');
  const broadcastRoute = read('src/app/api/broadcast/route.ts');

  for (const sql of [schema, migration]) {
    assert.match(sql, /SECURITY DEFINER\s+SET search_path = ''/i);
    assert.match(sql, /profile\.id = \(SELECT auth\.uid\(\)\)/i);
    assert.match(sql, /profile\.role = 'ADMIN'/i);
    assert.doesNotMatch(sql, /USING\s*\(true\)|WITH CHECK\s*\(true\)/i);
    for (const table of [
      'members',
      'announcements',
      'educational_resources',
      'proposals',
      'admin_profiles',
      'broadcast_logs',
      'audit_logs',
    ]) {
      assert.match(
        sql,
        new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`, 'i')
      );
    }
    assert.match(sql, /AS RESTRICTIVE FOR SELECT TO anon, authenticated/i);
    assert.match(sql, /portal_storage_write_boundary/i);
    assert.match(sql, /'announcement-media', 'announcement-media', false/i);
    assert.match(sql, /'educational-pdfs', 'educational-pdfs', false/i);
  }

  assert.match(authorization, /supabase\.auth\.getUser\(\)/);
  assert.match(authorization, /\.from\('admin_profiles'\)/);
  assert.match(authorization, /\.eq\('role', 'ADMIN'\)/);
  assert.match(adminPage, /requireAdmin\(\)/);
  assert.match(broadcastRoute, /requireAdmin\(\)/);
  assert.doesNotMatch(broadcastRoute, /admin_users/);
});

test('draft storage objects are private and public links are short-lived', () => {
  const schema = read('supabase/schema.sql');
  const migration = read(
    'supabase/migrations/20261206013000_secure_admin_authorization.sql'
  );
  const storageAssets = read('src/lib/storage-assets.ts');
  const cmsFiles = [
    'src/components/admin/AnnouncementsCMS.tsx',
    'src/components/admin/EducationalResourcesCMS.tsx',
    'src/components/admin/ProposalCMS.tsx',
  ];

  for (const sql of [schema, migration]) {
    assert.match(sql, /public\.is_admin\(\)/);
    assert.match(sql, /announcement\.status = 'PUBLISHED'/);
    assert.match(sql, /resource\.status = 'PUBLISHED'/);
    assert.match(sql, /proposal\.status = 'PUBLISHED'/);
    assert.match(sql, /public = false/i);
  }

  assert.match(storageAssets, /createSignedUrl\(path, SIGNED_URL_EXPIRY_SECONDS\)/);
  assert.match(storageAssets, /const SIGNED_URL_EXPIRY_SECONDS = 60 \* 60/);
  for (const file of cmsFiles) {
    assert.match(read(file), /createSignedUrl\(/);
    assert.doesNotMatch(read(file), /getPublicUrl\(/);
  }
});
