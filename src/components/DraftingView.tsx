import React, { useState, useEffect } from 'react';
import {
  FileText,
  Wand2,
  ShieldAlert,
  Save,
  Printer,
  Download,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  db,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  collection,
  getDocs,
  query,
  where,
  limit,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
  logUsageEvent,
} from '../firebase';
import { DRAFT_TEMPLATES, SUPPORTED_LANGUAGES, SupportedLanguage } from '../data/indianLawData';
import { apiUrl, userHeaders, FreeQuotaInfo } from '../lib/api';
import { exportDraftToDocx, exportDraftToPdf } from '../lib/documentExport';
import { MarkdownRenderer } from './MarkdownRenderer';
import { useToast } from './Toast';

interface SavedDraft {
  id: string;
  title: string;
  category: string;
  content: string;
  language?: string;
  version: number;
  status: 'Draft' | 'Review Pending' | 'Finalized';
}

export function DraftingView({ uid, defaultLanguage }: { uid: string; defaultLanguage: SupportedLanguage }) {
  const { showToast } = useToast();
  const [selectedTemplateId, setSelectedTemplateId] = useState(DRAFT_TEMPLATES[0].id);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [language, setLanguage] = useState<SupportedLanguage>(defaultLanguage);
  const [draftTitle, setDraftTitle] = useState(DRAFT_TEMPLATES[0].category);
  const [draftContent, setDraftContent] = useState('');
  const [auditReport, setAuditReport] = useState('');
  const [improveInstruction, setImproveInstruction] = useState('');
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [activeVersion, setActiveVersion] = useState(1);
  const [savedDrafts, setSavedDrafts] = useState<SavedDraft[]>([]);
  const [loadingAction, setLoadingAction] = useState<null | 'generate' | 'improve' | 'audit'>(null);
  const [previewMode, setPreviewMode] = useState<'edit' | 'preview'>('edit');
  const [quota, setQuota] = useState<FreeQuotaInfo | null>(null);

  const template = DRAFT_TEMPLATES.find((t) => t.id === selectedTemplateId) || DRAFT_TEMPLATES[0];

  useEffect(() => {
    loadSavedDrafts();
    fetch(apiUrl('/api/usage/quota'), { headers: userHeaders(uid) })
      .then((r) => r.json())
      .then((data) => {
        if (typeof data?.remaining === 'number') setQuota(data);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  async function loadSavedDrafts() {
    try {
      const q = query(collection(db, 'drafts'), where('ownerId', '==', uid), limit(40));
      const snap = await getDocs(q);
      setSavedDrafts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedDraft, 'id'>) })));
    } catch {
      // ignore initial empty load
    }
  }

  function handleTemplateChange(id: string) {
    setSelectedTemplateId(id);
    const tpl = DRAFT_TEMPLATES.find((t) => t.id === id);
    if (tpl) {
      setDraftTitle(tpl.category);
      setFields({});
      setActiveDraftId(null);
      setActiveVersion(1);
      setAuditReport('');
    }
  }

  async function callDraftApi(action: 'generate' | 'improve' | 'audit') {
    setLoadingAction(action);
    try {
      const resp = await fetch(apiUrl('/api/ai/draft'), {
        method: 'POST',
        headers: userHeaders(uid, true),
        body: JSON.stringify({
          action,
          category: template.category,
          language,
          fields,
          existingContent: draftContent,
          instruction: improveInstruction,
        }),
      });
      const data = await resp.json();
      if (data.quota) setQuota(data.quota);
      if (!resp.ok) throw new Error(data.error || 'Drafting operation failed.');
      if (action === 'audit') {
        setAuditReport(data.content || '');
        showToast('Draft review audit completed.', 'success');
      } else {
        setDraftContent(data.content || '');
        setActiveVersion((v) => (action === 'improve' ? v + 1 : v));
        showToast(action === 'generate' ? 'First draft generated for review.' : 'Draft refined with AI.', 'success');
      }
      await logUsageEvent(uid, `draft_${action}`, data.model || 'gemini-helium', 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to process draft.', 'error');
      await logUsageEvent(uid, `draft_${action}`, 'gemini-helium', 'error');
    } finally {
      setLoadingAction(null);
    }
  }

  async function saveDraft() {
    if (!draftContent.trim()) {
      showToast('Generate or write draft content before saving.', 'error');
      return;
    }
    try {
      if (activeDraftId) {
        const nextVersion = activeVersion + 1;
        await updateDoc(doc(db, 'drafts', activeDraftId), {
          title: draftTitle.trim().slice(0, 210) || template.category,
          category: template.category.slice(0, 95),
          content: draftContent.slice(0, 63000),
          language,
          version: nextVersion,
          status: 'Review Pending',
          updatedAt: serverTimestamp(),
        });
        setActiveVersion(nextVersion);
        setSavedDrafts((prev) =>
          prev.map((d) =>
            d.id === activeDraftId
              ? { ...d, title: draftTitle, content: draftContent, version: nextVersion, status: 'Review Pending' }
              : d
          )
        );
        showToast(`Draft saved (version ${nextVersion}).`, 'success');
      } else {
        const ref = await addDoc(collection(db, 'drafts'), {
          ownerId: uid,
          title: draftTitle.trim().slice(0, 210) || template.category,
          category: template.category.slice(0, 95),
          content: draftContent.slice(0, 63000),
          language,
          version: 1,
          status: 'Draft',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setActiveDraftId(ref.id);
        setActiveVersion(1);
        setSavedDrafts((prev) => [
          {
            id: ref.id,
            title: draftTitle || template.category,
            category: template.category,
            content: draftContent,
            language,
            version: 1,
            status: 'Draft',
          },
          ...prev,
        ]);
        showToast('Draft saved to your workspace.', 'success');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'drafts');
    }
  }

  async function deleteDraft(id: string) {
    try {
      await deleteDoc(doc(db, 'drafts', id));
      setSavedDrafts((prev) => prev.filter((d) => d.id !== id));
      if (activeDraftId === id) {
        setActiveDraftId(null);
        setDraftContent('');
      }
      showToast('Draft deleted.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `drafts/${id}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">
            Legal Document Drafting Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            18 structured Indian legal templates. All generated documents are marked as drafts requiring advocate review — never auto-filed.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {quota && (
            <span className="text-xs font-mono-legal text-slate-500 dark:text-slate-400">
              {quota.remaining}/{quota.limit} free AI drafts today
            </span>
          )}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.code} · {l.native}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Template Picker & Inputs */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                1. Document Category (18 Templates)
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {DRAFT_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>{t.category}</option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-1.5">{template.description}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Draft Title
              </label>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="space-y-3 pt-1">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">2. Enter Relevant Details</p>
              {template.fields.map((f) => (
                <div key={f.key}>
                  <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                    {f.label}
                  </label>
                  {f.multiline ? (
                    <textarea
                      rows={3}
                      value={fields[f.key] || ''}
                      onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  ) : (
                    <input
                      type="text"
                      value={fields[f.key] || ''}
                      onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={() => callDraftApi('generate')}
              disabled={loadingAction !== null}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60"
            >
              {loadingAction === 'generate' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              Generate First Draft
            </button>
          </div>

          {/* Saved Drafts */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
              Saved Drafts ({savedDrafts.length})
            </h2>
            {savedDrafts.length === 0 ? (
              <p className="text-xs text-slate-500">No saved drafts yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {savedDrafts.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => {
                      setActiveDraftId(d.id);
                      setDraftTitle(d.title);
                      setDraftContent(d.content);
                      setActiveVersion(d.version);
                    }}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{d.title}</p>
                      <p className="text-slate-500">v{d.version} · {d.status}</p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteDraft(d.id); }}
                      className="text-slate-400 hover:text-rose-600 shrink-0"
                      aria-label="Delete draft"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Editable Preview, AI Refine, Export */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900 no-print">
              <div className="flex items-center gap-2 text-xs">
                <div className="flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
                  <button
                    onClick={() => setPreviewMode('edit')}
                    className={`px-2.5 py-1 rounded font-medium ${previewMode === 'edit' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setPreviewMode('preview')}
                    className={`px-2.5 py-1 rounded font-medium ${previewMode === 'preview' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}
                  >
                    Preview
                  </button>
                </div>
                <span className="text-slate-500 font-mono-legal">v{activeVersion}</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={saveDraft}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#0B1F3A] dark:bg-violet-600 text-white hover:opacity-90"
                >
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
                <button
                  onClick={() => draftContent && exportDraftToDocx(draftTitle || template.category, draftContent)}
                  disabled={!draftContent}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" /> DOCX
                </button>
                <button
                  onClick={() => draftContent && exportDraftToPdf(draftTitle || template.category, draftContent)}
                  disabled={!draftContent}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </button>
                <button
                  onClick={() => window.print()}
                  disabled={!draftContent}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
              </div>
            </div>

            <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200/70 dark:border-amber-900/60 text-[11px] text-amber-800 dark:text-amber-300">
              DRAFT — FOR PROFESSIONAL LEGAL REVIEW ONLY. Verify facts, jurisdiction, court fee, and limitation before execution.
            </div>

            <div className="p-4 print-only-content">
              {previewMode === 'edit' ? (
                <textarea
                  rows={18}
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder="Your generated Indian legal draft will appear here for full editing..."
                  className="w-full p-3 text-sm font-serif-legal leading-relaxed rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-violet-600/30"
                />
              ) : (
                <div className="min-h-[380px] p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                  {draftContent ? (
                    <MarkdownRenderer content={draftContent} />
                  ) : (
                    <p className="text-sm text-slate-400">No draft content yet.</p>
                  )}
                </div>
              )}
            </div>

            {/* AI Refine / Audit Toolbar */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 space-y-3 no-print">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={improveInstruction}
                  onChange={(e) => setImproveInstruction(e.target.value)}
                  placeholder="Optional refinement instruction (e.g., strengthen prayer clause, make tone firmer)"
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  onClick={() => callDraftApi('improve')}
                  disabled={!draftContent || loadingAction !== null}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-violet-300 dark:border-violet-700 text-violet-800 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/40 disabled:opacity-40 whitespace-nowrap"
                >
                  {loadingAction === 'improve' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                  Improve Draft
                </button>
                <button
                  onClick={() => callDraftApi('audit')}
                  disabled={!draftContent || loadingAction !== null}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                >
                  {loadingAction === 'audit' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                  Check Missing Info
                </button>
              </div>
            </div>
          </div>

          {auditReport && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white mb-3">
                Formatting &amp; Missing Information Audit
              </h3>
              <MarkdownRenderer content={auditReport} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
