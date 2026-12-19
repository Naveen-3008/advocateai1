import React, { useState } from 'react';
import { Download, Trash2, Save, Sun, Moon } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  UserProfileData,
  updateUserProfile,
  exportAllUserData,
  deleteAllUserDataAndAccount,
} from '../firebase';
import { SUPPORTED_LANGUAGES, SupportedLanguage, USER_ROLE_LABELS, UserRole } from '../data/indianLawData';
import { useToast } from './Toast';

interface SettingsViewProps {
  user: User;
  profile: UserProfileData;
  isDark: boolean;
  onToggleTheme: () => void;
  onProfileUpdate: (updates: Partial<UserProfileData>) => void;
  onAccountDeleted: () => void;
}

export function SettingsView({
  user,
  profile,
  isDark,
  onToggleTheme,
  onProfileUpdate,
  onAccountDeleted,
}: SettingsViewProps) {
  const { showToast } = useToast();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [barCouncilId, setBarCouncilId] = useState(profile.barCouncilId || '');
  const [role, setRole] = useState<UserRole>(profile.role);
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(profile.preferredLanguage);
  const [photoURL, setPhotoURL] = useState(profile.photoURL || '');
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState('');

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const updates: Partial<UserProfileData> = {
        displayName: displayName.trim().slice(0, 120) || profile.displayName,
        barCouncilId: barCouncilId.trim().slice(0, 80),
        role,
        preferredLanguage,
        photoURL: photoURL.trim().slice(0, 580),
      };
      await updateUserProfile(user.uid, updates);
      onProfileUpdate(updates);
      showToast('Profile and preferences saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const data = await exportAllUserData(user.uid);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nyaya-one-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Data export downloaded (JSON).', 'success');
    } catch {
      showToast('Failed to export account data.', 'error');
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount() {
    if (confirmDelete !== 'DELETE') {
      showToast('Type DELETE exactly to confirm permanent account deletion.', 'error');
      return;
    }
    try {
      await deleteAllUserDataAndAccount(user);
      showToast('Your account and stored records have been deleted.', 'success');
      onAccountDeleted();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Account deletion failed.';
      if (msg.includes('requires-recent-login')) {
        showToast('Please sign out and sign back in before deleting your account.', 'error');
      } else {
        showToast(msg, 'error');
      }
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-serif-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">
          Profile, Language &amp; Privacy Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Manage your account profile, preferred language, appearance, DPDP Act data export, and account deletion.
        </p>
      </div>

      <form onSubmit={saveProfile} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Account Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input type="text" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email (Verified Identity)</label>
            <input type="text" disabled value={user.email || ''} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-500" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {(Object.entries(USER_ROLE_LABELS) as Array<[UserRole, string]>).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Preferred Language (All AI Replies)</label>
            <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.code} ({l.native})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Bar Council Enrolment ID (Optional)</label>
            <input type="text" value={barCouncilId} onChange={(e) => setBarCouncilId(e.target.value)} placeholder="e.g., D/1234/2018" className="w-full px-3 py-2 text-sm font-mono-legal rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Profile Image URL (Optional)</label>
            <input type="url" value={photoURL} onChange={(e) => setPhotoURL(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            Switch to {isDark ? 'Light' : 'Dark'} Theme
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white hover:opacity-90 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* DPDP Data Export */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Export My Data (DPDP Act)</h2>
          <p className="text-xs text-slate-500 mt-1">
            Download a JSON archive of your profile, conversations, cases, clients, hearings, tasks, drafts, analyses, and saved judgments.
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" /> {exporting ? 'Exporting...' : 'Download JSON'}
        </button>
      </div>

      {/* Account Deletion */}
      <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 p-6 space-y-3">
        <h2 className="text-sm font-semibold text-rose-800 dark:text-rose-300">Delete Account &amp; Private Records</h2>
        <p className="text-xs text-rose-700/80 dark:text-rose-300/80 leading-relaxed">
          Permanently removes your user profile, cases, drafts, conversations, and authentication account. This cannot be undone. Type <strong>DELETE</strong> to confirm.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={confirmDelete}
            onChange={(e) => setConfirmDelete(e.target.value)}
            placeholder="Type DELETE"
            className="px-3 py-2 text-xs rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-950"
          />
          <button
            onClick={handleDeleteAccount}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Permanently
          </button>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        <strong>Legal AI Disclaimer:</strong> This platform provides AI-assisted legal information, research and document preparation. It does not replace advice from a qualified advocate. AI outputs may contain errors. Verify all laws, citations, facts and procedural requirements before relying on them.
      </div>
    </div>
  );
}
