import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  Globe,
  Menu,
  Scale,
  Search,
  ShieldCheck,
  Smartphone,
  Sun,
  Moon,
  X,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { addDoc, collection, db, serverTimestamp } from '../firebase';
import { PWAInstallButton } from './PWAInstallButton';
import { useToast } from './Toast';

export type PublicPage =
  | 'home'
  | 'features'
  | 'assistant'
  | 'research'
  | 'drafting'
  | 'case-intelligence'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'contact'
  | 'download';

interface PublicWebsiteProps {
  page: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onEnterWorkspace?: () => void;
  isSignedIn: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
}

const IMG_HERO = '/src/assets/images/hero_courthouse_atrium_1797655967063.jpg';
const IMG_DESK = '/src/assets/images/feature_advocate_desk_1797655967808.jpg';
const IMG_ANDROID = '/src/assets/images/feature_mobile_android_1797655967980.jpg';
const IMG_LIBRARY = '/src/assets/images/library_law_volumes_1797655967903.jpg';
const IMG_BOARDROOM = '/src/assets/images/chambers_boardroom_dusk_1797655969102.jpg';

const APK_DOWNLOAD_URL = import.meta.env.VITE_APK_DOWNLOAD_URL || '';
const GITHUB_RELEASES_URL = import.meta.env.VITE_GITHUB_RELEASES_URL || '';
const APK_VERSION = import.meta.env.VITE_APK_VERSION || '1.1.0';
const APK_SHA256 = import.meta.env.VITE_APK_SHA256 || '';
const APK_SIZE_MB = import.meta.env.VITE_APK_SIZE_MB || '';

export function PublicWebsite({
  page,
  onNavigate,
  onOpenAuth,
  onEnterWorkspace,
  isSignedIn,
  isDark,
  onToggleTheme,
}: PublicWebsiteProps) {
  const { showToast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactDone, setContactDone] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const navGo = (p: PublicPage) => {
    setMobileMenuOpen(false);
    onNavigate(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrimaryAction = () => {
    if (isSignedIn && onEnterWorkspace) {
      onEnterWorkspace();
    } else {
      onOpenAuth('login');
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactSubject.trim() || contactMessage.trim().length < 5) {
      showToast('Please complete all fields (message at least 5 characters).', 'error');
      return;
    }
    setContactSubmitting(true);
    try {
      await addDoc(collection(db, 'contactMessages'), {
        name: contactName.trim().slice(0, 120),
        email: contactEmail.trim().slice(0, 200),
        subject: contactSubject.trim().slice(0, 180),
        message: contactMessage.trim().slice(0, 3000),
        createdAt: serverTimestamp(),
      });
      setContactDone(true);
      setContactName('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
      showToast('Your inquiry has been submitted.', 'success');
    } catch {
      showToast('Unable to submit your inquiry right now. Please try again shortly.', 'error');
    } finally {
      setContactSubmitting(false);
    }
  };

  const buildCommand = 'npm run build && npx cap sync android && cd android && ./gradlew assembleRelease';

  const copyBuildCommand = async () => {
    try {
      await navigator.clipboard.writeText(buildCommand);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      showToast('Copy failed — please select and copy manually.', 'error');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#070E1C] text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#070E1C]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            onClick={() => navGo('home')}
            className="text-lg font-bold tracking-tight text-[#0B1F3A] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            NYAYA ONE
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button onClick={() => navGo('features')} className={`hover:text-[#0B1F3A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${page === 'features' ? 'text-violet-700 dark:text-violet-400' : ''}`}>
              Features
            </button>
            <button onClick={() => navGo('research')} className={`hover:text-[#0B1F3A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${page === 'research' ? 'text-violet-700 dark:text-violet-400' : ''}`}>
              Research
            </button>
            <button onClick={() => navGo('drafting')} className={`hover:text-[#0B1F3A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${page === 'drafting' ? 'text-violet-700 dark:text-violet-400' : ''}`}>
              Drafting
            </button>
            <button onClick={() => navGo('case-intelligence')} className={`hover:text-[#0B1F3A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${page === 'case-intelligence' ? 'text-violet-700 dark:text-violet-400' : ''}`}>
              Intelligence
            </button>
            <button onClick={() => navGo('download')} className={`hover:text-[#0B1F3A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${page === 'download' ? 'text-violet-700 dark:text-violet-400' : ''}`}>
              Download
            </button>
          </nav>

          {/* Zone 3: 1 primary action (+ compact mobile menu trigger on small screens) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handlePrimaryAction}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1F3A] text-white dark:bg-violet-600 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              {isSignedIn ? 'Open Workspace' : 'Sign In'}
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070E1C] px-4 py-4 space-y-2">
            {([
              ['features', 'Features'],
              ['assistant', 'AI Legal Assistant'],
              ['research', 'Legal Research'],
              ['drafting', 'Legal Drafting'],
              ['case-intelligence', 'Case Intelligence'],
              ['download', 'Download Android App'],
              ['about', 'About'],
              ['contact', 'Contact'],
            ] as Array<[PublicPage, string]>).map(([key, label]) => (
              <button
                key={key}
                onClick={() => navGo(key)}
                className="block w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        {page === 'home' && (
          <>
            {/* Editorial Split Hero */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center">
                  <p className="text-xs font-medium text-violet-700 dark:text-violet-400 tracking-wide mb-4">
                    Indian Legal Intelligence Platform · BNS, BNSS &amp; BSA Ready
                  </p>
                  <h1 className="font-serif-legal text-[clamp(2.25rem,4vw,3.6rem)] font-semibold leading-[1.1] tracking-tight text-[#0B1F3A] dark:text-white">
                    Intelligent Legal Assistance. One Platform.
                  </h1>
                  <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                    Built for Indian advocates, junior counsel, law students, chambers, and citizens. Research verified sources, draft structured notices and petitions, analyze scanned case files, and track hearings across web and Android.
                  </p>
                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => (isSignedIn && onEnterWorkspace ? onEnterWorkspace() : onOpenAuth('register'))}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                    >
                      {isSignedIn ? 'Enter Legal Workstation' : 'Start Free Workspace'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => navGo('download')}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Smartphone className="w-4 h-4" />
                      Download Android App
                    </button>
                    <PWAInstallButton compact />
                  </div>
                  <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>8 Indian languages</span>
                    <span aria-hidden="true">·</span>
                    <span>18 drafting templates</span>
                    <span aria-hidden="true">·</span>
                    <span>DPDP Act aligned</span>
                    <span aria-hidden="true">·</span>
                    <button onClick={onToggleTheme} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                      {isDark ? 'Light mode' : 'Dark mode'}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 relative">
                    <img
                      src={IMG_HERO}
                      alt="Contemporary Indian courthouse marble colonnade atrium"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-6">
                      <p className="text-xs text-slate-200">
                        Unified legal workstation for constitutional, criminal, civil, and commercial practice.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Full-width Statutory Transition Strip */}
              <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-slate-800 divide-x divide-y lg:divide-y-0 divide-slate-200 dark:divide-slate-800">
                <div className="py-5 px-4 sm:px-6">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Criminal Substantive</p>
                  <p className="font-mono-legal text-base font-semibold text-[#0B1F3A] dark:text-white mt-1">IPC → BNS 2023</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Effective 1 July 2024</p>
                </div>
                <div className="py-5 px-4 sm:px-6">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Criminal Procedure</p>
                  <p className="font-mono-legal text-base font-semibold text-[#0B1F3A] dark:text-white mt-1">CrPC → BNSS 2023</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Zero FIR &amp; bail mapping</p>
                </div>
                <div className="py-5 px-4 sm:px-6">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Evidence Law</p>
                  <p className="font-mono-legal text-base font-semibold text-[#0B1F3A] dark:text-white mt-1">IEA → BSA 2023</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Sec. 63 digital records</p>
                </div>
                <div className="py-5 px-4 sm:px-6">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Deterministic Tools</p>
                  <p className="font-mono-legal text-base font-semibold text-[#0B1F3A] dark:text-white mt-1">13 Legal Utilities</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">NI 138, Limitation &amp; MACT</p>
                </div>
              </div>
            </section>

            {/* Asymmetric Bento Capabilities */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="max-w-2xl mb-12">
                <h2 className="font-serif-legal text-3xl sm:text-4xl font-semibold text-[#0B1F3A] dark:text-white">
                  Built for how Indian chambers actually work.
                </h2>
                <p className="mt-3 text-slate-600 dark:text-slate-300 leading-relaxed">
                  Every workflow separates verified statutory rules from AI-assisted research and highlights transitional applicability clearly.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-900/60 flex flex-col">
                  <div className="h-64 overflow-hidden bg-slate-200 dark:bg-slate-800">
                    <img src={IMG_DESK} alt="Advocate desk with bound Indian law volumes" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                  <div className="p-7 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-medium text-violet-700 dark:text-violet-400">01. Conversational &amp; Grounded Research</p>
                      <h3 className="text-xl font-semibold text-[#0B1F3A] dark:text-white mt-1.5">
                        Streaming Indian Legal AI with verified source links
                      </h3>
                      <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        Ask follow-up questions in English, Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, or Marathi with voice dictation and attached PDFs or scanned notices. Search free Indian judgments via Kanoon.dev pilot API alongside verified links to India Code, Supreme Court SCR, and official eCourts portals — never invented citations.
                      </p>
                    </div>
                    <div className="mt-5 flex items-center gap-5 text-sm font-medium">
                      <button onClick={() => navGo('assistant')} className="text-[#0B1F3A] dark:text-violet-400 hover:underline inline-flex items-center gap-1">
                        Explore AI Assistant <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => navGo('research')} className="text-slate-600 dark:text-slate-300 hover:underline">
                        Research Engine
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-7 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-violet-700 dark:text-violet-400">02. Document Drafting Studio</p>
                    <h3 className="text-xl font-semibold text-[#0B1F3A] dark:text-white mt-1.5">
                      18 Indian templates with DOCX &amp; PDF export
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Generate legal notices, cheque bounce notices u/s 138 NI Act, bail &amp; anticipatory bail petitions, writ petitions, consumer complaints, RTI applications, and commercial agreements. Refine paragraphs with AI, audit missing clauses, keep versions, and export formatted Word or PDF files marked for professional review.
                    </p>
                  </div>
                  <button onClick={() => navGo('drafting')} className="mt-6 text-sm font-medium text-[#0B1F3A] dark:text-violet-400 hover:underline inline-flex items-center gap-1">
                    View Drafting Studio <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-7 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-violet-700 dark:text-violet-400">03. Case Management &amp; Calendar</p>
                    <h3 className="text-xl font-semibold text-[#0B1F3A] dark:text-white mt-1.5">
                      Track matters, CNR numbers, clients &amp; hearings
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Maintain isolated per-user case dockets, opposing parties, client contacts, hearing calendar reminders, deadlines, and notes synced securely via Firebase Firestore.
                    </p>
                  </div>
                  <button onClick={handlePrimaryAction} className="mt-6 text-sm font-medium text-[#0B1F3A] dark:text-violet-400 hover:underline inline-flex items-center gap-1">
                    Open Dashboard <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-900/60 grid grid-cols-1 sm:grid-cols-2">
                  <div className="h-56 sm:h-auto overflow-hidden bg-slate-200 dark:bg-slate-800">
                    <img src={IMG_LIBRARY} alt="Law library volumes and legal researcher" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                  <div className="p-7 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-medium text-violet-700 dark:text-violet-400">04. Case Intelligence &amp; OCR</p>
                      <h3 className="text-xl font-semibold text-[#0B1F3A] dark:text-white mt-1.5">
                        Turn scanned pleadings into structured timelines
                      </h3>
                      <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        Upload PDFs, DOCX files, TXT notes, or scanned JPG/PNG images. NYAYA ONE extracts parties, dates, sections, evidence, and contradictions — explicitly tagging Document Facts, User Claims, Allegations, and AI Suggestions.
                      </p>
                    </div>
                    <button onClick={() => navGo('case-intelligence')} className="mt-5 text-sm font-medium text-[#0B1F3A] dark:text-violet-400 hover:underline inline-flex items-center gap-1">
                      Explore Case Intelligence <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Android APK Spotlight */}
            <section className="bg-[#0B1F3A] text-white py-16 lg:py-20">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-7">
                  <p className="text-xs font-medium text-violet-300 tracking-wide mb-3">
                    Android App &amp; Installable PWA
                  </p>
                  <h2 className="font-serif-legal text-3xl sm:text-4xl font-semibold leading-tight">
                    Carry your entire legal chamber onto the court corridor.
                  </h2>
                  <p className="mt-4 text-slate-300 leading-relaxed max-w-xl">
                    NYAYA ONE runs as both an installable Progressive Web App and a Capacitor-packaged Android application connected to the exact same encrypted backend, Firebase Auth account, and Firestore case records. Capture scanned FIRs or notices directly with the camera and dictate queries in your regional language.
                  </p>
                  <div className="mt-7 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs text-slate-300 max-w-xl">
                    <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0" /> Camera OCR upload</div>
                    <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0" /> Voice dictation</div>
                    <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0" /> Persistent sign-in</div>
                  </div>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <button
                      onClick={() => navGo('download')}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-violet-600 text-white hover:bg-violet-500 transition-colors whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      Go to Download Page (/download)
                    </button>
                  </div>
                </div>
                <div className="lg:col-span-5 flex justify-center">
                  <div className="max-w-xs w-full aspect-[3/4] rounded-2xl overflow-hidden border border-white/15 bg-slate-900">
                    <img src={IMG_ANDROID} alt="NYAYA ONE Android smartphone preview" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                </div>
              </div>
            </section>

            {/* Legal Responsibility Section */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7">
                  <h2 className="font-serif-legal text-2xl sm:text-3xl font-semibold text-[#0B1F3A] dark:text-white">
                    Responsible legal intelligence, transparent verification.
                  </h2>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    This platform provides AI-assisted legal information, research, and document preparation. It does not replace advice from a qualified advocate. AI outputs may contain errors. Verify all laws, citations, facts, and procedural requirements before relying on them.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <a href="https://www.indiacode.nic.in/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-violet-700 dark:hover:text-violet-400">India Code <ExternalLink className="w-3 h-3" /></a>
                    <a href="https://digiscr.sci.gov.in/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-violet-700 dark:hover:text-violet-400">Supreme Court SCR <ExternalLink className="w-3 h-3" /></a>
                    <a href="https://judgments.ecourts.gov.in/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-violet-700 dark:hover:text-violet-400">eCourts Judgments <ExternalLink className="w-3 h-3" /></a>
                    <a href="https://ecourts.gov.in/ecourts_home/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-violet-700 dark:hover:text-violet-400">High Courts <ExternalLink className="w-3 h-3" /></a>
                  </div>
                </div>
                <div className="lg:col-span-5">
                  <div className="aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                    <img src={IMG_BOARDROOM} alt="Modern New Delhi legal chambers boardroom at dusk" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {page === 'download' && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-7">
                <p className="text-xs font-medium text-violet-700 dark:text-violet-400 mb-2">
                  Official Distribution · /download
                </p>
                <h1 className="font-serif-legal text-3xl sm:text-4xl font-semibold text-[#0B1F3A] dark:text-white">
                  Download NYAYA ONE for Android
                </h1>
                <p className="mt-3 text-slate-600 dark:text-slate-300 leading-relaxed">
                  Packaged with Capacitor over the same secure web platform, sharing identical Firebase Authentication accounts, Firestore case storage, and server-side AI endpoints.
                </p>

                <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs mb-6">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Version</p>
                      <p className="font-mono-legal font-semibold text-slate-900 dark:text-white mt-0.5">{APK_VERSION}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Min Android</p>
                      <p className="font-mono-legal font-semibold text-slate-900 dark:text-white mt-0.5">Android 8.0+</p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Package Size</p>
                      <p className="font-mono-legal font-semibold text-slate-900 dark:text-white mt-0.5">{APK_SIZE_MB ? `${APK_SIZE_MB} MB` : 'Built via Gradle'}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Package ID</p>
                      <p className="font-mono-legal font-semibold text-slate-900 dark:text-white mt-0.5 truncate">com.nyayaone.legal</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {APK_DOWNLOAD_URL ? (
                      <a
                        href={APK_DOWNLOAD_URL}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white text-sm font-semibold hover:opacity-90"
                      >
                        <Download className="w-4 h-4" />
                        Download Signed APK (v{APK_VERSION})
                      </a>
                    ) : (
                      <div className="space-y-3 w-full">
                        <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 leading-relaxed">
                          <strong>GitHub Releases APK Pending Upload:</strong> No release binary URL is currently set in <code className="font-mono-legal">VITE_APK_DOWNLOAD_URL</code>. Publish the signed release APK on <strong>GitHub Releases</strong> (free — no Google Play Developer fee required) or install the live <strong>PWA app</strong> directly on Android Chrome right now.
                        </p>
                        <PWAInstallButton />
                      </div>
                    )}
                    {GITHUB_RELEASES_URL && (
                      <a
                        href={GITHUB_RELEASES_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        GitHub Releases <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400">
                    Distributed free via GitHub Releases — no Google Play Developer registration or paid store fees required.
                  </p>

                  {APK_SHA256 && (
                    <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">SHA-256 Checksum</p>
                      <p className="font-mono-legal text-[11px] break-all text-slate-700 dark:text-slate-300">{APK_SHA256}</p>
                    </div>
                  )}
                </div>

                <div className="mt-8 space-y-6">
                  <div>
                    <h2 className="text-lg font-semibold text-[#0B1F3A] dark:text-white">Release History</h2>
                    <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                      <div className="py-4 space-y-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">v1.1.0 — Zero-Cost Architecture Update</h3>
                          <span className="text-xs font-mono-legal text-slate-500">Current</span>
                        </div>
                        <ul className="text-sm text-slate-600 dark:text-slate-300 space-y-1 list-disc pl-5">
                          <li>Removed paid legal API dependencies and added free Kanoon.dev pilot search with partial coverage notice.</li>
                          <li>Switched AI proxy strictly to Gemini free-tier models with per-user daily quotas (25/day) and 5 MB upload caps.</li>
                          <li>Added Cloudflare Workers Free edge proxy template and GitHub Releases APK distribution metadata.</li>
                          <li>Direct official links to India Code, Supreme Court SCR, eCourts Judgment Search, and High Courts.</li>
                        </ul>
                      </div>
                      <div className="py-4 space-y-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">v1.0.0 — Initial Platform Release</h3>
                          <span className="text-xs font-mono-legal text-slate-500">Initial</span>
                        </div>
                        <ul className="text-sm text-slate-600 dark:text-slate-300 space-y-1 list-disc pl-5">
                          <li>Streaming AI Legal Assistant across 8 Indian languages with voice dictation and camera OCR uploads.</li>
                          <li>18 Indian legal drafting templates with offline-capable DOCX and PDF exports.</li>
                          <li>Case Management, Hearings Calendar, Knowledge Library, and 13 deterministic statutory tools.</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-lg font-semibold text-[#0B1F3A] dark:text-white">Android APK Installation Steps</h2>
                    <ol className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal pl-5">
                      <li>Download the signed <code className="font-mono-legal">nyaya-one-release.apk</code> from GitHub Releases on your Android device (8.0 Oreo or newer).</li>
                      <li>Open the downloaded APK and allow <strong>Install from unknown sources</strong> for your browser when prompted.</li>
                      <li>Verify the SHA-256 checksum (<code className="font-mono-legal">sha256sum nyaya-one-release.apk</code>) before installing on managed firm devices.</li>
                      <li>Sign in with your Google or Email account to sync your web workspace automatically via Firebase Spark.</li>
                    </ol>
                  </div>

                  <div>
                    <h2 className="text-lg font-semibold text-[#0B1F3A] dark:text-white">Build &amp; Publish Free Release APK (Capacitor + GitHub Releases)</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-2.5">
                      Capacitor config is pre-wired in <code className="font-mono-legal">capacitor.config.ts</code>. Build on a machine with Android Studio / JDK 17+, then upload the signed APK to a GitHub Release tag:
                    </p>
                    <div className="rounded-lg bg-slate-900 text-slate-100 p-4 font-mono-legal text-xs flex items-center justify-between gap-3">
                      <code className="overflow-x-auto">{buildCommand}</code>
                      <button
                        onClick={copyBuildCommand}
                        className="p-1.5 rounded hover:bg-slate-800 shrink-0"
                        aria-label="Copy build command"
                      >
                        {copiedCmd ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 max-w-sm mx-auto">
                  <img src={IMG_ANDROID} alt="NYAYA ONE mobile interface" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </div>
              </div>
            </div>
          </section>
        )}

        {(page === 'features' || page === 'assistant' || page === 'research' || page === 'drafting' || page === 'case-intelligence') && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
            <div>
              <p className="text-xs font-medium text-violet-700 dark:text-violet-400 mb-2">Platform Module Overview</p>
              <h1 className="font-serif-legal text-3xl sm:text-4xl font-semibold text-[#0B1F3A] dark:text-white">
                {page === 'features' && 'Complete Suite of Legal AI Capabilities'}
                {page === 'assistant' && 'AI Legal Assistant for Indian Law'}
                {page === 'research' && 'Grounded Indian Legal Research Engine'}
                {page === 'drafting' && 'Legal Document Drafting Studio'}
                {page === 'case-intelligence' && 'AI Case Intelligence & Document Analysis'}
              </h1>
              <p className="mt-3 text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Designed specifically for BNS, BNSS, BSA 2023 and transitional IPC/CrPC/IEA workflows with transparent citation verification and DPDP-aligned per-user storage.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                { icon: Scale, title: 'Conversational AI Legal Assistant', desc: 'Token-by-token streaming responses, 7-part Indian law structure, stop/regenerate/copy, voice input, TTS playback, and image/PDF/DOCX uploads across 8 Indian languages.' },
                { icon: Search, title: 'Free Legal Research Engine', desc: 'Search Indian judgments via Kanoon.dev free pilot (no API key required) plus free-tier grounded search linking directly to India Code, Supreme Court SCR, eCourts, and High Courts.' },
                { icon: FileText, title: '18 Document Drafting Templates', desc: 'Draft notices, 138 NI Act notices, consumer complaints, bail & anticipatory bail petitions, writs, contracts, and RTI applications with AI paragraph refinement, audit, DOCX & PDF export.' },
                { icon: Briefcase, title: 'Case Intelligence & OCR', desc: 'Upload PDFs, Word docs, or scanned images to generate sections A–J: overview, timeline, facts vs allegations vs suggestions, legal issues, contradictions, and page references.' },
                { icon: BookOpen, title: 'Statutory Tools & Knowledge Library', desc: 'Deterministic calculators for Limitation Act 1963, NI Act 138/142, and MACT compensation plus IPC↔BNS, CrPC↔BNSS, and IEA↔BSA mappers.' },
                { icon: Globe, title: 'Multilingual & Role-Based Security', desc: 'Full support for English, Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, and Marathi with isolated Firebase Auth & Firestore security rules.' },
              ].map((f) => (
                <div key={f.title} className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 bg-white dark:bg-slate-900/50">
                  <f.icon className="w-5 h-5 text-violet-700 dark:text-violet-400 mb-3" />
                  <h3 className="font-semibold text-[#0B1F3A] dark:text-white">{f.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>

            <div className="pt-4">
              <button
                onClick={handlePrimaryAction}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white text-sm font-semibold hover:opacity-90"
              >
                {isSignedIn ? 'Open Your Workspace' : 'Sign In to Start'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {page === 'about' && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
            <h1 className="font-serif-legal text-3xl font-semibold text-[#0B1F3A] dark:text-white">About NYAYA ONE</h1>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              NYAYA ONE is built to unify legal research, document preparation, scanned case file analysis, statutory calculators, and docket management inside a single responsive workspace for the Indian legal ecosystem.
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Our engineering priorities are accuracy over fabrication, explicit separation between statutory rules and AI analysis, multilingual accessibility across eight Indian languages, and privacy-first data isolation aligned with India’s Digital Personal Data Protection (DPDP) Act, 2023.
            </p>
            <div className="aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <img src={IMG_BOARDROOM} alt="Legal chambers boardroom" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </div>
          </section>
        )}

        {page === 'privacy' && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h1 className="font-serif-legal text-3xl font-semibold text-[#0B1F3A] dark:text-white mb-4">Privacy Policy (DPDP Act Aligned)</h1>
            <p><strong>1. Data Isolation:</strong> Every user’s profile, conversations, case records, clients, hearings, drafts, and analyses are stored in Firebase Firestore with owner-only security rules enforcing strict tenant isolation.</p>
            <p><strong>2. AI Processing:</strong> Prompts and attached documents are transmitted over HTTPS solely to server-side Gemini endpoints with <code className="font-mono-legal">store: false</code> to prevent unnecessary server-side prompt retention.</p>
            <p><strong>3. Data Principal Rights:</strong> In accordance with the Digital Personal Data Protection Act, 2023, signed-in users may export all their stored workspace records (JSON) or permanently delete their account and associated records directly inside Settings.</p>
            <p><strong>4. Administrator Privacy Boundary:</strong> Administrators only view registered account metadata and aggregated usage statuses — private client documents and confidential case transcripts are not exposed in the admin dashboard.</p>
            <p><strong>5. Official Disclaimer:</strong> Do not upload highly sensitive unredacted identity numbers (e.g., Aadhaar/PAN) unless necessary for drafting.</p>
          </section>
        )}

        {page === 'terms' && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h1 className="font-serif-legal text-3xl font-semibold text-[#0B1F3A] dark:text-white mb-4">Terms &amp; Conditions</h1>
            <p><strong>1. Not Legal Advice:</strong> This platform provides AI-assisted legal information, research, and document preparation. It does not replace advice from a qualified advocate. AI outputs may contain errors. Verify all laws, citations, facts, and procedural requirements before relying on them.</p>
            <p><strong>2. Draft Status:</strong> Every document generated inside Drafting Studio is a preliminary draft requiring independent verification and review by an enrolled advocate prior to signing, service, or court filing.</p>
            <p><strong>3. No Outcome Guarantees:</strong> NYAYA ONE never guarantees court outcomes, bail grants, compensation amounts, or litigation success.</p>
            <p><strong>4. Authorized Sources:</strong> Users agree not to misuse the platform to scrape restricted databases or upload unlawful material.</p>
          </section>
        )}

        {page === 'contact' && (
          <section className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <h1 className="font-serif-legal text-3xl font-semibold text-[#0B1F3A] dark:text-white">Contact NYAYA ONE</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Reach out for law firm deployments, academic access, Android distribution inquiries, or support.
            </p>
            {contactDone ? (
              <div className="mt-8 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-6">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
                  <ShieldCheck className="w-5 h-5" /> Inquiry received
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-2">
                  Thank you for contacting NYAYA ONE. Your message has been securely saved for administrator review.
                </p>
                <button
                  onClick={() => setContactDone(false)}
                  className="mt-4 text-sm font-medium text-violet-700 dark:text-violet-400 hover:underline"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="mt-8 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Full Name</label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email Address</label>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Subject</label>
                  <input
                    type="text"
                    required
                    value={contactSubject}
                    onChange={(e) => setContactSubject(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Message</label>
                  <textarea
                    rows={5}
                    required
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={contactSubmitting}
                  className="px-5 py-2.5 rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60"
                >
                  {contactSubmitting ? 'Submitting...' : 'Submit Inquiry'}
                </button>
              </form>
            )}
          </section>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#050B16] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
          <div>
            <p className="font-bold tracking-tight text-[#0B1F3A] dark:text-white">NYAYA ONE</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Intelligent Legal Assistance. One Platform. · © {new Date().getFullYear()}
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
            <button onClick={() => navGo('about')} className="hover:text-slate-900 dark:hover:text-white">About</button>
            <button onClick={() => navGo('features')} className="hover:text-slate-900 dark:hover:text-white">Features</button>
            <button onClick={() => navGo('download')} className="hover:text-slate-900 dark:hover:text-white">Android App</button>
            <button onClick={() => navGo('privacy')} className="hover:text-slate-900 dark:hover:text-white">Privacy Policy</button>
            <button onClick={() => navGo('terms')} className="hover:text-slate-900 dark:hover:text-white">Terms</button>
            <button onClick={() => navGo('contact')} className="hover:text-slate-900 dark:hover:text-white">Contact</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
