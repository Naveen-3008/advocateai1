import React, { useState, useEffect, useRef } from 'react';
import { Upload, Camera, Loader2, Trash2, FileSearch, X } from 'lucide-react';
import {
  db,
  addDoc,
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
import { SupportedLanguage, SUPPORTED_LANGUAGES } from '../data/indianLawData';
import { apiUrl, userHeaders, FreeQuotaInfo } from '../lib/api';
import { MarkdownRenderer } from './MarkdownRenderer';
import { useToast } from './Toast';

interface SavedAnalysis {
  id: string;
  title: string;
  fileName?: string;
  fileType?: string;
  summaryMarkdown: string;
}

export function CaseIntelligenceView({ uid, defaultLanguage }: { uid: string; defaultLanguage: SupportedLanguage }) {
  const { showToast } = useToast();
  const [workspaceTitle, setWorkspaceTitle] = useState('');
  const [userClaims, setUserClaims] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>(defaultLanguage);
  const [fileState, setFileState] = useState<{
    name: string;
    mimeType: string;
    base64Data?: string;
    textContent?: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeReport, setActiveReport] = useState<SavedAnalysis | null>(null);
  const [savedList, setSavedList] = useState<SavedAnalysis[]>([]);
  const [quota, setQuota] = useState<FreeQuotaInfo | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const camRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    loadAnalyses();
    fetch(apiUrl('/api/usage/quota'), { headers: userHeaders(uid) })
      .then((r) => r.json())
      .then((data) => {
        if (typeof data?.remaining === 'number') setQuota(data);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  async function loadAnalyses() {
    try {
      const q = query(collection(db, 'caseAnalyses'), where('ownerId', '==', uid), limit(30));
      const snap = await getDocs(q);
      setSavedList(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedAnalysis, 'id'>) })));
    } catch {
      // ignore initial empty load
    }
  }

  async function handleFile(file: File | null) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('File size must be 5 MB or smaller (free-tier limit).', 'error');
      return;
    }
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.docx')) {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
        const resp = await fetch(apiUrl('/api/ai/extract-docx'), {
          method: 'POST',
          headers: userHeaders(uid, true),
          body: JSON.stringify({ base64Data: btoa(bin) }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'DOCX extraction failed.');
        setFileState({ name: file.name, mimeType: 'text/plain', textContent: data.text });
        if (!workspaceTitle) setWorkspaceTitle(file.name.replace(/\.[^.]+$/, ''));
        showToast(`Loaded ${file.name}.`, 'success');
      } else if (lower.endsWith('.txt') || file.type === 'text/plain') {
        const text = await file.text();
        setFileState({ name: file.name, mimeType: 'text/plain', textContent: text.slice(0, 58000) });
        if (!workspaceTitle) setWorkspaceTitle(file.name.replace(/\.[^.]+$/, ''));
        showToast(`Loaded ${file.name}.`, 'success');
      } else if (file.type === 'application/pdf' || file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const base64Data = result.includes(',') ? result.split(',')[1] : result;
          setFileState({ name: file.name, mimeType: file.type, base64Data });
          if (!workspaceTitle) setWorkspaceTitle(file.name.replace(/\.[^.]+$/, ''));
          showToast(`Loaded ${file.name} for OCR & legal analysis.`, 'success');
        };
        reader.readAsDataURL(file);
      } else {
        showToast('Supported formats: PDF, DOCX, TXT, JPG, JPEG, PNG.', 'error');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to read file.', 'error');
    }
  }

  async function runAnalysis() {
    const title = workspaceTitle.trim() || fileState?.name || 'Untitled Case Analysis';
    const combinedText = fileState?.textContent || pastedText.trim();
    if (!fileState?.base64Data && !combinedText) {
      showToast('Upload a PDF/DOCX/TXT/Image or paste case text first.', 'error');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch(apiUrl('/api/ai/analyze-case'), {
        method: 'POST',
        headers: userHeaders(uid, true),
        body: JSON.stringify({
          title,
          fileName: fileState?.name,
          mimeType: fileState?.mimeType,
          base64Data: fileState?.base64Data,
          textContent: combinedText || undefined,
          userClaims: userClaims.trim() || undefined,
          language,
        }),
      });
      const data = await resp.json();
      if (data.quota) setQuota(data.quota);
      if (!resp.ok) throw new Error(data.error || 'Analysis failed.');

      const ref = await addDoc(collection(db, 'caseAnalyses'), {
        ownerId: uid,
        title: title.slice(0, 210),
        fileName: (fileState?.name || 'Pasted Text').slice(0, 190),
        fileType: (fileState?.mimeType || 'text/plain').slice(0, 55),
        summaryMarkdown: String(data.analysis || '').slice(0, 63000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const created: SavedAnalysis = {
        id: ref.id,
        title,
        fileName: fileState?.name || 'Pasted Text',
        fileType: fileState?.mimeType || 'text/plain',
        summaryMarkdown: data.analysis,
      };
      setActiveReport(created);
      setSavedList((prev) => [created, ...prev]);
      await logUsageEvent(uid, 'case_intelligence', data.model || 'gemini-helium', 'ok');
      showToast('Case Intelligence report saved to workspace.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to analyze case file.', 'error');
      await logUsageEvent(uid, 'case_intelligence', 'gemini-helium', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function removeAnalysis(id: string) {
    try {
      await deleteDoc(doc(db, 'caseAnalyses', id));
      setSavedList((prev) => prev.filter((a) => a.id !== id));
      if (activeReport?.id === id) setActiveReport(null);
      showToast('Analysis deleted.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `caseAnalyses/${id}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">
            AI Case Intelligence &amp; OCR
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Extracts parties, dates, sections, evidence, contradictions, and sections A–J. Strictly separates Document Facts, Allegations, User Claims, and AI Suggestions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {quota && (
            <span className="text-xs font-mono-legal text-slate-500 dark:text-slate-400">
              {quota.remaining}/{quota.limit} free today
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
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Case Workspace Name
              </label>
              <input
                type="text"
                value={workspaceTitle}
                onChange={(e) => setWorkspaceTitle(e.target.value)}
                placeholder="e.g., State v. Rajesh Kumar — FIR 142/2026"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center bg-slate-50/60 dark:bg-slate-950/40">
              <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,image/jpeg,image/png" className="hidden" onChange={(e) => handleFile(e.target.files?.[0] || null)} />
              <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFile(e.target.files?.[0] || null)} />
              {fileState ? (
                <div className="flex items-center justify-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                  <span className="truncate max-w-[220px]">{fileState.name}</span>
                  <button onClick={() => setFileState(null)} aria-label="Remove file"><X className="w-4 h-4 text-slate-500" /></button>
                </div>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
                    PDF, DOCX, TXT, JPG, JPEG, or PNG (scanned OCR supported · max 5 MB)
                  </p>
                  <div className="flex justify-center gap-2">
                    <button onClick={() => fileRef.current?.click()} className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white hover:opacity-90">
                      Upload File
                    </button>
                    <button onClick={() => camRef.current?.click()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <Camera className="w-3.5 h-3.5" /> Scan
                    </button>
                  </div>
                </>
              )}
            </div>

            {!fileState && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Or Paste Case Pleadings / FIR / Judgment Text
                </label>
                <textarea
                  rows={4}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste text from FIR, plaint, written statement, or court order..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Optional Client / User-Provided Claims (tagged separately)
              </label>
              <textarea
                rows={2}
                value={userClaims}
                onChange={(e) => setUserClaims(e.target.value)}
                placeholder="State what your client alleges — AI will keep this separate from document facts."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <button
              onClick={runAnalysis}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
              {loading ? 'Analyzing Document (OCR + Sections A–J)...' : 'Generate Case Intelligence Report'}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
              Saved Workspaces ({savedList.length})
            </h2>
            {savedList.length === 0 ? (
              <p className="text-xs text-slate-500">No analyzed case workspaces yet.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {savedList.map((a) => (
                  <div
                    key={a.id}
                    onClick={() => setActiveReport(a)}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer text-xs ${
                      activeReport?.id === a.id
                        ? 'border-violet-400 dark:border-violet-600 bg-violet-50/60 dark:bg-violet-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{a.title}</p>
                      <p className="text-slate-500 truncate">{a.fileName || 'Document'}</p>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); removeAnalysis(a.id); }} className="text-slate-400 hover:text-rose-600 shrink-0" aria-label="Delete workspace">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          {loading ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-violet-600 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Running OCR extraction and structured analysis A–J...
              </p>
              <p className="text-xs text-slate-500 mt-1">Separating Document Facts, Allegations, User Claims, and AI Suggestions.</p>
            </div>
          ) : activeReport ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                <p className="text-xs text-violet-700 dark:text-violet-400 font-medium">{activeReport.fileName || 'Case Workspace'}</p>
                <h2 className="text-lg font-semibold text-[#0B1F3A] dark:text-white mt-0.5">{activeReport.title}</h2>
              </div>
              <MarkdownRenderer content={activeReport.summaryMarkdown} />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <FileSearch className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Upload a case file to generate Sections A–J
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Overview · Chronological Timeline · Key Facts &amp; Allegations · Legal Issues · Relevant Statutes · Precedents · Strengths/Weaknesses · Missing Info · Investigation Questions · Document References
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
