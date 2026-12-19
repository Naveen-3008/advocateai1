import React, { useState, useEffect } from 'react';
import { ShieldCheck, Users, Activity, Mail, Settings } from 'lucide-react';
import {
  db,
  collection,
  getDocs,
  updateDoc,
  setDoc,
  doc,
  limit,
  query,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { UserRole, USER_ROLE_LABELS } from '../data/indianLawData';
import { apiUrl } from '../lib/api';
import { useToast } from './Toast';

interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  preferredLanguage: string;
}

interface UsageRow {
  id: string;
  feature: string;
  model?: string;
  status: 'ok' | 'error';
}

interface ContactRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
}

export function AdminView() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [usage, setUsage] = useState<UsageRow[]>([]);
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [health, setHealth] = useState<{
    status?: string;
    version?: string;
    billingMode?: string;
    limits?: { dailyFreeAiPerUser?: number; maxUploadMb?: number };
    models?: { primaryFree?: string; fallbackFree?: string };
    integrations?: {
      geminiFreeTier?: boolean;
      kanoonDevPilot?: boolean;
      firebaseSpark?: boolean;
      cloudflareProxyReady?: boolean;
      githubReleasesApkConfigured?: boolean;
    };
  } | null>(null);
  const [dailyLimit, setDailyLimit] = useState(25);
  const [enableResearch, setEnableResearch] = useState(true);
  const [enableDrafting, setEnableDrafting] = useState(true);
  const [enableCaseIntel, setEnableCaseIntel] = useState(true);

  useEffect(() => {
    loadAdminData();
    fetch(apiUrl('/api/health')).then((r) => r.json()).then(setHealth).catch(() => {});
  }, []);

  async function loadAdminData() {
    try {
      const [uSnap, logSnap, cSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(50))),
        getDocs(query(collection(db, 'usageLogs'), limit(100))),
        getDocs(query(collection(db, 'contactMessages'), limit(30))),
      ]);
      setUsers(uSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminUserRow, 'id'>) })));
      setUsage(logSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UsageRow, 'id'>) })));
      setContacts(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactRow, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_console');
    }
  }

  async function changeRole(userId: string, role: UserRole) {
    try {
      await updateDoc(doc(db, 'users', userId), { role, updatedAt: serverTimestamp() });
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
      showToast('User role updated.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
  }

  async function saveConfig() {
    try {
      await setDoc(doc(db, 'systemConfig', 'global'), {
        defaultModel: 'gemini-helium',
        enableResearchGrounding: enableResearch,
        enableDrafting,
        enableCaseIntelligence: enableCaseIntel,
        dailyLimitPerUser: Number(dailyLimit) || 100,
        updatedAt: serverTimestamp(),
      });
      showToast('System configuration saved.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'systemConfig/global');
    }
  }

  const okCalls = usage.filter((u) => u.status === 'ok').length;
  const errCalls = usage.filter((u) => u.status === 'error').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">
          Administrator Console
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Privacy-preserving governance: private user case records and confidential chat transcripts are intentionally excluded from administrator views.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <Users className="w-4 h-4 text-violet-600 mb-2" />
          <p className="text-xs text-slate-500">Registered Users</p>
          <p className="font-mono-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white mt-0.5">{users.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <Activity className="w-4 h-4 text-emerald-600 mb-2" />
          <p className="text-xs text-slate-500">AI Calls (OK)</p>
          <p className="font-mono-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white mt-0.5">{okCalls}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <ShieldCheck className="w-4 h-4 text-rose-600 mb-2" />
          <p className="text-xs text-slate-500">AI Errors Logged</p>
          <p className="font-mono-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white mt-0.5">{errCalls}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <Mail className="w-4 h-4 text-amber-600 mb-2" />
          <p className="text-xs text-slate-500">Contact Inquiries</p>
          <p className="font-mono-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white mt-0.5">{contacts.length}</p>
        </div>
      </div>

      {/* System Health & Feature Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Zero-Cost Stack &amp; System Health</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Server Status / Billing Mode</span>
              <span className="font-mono-legal font-medium text-emerald-700 dark:text-emerald-400">
                {health?.status === 'ok' ? `OK · ${health.billingMode || 'free-tier'}` : 'Checking'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Gemini API (Free Tier Only)</span>
              <span className="font-mono-legal">
                {health?.integrations?.geminiFreeTier ? 'Configured' : 'Missing Key'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Active Free Models</span>
              <span className="font-mono-legal text-[11px]">
                {health?.models?.primaryFree || 'gemini-helium'} → {health?.models?.fallbackFree || 'gemini-3.5-flash-lite'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Kanoon.dev Free Pilot API</span>
              <span className="font-mono-legal text-emerald-700 dark:text-emerald-400">
                {health?.integrations?.kanoonDevPilot !== false ? 'Active (No Key Required)' : 'Unavailable'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Firebase Spark &amp; Cloudflare Proxy</span>
              <span className="font-mono-legal">
                {health?.integrations?.firebaseSpark !== false ? 'Spark' : 'Check'} · {health?.integrations?.cloudflareProxyReady ? 'Worker Ready' : 'Unset'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>GitHub Releases APK URL</span>
              <span className="font-mono-legal">
                {health?.integrations?.githubReleasesApkConfigured ? 'Configured' : 'Pending Release'}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span>Free-Tier Limits (Server Enforced)</span>
              <span className="font-mono-legal">
                {health?.limits?.dailyFreeAiPerUser ?? 25}/day · {health?.limits?.maxUploadMb ?? 5} MB max
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white flex items-center gap-2">
            <Settings className="w-4 h-4" /> Platform Feature Controls
          </h2>
          <div className="space-y-2.5 text-xs">
            <label className="flex items-center justify-between">
              <span>Enable Research Grounding</span>
              <input type="checkbox" checked={enableResearch} onChange={(e) => setEnableResearch(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between">
              <span>Enable Document Drafting</span>
              <input type="checkbox" checked={enableDrafting} onChange={(e) => setEnableDrafting(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between">
              <span>Enable Case Intelligence</span>
              <input type="checkbox" checked={enableCaseIntel} onChange={(e) => setEnableCaseIntel(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-4">
              <span>Daily Limit / User</span>
              <input type="number" value={dailyLimit} onChange={(e) => setDailyLimit(Number(e.target.value))} className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-legal" />
            </label>
            <button onClick={saveConfig} className="mt-2 px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white font-medium text-xs">
              Save Configuration
            </button>
          </div>
        </div>
      </div>

      {/* User Directory */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Registered Users &amp; Roles</h2>
        </div>
        <table className="min-w-full text-xs divide-y divide-slate-200 dark:divide-slate-800">
          <thead className="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th className="px-4 py-2.5 text-left">Name</th>
              <th className="px-4 py-2.5 text-left">Email</th>
              <th className="px-4 py-2.5 text-left">Language</th>
              <th className="px-4 py-2.5 text-left">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-2.5 font-medium">{u.displayName}</td>
                <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{u.email}</td>
                <td className="px-4 py-2.5">{u.preferredLanguage}</td>
                <td className="px-4 py-2.5">
                  <select
                    value={u.role}
                    onChange={(e) => changeRole(u.id, e.target.value as UserRole)}
                    className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {(Object.entries(USER_ROLE_LABELS) as Array<[UserRole, string]>).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Contact Inquiries */}
      {contacts.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Recent Contact Inquiries</h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {contacts.map((c) => (
              <div key={c.id} className="py-3 text-xs space-y-1">
                <p className="font-semibold text-slate-900 dark:text-white">{c.subject} — {c.name} ({c.email})</p>
                <p className="text-slate-600 dark:text-slate-300">{c.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
