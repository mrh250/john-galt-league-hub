import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  ArrowLeftRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarRange,
  ChevronDown,
  ClipboardList,
  Crown,
  Ghost,
  KeyRound,
  LayoutGrid,
  LineChart,
  LogOut,
  Medal,
  Megaphone,
  Menu,
  RefreshCw,
  Send,
  ShieldCheck,
  Shuffle,
  Skull,
  Swords,
  TrendingUp,
  Trophy,
  User,
  UserCheck,
  Vote,
  X,
} from 'lucide-react';
import { SeasonDocument } from './types/league';
import { DEMO_SEASONS } from './data/demoData';
import { SeasonArchiveView } from './components/SeasonArchiveView';
import { KeeperTrackerView } from './components/KeeperTrackerView';
import { SyncStatusPanel } from './components/SyncStatusPanel';
import { RulesView } from './components/RulesView';
import { LeaderboardView } from './components/stats/LeaderboardView';
import { FinishMatrixView } from './components/stats/FinishMatrixView';
import { HeadToHeadView } from './components/stats/HeadToHeadView';
import { RecordBookView } from './components/stats/RecordBookView';
import { KeeperHallOfFameView } from './components/stats/KeeperHallOfFameView';
import { LuckLabView } from './components/stats/LuckLabView';
import { PlayoffVaultView } from './components/stats/PlayoffVaultView';
import { TransactionLedgerView } from './components/stats/TransactionLedgerView';
import { FranchiseSpotlightView } from './components/stats/FranchiseSpotlightView';
import { ChartsView } from './components/stats/ChartsView';
import { ScheduleSwapView } from './components/stats/ScheduleSwapView';
import { TrophyCaseView } from './components/stats/TrophyCaseView';
import { TaleOfTheTapeView } from './components/stats/TaleOfTheTapeView';
import { RookieRegretView } from './components/stats/RookieRegretView';
import { DraftArchiveView } from './components/keepers/DraftArchiveView';
import { KeeperSubmissionsView } from './components/keepers/KeeperSubmissionsView';
import { PreDraftKeeperBoardView } from './components/keepers/PreDraftKeeperBoardView';
import { LeaguePollsView } from './components/league/LeaguePollsView';
import { CommissionerBulletinView } from './components/league/CommissionerBulletinView';
import { SplashLoginGate } from './components/SplashLoginGate';
import { BroadcastTicker } from './components/BroadcastTicker';
import {
  ClaimFranchiseBanner,
  CommissionerApprovalsBanner,
  FranchiseOption,
} from './components/ClaimFranchiseBanner';
import {
  applyFranchiseLineage,
  DEFAULT_LINEAGE_CONFIG,
  FranchiseLineageConfig,
} from './utils/lineage';
import { supabase } from './lib/supabase';
import {
  FranchiseMember,
  fetchFranchiseMembers,
  fetchPrivateLeagueData,
} from './lib/franchiseMember';

type KeepersPageId =
  | 'keepers:tracker'
  | 'keepers:submissions'
  | 'keepers:pre-draft'
  | 'keepers:draft-archive';

type StatsPageId =
  | 'stats:leaderboard'
  | 'stats:finish-matrix'
  | 'stats:h2h'
  | 'stats:tale-of-tape'
  | 'stats:trophy-case'
  | 'stats:rookie-regret'
  | 'stats:charts'
  | 'stats:schedule-swap'
  | 'stats:record-book'
  | 'stats:keeper-hof'
  | 'stats:luck-lab'
  | 'stats:playoff-vault'
  | 'stats:transactions'
  | 'stats:franchise-spotlight';

type LeaguePageId =
  | 'league:bulletin'
  | 'league:polls'
  | 'seasons'
  | 'rules'
  | 'sync';

type TabId = KeepersPageId | StatsPageId | LeaguePageId;

interface DropdownMenuItem<T extends string> {
  id: T;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const KEEPERS_PAGES: DropdownMenuItem<KeepersPageId>[] = [
  {
    id: 'keepers:tracker',
    label: 'Keeper Tracker',
    description: 'Eligible Round 2 veterans, rookie rights, and keeper draft board',
    icon: <ShieldCheck className="h-4 w-4 text-emerald-400" />,
  },
  {
    id: 'keepers:submissions',
    label: 'Keeper Submission Portal',
    description: 'Lock in official draft-day keepers (sealed until reveal)',
    icon: <Send className="h-4 w-4 text-sky-400" />,
  },
  {
    id: 'keepers:pre-draft',
    label: 'Pre-Draft Keeper Board',
    description: 'Round-by-round slotted keepers and unkept draft pool preview',
    icon: <LayoutGrid className="h-4 w-4 text-amber-400" />,
  },
  {
    id: 'keepers:draft-archive',
    label: 'Draft Archive',
    description: 'Year-by-year historical draft boards and pick logs',
    icon: <ClipboardList className="h-4 w-4 text-emerald-400" />,
  },
];

const STATS_PAGES: DropdownMenuItem<StatsPageId>[] = [
  {
    id: 'stats:leaderboard',
    label: 'All-Time Franchise Leaderboard',
    description: 'FPM, podiums, career W-L, All-Play %, and Net Luck',
    icon: <Trophy className="h-4 w-4 text-amber-400" />,
  },
  {
    id: 'stats:trophy-case',
    label: 'Trophy Case & Wall of Shame',
    description: 'Championship banners and Toilet Bowl last-place lore',
    icon: <Skull className="h-4 w-4 text-rose-400" />,
  },
  {
    id: 'stats:tale-of-tape',
    label: 'H2H Tale of the Tape',
    description: 'Side-by-side rivalry boxing card between any two managers',
    icon: <Swords className="h-4 w-4 text-amber-400" />,
  },
  {
    id: 'stats:finish-matrix',
    label: 'Year-by-Year Finish Matrix',
    description: 'Season-by-season final standings grid',
    icon: <CalendarRange className="h-4 w-4 text-emerald-400" />,
  },
  {
    id: 'stats:h2h',
    label: 'Head-to-Head Rivalry Matrix',
    description: 'All-time matchup records between every franchise',
    icon: <Swords className="h-4 w-4 text-sky-400" />,
  },
  {
    id: 'stats:rookie-regret',
    label: 'The One That Got Away',
    description: 'Drafted rookies whose keeper rights were dropped or traded',
    icon: <Ghost className="h-4 w-4 text-rose-400" />,
  },
  {
    id: 'stats:charts',
    label: 'Charts & Trendlines',
    description: 'Interactive FPM trajectories and Luck Quadrant scatter plot',
    icon: <LineChart className="h-4 w-4 text-emerald-400" />,
  },
  {
    id: 'stats:schedule-swap',
    label: 'Schedule Swap Simulator',
    description: 'What-If records if every team played each other’s schedule',
    icon: <Shuffle className="h-4 w-4 text-sky-400" />,
  },
  {
    id: 'stats:record-book',
    label: 'League Record Book',
    description: 'Single-week explosions, blowouts, nail-biters, and streaks',
    icon: <Award className="h-4 w-4 text-amber-400" />,
  },
  {
    id: 'stats:keeper-hof',
    label: 'Keeper Hall of Fame',
    description: 'Longest-held rookie keepers and deepest late-round steals',
    icon: <KeyRound className="h-4 w-4 text-emerald-400" />,
  },
  {
    id: 'stats:luck-lab',
    label: 'Luck & Schedule Lab',
    description: 'Actual wins vs. expected All-Play wins and SOS extremes',
    icon: <TrendingUp className="h-4 w-4 text-sky-400" />,
  },
  {
    id: 'stats:playoff-vault',
    label: 'Playoff & Championship Vault',
    description: 'Postseason win rates, playoff appearances, and title banners',
    icon: <Medal className="h-4 w-4 text-amber-400" />,
  },
  {
    id: 'stats:transactions',
    label: 'Waiver Wire & Trade Ledger',
    description: 'Most active GMs, total adds/drops, and top trade partners',
    icon: <ArrowLeftRight className="h-4 w-4 text-emerald-400" />,
  },
  {
    id: 'stats:franchise-spotlight',
    label: 'Franchise Spotlight',
    description: 'Individual manager career dossier, rivalries, and keeper tree',
    icon: <UserCheck className="h-4 w-4 text-sky-400" />,
  },
];

const LEAGUE_PAGES: DropdownMenuItem<LeaguePageId>[] = [
  {
    id: 'league:bulletin',
    label: "Commissioner's Bulletin",
    description: 'Front office announcements and weekly power rankings',
    icon: <Megaphone className="h-4 w-4 text-amber-400" />,
  },
  {
    id: 'league:polls',
    label: 'League Polls & Rule Votes',
    description: 'Verified 1-vote-per-franchise polls and live tallies',
    icon: <Vote className="h-4 w-4 text-emerald-400" />,
  },
  {
    id: 'seasons',
    label: 'Season Archive',
    description: 'Browse individual season standings, rosters, and matchups',
    icon: <Calendar className="h-4 w-4 text-sky-400" />,
  },
  {
    id: 'rules',
    label: 'League Constitution & Rules',
    description: 'Keeper eligibility, draft slots, and league bylaws',
    icon: <BookOpen className="h-4 w-4 text-amber-400" />,
  },
  {
    id: 'sync',
    label: 'Sync Status',
    description: 'Archive sync health and season data coverage',
    icon: <RefreshCw className="h-4 w-4 text-emerald-400" />,
  },
];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(Boolean(supabase));

  const [activeTab, setActiveTab] = useState<TabId>('keepers:tracker');
  const [openMenu, setOpenMenu] = useState<'keepers' | 'stats' | 'league' | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const navRef = useRef<HTMLElement>(null);

  const [rawSeasons, setRawSeasons] = useState<SeasonDocument[]>(DEMO_SEASONS);
  const [directoryFranchises, setDirectoryFranchises] = useState<FranchiseOption[]>([]);
  const [lineageConfig, setLineageConfig] =
    useState<FranchiseLineageConfig>(DEFAULT_LINEAGE_CONFIG);
  const [dataSource, setDataSource] = useState<'demo' | 'live'>('demo');
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [manualRookieOverrides, setManualRookieOverrides] = useState<Record<string, boolean>>({});

  const [members, setMembers] = useState<FranchiseMember[]>([]);
  const [myMember, setMyMember] = useState<FranchiseMember | null>(null);
  const [approvedFranchiseIds, setApprovedFranchiseIds] = useState<string[]>([]);
  const [membersTableMissing, setMembersTableMissing] = useState<boolean>(false);
  const [membersLoaded, setMembersLoaded] = useState<boolean>(false);

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        const clamped = Math.min(window.scrollY, 320);
        document.documentElement.style.setProperty('--parallax-y', `${clamped}px`);
        rafId = 0;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session);
        setAuthLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const refreshMembers = useCallback(async () => {
    const email = session?.user?.email;
    if (!email) {
      setMembers([]);
      setMyMember(null);
      setApprovedFranchiseIds([]);
      setMembersLoaded(false);
      return;
    }
    const res = await fetchFranchiseMembers(email);
    setMembers(res.members);
    setMyMember(res.myMember);
    setApprovedFranchiseIds(res.approvedFranchiseIds);
    setMembersTableMissing(res.tableMissing);
    setMembersLoaded(true);
  }, [session?.user?.email]);

  useEffect(() => {
    refreshMembers();
  }, [refreshMembers]);

  useEffect(() => {
    const loadStaticConfig = async () => {
      try {
        const [overridesResp, lineageResp, dirResp] = await Promise.all([
          fetch('./data/rookie-overrides.json'),
          fetch('./data/franchise-lineage.json'),
          fetch('./data/franchise-directory.json'),
        ]);
        if (overridesResp.ok) {
          const ov = await overridesResp.json();
          if (ov && typeof ov === 'object') setManualRookieOverrides(ov);
        }
        if (lineageResp.ok) {
          const lin = await lineageResp.json();
          if (lin && Array.isArray(lin.merges)) setLineageConfig(lin);
        }
        if (dirResp.ok) {
          const dir = await dirResp.json();
          if (Array.isArray(dir)) setDirectoryFranchises(dir as FranchiseOption[]);
        }
      } catch {
        // Optional static files
      }
    };
    loadStaticConfig();
  }, []);

  const isApprovedMember = Boolean(
    myMember && (myMember.status === 'approved' || myMember.is_commissioner)
  );

  useEffect(() => {
    let cancelled = false;

    const loadLeagueData = async () => {
      if (session && (isApprovedMember || membersTableMissing)) {
        const privatePayload = (await fetchPrivateLeagueData()) as {
          seasons?: SeasonDocument[];
          syncedAt?: string;
        } | null;
        if (
          !cancelled &&
          privatePayload &&
          Array.isArray(privatePayload.seasons) &&
          privatePayload.seasons.length > 0
        ) {
          setRawSeasons(privatePayload.seasons);
          setSyncedAt(privatePayload.syncedAt || null);
          setDataSource('live');
          return;
        }
      }

      if (session && (isApprovedMember || membersTableMissing)) {
        try {
          const resp = await fetch('./data/league-data.json');
          if (resp.ok) {
            const payload = await resp.json();
            if (!cancelled && Array.isArray(payload.seasons) && payload.seasons.length > 0) {
              setRawSeasons(payload.seasons);
              setSyncedAt(payload.syncedAt || null);
              setDataSource('live');
            }
          }
        } catch {
          // Stay in Demo Mode until private bucket or local JSON is available
        }
      }
    };

    loadLeagueData();
    return () => {
      cancelled = true;
    };
  }, [session, isApprovedMember, membersTableMissing]);

  useEffect(() => {
    if (!openMenu) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const seasons = useMemo(
    () => applyFranchiseLineage(rawSeasons, lineageConfig),
    [rawSeasons, lineageConfig]
  );

  const activeFranchises = useMemo<FranchiseOption[]>(() => {
    if (directoryFranchises.length > 0) {
      return [...directoryFranchises].sort((a, b) => a.managerName.localeCompare(b.managerName));
    }
    if (seasons.length === 0) return [];
    const latest = [...seasons].sort((a, b) => b.season - a.season)[0];
    return latest.teams
      .map((t) => ({
        franchiseId: t.franchiseId,
        managerName: t.managerName,
        teamName: t.teamName,
      }))
      .sort((a, b) => a.managerName.localeCompare(b.managerName));
  }, [directoryFranchises, seasons]);

  const seasonSpan = useMemo(() => {
    if (seasons.length === 0) return '';
    const years = seasons.map((s) => s.season).sort((a, b) => a - b);
    return years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : `${years[0]}`;
  }, [seasons]);

  const managerNames = useMemo(() => {
    if (directoryFranchises.length > 0) {
      return directoryFranchises.map((f) => f.managerName).sort((a, b) => a.localeCompare(b));
    }
    const set = new Set<string>();
    for (const s of seasons) {
      for (const t of s.teams) {
        if (t.managerName && t.managerName !== '--hidden--') {
          set.add(t.managerName);
        }
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [directoryFranchises, seasons]);

  const leagueName = seasons[0]?.leagueName || 'John Galt is a Keeper';

  const handleToggleRookieOverride = (season: number, playerId: string, nextValue: boolean) => {
    setManualRookieOverrides((prev) => ({
      ...prev,
      [`${season}:${playerId}`]: nextValue,
    }));
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setMyMember(null);
    setMembers([]);
    setRawSeasons(DEMO_SEASONS);
    setDataSource('demo');
    setOpenMenu(null);
    setMobileMenuOpen(false);
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090c10] text-sm font-medium text-zinc-400">
        Loading league session...
      </div>
    );
  }

  if (!session) {
    return (
      <SplashLoginGate
        leagueName={leagueName}
        seasonSpan={seasonSpan}
        seasonCount={seasons.length}
        managers={managerNames}
      />
    );
  }

  const userDisplayName =
    myMember?.manager_name ||
    (session.user.user_metadata?.display_name as string | undefined) ||
    (session.user.user_metadata?.full_name as string | undefined) ||
    session.user.email?.split('@')[0] ||
    'Manager';

  const myFranchiseId = isApprovedMember ? myMember?.franchise_id || null : null;
  const isCommissioner = Boolean(myMember?.is_commissioner && myMember?.status === 'approved');
  const pendingMembers = isCommissioner ? members.filter((m) => m.status === 'pending') : [];

  const isKeepersActive = activeTab.startsWith('keepers:');
  const isStatsActive = activeTab.startsWith('stats:');
  const isLeagueActive =
    activeTab.startsWith('league:') ||
    activeTab === 'seasons' ||
    activeTab === 'rules' ||
    activeTab === 'sync';

  const selectTab = (tab: TabId) => {
    setActiveTab(tab);
    setOpenMenu(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const needsApprovalGate = Boolean(
    session.user.email && membersLoaded && !membersTableMissing && !isApprovedMember
  );

  return (
    <div className="min-h-screen text-zinc-100">
      <div className="h-[2px] w-full bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500" />

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0b0f15]/95 backdrop-blur-xl">
        <div className="flex w-full items-center justify-between gap-3 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-10">
          <button
            type="button"
            onClick={() => selectTab('stats:leaderboard')}
            className="group flex min-w-0 items-center gap-2.5 text-left sm:gap-3.5"
          >
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-amber-400/40 bg-[#12161c] shadow-lg shadow-emerald-950/50 transition group-hover:scale-105 group-hover:border-amber-300/70 sm:h-11 sm:w-11">
              <img
                src="./league-crest.png"
                alt="League Crest"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-extrabold uppercase leading-none tracking-wide text-white sm:text-2xl">
                {leagueName}
              </h1>
              <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400 sm:gap-2 sm:text-[11px]">
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      dataSource === 'live' ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  {dataSource === 'live' ? 'Private Archive' : 'Pending / Demo'}
                </span>
                {seasonSpan && (
                  <>
                    <span className="text-zinc-600">•</span>
                    <span className="font-mono text-amber-300/90">{seasonSpan}</span>
                  </>
                )}
                <span className="hidden text-zinc-600 sm:inline">•</span>
                <span className="hidden sm:inline">{seasons.length} Seasons</span>
              </div>
            </div>
          </button>

          {/* Desktop Navigation (lg+) */}
          <nav ref={navRef} className="hidden items-center gap-1.5 lg:flex">
            {!needsApprovalGate && (
              <>
                {/* Keepers Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu((cur) => (cur === 'keepers' ? null : 'keepers'))}
                    aria-expanded={openMenu === 'keepers'}
                    aria-haspopup="menu"
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                      isKeepersActive
                        ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/20'
                        : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Keepers
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        openMenu === 'keepers' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openMenu === 'keepers' && (
                    <div
                      role="menu"
                      className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-white/15 bg-[#101620]/95 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl"
                    >
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                        Keepers &amp; Drafts
                      </div>
                      {KEEPERS_PAGES.map((item) => {
                        const selected = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            role="menuitem"
                            onClick={() => selectTab(item.id)}
                            className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                              selected
                                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                                : 'text-zinc-200 hover:bg-white/5'
                            }`}
                          >
                            <span className="mt-0.5 shrink-0">{item.icon}</span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold leading-tight">
                                {item.label}
                              </span>
                              <span className="mt-0.5 block text-xs text-zinc-400">
                                {item.description}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Stats Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu((cur) => (cur === 'stats' ? null : 'stats'))}
                    aria-expanded={openMenu === 'stats'}
                    aria-haspopup="menu"
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                      isStatsActive
                        ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/20'
                        : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <BarChart3 className="h-4 w-4" />
                    Stats
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        openMenu === 'stats' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openMenu === 'stats' && (
                    <div
                      role="menu"
                      className="absolute right-0 z-30 mt-2 max-h-[75vh] w-80 overflow-y-auto rounded-xl border border-white/15 bg-[#101620]/95 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl"
                    >
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                        League Record Book
                      </div>
                      {STATS_PAGES.map((item) => {
                        const selected = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            role="menuitem"
                            onClick={() => selectTab(item.id)}
                            className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                              selected
                                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                                : 'text-zinc-200 hover:bg-white/5'
                            }`}
                          >
                            <span className="mt-0.5 shrink-0">{item.icon}</span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold leading-tight">
                                {item.label}
                              </span>
                              <span className="mt-0.5 block text-xs text-zinc-400">
                                {item.description}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* League Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu((cur) => (cur === 'league' ? null : 'league'))}
                    aria-expanded={openMenu === 'league'}
                    aria-haspopup="menu"
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                      isLeagueActive
                        ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/20'
                        : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Megaphone className="h-4 w-4" />
                    League
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        openMenu === 'league' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openMenu === 'league' && (
                    <div
                      role="menu"
                      className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-white/15 bg-[#101620]/95 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl"
                    >
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                        Front Office &amp; Archive
                      </div>
                      {LEAGUE_PAGES.map((item) => {
                        const selected = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            role="menuitem"
                            onClick={() => selectTab(item.id)}
                            className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                              selected
                                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                                : 'text-zinc-200 hover:bg-white/5'
                            }`}
                          >
                            <span className="mt-0.5 shrink-0">{item.icon}</span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold leading-tight">
                                {item.label}
                              </span>
                              <span className="mt-0.5 block text-xs text-zinc-400">
                                {item.description}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="ml-1 flex items-center gap-1.5 border-l border-white/10 pl-3">
              <button
                type="button"
                onClick={() => {
                  if (myFranchiseId) selectTab('stats:franchise-spotlight');
                }}
                title={
                  myFranchiseId
                    ? `View your Franchise Spotlight (${session.user.email})`
                    : session.user.email || userDisplayName
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-400/40 hover:bg-emerald-500/10"
              >
                <User className="h-3.5 w-3.5 text-emerald-400" />
                <span>{userDisplayName}</span>
                {isCommissioner && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-300">
                    <Crown className="h-2.5 w-2.5" />
                    Commish
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-rose-500/10 hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </nav>

          {/* Mobile Menu Button (< lg) */}
          <div className="flex items-center gap-2 lg:hidden">
            {needsApprovalGate ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-300"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                className="relative inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-white/10"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                <span>{mobileMenuOpen ? 'Close' : 'Menu'}</span>
                {pendingMembers.length > 0 && !mobileMenuOpen && (
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Slide-Down Drawer */}
        {mobileMenuOpen && !needsApprovalGate && (
          <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-white/10 bg-[#0b0f15]/98 px-3 pb-6 pt-3 shadow-2xl lg:hidden">
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => {
                  if (myFranchiseId) selectTab('stats:franchise-spotlight');
                }}
                className="flex min-w-0 items-center gap-2 text-left"
              >
                <User className="h-4 w-4 shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 truncate text-sm font-semibold text-white">
                    <span>{userDisplayName}</span>
                    {isCommissioner && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                        <Crown className="h-2.5 w-2.5" />
                        Commish
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[11px] text-zinc-400">
                    {myFranchiseId ? 'Tap to view your Franchise Spotlight' : session.user.email}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>

            <div className="mb-4">
              <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                Keepers &amp; Drafts
              </div>
              <div className="grid gap-1 sm:grid-cols-2">
                {KEEPERS_PAGES.map((item) => {
                  const selected = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => selectTab(item.id)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                        selected
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35'
                          : 'text-zinc-200 hover:bg-white/5'
                      }`}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mb-4">
              <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                Stats &amp; Record Book
              </div>
              <div className="grid gap-1 sm:grid-cols-2">
                {STATS_PAGES.map((item) => {
                  const selected = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => selectTab(item.id)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                        selected
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35'
                          : 'text-zinc-200 hover:bg-white/5'
                      }`}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                League &amp; Front Office
              </div>
              <div className="grid gap-1 sm:grid-cols-2">
                {LEAGUE_PAGES.map((item) => {
                  const selected = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => selectTab(item.id)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                        selected
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35'
                          : 'text-zinc-200 hover:bg-white/5'
                      }`}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </header>

      {!needsApprovalGate && <BroadcastTicker seasons={seasons} />}

      <main key={activeTab} className="animate-page-enter w-full px-3 py-5 sm:px-6 sm:py-8 lg:px-10">
        {isCommissioner && pendingMembers.length > 0 && (
          <CommissionerApprovalsBanner
            pendingMembers={pendingMembers}
            onUpdated={refreshMembers}
          />
        )}

        {needsApprovalGate ? (
          <div className="mx-auto max-w-3xl py-6 sm:py-8">
            <ClaimFranchiseBanner
              userEmail={session.user.email || ''}
              franchises={activeFranchises}
              approvedFranchiseIds={approvedFranchiseIds}
              myMember={myMember}
              onUpdated={refreshMembers}
            />
          </div>
        ) : (
          <>
            {activeTab === 'keepers:tracker' && (
              <KeeperTrackerView
                seasons={seasons}
                manualRookieOverrides={manualRookieOverrides}
                onToggleRookieOverride={handleToggleRookieOverride}
                myFranchiseId={myFranchiseId}
              />
            )}
            {activeTab === 'keepers:submissions' && (
              <KeeperSubmissionsView
                seasons={seasons}
                manualRookieOverrides={manualRookieOverrides}
                userEmail={session.user.email || ''}
                userDisplayName={userDisplayName}
                myFranchiseId={myFranchiseId}
                isCommissioner={isCommissioner}
              />
            )}
            {activeTab === 'keepers:pre-draft' && (
              <PreDraftKeeperBoardView
                seasons={seasons}
                manualRookieOverrides={manualRookieOverrides}
              />
            )}
            {activeTab === 'keepers:draft-archive' && <DraftArchiveView seasons={seasons} />}

            {activeTab === 'stats:leaderboard' && <LeaderboardView seasons={seasons} />}
            {activeTab === 'stats:trophy-case' && <TrophyCaseView seasons={seasons} />}
            {activeTab === 'stats:tale-of-tape' && (
              <TaleOfTheTapeView seasons={seasons} myFranchiseId={myFranchiseId} />
            )}
            {activeTab === 'stats:finish-matrix' && <FinishMatrixView seasons={seasons} />}
            {activeTab === 'stats:h2h' && <HeadToHeadView seasons={seasons} />}
            {activeTab === 'stats:rookie-regret' && (
              <RookieRegretView
                seasons={seasons}
                manualRookieOverrides={manualRookieOverrides}
              />
            )}
            {activeTab === 'stats:charts' && <ChartsView seasons={seasons} />}
            {activeTab === 'stats:schedule-swap' && <ScheduleSwapView seasons={seasons} />}
            {activeTab === 'stats:record-book' && <RecordBookView seasons={seasons} />}
            {activeTab === 'stats:keeper-hof' && <KeeperHallOfFameView seasons={seasons} />}
            {activeTab === 'stats:luck-lab' && <LuckLabView seasons={seasons} />}
            {activeTab === 'stats:playoff-vault' && <PlayoffVaultView seasons={seasons} />}
            {activeTab === 'stats:transactions' && <TransactionLedgerView seasons={seasons} />}
            {activeTab === 'stats:franchise-spotlight' && (
              <FranchiseSpotlightView seasons={seasons} myFranchiseId={myFranchiseId} />
            )}

            {activeTab === 'league:bulletin' && (
              <CommissionerBulletinView
                userDisplayName={userDisplayName}
                isCommissioner={isCommissioner}
              />
            )}
            {activeTab === 'league:polls' && (
              <LeaguePollsView
                userEmail={session.user.email || ''}
                userDisplayName={userDisplayName}
                myFranchiseId={myFranchiseId}
                isCommissioner={isCommissioner}
              />
            )}
            {activeTab === 'seasons' && <SeasonArchiveView seasons={seasons} />}
            {activeTab === 'rules' && <RulesView />}
            {activeTab === 'sync' && (
              <SyncStatusPanel dataSource={dataSource} syncedAt={syncedAt} seasons={seasons} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
