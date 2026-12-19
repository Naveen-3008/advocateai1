import React, { useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import {
  IPC_TO_BNS_MAPPINGS,
  CRPC_TO_BNSS_MAPPINGS,
  IEA_TO_BSA_MAPPINGS,
  LEGAL_DICTIONARY,
  SUPPORTED_LANGUAGES,
  SupportedLanguage,
  SectionMapping,
} from '../data/indianLawData';
import {
  LIMITATION_RULES,
  calculateLimitationDate,
  calculateChequeBounceTimeline,
  estimateMACTCompensation,
} from '../lib/legalCalculators';
import { apiUrl, userHeaders, FreeQuotaInfo } from '../lib/api';
import { MarkdownRenderer } from './MarkdownRenderer';
import { useToast } from './Toast';

type ToolId =
  | 'ipc_bns'
  | 'crpc_bnss'
  | 'iea_bsa'
  | 'section_finder'
  | 'limitation'
  | 'cheque_bounce'
  | 'mact'
  | 'dictionary'
  | 'bail_assistant'
  | 'summarizer'
  | 'translator'
  | 'contract_risk'
  | 'compare';

const TOOL_LIST: Array<{ id: ToolId; label: string; group: 'Statutory' | 'Calculators' | 'AI Tools' }> = [
  { id: 'ipc_bns', label: 'IPC → BNS Mapper', group: 'Statutory' },
  { id: 'crpc_bnss', label: 'CrPC → BNSS Mapper', group: 'Statutory' },
  { id: 'iea_bsa', label: 'IEA → BSA Mapper', group: 'Statutory' },
  { id: 'section_finder', label: 'Legal Section Finder', group: 'Statutory' },
  { id: 'dictionary', label: 'Legal Dictionary', group: 'Statutory' },
  { id: 'limitation', label: 'Limitation Calculator', group: 'Calculators' },
  { id: 'cheque_bounce', label: 'Cheque Bounce (138 NI)', group: 'Calculators' },
  { id: 'mact', label: 'MACT Estimator', group: 'Calculators' },
  { id: 'bail_assistant', label: 'Bail Assistant', group: 'AI Tools' },
  { id: 'summarizer', label: 'Judgment Summarizer', group: 'AI Tools' },
  { id: 'translator', label: 'Judgment Translator', group: 'AI Tools' },
  { id: 'contract_risk', label: 'Contract Risk Analyzer', group: 'AI Tools' },
  { id: 'compare', label: 'Document Comparison', group: 'AI Tools' },
];

export function LegalToolsView({ uid, defaultLanguage }: { uid?: string; defaultLanguage: SupportedLanguage }) {
  const { showToast } = useToast();
  const [activeTool, setActiveTool] = useState<ToolId>('ipc_bns');
  const [filterText, setFilterText] = useState('');

  // Limitation state
  const [limRuleId, setLimRuleId] = useState(LIMITATION_RULES[0].id);
  const [limDate, setLimDate] = useState(new Date().toISOString().slice(0, 10));

  // Cheque bounce state
  const [cbChequeDate, setCbChequeDate] = useState('2026-08-01');
  const [cbMemoDate, setCbMemoDate] = useState('2026-09-10');
  const [cbReceiptDate, setCbReceiptDate] = useState('2026-09-25');

  // MACT state
  const [mactAge, setMactAge] = useState(34);
  const [mactIncome, setMactIncome] = useState(45000);
  const [mactDeps, setMactDeps] = useState(3);
  const [mactEmp, setMactEmp] = useState<'salaried' | 'self_employed'>('salaried');
  const [mactMedical, setMactMedical] = useState(75000);

  // AI Tool state
  const [aiInput, setAiInput] = useState('');
  const [aiSecondary, setAiSecondary] = useState('');
  const [aiLang, setAiLang] = useState<SupportedLanguage>(defaultLanguage);
  const [aiResult, setAiResult] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [quota, setQuota] = useState<FreeQuotaInfo | null>(null);

  const allMappings: Array<SectionMapping & { actPair: string }> = [
    ...IPC_TO_BNS_MAPPINGS.map((m) => ({ ...m, actPair: 'IPC → BNS' })),
    ...CRPC_TO_BNSS_MAPPINGS.map((m) => ({ ...m, actPair: 'CrPC → BNSS' })),
    ...IEA_TO_BSA_MAPPINGS.map((m) => ({ ...m, actPair: 'IEA → BSA' })),
  ];

  async function runAiTool(tool: 'summarize' | 'translate' | 'contract_risk' | 'compare' | 'bail_assistant') {
    if (aiInput.trim().length < 5) {
      showToast('Please enter at least 5 characters to analyze.', 'error');
      return;
    }
    setAiLoading(true);
    setAiResult('');
    try {
      const resp = await fetch(apiUrl('/api/ai/tool-analyze'), {
        method: 'POST',
        headers: userHeaders(uid, true),
        body: JSON.stringify({
          tool,
          text: aiInput,
          secondaryText: aiSecondary || undefined,
          targetLanguage: aiLang,
        }),
      });
      const data = await resp.json();
      if (data.quota) setQuota(data.quota);
      if (!resp.ok) throw new Error(data.error || 'Tool analysis failed.');
      setAiResult(data.result || '');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI tool failed.', 'error');
    } finally {
      setAiLoading(false);
    }
  }

  function renderMappingTable(rows: SectionMapping[]) {
    const q = filterText.trim().toLowerCase();
    const filtered = rows.filter(
      (r) =>
        r.oldSection.toLowerCase().includes(q) ||
        r.newSection.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q)
    );
    return (
      <div className="space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter by section number or keyword (e.g., 420, bail, 65B)..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="min-w-full text-xs divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 font-semibold">
              <tr>
                <th className="px-4 py-3 text-left whitespace-nowrap">Legacy Provision</th>
                <th className="px-4 py-3 text-left whitespace-nowrap">2023 Provision</th>
                <th className="px-4 py-3 text-left">Heading</th>
                <th className="px-4 py-3 text-left">Summary &amp; Transition Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
              {filtered.map((r, i) => (
                <tr key={i}>
                  <td className="px-4 py-3 font-mono-legal whitespace-nowrap text-slate-600 dark:text-slate-400">{r.oldSection}</td>
                  <td className="px-4 py-3 font-mono-legal whitespace-nowrap font-semibold text-violet-700 dark:text-violet-400">{r.newSection}</td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{r.title}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {r.summary}
                    {r.notes && <span className="block text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">Note: {r.notes}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const limRes = calculateLimitationDate(limRuleId, limDate);
  const cbRes = calculateChequeBounceTimeline(cbChequeDate, cbMemoDate, undefined, cbReceiptDate || undefined);
  const mactRes = estimateMACTCompensation({
    age: mactAge,
    monthlyIncome: mactIncome,
    dependentsCount: mactDeps,
    employmentType: mactEmp,
    medicalBills: mactMedical,
    isFatal: true,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">
          Advanced Legal Tools (13 Utilities)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Calculators use explicit Indian statutory formulas (not AI guesses) and display calculation steps, assumptions, and exceptions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <nav className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1">
          {TOOL_LIST.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setActiveTool(t.id);
                setAiResult('');
              }}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                activeTool === t.id
                  ? 'bg-[#0B1F3A] dark:bg-violet-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="truncate">{t.label}</span>
              <span className={`text-[10px] shrink-0 ml-2 ${activeTool === t.id ? 'text-white/75' : 'text-slate-400'}`}>
                {t.group === 'AI Tools' ? 'AI' : t.group === 'Calculators' ? 'Rule' : 'Ref'}
              </span>
            </button>
          ))}
        </nav>

        <div className="lg:col-span-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          {activeTool === 'ipc_bns' && renderMappingTable(IPC_TO_BNS_MAPPINGS)}
          {activeTool === 'crpc_bnss' && renderMappingTable(CRPC_TO_BNSS_MAPPINGS)}
          {activeTool === 'iea_bsa' && renderMappingTable(IEA_TO_BSA_MAPPINGS)}
          {activeTool === 'section_finder' && renderMappingTable(allMappings)}

          {activeTool === 'dictionary' && (
            <div className="space-y-4">
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Search legal term or maxim..."
                className="w-full max-w-md px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {LEGAL_DICTIONARY.filter(
                  (d) =>
                    d.term.toLowerCase().includes(filterText.toLowerCase()) ||
                    d.definition.toLowerCase().includes(filterText.toLowerCase())
                ).map((item) => (
                  <div key={item.term} className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-semibold text-[#0B1F3A] dark:text-white text-sm">{item.term}</h3>
                      <span className="text-[11px] text-slate-500">{item.category}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">{item.definition}</p>
                    {item.statuteRef && <p className="text-[11px] font-mono-legal text-violet-700 dark:text-violet-400 mt-1.5">{item.statuteRef}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'limitation' && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-[#0B1F3A] dark:text-white">Limitation Period Calculator (Statutory Rule)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Suit / Appeal Category</label>
                  <select value={limRuleId} onChange={(e) => setLimRuleId(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    {LIMITATION_RULES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Trigger Date ({limRes.rule.triggerDescription})</label>
                  <input type="date" value={limDate} onChange={(e) => setLimDate(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <p className="text-xs text-violet-700 dark:text-violet-400 font-medium">{limRes.rule.articleOrAct}</p>
                <div className="flex flex-wrap items-baseline gap-4">
                  <span className="font-mono-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">{limRes.expiryDate}</span>
                  <span className={`text-xs font-medium ${limRes.isExpired ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'}`}>
                    {limRes.isExpired ? `Expired ${Math.abs(limRes.daysRemaining)} days ago` : `${limRes.daysRemaining} days remaining`}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{limRes.rule.notes}</p>
                <ul className="list-disc pl-5 text-[11px] text-slate-500 space-y-1">
                  {limRes.assumptions.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
            </div>
          )}

          {activeTool === 'cheque_bounce' && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-[#0B1F3A] dark:text-white">Cheque Bounce Timeline (NI Act §§138 &amp; 142)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Cheque Date</label>
                  <input type="date" value={cbChequeDate} onChange={(e) => setCbChequeDate(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Return Memo Date</label>
                  <input type="date" value={cbMemoDate} onChange={(e) => setCbMemoDate(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Notice Receipt Date (Optional)</label>
                  <input type="date" value={cbReceiptDate} onChange={(e) => setCbReceiptDate(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
              </div>
              <div className="space-y-2.5">
                {cbRes.steps.map((s, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">{s.label}</p>
                      <p className="text-[11px] text-slate-500">{s.note}</p>
                    </div>
                    <span className="font-mono-legal text-sm font-semibold text-violet-700 dark:text-violet-400 shrink-0">{s.value}</span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">{cbRes.applicableLaw}. Exceptions: {cbRes.exceptions.join(' · ')}</p>
            </div>
          )}

          {activeTool === 'mact' && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-[#0B1F3A] dark:text-white">Motor Accident Compensation Estimator (MACT)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Age (Years)</label>
                  <input type="number" min={1} max={90} value={mactAge} onChange={(e) => setMactAge(Number(e.target.value) || 25)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Monthly Income (INR)</label>
                  <input type="number" min={0} value={mactIncome} onChange={(e) => setMactIncome(Number(e.target.value) || 0)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Dependents Count</label>
                  <input type="number" min={1} max={12} value={mactDeps} onChange={(e) => setMactDeps(Number(e.target.value) || 1)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Employment Type</label>
                  <select value={mactEmp} onChange={(e) => setMactEmp(e.target.value as 'salaried' | 'self_employed')} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    <option value="salaried">Salaried / Permanent</option>
                    <option value="self_employed">Self-Employed / Fixed Income</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Actual Medical Bills (INR)</label>
                  <input type="number" min={0} value={mactMedical} onChange={(e) => setMactMedical(Number(e.target.value) || 0)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <p className="text-xs text-slate-500">Illustrative Total Estimate (Excludes interest &amp; contributory negligence)</p>
                <p className="font-mono-legal text-3xl font-semibold text-[#0B1F3A] dark:text-white">
                  ₹ {mactRes.totalEstimate.toLocaleString('en-IN')}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-200 dark:border-slate-800 font-mono-legal">
                  <div><span className="text-slate-500 block font-sans">Multiplier</span>{mactRes.multiplier}</div>
                  <div><span className="text-slate-500 block font-sans">Future Prospects</span>+{mactRes.futureProspectPct}%</div>
                  <div><span className="text-slate-500 block font-sans">Personal Deduction</span>-{mactRes.deductionPct}%</div>
                  <div><span className="text-slate-500 block font-sans">Loss of Dependency</span>₹ {mactRes.lossOfDependency.toLocaleString('en-IN')}</div>
                  <div><span className="text-slate-500 block font-sans">Consortium</span>₹ {mactRes.consortium.toLocaleString('en-IN')}</div>
                  <div><span className="text-slate-500 block font-sans">Estate + Funeral</span>₹ {(mactRes.lossOfEstate + mactRes.funeralExpenses).toLocaleString('en-IN')}</div>
                </div>
                <p className="text-[11px] text-slate-500 pt-1">{mactRes.applicableLaw}</p>
              </div>
            </div>
          )}

          {(['bail_assistant', 'summarizer', 'translator', 'contract_risk', 'compare'] as const).includes(activeTool as never) && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-[#0B1F3A] dark:text-white">
                  {TOOL_LIST.find((t) => t.id === activeTool)?.label}
                </h2>
                <div className="flex items-center gap-3">
                  {quota && (
                    <span className="text-[11px] font-mono-legal text-slate-500 dark:text-slate-400">
                      {quota.remaining}/{quota.limit} free today
                    </span>
                  )}
                  <select value={aiLang} onChange={(e) => setAiLang(e.target.value as SupportedLanguage)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.code}</option>)}
                  </select>
                </div>
              </div>
              <textarea
                rows={6}
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder={
                  activeTool === 'compare'
                    ? 'Paste Document A here...'
                    : activeTool === 'bail_assistant'
                    ? 'Describe FIR sections, offence date, custody status, and relevant facts...'
                    : 'Paste judgment, legal notice, or contract text here...'
                }
                className="w-full p-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              {activeTool === 'compare' && (
                <textarea
                  rows={6}
                  value={aiSecondary}
                  onChange={(e) => setAiSecondary(e.target.value)}
                  placeholder="Paste Document B here..."
                  className="w-full p-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              )}
              <button
                onClick={() =>
                  runAiTool(
                    activeTool === 'summarizer'
                      ? 'summarize'
                      : activeTool === 'translator'
                      ? 'translate'
                      : activeTool === 'contract_risk'
                      ? 'contract_risk'
                      : activeTool === 'compare'
                      ? 'compare'
                      : 'bail_assistant'
                  )
                }
                disabled={aiLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white text-sm font-medium hover:opacity-90 disabled:opacity-60"
              >
                {aiLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                Run Analysis
              </button>

              {aiResult && (
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <MarkdownRenderer content={aiResult} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
