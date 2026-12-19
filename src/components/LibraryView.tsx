import React, { useState } from 'react';
import { Search, Bookmark, ExternalLink } from 'lucide-react';
import { KNOWLEDGE_LIBRARY, KnowledgeItem } from '../data/indianLawData';
import { db, addDoc, collection, serverTimestamp, handleFirestoreError, OperationType } from '../firebase';
import { useToast } from './Toast';

const CATEGORIES = ['All', 'Constitutional Provision', 'Central Act', 'Landmark Judgment', 'Amendment / Transition', 'Court Portal'] as const;

export function LibraryView({ uid }: { uid: string }) {
  const { showToast } = useToast();
  const [queryText, setQueryText] = useState('');
  const [cat, setCat] = useState<string>('All');

  const filtered = KNOWLEDGE_LIBRARY.filter((item) => {
    const matchesCat = cat === 'All' || item.category === cat;
    const q = queryText.trim().toLowerCase();
    const matchesQ =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.citationOrCode.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  async function bookmarkItem(item: KnowledgeItem) {
    try {
      await addDoc(collection(db, 'savedJudgments'), {
        ownerId: uid,
        title: item.title.slice(0, 280),
        court: item.sourceName.slice(0, 140),
        citation: item.citationOrCode.slice(0, 140),
        date: item.lastVerified,
        sourceUrl: item.sourceUrl,
        verified: true,
        notes: item.summary.slice(0, 500),
        createdAt: serverTimestamp(),
      });
      showToast(`Saved "${item.title}" to bookmarks.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'savedJudgments');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">
          Legal Knowledge Library
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Curated Indian statutes, constitutional provisions, landmark precedents, and official portals with verification dates.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search Acts, Articles, judgments, portals..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                cat === c
                  ? 'bg-[#0B1F3A] dark:bg-violet-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {c === 'Constitutional Provision' ? 'Constitution' : c === 'Amendment / Transition' ? 'Amendments' : c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((item) => (
          <div key={item.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-2 mb-1.5">
                <span className="text-violet-700 dark:text-violet-400 font-medium">{item.category}</span>
                <span>·</span>
                <span className="font-mono-legal">Verified {item.lastVerified}</span>
              </div>
              <h3 className="font-semibold text-[#0B1F3A] dark:text-white">{item.title}</h3>
              <p className="text-xs font-mono-legal text-slate-500 mt-0.5">{item.citationOrCode}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed">{item.summary}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-violet-700 dark:text-violet-400 hover:underline font-medium"
              >
                {item.sourceName} <ExternalLink className="w-3 h-3" />
              </a>
              <button
                onClick={() => bookmarkItem(item)}
                className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <Bookmark className="w-3.5 h-3.5" /> Bookmark
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
