import { createClient } from '@/lib/supabase/server';

export class AdminAuthorizationError extends Error {
  constructor(public readonly status: 401 | 403) {
    super(status === 401 ? 'Authentication required.' : 'Administrator access required.');
    this.name = 'AdminAuthorizationError';
  }
}

export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AdminAuthorizationError(401);
  }

  const { data: adminProfile, error: profileError } = await supabase
    .from('admin_profiles')
    .select('id')
    .eq('id', user.id)
    .eq('role', 'ADMIN')
    .maybeSingle();

  if (profileError) {
    throw new Error(`Failed to verify administrator access: ${profileError.message}`);
  }

  if (!adminProfile) {
    throw new AdminAuthorizationError(403);
  }

  return { supabase, user };
}
