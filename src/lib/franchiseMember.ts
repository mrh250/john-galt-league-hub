import { supabase } from './supabase';

export type MemberStatus = 'pending' | 'approved';

export interface FranchiseMember {
  email: string;
  franchise_id: string;
  manager_name: string;
  is_commissioner: boolean;
  status: MemberStatus;
  claimed_at?: string;
}

export interface FranchiseMembersState {
  /** Only populated with all rows for commissioners; regular users only receive their own row. */
  members: FranchiseMember[];
  myMember: FranchiseMember | null;
  approvedFranchiseIds: string[];
  tableMissing: boolean;
  error: string | null;
}

export async function fetchFranchiseMembers(userEmail: string): Promise<FranchiseMembersState> {
  if (!supabase) {
    return {
      members: [],
      myMember: null,
      approvedFranchiseIds: [],
      tableMissing: false,
      error: null,
    };
  }

  const [membersRes, approvedRes] = await Promise.all([
    supabase
      .from('franchise_members')
      .select('email, franchise_id, manager_name, is_commissioner, status, claimed_at'),
    supabase.rpc('get_approved_franchise_ids'),
  ]);

  if (membersRes.error) {
    const msg = membersRes.error.message || '';
    if (membersRes.error.code === '42P01' || msg.toLowerCase().includes('does not exist')) {
      return {
        members: [],
        myMember: null,
        approvedFranchiseIds: [],
        tableMissing: true,
        error: null,
      };
    }
    return {
      members: [],
      myMember: null,
      approvedFranchiseIds: [],
      tableMissing: false,
      error: msg,
    };
  }

  const members = ((membersRes.data || []) as Array<Partial<FranchiseMember>>).map((m) => ({
    email: m.email || '',
    franchise_id: m.franchise_id || '',
    manager_name: m.manager_name || '',
    is_commissioner: Boolean(m.is_commissioner),
    status: (m.status as MemberStatus) || 'approved',
    claimed_at: m.claimed_at,
  }));

  const normalized = userEmail.trim().toLowerCase();
  const myMember =
    members.find((m) => m.email.trim().toLowerCase() === normalized) || null;

  let approvedFranchiseIds: string[] = [];
  if (!approvedRes.error && Array.isArray(approvedRes.data)) {
    approvedFranchiseIds = (approvedRes.data as Array<{ franchise_id: string }>).map(
      (r) => r.franchise_id
    );
  } else {
    approvedFranchiseIds = members
      .filter((m) => m.status === 'approved')
      .map((m) => m.franchise_id);
  }

  return {
    members,
    myMember,
    approvedFranchiseIds,
    tableMissing: false,
    error: null,
  };
}

export async function requestFranchiseClaim(
  userEmail: string,
  franchiseId: string,
  managerName: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { error } = await supabase.from('franchise_members').insert({
    email: userEmail.trim().toLowerCase(),
    franchise_id: franchiseId,
    manager_name: managerName,
    is_commissioner: false,
    status: 'pending',
  });

  if (error) {
    if (error.code === '23505') {
      return {
        error: 'A request for your email already exists, or that franchise is already approved.',
      };
    }
    return { error: error.message };
  }
  return { error: null };
}

export async function approveFranchiseMember(email: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('franchise_members')
    .update({ status: 'approved' })
    .eq('email', email.trim().toLowerCase());

  if (error) {
    if (error.code === '23505') {
      return { error: 'Another account is already approved for this franchise.' };
    }
    return { error: error.message };
  }
  return { error: null };
}

export async function rejectFranchiseMember(email: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('franchise_members')
    .delete()
    .eq('email', email.trim().toLowerCase());

  return { error: error ? error.message : null };
}

export async function fetchPrivateLeagueData(): Promise<unknown | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.storage.from('league-data').download('league-data.json');
  if (error || !data) return null;
  try {
    const text = await data.text();
    return JSON.parse(text);
  } catch {
    return null;
  }
}
