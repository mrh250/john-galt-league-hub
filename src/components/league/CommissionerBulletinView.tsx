import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Crown,
  Megaphone,
  Minus,
  Pin,
  Plus,
  Trash2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Props {
  userDisplayName: string;
  isCommissioner: boolean;
}

interface PowerRankEntry {
  rank: number;
  team: string;
  trend: 'up' | 'down' | 'same';
  blurb: string;
}

interface BulletinPost {
  id: string;
  category: 'announcement' | 'power_rankings' | 'rules' | 'recap';
  title: string;
  body: string;
  rankings: PowerRankEntry[];
  is_pinned: boolean;
  author_name: string;
  created_at: string;
}

const CATEGORY_META: Record<
  BulletinPost['category'],
  { label: string; badgeClass: string }
> = {
  announcement: {
    label: 'Announcement',
    badgeClass: 'border-sky-400/35 bg-sky-500/15 text-sky-300',
  },
  power_rankings: {
    label: 'Power Rankings',
    badgeClass: 'border-amber-400/35 bg-amber-400/15 text-amber-300',
  },
  rules: {
    label: 'Rule Update',
    badgeClass: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
  },
  recap: {
    label: 'Weekly Recap',
    badgeClass: 'border-purple-400/35 bg-purple-500/15 text-purple-300',
  },
};

export const CommissionerBulletinView: React.FC<Props> = ({
  userDisplayName,
  isCommissioner,
}) => {
  const [posts, setPosts] = useState<BulletinPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [tableMissing, setTableMissing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showComposer, setShowComposer] = useState(false);
  const [category, setCategory] = useState<BulletinPost['category']>('announcement');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [rankingsText, setRankingsText] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadPosts = async () => {
    if (!supabase) return;
    setLoading(true);
    setTableMissing(false);
    setErrorMsg(null);

    const { data, error } = await supabase
      .from('commissioner_posts')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      if (error.code === '42P01' || error.message.toLowerCase().includes('does not exist')) {
        setTableMissing(true);
      } else {
        setErrorMsg(error.message);
      }
    } else if (data) {
      setPosts(data as BulletinPost[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const parseRankings = (raw: string): PowerRankEntry[] => {
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const parts = line.split('|').map((s) => s.trim());
        const team = parts[0] || `Team ${idx + 1}`;
        const trendRaw = (parts[1] || 'same').toLowerCase();
        const trend: PowerRankEntry['trend'] =
          trendRaw === 'up' || trendRaw === '+'
            ? 'up'
            : trendRaw === 'down' || trendRaw === '-'
              ? 'down'
              : 'same';
        const blurb = parts.slice(2).join(' | ') || '';
        return { rank: idx + 1, team, trend, blurb };
      });
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !isCommissioner || !title.trim() || !body.trim()) return;
    setSaving(true);
    setErrorMsg(null);

    const rankings = category === 'power_rankings' ? parseRankings(rankingsText) : [];
    const { error } = await supabase.from('commissioner_posts').insert({
      category,
      title: title.trim(),
      body: body.trim(),
      rankings,
      is_pinned: isPinned,
      author_name: userDisplayName,
    });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setTitle('');
      setBody('');
      setRankingsText('');
      setIsPinned(false);
      setShowComposer(false);
      await loadPosts();
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!supabase || !isCommissioner) return;
    const { error } = await supabase.from('commissioner_posts').delete().eq('id', id);
    if (error) setErrorMsg(error.message);
    else await loadPosts();
  };

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
              <Megaphone className="h-3.5 w-3.5 text-emerald-400" />
              Official Front Office Wire
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              Commissioner&apos;s Bulletin
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Draft-day announcements, weekly power rankings, and official league memos—all in one
              place instead of buried in group texts.
            </p>
          </div>

          {isCommissioner && !tableMissing && (
            <button
              type="button"
              onClick={() => setShowComposer((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              {showComposer ? 'Cancel' : 'New Post'}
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

      {isCommissioner && showComposer && (
        <form onSubmit={handlePublish} className="broadcast-card space-y-4 p-5">
          <div className="flex items-center gap-2 text-amber-300">
            <Crown className="h-4 w-4" />
            <h3 className="font-display text-xl font-bold uppercase text-white">
              Publish Front Office Post
            </h3>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-400">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BulletinPost['category'])}
                className="w-full rounded-xl border border-white/10 bg-[#090c10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
              >
                <option value="announcement">Announcement</option>
                <option value="power_rankings">Weekly Power Rankings</option>
                <option value="recap">Weekly Recap</option>
                <option value="rules">Rule Update</option>
              </select>
            </div>
            <div className="flex items-end">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#090c10] px-4 py-2.5 text-xs font-semibold text-zinc-200">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="accent-emerald-500"
                />
                Pin to top of Bulletin
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Headline
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Week 6 Power Rankings — Trade Deadline Heating Up"
              className="w-full rounded-xl border border-white/10 bg-[#090c10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Message
            </label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your league update or intro..."
              className="w-full rounded-xl border border-white/10 bg-[#090c10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>

          {category === 'power_rankings' && (
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-amber-300">
                Power Rankings Rows (Format: Team Name | up/down/same | Short blurb)
              </label>
              <textarea
                rows={6}
                value={rankingsText}
                onChange={(e) => setRankingsText(e.target.value)}
                placeholder={'Addison | up | Averaging 142 pts over the last 3 weeks.\nGarret | same | Still undefeated at home.\nSean | down | Rough bye-week stretch.'}
                className="w-full rounded-xl border border-white/10 bg-[#090c10] px-3.5 py-2 font-mono text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {saving ? 'Publishing...' : 'Publish Post'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="broadcast-card p-8 text-center text-sm text-zinc-400">Loading bulletin...</div>
      ) : posts.length === 0 ? (
        <div className="broadcast-card p-8 text-center">
          <Megaphone className="mx-auto h-8 w-8 text-zinc-600" />
          <p className="mt-3 text-sm font-semibold text-zinc-300">No bulletin posts yet.</p>
          <p className="mt-1 text-xs text-zinc-500">
            {isCommissioner
              ? 'Click "New Post" above to post draft dates, announcements, or weekly power rankings.'
              : 'Check back soon for Commissioner updates and weekly power rankings.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {posts.map((post) => {
            const meta = CATEGORY_META[post.category] || CATEGORY_META.announcement;
            return (
              <article key={post.id} className="broadcast-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {post.is_pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                          <Pin className="h-2.5 w-2.5" /> Pinned
                        </span>
                      )}
                      <span className="font-mono text-[11px] text-zinc-500">
                        {new Date(post.created_at).toLocaleDateString()} • {post.author_name}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide text-white">
                      {post.title}
                    </h3>
                  </div>

                  {isCommissioner && (
                    <button
                      type="button"
                      onClick={() => handleDelete(post.id)}
                      title="Delete post"
                      className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-zinc-300">
                  {post.body}
                </p>

                {Array.isArray(post.rankings) && post.rankings.length > 0 && (
                  <div className="mt-4 divide-y divide-white/5 overflow-hidden rounded-xl border border-white/10 bg-[#090c10]/70">
                    {post.rankings.map((entry) => (
                      <div
                        key={entry.rank}
                        className="flex flex-wrap items-center gap-3 px-4 py-2.5"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 font-mono text-xs font-extrabold text-amber-300">
                          #{entry.rank}
                        </span>
                        <span className="min-w-[120px] font-semibold text-white">{entry.team}</span>
                        <span className="shrink-0">
                          {entry.trend === 'up' ? (
                            <ArrowUp className="h-4 w-4 text-emerald-400" />
                          ) : entry.trend === 'down' ? (
                            <ArrowDown className="h-4 w-4 text-rose-400" />
                          ) : (
                            <Minus className="h-4 w-4 text-zinc-500" />
                          )}
                        </span>
                        {entry.blurb && (
                          <span className="text-xs text-zinc-400">{entry.blurb}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
