import { supabase } from './supabase';

export interface FranchiseMember {
  email: string;
  franchise_id: string;
  manager_name: string;
  is_commissioner: boolean;
  claimed_at?: string;
}

export interface FranchiseMembersState {
  members: FranchiseMember[];
  myMember: FranchiseMember | null;
  tableMissing: boolean;
  error: string | null;
}

export async function fetchFranchiseMembers(userEmail: string): Promise<FranchiseMembersState> {
  if (!supabase) {
    return { members: [], myMember: null, tableMissing: false, error: null };
  }

  const { data, error } = await supabase
    .from('franchise_members')
    .select('email, franchise_id, manager_name, is_commissioner, claimed_at');

  if (error) {
    const msg = error.message || '';
    if (error.code === '42P01' || msg.toLowerCase().includes('does not exist')) {
      return { members: [], myMember: null, tableMissing: true, error: null };
    }
    return { members: [], myMember: null, tableMissing: false, error: msg };
  }

  const members = (data || []) as FranchiseMember[];
  const normalized = userEmail.trim().toLowerCase();
  const myMember =
    members.find((m) => m.email.trim().toLowerCase() === normalized) || null;

  return { members, myMember, tableMissing: false, error: null };
}

export async function claimFranchiseForUser(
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
  });

  if (error) {
    if (error.code === '23505') {
      return { error: 'That franchise has already been claimed by another account.' };
    }
    return { error: error.message };
  }
  return { error: null };
}
