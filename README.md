# JU Students Prosperity Party — Public Website & Admin System

Complete Next.js 14 (App Router) + TypeScript + Tailwind CSS + Zod + Supabase application for the **JU Students Prosperity Party**, featuring a public informational website, voluntary student membership request portal, and a completely separate protected administrative management system.

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Initialize Supabase:**
   - Create a project on [Supabase](https://supabase.com).
   - For a **new empty project**, run `supabase/schema.sql` in the Supabase **SQL Editor** as the project owner (`postgres`).
   - For an **existing installation**, back up the database, then run `supabase/migrations/20261206013000_secure_admin_authorization.sql` in the SQL Editor as the project owner (`postgres`). Do not rerun the full schema against production.
   - The migration preserves table data, replaces application RLS policies, converts existing Supabase public asset URLs to object paths, and makes both Storage buckets private. Published assets are served through one-hour signed URLs.

3. **Provision the first administrator:**
   - In Supabase **Authentication → Users → Add user**, create the account.
   - Using the trusted SQL Editor as the project owner, explicitly allowlist that account (replace the email and display name):
     ```sql
     INSERT INTO public.admin_profiles (id, email, full_name, role)
     SELECT id, email, 'Chapter Administrator', 'ADMIN'
     FROM auth.users
     WHERE email = 'admin@example.com'
     ON CONFLICT (id) DO UPDATE
     SET email = EXCLUDED.email,
         full_name = EXCLUDED.full_name,
         role = 'ADMIN';
     ```
   - Application users cannot insert, update, or delete administrator profiles. To revoke access, delete the profile row; the next database/API authorization check will deny admin operations.
   - Do not enable public self-signup unless the application needs ordinary user accounts. Authentication alone does not grant administrator access.

4. **Configure environment variables:**
   ```bash
   cp .env.local.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_TELEGRAM_URL`, and `NEXT_PUBLIC_FACEBOOK_URL`.

5. **Run tests & start locally:**
   ```bash
   npm test
   npm run typecheck
   npm run lint
   npm run build
   npm run dev
   ```
   - Public Website: `http://localhost:3000`
   - Admin Login & Dashboard: `http://localhost:3000/login` and `http://localhost:3000/admin`

## Security deployment notes

- The `anon` key is intended for browser use; never put the Supabase service-role key in `NEXT_PUBLIC_*` variables or client code. This application does not require the service-role key for its admin features.
- CMS database writes and Storage operations are made with the signed-in user's session and enforced by RLS. Only rows in `admin_profiles` with role `ADMIN` pass admin checks.
- Published assets can be read through signed URLs for up to one hour. Unpublishing or deleting an asset prevents new signed URLs; already-issued URLs remain valid until they expire.
- The repository security tests are regression checks over policy and authorization source. They do not replace running the migration and testing RLS against a local or staging Supabase project.
