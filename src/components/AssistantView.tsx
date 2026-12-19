import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Square,
  Plus,
  Trash2,
  Copy,
  RefreshCw,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Paperclip,
  Camera,
  X,
  ExternalLink,
  Globe,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import {
  db,
  collection,
  addDoc,
  doc,
  getDocs,
  deleteDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
  logUsageEvent,
} from '../firebase';
import { SUPPORTED_LANGUAGES, SupportedLanguage } from '../data/indianLawData';
import { apiUrl, userHeaders, FreeQuotaInfo } from '../lib/api';
import { MarkdownRenderer } from './MarkdownRenderer';
import { useToast } from './Toast';

interface ConversationItem {
  id: string;
  title: string;
  language: SupportedLanguage;
  mode: 'fast' | 'deep';
  messageCount: number;
}

interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName?: string;
  modelUsed?: string;
  citations?: Array<{ url: string; title?: string }>;
}

interface AssistantViewProps {
  uid: string;
  defaultLanguage: SupportedLanguage;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
}

const STARTER_PROMPTS = [
  'Explain anticipatory bail procedure under BNSS Section 482 vs CrPC Section 438.',
  'What are the mandatory timelines for a Section 138 NI Act cheque bounce case?',
  'Compare IPC Section 420 with BNS Section 318(4) and transitional applicability.',
  'Draft a checklist for electronic evidence admissibility certificate under BSA Section 63.',
];

export function AssistantView({ uid, defaultLanguage, initialPrompt, onConsumeInitialPrompt }: AssistantViewProps) {
  const { showToast } = useToast();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>(defaultLanguage);
  const [mode, setMode] = useState<'fast' | 'deep'>('fast');
  const [useGrounding, setUseGrounding] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [listening, setListening] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [quota, setQuota] = useState<FreeQuotaInfo | null>(null);
  const [attachment, setAttachment] = useState<{
    name: string;
    mimeType: string;
    base64Data?: string;
    textContent?: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    setLanguage(defaultLanguage);
  }, [defaultLanguage]);

  useEffect(() => {
    loadConversations();
    fetch(apiUrl('/api/usage/quota'), { headers: userHeaders(uid) })
      .then((r) => r.json())
      .then((data) => {
        if (typeof data?.remaining === 'number') setQuota(data);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setInput(initialPrompt);
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt, onConsumeInitialPrompt]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  async function loadConversations() {
    setLoadingConvs(true);
    try {
      const q = query(
        collection(db, 'conversations'),
        where('ownerId', '==', uid),
        orderBy('updatedAt', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationItem, 'id'>) }));
      setConversations(list);
    } catch {
      // Fallback without index if composite index is still building
      try {
        const q2 = query(collection(db, 'conversations'), where('ownerId', '==', uid), limit(30));
        const snap2 = await getDocs(q2);
        setConversations(snap2.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationItem, 'id'>) })));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'conversations');
      }
    } finally {
      setLoadingConvs(false);
    }
  }

  async function openConversation(convId: string) {
    setActiveConvId(convId);
    const conv = conversations.find((c) => c.id === convId);
    if (conv) {
      setLanguage(conv.language);
      setMode(conv.mode);
    }
    try {
      const q = query(
        collection(db, 'conversations', convId, 'messages'),
        where('ownerId', '==', uid),
        orderBy('createdAt', 'asc'),
        limit(80)
      );
      const snap = await getDocs(q);
      setMessages(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            role: data.role,
            content: data.content,
            attachmentName: data.attachmentName,
            modelUsed: data.modelUsed,
          };
        })
      );
    } catch {
      try {
        const q2 = query(
          collection(db, 'conversations', convId, 'messages'),
          where('ownerId', '==', uid),
          limit(80)
        );
        const snap2 = await getDocs(q2);
        setMessages(
          snap2.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              role: data.role,
              content: data.content,
              attachmentName: data.attachmentName,
              modelUsed: data.modelUsed,
            };
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `conversations/${convId}/messages`);
      }
    }
  }

  function startNewChat() {
    if (streaming) abortRef.current?.abort();
    setActiveConvId(null);
    setMessages([]);
    setAttachment(null);
  }

  async function deleteConversation(convId: string, e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, 'conversations', convId));
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) startNewChat();
      showToast('Conversation deleted.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `conversations/${convId}`);
    }
  }

  async function handleFileSelected(file: File | null) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('File size must be under 5 MB (free-tier limit).', 'error');
      return;
    }
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.docx')) {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
        const b64 = btoa(bin);
        const resp = await fetch(apiUrl('/api/ai/extract-docx'), {
          method: 'POST',
          headers: userHeaders(uid, true),
          body: JSON.stringify({ base64Data: b64 }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'DOCX extraction failed.');
        setAttachment({ name: file.name, mimeType: 'text/plain', textContent: data.text });
        showToast(`Attached ${file.name} (${data.text.length} chars extracted).`, 'success');
      } else if (lower.endsWith('.txt') || file.type === 'text/plain') {
        const text = await file.text();
        setAttachment({ name: file.name, mimeType: 'text/plain', textContent: text.slice(0, 32000) });
        showToast(`Attached ${file.name}.`, 'success');
      } else if (file.type.startsWith('image/') || file.type === 'application/pdf') {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const base64Data = result.includes(',') ? result.split(',')[1] : result;
          setAttachment({ name: file.name, mimeType: file.type, base64Data });
          showToast(`Attached ${file.name}.`, 'success');
        };
        reader.readAsDataURL(file);
      } else {
        showToast('Upload PDF, DOCX, TXT, JPG, or PNG files.', 'error');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to attach file.', 'error');
    }
  }

  function toggleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: (e: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: (e: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      showToast('Voice recognition is not supported on this browser. Try Chrome or Android WebView.', 'error');
      return;
    }
    try {
      const rec = new SR();
      const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === language);
      rec.lang = langMeta?.bcp47 || 'en-IN';
      rec.interimResults = false;
      rec.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((r) => r[0].transcript)
          .join(' ');
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      rec.onerror = (e) => {
        setListening(false);
        if (e.error === 'not-allowed') {
          showToast('Microphone permission denied. Please enable microphone access in browser/app settings.', 'error');
        } else {
          showToast(`Voice input stopped (${e.error}).`, 'info');
        }
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      showToast('Unable to access microphone.', 'error');
    }
  }

  function speakMessage(text: string, idx: number) {
    if (!('speechSynthesis' in window)) {
      showToast('Text-to-speech is not supported on this device.', 'error');
      return;
    }
    if (speakingIdx === idx) {
      window.speechSynthesis.cancel();
      setSpeakingIdx(null);
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text.replace(/[#*_`]/g, '').slice(0, 2000);
    const utt = new SpeechSynthesisUtterance(clean);
    const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === language);
    utt.lang = langMeta?.bcp47 || 'en-IN';
    utt.onend = () => setSpeakingIdx(null);
    utt.onerror = () => setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(utt);
  }

  async function sendPrompt(overrideText?: string, isRegenerate = false) {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend || streaming) return;

    const currentAttachment = isRegenerate ? null : attachment;
    const baseHistory = isRegenerate ? messages.slice(0, -1) : messages;
    const userMsg: ChatMessage = {
      role: 'user',
      content: textToSend,
      attachmentName: currentAttachment?.name,
    };

    if (!isRegenerate) {
      setInput('');
      setAttachment(null);
    }
    const assistantPlaceholder: ChatMessage = { role: 'assistant', content: '', citations: [] };
    setMessages([...baseHistory, userMsg, assistantPlaceholder]);
    setStreaming(true);

    // Ensure conversation exists in Firestore
    let convId = activeConvId;
    try {
      if (!convId) {
        const title = textToSend.slice(0, 72) || 'Legal Consultation';
        const ref = await addDoc(collection(db, 'conversations'), {
          ownerId: uid,
          title,
          language,
          mode,
          messageCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        convId = ref.id;
        setActiveConvId(convId);
        setConversations((prev) => [{ id: ref.id, title, language, mode, messageCount: 1 }, ...prev]);
      }
      if (!isRegenerate) {
        await addDoc(collection(db, 'conversations', convId, 'messages'), {
          ownerId: uid,
          role: 'user',
          content: textToSend.slice(0, 31000),
          ...(currentAttachment?.name ? { attachmentName: currentAttachment.name.slice(0, 190) } : {}),
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.error('Failed saving prompt:', err);
    }

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = '';
    let modelUsed = 'gemini-helium';
    let receivedCitations: Array<{ url: string; title?: string }> = [];

    try {
      const apiMessages = [...baseHistory, userMsg]
        .filter((m) => m.content.trim().length > 0)
        .slice(-16)
        .map((m) => ({ role: m.role, content: m.content }));

      const response = await fetch(apiUrl('/api/ai/chat'), {
        method: 'POST',
        headers: userHeaders(uid, true),
        body: JSON.stringify({
          messages: apiMessages,
          language,
          mode,
          useGrounding,
          ...(currentAttachment ? { attachment: currentAttachment } : {}),
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const errJson = await response.json().catch(() => ({ error: 'AI service error.' }));
        if (errJson.quota) setQuota(errJson.quota);
        throw new Error(errJson.error || 'Unable to connect to AI service.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';
        for (const chunk of parts) {
          if (!chunk.startsWith('data: ')) continue;
          const jsonStr = chunk.slice(6).trim();
          if (!jsonStr) continue;
          const ev = JSON.parse(jsonStr) as {
            type: string;
            text?: string;
            model?: string;
            message?: string;
            quota?: FreeQuotaInfo;
            sources?: Array<{ url: string; title?: string }>;
          };
          if (ev.type === 'meta') {
            if (ev.model) modelUsed = ev.model;
            if (ev.quota) setQuota(ev.quota);
          }
          if (ev.type === 'done' && ev.quota) {
            setQuota(ev.quota);
          }
          if (ev.type === 'delta' && ev.text) {
            accumulated += ev.text;
            setMessages((prev) => {
              const copy = [...prev];
              copy[copy.length - 1] = {
                role: 'assistant',
                content: accumulated,
                modelUsed,
                citations: receivedCitations,
              };
              return copy;
            });
          } else if (ev.type === 'citations' && ev.sources) {
            receivedCitations = ev.sources;
            setMessages((prev) => {
              const copy = [...prev];
              copy[copy.length - 1] = {
                ...copy[copy.length - 1],
                citations: receivedCitations,
              };
              return copy;
            });
          } else if (ev.type === 'error') {
            throw new Error(ev.message || 'Streaming error occurred.');
          }
        }
      }

      if (convId && accumulated.trim()) {
        await addDoc(collection(db, 'conversations', convId, 'messages'), {
          ownerId: uid,
          role: 'assistant',
          content: accumulated.slice(0, 31500),
          modelUsed,
          citationsCount: receivedCitations.length,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'conversations', convId), {
          language,
          mode,
          messageCount: baseHistory.length + 2,
          updatedAt: serverTimestamp(),
        });
        await logUsageEvent(uid, 'assistant_chat', modelUsed, 'ok');
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        showToast('Generation stopped.', 'info');
      } else {
        const msg = err instanceof Error ? err.message : 'AI request failed.';
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = {
            role: 'assistant',
            content: `**Unable to complete response:** ${msg}`,
          };
          return copy;
        });
        await logUsageEvent(uid, 'assistant_chat', modelUsed, 'error');
        showToast(msg, 'error');
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  function handleRegenerate() {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) sendPrompt(lastUser.content, true);
  }

  function handleCopy(text: string) {
    navigator.clipboard.writeText(text).then(
      () => showToast('Copied to clipboard.', 'success'),
      () => showToast('Failed to copy text.', 'error')
    );
  }

  return (
    <div className="h-[calc(100vh-7.5rem)] lg:h-[calc(100vh-4.5rem)] flex gap-4">
      {/* Left Conversation History Panel */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={startNewChat}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            New Consultation
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loadingConvs ? (
            <div className="space-y-2 p-2">
              <div className="h-8 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
              <div className="h-8 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            </div>
          ) : conversations.length === 0 ? (
            <p className="text-xs text-slate-500 p-3 text-center">No saved consultations yet.</p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => openConversation(c.id)}
                className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                  activeConvId === c.id
                    ? 'bg-violet-50 dark:bg-violet-950/50 text-violet-900 dark:text-violet-200 font-medium'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate flex-1">{c.title}</span>
                <button
                  onClick={(e) => deleteConversation(c.id, e)}
                  aria-label="Delete conversation"
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Container */}
      <div className="flex-1 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {/* Toolbar */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <button
              onClick={startNewChat}
              className="lg:hidden p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              aria-label="New chat"
            >
              <Plus className="w-4 h-4" />
            </button>
            <div className="flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs">
              <button
                onClick={() => setMode('fast')}
                className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
                  mode === 'fast'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Fast Answer
              </button>
              <button
                onClick={() => setMode('deep')}
                className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
                  mode === 'deep'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Deep Analysis
              </button>
            </div>
            <button
              onClick={() => setUseGrounding(!useGrounding)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                useGrounding
                  ? 'border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/40 text-violet-800 dark:text-violet-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              {useGrounding ? 'Source Verification On' : 'Source Verification Off'}
            </button>
          </div>
          <div className="flex items-center gap-3">
            {quota && (
              <span className="hidden sm:inline text-[11px] font-mono-legal text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {quota.remaining}/{quota.limit} free today
              </span>
            )}
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              aria-label="Response language"
              className="px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.code} · {l.native}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col justify-center items-center text-center max-w-2xl mx-auto">
              <MessageSquare className="w-8 h-8 text-violet-700 dark:text-violet-400 mb-3" />
              <h2 className="font-serif-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">
                Indian Legal AI Assistant
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Structured answers covering direct answer, BNS/BNSS/BSA &amp; legacy provisions, simple explanations, verified judgments, next steps, and limitations.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-7 w-full">
                {STARTER_PROMPTS.map((sp) => (
                  <button
                    key={sp}
                    onClick={() => sendPrompt(sp)}
                    className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-violet-400 dark:hover:border-violet-600 text-xs text-slate-700 dark:text-slate-300 leading-relaxed transition-colors"
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] sm:max-w-[82%] rounded-xl px-4 py-3 ${
                    m.role === 'user'
                      ? 'bg-[#0B1F3A] text-white dark:bg-violet-700 text-sm'
                      : 'bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {m.attachmentName && (
                    <p className="text-[11px] opacity-80 mb-1.5 font-mono-legal">
                      Attachment: {m.attachmentName}
                    </p>
                  )}
                  {m.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                  ) : m.content ? (
                    <>
                      <MarkdownRenderer content={m.content} />
                      {m.citations && m.citations.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700">
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                            Retrieved Source Links ({m.citations.length})
                          </p>
                          <div className="space-y-1">
                            {m.citations.map((c, i) => (
                              <a
                                key={i}
                                href={c.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 text-xs text-violet-700 dark:text-violet-400 hover:underline break-all"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span>{c.title || c.url}</span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                      {!streaming && (
                        <div className="mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                          <button
                            onClick={() => handleCopy(m.content)}
                            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                          >
                            <Copy className="w-3.5 h-3.5" /> Copy
                          </button>
                          <button
                            onClick={() => speakMessage(m.content, idx)}
                            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                          >
                            {speakingIdx === idx ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                            {speakingIdx === idx ? 'Stop' : 'Read Aloud'}
                          </button>
                          {idx === messages.length - 1 && (
                            <button
                              onClick={handleRegenerate}
                              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
                      Drafting structured Indian legal response...
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-3 bg-white dark:bg-slate-900">
          {attachment && (
            <div className="mb-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300">
              <span className="truncate max-w-[240px]">{attachment.name}</span>
              <button onClick={() => setAttachment(null)} aria-label="Remove attachment">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach PDF, DOCX, TXT, or Image"
              className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              title="Scan document with camera"
              className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={listening ? 'Stop voice input' : 'Voice question'}
              className={`p-2.5 rounded-lg border shrink-0 transition-colors ${
                listening
                  ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-600'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendPrompt();
                }
              }}
              placeholder={`Ask an Indian legal question in ${language}...`}
              className="flex-1 resize-none max-h-32 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-600/40"
            />
            {streaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 shrink-0"
              >
                <Square className="w-3.5 h-3.5" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => sendPrompt()}
                disabled={!input.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white text-sm font-medium hover:opacity-90 disabled:opacity-40 shrink-0"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-500 mt-2">
            Free-tier Gemini AI ({quota ? `${quota.remaining}/${quota.limit} requests left today · ` : ''}max 5 MB upload). Verify statutory provisions, BNS/BNSS/BSA transitions, and citations before relying on them.
          </p>
        </div>
      </div>
    </div>
  );
}
