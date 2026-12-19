/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  LayoutDashboard,
  MessageSquare,
  Search,
  FileText,
  FileSearch,
  Briefcase,
  Calculator,
  BookOpen,
  ShieldCheck,
  Settings,
  LogOut,
  Sun,
  Moon,
  Scale,
  Home,
  Loader2,
} from 'lucide-react';
import {
  auth,
  signOut,
  ensureUserProfile,
  isUserAdmin,
  testFirestoreConnection,
  UserProfileData,
} from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PublicWebsite, PublicPage } from './components/PublicWebsite';
import { AuthView } from './components/AuthView';
import { DashboardView, WorkspaceTab } from './components/DashboardView';
import { AssistantView } from './components/AssistantView';
import { ResearchView } from './components/ResearchView';
import { DraftingView } from './components/DraftingView';
import { CaseIntelligenceView } from './components/CaseIntelligenceView';
import { CaseManagementView } from './components/CaseManagementView';
import { LegalToolsView } from './components/LegalToolsView';
import { LibraryView } from './components/LibraryView';
import { AdminView } from './components/AdminView';
import { SettingsView } from './components/SettingsView';

function resolveInitialPublicPage(): PublicPage {
  const path = window.location.pathname.toLowerCase();
  if (path === '/download') return 'download';
  if (path === '/features') return 'features';
  if (path === '/about') return 'about';
  if (path === '/privacy') return 'privacy';
  if (path === '/terms') return 'terms';
  if (path === '/contact') return 'contact';
  return 'home';
}

function NyayaApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [viewMode, setViewMode] = useState<'public' | 'auth' | 'workspace'>('public');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [publicPage, setPublicPage] = useState<PublicPage>(resolveInitialPublicPage);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('dashboard');
  const [pendingPrompt, setPendingPrompt] = useState<string>('');
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const prof = await ensureUserProfile(currentUser);
          setProfile(prof);
        } catch {
          setProfile({
            uid: currentUser.uid,
            email: currentUser.email || '',
            displayName: currentUser.displayName || 'Legal User',
            role: 'general_user',
            preferredLanguage: 'English',
            dpdpConsent: true,
          });
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });

    const onPop = () => {
      const next = resolveInitialPublicPage();
      setPublicPage(next);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      unsub();
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('nyaya_theme', next ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  };

  const navigatePublic = (p: PublicPage) => {
    setPublicPage(p);
    setViewMode('public');
    const urlPath = p === 'home' ? '/' : `/${p}`;
    if (window.location.pathname !== urlPath) {
      window.history.pushState({}, '', urlPath);
    }
  };

  const handleOpenAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setViewMode('auth');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setViewMode('public');
    setPublicPage('home');
  };

  const handleProfileUpdate = (updates: Partial<UserProfileData>) => {
    setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#070E1C] text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-violet-600" />
          Initializing NYAYA ONE...
        </div>
      </div>
    );
  }

  if (viewMode === 'auth' && !user) {
    return (
      <AuthView
        initialMode={authMode}
        onBack={() => setViewMode('public')}
        onSuccess={() => setViewMode('workspace')}
      />
    );
  }

  if (viewMode === 'public' || !user || !profile) {
    return (
      <>
        <PublicWebsite
          page={publicPage}
          onNavigate={navigatePublic}
          onOpenAuth={handleOpenAuth}
          onEnterWorkspace={() => setViewMode('workspace')}
          isSignedIn={Boolean(user)}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />
        <OfflineIndicator />
      </>
    );
  }

  const adminAccess = isUserAdmin(user);

  const navItems: Array<{ id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'assistant', label: 'AI Assistant', icon: MessageSquare },
    { id: 'research', label: 'Legal Research', icon: Search },
    { id: 'drafting', label: 'Drafting Studio', icon: FileText },
    { id: 'intelligence', label: 'Case Intelligence', icon: FileSearch },
    { id: 'cases', label: 'Case Management', icon: Briefcase },
    { id: 'tools', label: 'Legal Tools', icon: Calculator },
    { id: 'library', label: 'Knowledge Library', icon: BookOpen },
    ...(adminAccess ? [{ id: 'admin' as WorkspaceTab, label: 'Admin Console', icon: ShieldCheck }] : []),
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const mobileNavItems: Array<{ id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'assistant', label: 'AI Chat', icon: MessageSquare },
    { id: 'research', label: 'Research', icon: Search },
    { id: 'cases', label: 'Cases', icon: Briefcase },
    { id: 'tools', label: 'Tools', icon: Calculator },
  ];

  const activeNav = navItems.find((n) => n.id === workspaceTab);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#091224] sticky top-0 h-screen no-print">
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          <Scale className="w-5 h-5 text-violet-700 dark:text-violet-400 shrink-0" />
          <span className="font-bold tracking-tight text-base text-[#0B1F3A] dark:text-white whitespace-nowrap">
            NYAYA ONE
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const active = workspaceTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setWorkspaceTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0B1F3A] text-white dark:bg-violet-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            onClick={() => navigatePublic('home')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Home className="w-4 h-4" /> Public Website
          </button>
          <div className="px-3 py-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{profile.displayName}</p>
              <p className="text-[11px] text-slate-500 truncate">{profile.preferredLanguage}</p>
            </div>
            <button
              onClick={handleSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Workspace Header */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#091224]/90 backdrop-blur-md flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="lg:hidden font-bold text-[#0B1F3A] dark:text-white whitespace-nowrap shrink-0">NYAYA ONE</span>
            <span className="hidden lg:inline text-slate-400">Workspace</span>
            <span className="hidden lg:inline text-slate-400">/</span>
            <span className="font-semibold text-slate-900 dark:text-white truncate">
              {activeNav?.label}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              onClick={() => setWorkspaceTab('settings')}
              className="hidden sm:inline-flex px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {profile.preferredLanguage}
            </button>
            <button
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setWorkspaceTab('settings')}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active Module Content */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {workspaceTab === 'dashboard' && (
            <DashboardView
              uid={user.uid}
              profile={profile}
              onNavigate={setWorkspaceTab}
              onAskPrompt={(p) => {
                setPendingPrompt(p);
                setWorkspaceTab('assistant');
              }}
              onProfileUpdate={handleProfileUpdate}
            />
          )}
          {workspaceTab === 'assistant' && (
            <AssistantView
              uid={user.uid}
              defaultLanguage={profile.preferredLanguage}
              initialPrompt={pendingPrompt}
              onConsumeInitialPrompt={() => setPendingPrompt('')}
            />
          )}
          {workspaceTab === 'research' && (
            <ResearchView uid={user.uid} defaultLanguage={profile.preferredLanguage} />
          )}
          {workspaceTab === 'drafting' && (
            <DraftingView uid={user.uid} defaultLanguage={profile.preferredLanguage} />
          )}
          {workspaceTab === 'intelligence' && (
            <CaseIntelligenceView uid={user.uid} defaultLanguage={profile.preferredLanguage} />
          )}
          {workspaceTab === 'cases' && <CaseManagementView uid={user.uid} />}
          {workspaceTab === 'tools' && <LegalToolsView uid={user.uid} defaultLanguage={profile.preferredLanguage} />}
          {workspaceTab === 'library' && <LibraryView uid={user.uid} />}
          {workspaceTab === 'admin' && adminAccess && <AdminView />}
          {workspaceTab === 'settings' && (
            <SettingsView
              user={user}
              profile={profile}
              isDark={isDark}
              onToggleTheme={toggleTheme}
              onProfileUpdate={handleProfileUpdate}
              onAccountDeleted={() => {
                setUser(null);
                setProfile(null);
                setViewMode('public');
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#091224]/95 backdrop-blur-md grid grid-cols-5 no-print">
        {mobileNavItems.map((m) => {
          const active = workspaceTab === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setWorkspaceTab(m.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-violet-700 dark:text-violet-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <m.icon className="w-4 h-4" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <NyayaApp />
      </ToastProvider>
    </ErrorBoundary>
  );
}
