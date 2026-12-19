import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  Search,
  FileText,
  FileSearch,
  Briefcase,
  Calculator,
  Calendar,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import {
  db,
  collection,
  getDocs,
  query,
  where,
  limit,
  UserProfileData,
  updateUserProfile,
} from '../firebase';
import { USER_ROLE_LABELS } from '../data/indianLawData';
import { useToast } from './Toast';

export type WorkspaceTab =
  | 'dashboard'
  | 'assistant'
  | 'research'
  | 'drafting'
  | 'intelligence'
  | 'cases'
  | 'tools'
  | 'library'
  | 'admin'
  | 'settings';

interface DashboardViewProps {
  uid: string;
  profile: UserProfileData;
  onNavigate: (tab: WorkspaceTab) => void;
  onAskPrompt: (prompt: string) => void;
  onProfileUpdate: (updates: Partial<UserProfileData>) => void;
}

const ALL_WIDGETS = [
  { id: 'cases', label: 'My Cases' },
  { id: 'hearings', label: 'Upcoming Hearings' },
  { id: 'chats', label: 'Recent Conversations' },
  { id: 'drafts', label: 'Recent Documents' },
  { id: 'judgments', label: 'Saved Judgments' },
  { id: 'tools', label: 'Legal Tools' },
];

export function DashboardView({ uid, profile, onNavigate, onAskPrompt, onProfileUpdate }: DashboardViewProps) {
  const { showToast } = useToast();
  const [counts, setCounts] = useState({ cases: 0, hearings: 0, drafts: 0, saved: 0, chats: 0 });
  const [recentChats, setRecentChats] = useState<Array<{ id: string; title: string; language?: string }>>([]);
  const [upcomingHearings, setUpcomingHearings] = useState<Array<{ id: string; caseTitle: string; date: string; court?: string }>>([]);
  const [recentDrafts, setRecentDrafts] = useState<Array<{ id: string; title: string; status: string; version: number }>>([]);
  const [savedJudgments, setSavedJudgments] = useState<Array<{ id: string; title: string; court?: string }>>([]);
  const [quickQuery, setQuickQuery] = useState('');
  const [showCustomize, setShowCustomize] = useState(false);

  const enabledWidgets = new Set(
    (profile.dashboardWidgets || 'cases,hearings,chats,drafts,judgments,tools').split(',').filter(Boolean)
  );

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  async function loadDashboard() {
    try {
      const [cs, hs, ds, sj, cv] = await Promise.all([
        getDocs(query(collection(db, 'cases'), where('ownerId', '==', uid), limit(25))),
        getDocs(query(collection(db, 'hearings'), where('ownerId', '==', uid), limit(25))),
        getDocs(query(collection(db, 'drafts'), where('ownerId', '==', uid), limit(25))),
        getDocs(query(collection(db, 'savedJudgments'), where('ownerId', '==', uid), limit(25))),
        getDocs(query(collection(db, 'conversations'), where('ownerId', '==', uid), limit(25))),
      ]);
      setCounts({
        cases: cs.size,
        hearings: hs.size,
        drafts: ds.size,
        saved: sj.size,
        chats: cv.size,
      });
      setRecentChats(cv.docs.slice(0, 4).map((d) => ({ id: d.id, title: String(d.data().title || 'Consultation'), language: d.data().language })));
      setUpcomingHearings(hs.docs.slice(0, 4).map((d) => ({ id: d.id, caseTitle: String(d.data().caseTitle), date: String(d.data().date), court: d.data().court })));
      setRecentDrafts(ds.docs.slice(0, 4).map((d) => ({ id: d.id, title: String(d.data().title), status: String(d.data().status), version: Number(d.data().version || 1) })));
      setSavedJudgments(sj.docs.slice(0, 4).map((d) => ({ id: d.id, title: String(d.data().title), court: d.data().court })));
    } catch {
      // keep zero defaults gracefully
    }
  }

  async function toggleWidget(id: string) {
    const next = new Set(enabledWidgets);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    const val = Array.from(next).join(',');
    try {
      await updateUserProfile(uid, { dashboardWidgets: val });
      onProfileUpdate({ dashboardWidgets: val });
    } catch {
      showToast('Unable to save widget preference.', 'error');
    }
  }

  function handleQuickAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    onAskPrompt(quickQuery.trim());
    setQuickQuery('');
  }

  return (
    <div className="space-y-6">
      {/* Welcome & Quick AI Ask */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-xs text-violet-700 dark:text-violet-400 font-medium">
            {USER_ROLE_LABELS[profile.role]} · {profile.preferredLanguage}
          </p>
          <h1 className="font-serif-legal text-2xl sm:text-3xl font-semibold text-[#0B1F3A] dark:text-white mt-1">
            Welcome, {profile.displayName}
          </h1>
          <form onSubmit={handleQuickAsk} className="mt-4 flex gap-2">
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Ask about BNS, BNSS, bail, cheque bounce, or contracts..."
              className="flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-violet-600/40"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white text-sm font-medium hover:opacity-90 whitespace-nowrap shrink-0"
            >
              Ask AI
            </button>
          </form>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
          <button
            onClick={() => setShowCustomize(!showCustomize)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Customize Dashboard
          </button>
          {showCustomize && (
            <div className="flex flex-wrap gap-2 max-w-sm lg:justify-end">
              {ALL_WIDGETS.map((w) => (
                <button
                  key={w.id}
                  onClick={() => toggleWidget(w.id)}
                  className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors ${
                    enabledWidgets.has(w.id)
                      ? 'border-violet-400 bg-violet-50 dark:bg-violet-950/50 text-violet-800 dark:text-violet-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button onClick={() => onNavigate('cases')} className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-violet-400 transition-colors">
          <p className="text-xs text-slate-500">Active Cases</p>
          <p className="font-mono-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white mt-1">{counts.cases}</p>
        </button>
        <button onClick={() => onNavigate('cases')} className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-violet-400 transition-colors">
          <p className="text-xs text-slate-500">Hearings Scheduled</p>
          <p className="font-mono-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white mt-1">{counts.hearings}</p>
        </button>
        <button onClick={() => onNavigate('drafting')} className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-violet-400 transition-colors">
          <p className="text-xs text-slate-500">Saved Drafts</p>
          <p className="font-mono-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white mt-1">{counts.drafts}</p>
        </button>
        <button onClick={() => onNavigate('research')} className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-violet-400 transition-colors">
          <p className="text-xs text-slate-500">Saved Judgments</p>
          <p className="font-mono-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white mt-1">{counts.saved}</p>
        </button>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { tab: 'assistant' as WorkspaceTab, label: 'AI Assistant', icon: MessageSquare },
          { tab: 'research' as WorkspaceTab, label: 'Legal Research', icon: Search },
          { tab: 'drafting' as WorkspaceTab, label: 'Draft Document', icon: FileText },
          { tab: 'intelligence' as WorkspaceTab, label: 'Analyze Case', icon: FileSearch },
          { tab: 'cases' as WorkspaceTab, label: 'Case Docket', icon: Briefcase },
          { tab: 'tools' as WorkspaceTab, label: 'Legal Tools', icon: Calculator },
        ].map((a) => (
          <button
            key={a.tab}
            onClick={() => onNavigate(a.tab)}
            className="flex flex-col items-start gap-2 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-violet-400 dark:hover:border-violet-600 transition-colors text-left"
          >
            <a.icon className="w-4 h-4 text-violet-700 dark:text-violet-400" />
            <span className="text-xs font-medium text-slate-800 dark:text-slate-100">{a.label}</span>
          </button>
        ))}
      </div>

      {/* Customizable Content Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {enabledWidgets.has('chats') && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Recent Conversations</h2>
              <button onClick={() => onNavigate('assistant')} className="text-xs text-violet-700 dark:text-violet-400 inline-flex items-center gap-1">Open <ArrowRight className="w-3 h-3" /></button>
            </div>
            {recentChats.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">Start a consultation in the AI Legal Assistant to see it here.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {recentChats.map((c) => (
                  <li key={c.id} className="py-2.5 flex justify-between gap-2">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">{c.title}</span>
                    <span className="text-slate-500 shrink-0">{c.language || 'English'}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {enabledWidgets.has('hearings') && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-violet-600" /> Upcoming Hearings
              </h2>
              <button onClick={() => onNavigate('cases')} className="text-xs text-violet-700 dark:text-violet-400 inline-flex items-center gap-1">Calendar <ArrowRight className="w-3 h-3" /></button>
            </div>
            {upcomingHearings.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No hearings scheduled. Add dates inside Case Management.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {upcomingHearings.map((h) => (
                  <li key={h.id} className="py-2.5 flex justify-between gap-2">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">{h.caseTitle}</span>
                    <span className="font-mono-legal text-violet-700 dark:text-violet-400 shrink-0">{h.date}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {enabledWidgets.has('drafts') && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Recent Documents &amp; Drafts</h2>
              <button onClick={() => onNavigate('drafting')} className="text-xs text-violet-700 dark:text-violet-400 inline-flex items-center gap-1">Studio <ArrowRight className="w-3 h-3" /></button>
            </div>
            {recentDrafts.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">Generated legal notices and agreements appear here after saving.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {recentDrafts.map((d) => (
                  <li key={d.id} className="py-2.5 flex justify-between gap-2">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">{d.title}</span>
                    <span className="text-slate-500 shrink-0">v{d.version} · {d.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {enabledWidgets.has('judgments') && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Saved Judgments &amp; Library</h2>
              <button onClick={() => onNavigate('library')} className="text-xs text-violet-700 dark:text-violet-400 inline-flex items-center gap-1">Library <ArrowRight className="w-3 h-3" /></button>
            </div>
            {savedJudgments.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">Bookmark retrieved precedents or statutory references from Research or Library.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {savedJudgments.map((j) => (
                  <li key={j.id} className="py-2.5 flex justify-between gap-2">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">{j.title}</span>
                    <span className="text-slate-500 shrink-0">{j.court || 'Source'}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
