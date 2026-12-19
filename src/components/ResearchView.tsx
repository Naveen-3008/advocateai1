import React, { useState, useEffect } from 'react';
import {
  Search,
  Bookmark,
  ExternalLink,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  Trash2,
  Info,
  Scale,
} from 'lucide-react';
import {
  db,
  addDoc,
  collection,
  getDocs,
  deleteDoc,
  doc,
  query,
  where,
  limit,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
  logUsageEvent,
} from '../firebase';
import { SupportedLanguage, SUPPORTED_LANGUAGES } from '../data/indianLawData';
import { apiUrl, userHeaders, isSafeHttpUrl, FreeQuotaInfo } from '../lib/api';
import { MarkdownRenderer } from './MarkdownRenderer';
import { useToast } from './Toast';

interface ResearchResult {
  analysis: string;
  sources: Array<{ url: string; title?: string }>;
  verifiedCount: number;
  searchedAt: string;
  cached?: boolean;
  model?: string;
  quota?: FreeQuotaInfo;
}

interface KanoonCoverage {
  live: boolean;
  partialCoverage: boolean;
  notice: string;
  coverage?: {
    supremeCourt?: string;
    highCourts?: string;
    statutes?: string;
    [key: string]: unknown;
  };
}

interface KanoonJudgment {
  id: string;
  title: string;
  court: string;
  date: string;
  citation: string;
  snippet: string;
  url: string;
}

interface SavedJudgmentItem {
  id: string;
  title: string;
  court?: string;
  citation?: string;
  sourceUrl?: string;
  verified: boolean;
}

const COURT_OPTIONS = [
  'All Courts',
  'Supreme Court of India',
  'Delhi High Court',
  'Bombay High Court',
  'Madras High Court',
  'Karnataka High Court',
  'Kerala High Court',
  'Calcutta High Court',
  'Allahabad High Court',
  'Telangana High Court',
  'Gujarat High Court',
  'Rajasthan High Court',
  'Punjab & Haryana High Court',
];

const SEARCH_MODES = [
  { id: 'question', label: 'Legal Question' },
  { id: 'section', label: 'Section Number' },
  { id: 'act', label: 'Act Name' },
  { id: 'judgment', label: 'Judgment Title' },
  { id: 'party', label: 'Party Name' },
  { id: 'citation', label: 'Citation' },
] as const;

const OFFICIAL_PORTALS = [
  {
    name: 'India Code',
    url: 'https://www.indiacode.nic.in/',
    desc: 'Official central & state Acts repository',
  },
  {
    name: 'eCourts Judgment Search',
    url: 'https://judgments.ecourts.gov.in/',
    desc: 'Official High Court & district orders',
  },
  {
    name: 'Supreme Court SCR Portal',
    url: 'https://digiscr.sci.gov.in/',
    desc: 'Official Digital Supreme Court Reports',
  },
  {
    name: 'High Court Websites',
    url: 'https://ecourts.gov.in/ecourts_home/',
    desc: 'Directory of all 25 High Courts',
  },
];

export function ResearchView({ uid, defaultLanguage }: { uid: string; defaultLanguage: SupportedLanguage }) {
  const { showToast } = useToast();
  const [activeEngine, setActiveEngine] = useState<'kanoon' | 'ai'>('kanoon');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState<'question' | 'section' | 'act' | 'judgment' | 'party' | 'citation'>('question');
  const [courtFilter, setCourtFilter] = useState('All Courts');
  const [language, setLanguage] = useState<SupportedLanguage>(defaultLanguage);

  // Kanoon.dev Free Pilot state
  const [coverage, setCoverage] = useState<KanoonCoverage | null>(null);
  const [kanoonLoading, setKanoonLoading] = useState(false);
  const [kanoonLoadingMore, setKanoonLoadingMore] = useState(false);
  const [kanoonResults, setKanoonResults] = useState<KanoonJudgment[]>([]);
  const [kanoonHasMore, setKanoonHasMore] = useState(false);
  const [kanoonNextUrl, setKanoonNextUrl] = useState<string | null>(null);
  const [kanoonError, setKanoonError] = useState<string | null>(null);
  const [kanoonSearched, setKanoonSearched] = useState(false);
  const [kanoonEndpoint, setKanoonEndpoint] = useState<string>('');

  // Grounded AI Research state
  const [aiLoading, setAiLoading] = useState(false);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [quota, setQuota] = useState<FreeQuotaInfo | null>(null);
  const [saved, setSaved] = useState<SavedJudgmentItem[]>([]);

  useEffect(() => {
    loadSaved();
    fetch(apiUrl('/api/kanoon/coverage'))
      .then((r) => r.json())
      .then((data) => setCoverage(data))
      .catch(() => setCoverage(null));
    fetch(apiUrl('/api/usage/quota'), { headers: userHeaders(uid) })
      .then((r) => r.json())
      .then((data) => {
        if (typeof data?.remaining === 'number') setQuota(data);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  async function loadSaved() {
    try {
      const q = query(collection(db, 'savedJudgments'), where('ownerId', '==', uid), limit(40));
      const snap = await getDocs(q);
      setSaved(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedJudgmentItem, 'id'>) })));
    } catch {
      // silent initial list read fallback
    }
  }

  async function runKanoonSearch(nextUrl?: string) {
    const q = searchQuery.trim();
    if (q.length < 2) {
      showToast('Enter at least 2 characters to search Kanoon.dev.', 'error');
      return;
    }
    if (nextUrl) setKanoonLoadingMore(true);
    else {
      setKanoonLoading(true);
      setKanoonError(null);
      setKanoonSearched(true);
    }

    try {
      const params = new URLSearchParams({ q, limit: '10' });
      if (courtFilter && courtFilter !== 'All Courts') params.set('court', courtFilter);
      if (nextUrl) params.set('next_url', nextUrl);

      const resp = await fetch(apiUrl(`/api/kanoon/search?${params.toString()}`));
      const data = await resp.json();
      if (!resp.ok) {
        const msg =
          resp.status === 429
            ? data.error || 'Shared Kanoon.dev free pilot limit reached. Please pause briefly and retry.'
            : data.error || 'Kanoon.dev search failed.';
        setKanoonError(msg);
        showToast(msg, 'error');
        return;
      }

      const incoming: KanoonJudgment[] = Array.isArray(data.results) ? data.results : [];
      setKanoonResults((prev) => (nextUrl ? [...prev, ...incoming] : incoming));
      setKanoonHasMore(Boolean(data.hasMore && data.nextUrl));
      setKanoonNextUrl(data.nextUrl || null);
      setKanoonEndpoint(data.endpointUsed || '/v1/search');
      await logUsageEvent(uid, 'kanoon_free_search', 'kanoon.dev', 'ok');
    } catch {
      const msg = 'Unable to reach Kanoon.dev free pilot right now. Use the official portals below.';
      setKanoonError(msg);
      showToast(msg, 'error');
    } finally {
      setKanoonLoading(false);
      setKanoonLoadingMore(false);
    }
  }

  async function runAiResearch() {
    if (searchQuery.trim().length < 3) {
      showToast('Enter at least 3 characters to research.', 'error');
      return;
    }
    setAiLoading(true);
    try {
      const resp = await fetch(apiUrl('/api/ai/research'), {
        method: 'POST',
        headers: userHeaders(uid, true),
        body: JSON.stringify({
          query: searchQuery.trim(),
          searchType,
          courtFilter,
          language,
        }),
      });
      const data = await resp.json();
      if (data.quota) setQuota(data.quota);
      if (!resp.ok) throw new Error(data.error || 'Research query failed.');
      setResult(data);
      await logUsageEvent(uid, 'legal_research', data.model || 'gemini-helium', 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to complete research.', 'error');
      await logUsageEvent(uid, 'legal_research', 'gemini-helium', 'error');
    } finally {
      setAiLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (activeEngine === 'kanoon') {
      runKanoonSearch();
    } else {
      runAiResearch();
    }
  }

  async function saveSource(title: string, url: string, verified: boolean, citationNote?: string) {
    const safeUrl = isSafeHttpUrl(url) ? url.slice(0, 580) : '';
    try {
      const ref = await addDoc(collection(db, 'savedJudgments'), {
        ownerId: uid,
        title: title.slice(0, 280),
        court: courtFilter.slice(0, 140),
        citation: (citationNote || (verified ? 'Retrieved web source' : 'Unverified note')).slice(0, 180),
        date: new Date().toISOString().slice(0, 10),
        sourceUrl: safeUrl,
        verified,
        notes: searchQuery.slice(0, 500),
        createdAt: serverTimestamp(),
      });
      setSaved((prev) => [
        { id: ref.id, title, court: courtFilter, citation: citationNote, sourceUrl: safeUrl, verified },
        ...prev,
      ]);
      showToast('Saved to your research bookmarks.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'savedJudgments');
    }
  }

  async function removeSaved(id: string) {
    try {
      await deleteDoc(doc(db, 'savedJudgments', id));
      setSaved((prev) => prev.filter((s) => s.id !== id));
      showToast('Bookmark removed.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `savedJudgments/${id}`);
    }
  }

  const isLoading = activeEngine === 'kanoon' ? kanoonLoading : aiLoading;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">
            Free Legal Research Engine
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Zero-cost judgment search via Kanoon.dev free pilot (no API key required) and free-tier Gemini grounded research.
          </p>
        </div>
        {quota && (
          <p className="text-xs font-mono-legal text-slate-500 dark:text-slate-400">
            {quota.remaining}/{quota.limit} free AI lookups today
          </p>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveEngine('kanoon')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeEngine === 'kanoon'
              ? 'bg-[#0B1F3A] dark:bg-violet-600 text-white'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Scale className="w-3.5 h-3.5" />
          Kanoon.dev Free Search
        </button>
        <button
          type="button"
          onClick={() => setActiveEngine('ai')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeEngine === 'ai'
              ? 'bg-[#0B1F3A] dark:bg-violet-600 text-white'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          Grounded AI Research
        </button>
      </div>

      {/* Partial Coverage Notice for Kanoon.dev */}
      {activeEngine === 'kanoon' && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
          <div className="space-y-1">
            <p className="font-medium">
              Partial Database Coverage Notice — Kanoon.dev Free Pilot (No API Key Required)
            </p>
            <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
              {coverage?.notice ||
                'Kanoon.dev free pilot indexes partial subsets of Supreme Court, High Court orders, and core central Acts. Shared pilot rate limit applies (60 req/min). Always cross-check completeness on official portals below.'}
            </p>
            {coverage?.coverage && (coverage.coverage.supremeCourt || coverage.coverage.highCourts) && (
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                {[coverage.coverage.supremeCourt, coverage.coverage.highCourts].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Search Form */}
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        {activeEngine === 'ai' && (
          <div className="flex flex-wrap gap-1.5">
            {SEARCH_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSearchType(m.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  searchType === m.id
                    ? 'bg-[#0B1F3A] dark:bg-violet-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeEngine === 'kanoon'
                  ? 'e.g., Arnesh Kumar anticipatory bail, Article 21, Section 138 NI Act'
                  : 'e.g., Arnesh Kumar guidelines BNSS Section 35 arrest safeguards'
              }
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-violet-600/40"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={courtFilter}
              onChange={(e) => setCourtFilter(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {COURT_OPTIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 flex gap-2">
            {activeEngine === 'ai' && (
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="flex-1 px-2.5 py-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.code}</option>
                ))}
              </select>
            )}
            <button
              type="submit"
              disabled={isLoading}
              className={`px-4 py-2.5 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0 ${
                activeEngine === 'kanoon' ? 'w-full' : ''
              }`}
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : activeEngine === 'kanoon' ? 'Search Kanoon.dev' : 'Search'}
            </button>
          </div>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {isLoading && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-violet-600 mx-auto mb-3" />
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {activeEngine === 'kanoon'
                  ? 'Searching Kanoon.dev free pilot index...'
                  : 'Querying grounded legal sources and verifying citations...'}
              </p>
            </div>
          )}

          {/* Kanoon.dev Results */}
          {activeEngine === 'kanoon' && !kanoonLoading && kanoonError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-5 text-xs text-rose-800 dark:text-rose-200 space-y-2">
              <p className="font-semibold">Unable to complete Kanoon.dev search</p>
              <p>{kanoonError}</p>
              <button
                type="button"
                onClick={() => runKanoonSearch()}
                className="underline font-medium hover:opacity-80"
              >
                Retry search
              </button>
            </div>
          )}

          {activeEngine === 'kanoon' && !kanoonLoading && kanoonSearched && !kanoonError && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {kanoonResults.length} judgment(s) returned · Partial coverage
                  {kanoonEndpoint ? ` · ${kanoonEndpoint}` : ''}
                </span>
                <span>Source: kanoon.dev (Free Pilot)</span>
              </div>

              {kanoonResults.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-400 py-4 text-center">
                  No matching records returned in the partial pilot index. Try broader keywords or check the official court portals on the right.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {kanoonResults.map((item) => (
                    <article key={item.id} className="py-4 first:pt-1 last:pb-1 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white leading-snug">
                            {isSafeHttpUrl(item.url) ? (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-violet-700 dark:hover:text-violet-400 hover:underline inline-flex items-center gap-1.5"
                              >
                                <span>{item.title}</span>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            ) : (
                              item.title
                            )}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {[item.court, item.date, item.citation].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => saveSource(item.title, item.url, isSafeHttpUrl(item.url), item.citation || item.court)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-violet-700 dark:hover:text-violet-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                          title="Bookmark judgment"
                          aria-label="Bookmark judgment"
                        >
                          <Bookmark className="w-4 h-4" />
                        </button>
                      </div>
                      {item.snippet && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.snippet}
                        </p>
                      )}
                      {isSafeHttpUrl(item.url) && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 dark:text-violet-400 hover:underline"
                        >
                          View Original Judgment <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </article>
                  ))}
                </div>
              )}

              {kanoonHasMore && kanoonNextUrl && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-center">
                  <button
                    type="button"
                    onClick={() => runKanoonSearch(kanoonNextUrl)}
                    disabled={kanoonLoadingMore}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    {kanoonLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Load More Results
                  </button>
                </div>
              )}
            </div>
          )}

          {activeEngine === 'kanoon' && !kanoonLoading && !kanoonSearched && !kanoonError && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <Scale className="w-7 h-7 text-slate-400 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Search Supreme Court &amp; High Court judgments free of charge
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Powered by Kanoon.dev free pilot API — no API key, no credit card, no paid subscriptions.
              </p>
            </div>
          )}

          {/* Grounded AI Research Results */}
          {activeEngine === 'ai' && result && !aiLoading && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs">
                  {result.verifiedCount > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                      <ShieldCheck className="w-4 h-4" />
                      {result.verifiedCount} retrieved source link(s)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
                      <AlertTriangle className="w-4 h-4" />
                      No external citations retrieved — verify manually
                    </span>
                  )}
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500">{result.cached ? 'Cached lookup (0 quota used)' : 'Fresh free-tier lookup'}</span>
                </div>
                <button
                  onClick={() => saveSource(`Research: ${searchQuery.slice(0, 120)}`, result.sources[0]?.url || '', result.verifiedCount > 0)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-700 dark:text-violet-400 hover:underline"
                >
                  <Bookmark className="w-3.5 h-3.5" /> Save Research
                </button>
              </div>

              <MarkdownRenderer content={result.analysis} />

              {result.sources.length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-2.5">
                    Retrieved &amp; Verified Source Links
                  </h3>
                  <div className="space-y-2">
                    {result.sources.map((s, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60"
                      >
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-xs text-violet-700 dark:text-violet-400 hover:underline min-w-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{s.title || s.url}</span>
                        </a>
                        <button
                          onClick={() => saveSource(s.title || s.url, s.url, true)}
                          className="text-xs text-slate-600 dark:text-slate-400 hover:text-violet-600 shrink-0"
                          title="Bookmark source"
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeEngine === 'ai' && !result && !aiLoading && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <Search className="w-7 h-7 text-slate-400 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Enter a statute, legal issue, or landmark judgment title above
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Uses Gemini Free Tier with search grounding. Cached repeat searches do not count against daily quota.
              </p>
            </div>
          )}
        </div>

        {/* Right Sidebar: Official Free Portals & Saved Bookmarks */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
              Official Free Indian Portals
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Direct links only — NYAYA ONE never scrapes government websites or bypasses access controls.
            </p>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {OFFICIAL_PORTALS.map((portal) => (
                <a
                  key={portal.url}
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B1F3A] dark:text-slate-100 group-hover:text-violet-700 dark:group-hover:text-violet-400">
                      {portal.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {portal.desc}
                    </p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-violet-600 shrink-0" />
                </a>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
              Saved Research &amp; Judgments ({saved.length})
            </h2>
            {saved.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">Bookmark retrieved citations or judgments to revisit them here.</p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                {saved.map((item) => (
                  <div key={item.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-slate-900 dark:text-slate-100 leading-snug">{item.title}</p>
                      <button onClick={() => removeSaved(item.id)} className="text-slate-400 hover:text-rose-600 shrink-0" aria-label="Remove bookmark">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-slate-500">
                      {item.court || 'Indian Courts'} · {item.verified ? 'Verified link' : 'Unverified note'}
                    </p>
                    {isSafeHttpUrl(item.sourceUrl) && (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-violet-700 dark:text-violet-400 hover:underline pt-0.5"
                      >
                        Open Source <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
