import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Lock,
  Plus,
  Trash2,
  Unlock,
  Vote,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { fireBroadcastConfetti } from '../../utils/confetti';
import { AnimatedNumber } from '../AnimatedNumber';

interface Props {
  userEmail: string;
  userDisplayName: string;
  myFranchiseId: string | null;
  isCommissioner: boolean;
}

interface PollRow {
  id: string;
  title: string;
  description: string | null;
  options: string[];
  is_open: boolean;
  created_by_email: string;
  created_at: string;
}

interface PollVoteRow {
  id: string;
  poll_id: string;
  franchise_id: string;
  manager_name: string;
  option_index: number;
  updated_at: string;
}

export const LeaguePollsView: React.FC<Props> = ({
  userEmail,
  userDisplayName,
  myFranchiseId,
  isCommissioner,
}) => {
  const [polls, setPolls] = useState<PollRow[]>([]);
  const [votes, setVotes] = useState<PollVoteRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [tableMissing, setTableMissing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Commissioner create-poll state
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [optionsText, setOptionsText] = useState('Yes — Approve\nNo — Keep Current Rule');
  const [creating, setCreating] = useState(false);
  const [votingPollId, setVotingPollId] = useState<string | null>(null);

  const loadData = async () => {
    if (!supabase) return;
    setLoading(true);
    setTableMissing(false);
    setErrorMsg(null);

    const [pollsRes, votesRes] = await Promise.all([
      supabase.from('league_polls').select('*').order('created_at', { ascending: false }),
      supabase.from('league_poll_votes').select('*'),
    ]);

    if (pollsRes.error) {
      if (
        pollsRes.error.code === '42P01' ||
        pollsRes.error.message.toLowerCase().includes('does not exist')
      ) {
        setTableMissing(true);
      } else {
        setErrorMsg(pollsRes.error.message);
      }
    } else if (pollsRes.data) {
      setPolls(pollsRes.data as PollRow[]);
    }

    if (!votesRes.error && votesRes.data) {
      setVotes(votesRes.data as PollVoteRow[]);
    }

    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !isCommissioner) return;
    const opts = optionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!title.trim() || opts.length < 2) {
      setErrorMsg('Enter a poll title and at least 2 options (one per line).');
      return;
    }

    setCreating(true);
    setErrorMsg(null);
    const { error } = await supabase.from('league_polls').insert({
      title: title.trim(),
      description: description.trim() || null,
      options: opts,
      is_open: true,
      created_by_email: userEmail,
    });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setTitle('');
      setDescription('');
      setOptionsText('Yes — Approve\nNo — Keep Current Rule');
      setShowCreate(false);
      await loadData();
    }
    setCreating(false);
  };

  const handleVote = async (pollId: string, optionIndex: number) => {
    if (!supabase || !myFranchiseId) return;
    setVotingPollId(pollId);
    setErrorMsg(null);
    const { error } = await supabase.from('league_poll_votes').upsert(
      {
        poll_id: pollId,
        franchise_id: myFranchiseId,
        manager_name: userDisplayName,
        option_index: optionIndex,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'poll_id,franchise_id' }
    );
    if (error) {
      setErrorMsg(error.message);
    } else {
      fireBroadcastConfetti('vote');
      await loadData();
    }
    setVotingPollId(null);
  };

  const handleTogglePollOpen = async (poll: PollRow) => {
    if (!supabase || !isCommissioner) return;
    const { error } = await supabase
      .from('league_polls')
      .update({ is_open: !poll.is_open })
      .eq('id', poll.id);
    if (error) setErrorMsg(error.message);
    else await loadData();
  };

  const handleDeletePoll = async (pollId: string) => {
    if (!supabase || !isCommissioner) return;
    const { error } = await supabase.from('league_polls').delete().eq('id', pollId);
    if (error) setErrorMsg(error.message);
    else await loadData();
  };

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              <Vote className="h-3.5 w-3.5 text-amber-400" />
              Official League Governance • 1 Vote Per Franchise
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              League Polls &amp; Rule Votes
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Vote on draft dates, rule proposals, and offseason changes. Every approved franchise
              gets exactly one verified ballot enforced at the database level.
            </p>
          </div>

          {isCommissioner && !tableMissing && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              {showCreate ? 'Cancel' : 'New Poll'}
            </button>
          )}
        </div>
      </section>

      {tableMissing && (
        <div className="broadcast-card border-amber-400/35 bg-amber-500/10 p-5 text-sm text-amber-200">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            One-Time Supabase Table Setup Needed
          </div>
          <p className="mt-2 text-xs leading-relaxed text-amber-100/90">
            Run <code className="rounded bg-black/40 px-1.5 py-0.5">supabase/league_community_tables.sql</code>{' '}
            in your Supabase SQL Editor, then refresh this page.
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {isCommissioner && showCreate && (
        <form onSubmit={handleCreatePoll} className="broadcast-card space-y-4 p-5">
          <div className="flex items-center gap-2 text-amber-300">
            <Crown className="h-4 w-4" />
            <h3 className="font-display text-xl font-bold uppercase text-white">
              Create League Poll
            </h3>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Proposal / Question
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Move 2027 Draft to Labor Day Sunday?"
              className="w-full rounded-xl border border-white/10 bg-[#090c10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Details (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context, majority threshold, or effective season..."
              className="w-full rounded-xl border border-white/10 bg-[#090c10] px-3.5 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Options (One per line)
            </label>
            <textarea
              rows={4}
              required
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#090c10] px-3.5 py-2 font-mono text-xs text-white outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {creating ? 'Publishing...' : 'Publish Poll'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="broadcast-card space-y-4 p-5">
              <div className="skeleton-shimmer h-5 w-28 rounded-full" />
              <div className="skeleton-shimmer h-7 w-3/4 rounded" />
              <div className="space-y-2.5 pt-2">
                <div className="skeleton-shimmer h-12 w-full rounded-xl" />
                <div className="skeleton-shimmer h-12 w-full rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : polls.length === 0 ? (
        <div className="broadcast-card p-8 text-center">
          <Vote className="mx-auto h-8 w-8 text-zinc-600" />
          <p className="mt-3 text-sm font-semibold text-zinc-300">No active polls yet.</p>
          <p className="mt-1 text-xs text-zinc-500">
            {isCommissioner
              ? 'Click "New Poll" above to put a rule change or draft date up for a league vote.'
              : 'When the Commissioner posts a rule vote or draft poll, it will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {polls.map((poll, pollIdx) => {
            const pollVotes = votes.filter((v) => v.poll_id === poll.id);
            const myVote = pollVotes.find((v) => v.franchise_id === myFranchiseId);
            const totalVotes = pollVotes.length;

            return (
              <div
                key={poll.id}
                style={{ '--stagger-index': pollIdx } as React.CSSProperties}
                className="animate-card-stagger broadcast-card broadcast-card-lift flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            poll.is_open
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-zinc-700/40 text-zinc-400'
                          }`}
                        >
                          {poll.is_open ? <Unlock className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                          {poll.is_open ? 'Voting Open' : 'Closed'}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-500">
                          {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide text-white">
                        {poll.title}
                      </h3>
                      {poll.description && (
                        <p className="mt-1 text-xs text-zinc-400">{poll.description}</p>
                      )}
                    </div>

                    {isCommissioner && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleTogglePollOpen(poll)}
                          title={poll.is_open ? 'Close voting' : 'Re-open voting'}
                          className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                        >
                          {poll.is_open ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePoll(poll.id)}
                          title="Delete poll"
                          className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {poll.options.map((opt, idx) => {
                      const optVotes = pollVotes.filter((v) => v.option_index === idx);
                      const pct = totalVotes > 0 ? Math.round((optVotes.length / totalVotes) * 100) : 0;
                      const isMine = myVote?.option_index === idx;
                      const canVote = Boolean(poll.is_open && myFranchiseId);

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!canVote || votingPollId === poll.id}
                          onClick={() => handleVote(poll.id, idx)}
                          className={`relative w-full overflow-hidden rounded-xl border p-3 text-left transition ${
                            isMine
                              ? 'border-emerald-400/60 bg-emerald-500/10'
                              : 'border-white/10 bg-[#090c10]/70 hover:border-white/25'
                          } disabled:cursor-default`}
                        >
                          <div
                            className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-700 ease-out ${
                              isMine ? 'bg-emerald-500/20' : 'bg-white/[0.05]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                          <div className="relative flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {isMine && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                              <span className="text-sm font-semibold text-white">{opt}</span>
                            </div>
                            <span className="font-mono text-xs font-bold text-amber-300">
                              {optVotes.length} (<AnimatedNumber value={pct} suffix="%" />)
                            </span>
                          </div>
                          {optVotes.length > 0 && (
                            <div className="relative mt-1.5 flex flex-wrap gap-1">
                              {optVotes.map((v) => (
                                <span
                                  key={v.id}
                                  className="rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-zinc-400"
                                >
                                  {v.manager_name}
                                </span>
                              ))}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 border-t border-white/5 pt-2.5 text-[11px] text-zinc-500">
                  {myVote
                    ? `Your franchise voted for "${poll.options[myVote.option_index]}"${poll.is_open ? ' — click another option to change your vote.' : '.'}`
                    : poll.is_open
                      ? 'Click an option above to cast your franchise vote.'
                      : 'Voting is closed.'}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
