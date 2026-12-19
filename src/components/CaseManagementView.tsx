import React, { useState, useEffect } from 'react';
import { Plus, Trash2, CheckSquare, Square, Calendar as CalendarIcon, Users, Briefcase } from 'lucide-react';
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
} from '../firebase';
import { useToast } from './Toast';

type CaseStatus = 'Active' | 'Pending Filing' | 'Under Argument' | 'Reserved for Orders' | 'Closed' | 'Disposed';

interface CaseItem {
  id: string;
  caseCode: string;
  title: string;
  clientName?: string;
  opposingParty?: string;
  court?: string;
  cnrNumber?: string;
  caseType?: string;
  status: CaseStatus;
  nextHearingDate?: string;
  sections?: string;
  notes?: string;
}

interface ClientItem {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
}

interface HearingItem {
  id: string;
  caseTitle: string;
  court?: string;
  date: string;
  purpose?: string;
  reminderEnabled: boolean;
}

interface TaskRecord {
  id: string;
  title: string;
  dueDate?: string;
  priority: 'Low' | 'Medium' | 'High';
  completed: boolean;
}

export function CaseManagementView({ uid }: { uid: string }) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'cases' | 'calendar' | 'clients' | 'tasks'>('cases');
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [hearings, setHearings] = useState<HearingItem[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [search, setSearch] = useState('');

  // Case form
  const [showCaseForm, setShowCaseForm] = useState(false);
  const [caseCode, setCaseCode] = useState('');
  const [caseTitle, setCaseTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [opposingParty, setOpposingParty] = useState('');
  const [court, setCourt] = useState('');
  const [cnrNumber, setCnrNumber] = useState('');
  const [caseType, setCaseType] = useState('Criminal');
  const [caseStatus, setCaseStatus] = useState<CaseStatus>('Active');
  const [nextHearingDate, setNextHearingDate] = useState('');
  const [sections, setSections] = useState('');
  const [caseNotes, setCaseNotes] = useState('');

  // Hearing form
  const [hCaseTitle, setHCaseTitle] = useState('');
  const [hCourt, setHCourt] = useState('');
  const [hDate, setHDate] = useState('');
  const [hPurpose, setHPurpose] = useState('');

  // Client form
  const [clName, setClName] = useState('');
  const [clPhone, setClPhone] = useState('');
  const [clEmail, setClEmail] = useState('');
  const [clAddress, setClAddress] = useState('');

  // Task form
  const [tTitle, setTTitle] = useState('');
  const [tDue, setTDue] = useState('');
  const [tPriority, setTPriority] = useState<'Low' | 'Medium' | 'High'>('Medium');

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  async function loadAll() {
    try {
      const [cs, cls, hs, ts] = await Promise.all([
        getDocs(query(collection(db, 'cases'), where('ownerId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'clients'), where('ownerId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'hearings'), where('ownerId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'tasks'), where('ownerId', '==', uid), limit(50))),
      ]);
      setCases(cs.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CaseItem, 'id'>) })));
      setClients(cls.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClientItem, 'id'>) })));
      setHearings(hs.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HearingItem, 'id'>) })));
      setTasks(ts.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskRecord, 'id'>) })));
    } catch {
      // keep empty state safely
    }
  }

  async function createCase(e: React.FormEvent) {
    e.preventDefault();
    if (!caseTitle.trim()) return;
    const code = caseCode.trim() || `NY-${Date.now().toString().slice(-5)}`;
    try {
      const payload = {
        ownerId: uid,
        caseCode: code.slice(0, 60),
        title: caseTitle.trim().slice(0, 210),
        clientName: clientName.trim().slice(0, 150),
        opposingParty: opposingParty.trim().slice(0, 150),
        court: court.trim().slice(0, 170),
        cnrNumber: cnrNumber.trim().slice(0, 38),
        caseType: caseType.slice(0, 70),
        status: caseStatus,
        nextHearingDate: nextHearingDate.slice(0, 35),
        sections: sections.trim().slice(0, 380),
        notes: caseNotes.trim().slice(0, 5800),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, 'cases'), payload);
      setCases((prev) => [{ id: ref.id, ...payload } as CaseItem, ...prev]);
      if (nextHearingDate) {
        const href = await addDoc(collection(db, 'hearings'), {
          ownerId: uid,
          caseId: ref.id,
          caseTitle: caseTitle.trim().slice(0, 210),
          court: court.trim().slice(0, 170),
          date: nextHearingDate,
          purpose: 'Scheduled hearing',
          reminderEnabled: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setHearings((prev) => [{ id: href.id, caseTitle, court, date: nextHearingDate, purpose: 'Scheduled hearing', reminderEnabled: true }, ...prev]);
      }
      setShowCaseForm(false);
      setCaseCode(''); setCaseTitle(''); setClientName(''); setOpposingParty(''); setCourt(''); setCnrNumber(''); setNextHearingDate(''); setSections(''); setCaseNotes('');
      showToast('Case added to docket.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cases');
    }
  }

  async function updateCaseStatus(id: string, status: CaseStatus) {
    try {
      await updateDoc(doc(db, 'cases', id), { status, updatedAt: serverTimestamp() });
      setCases((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
      showToast('Case status updated.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cases/${id}`);
    }
  }

  async function deleteCase(id: string) {
    try {
      await deleteDoc(doc(db, 'cases', id));
      setCases((prev) => prev.filter((c) => c.id !== id));
      showToast('Case deleted.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cases/${id}`);
    }
  }

  async function createHearing(e: React.FormEvent) {
    e.preventDefault();
    if (!hCaseTitle.trim() || !hDate) return;
    try {
      const ref = await addDoc(collection(db, 'hearings'), {
        ownerId: uid,
        caseTitle: hCaseTitle.trim().slice(0, 210),
        court: hCourt.trim().slice(0, 170),
        date: hDate,
        purpose: hPurpose.trim().slice(0, 220),
        reminderEnabled: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setHearings((prev) => [{ id: ref.id, caseTitle: hCaseTitle, court: hCourt, date: hDate, purpose: hPurpose, reminderEnabled: true }, ...prev]);
      setHCaseTitle(''); setHCourt(''); setHDate(''); setHPurpose('');
      showToast('Hearing reminder scheduled.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'hearings');
    }
  }

  async function createClient(e: React.FormEvent) {
    e.preventDefault();
    if (!clName.trim()) return;
    try {
      const ref = await addDoc(collection(db, 'clients'), {
        ownerId: uid,
        name: clName.trim().slice(0, 150),
        phone: clPhone.trim().slice(0, 38),
        email: clEmail.trim().slice(0, 190),
        address: clAddress.trim().slice(0, 380),
        notes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setClients((prev) => [{ id: ref.id, name: clName, phone: clPhone, email: clEmail, address: clAddress }, ...prev]);
      setClName(''); setClPhone(''); setClEmail(''); setClAddress('');
      showToast('Client added.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'clients');
    }
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    if (!tTitle.trim()) return;
    try {
      const ref = await addDoc(collection(db, 'tasks'), {
        ownerId: uid,
        title: tTitle.trim().slice(0, 210),
        dueDate: tDue.slice(0, 28),
        priority: tPriority,
        completed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTasks((prev) => [{ id: ref.id, title: tTitle, dueDate: tDue, priority: tPriority, completed: false }, ...prev]);
      setTTitle(''); setTDue('');
      showToast('Task added.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'tasks');
    }
  }

  async function toggleTask(task: TaskRecord) {
    try {
      await updateDoc(doc(db, 'tasks', task.id), { completed: !task.completed, updatedAt: serverTimestamp() });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: !t.completed } : t)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${task.id}`);
    }
  }

  const filteredCases = cases.filter(
    (c) =>
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.caseCode.toLowerCase().includes(search.toLowerCase()) ||
      (c.cnrNumber || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.clientName || '').toLowerCase().includes(search.toLowerCase())
  );

  // Build simple current-month calendar grid
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = today.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  const cells = Array.from({ length: firstDay + daysInMonth }, (_, i) => (i < firstDay ? null : i - firstDay + 1));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-legal text-2xl font-semibold text-[#0B1F3A] dark:text-white">
            Case Management &amp; Calendar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Isolated chamber docket. Automatic live eCourts sync requires authorized API credentials — manual updates &amp; reminders are active.
          </p>
        </div>
        <div className="flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs">
          {([
            ['cases', 'Cases', Briefcase],
            ['calendar', 'Hearings', CalendarIcon],
            ['clients', 'Clients', Users],
            ['tasks', 'Tasks', CheckSquare],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                tab === id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'cases' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search case title, ID, CNR number, or client..."
              className="w-full sm:w-80 px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              onClick={() => setShowCaseForm(!showCaseForm)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white hover:opacity-90"
            >
              <Plus className="w-4 h-4" /> New Case
            </button>
          </div>

          {showCaseForm && (
            <form onSubmit={createCase} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              <input placeholder="Case Title *" required value={caseTitle} onChange={(e) => setCaseTitle(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 md:col-span-2" />
              <input placeholder="Case ID (auto if blank)" value={caseCode} onChange={(e) => setCaseCode(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input placeholder="Client Name" value={clientName} onChange={(e) => setClientName(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input placeholder="Opposing Party" value={opposingParty} onChange={(e) => setOpposingParty(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input placeholder="Court Name" value={court} onChange={(e) => setCourt(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input placeholder="CNR Number (16 chars)" value={cnrNumber} onChange={(e) => setCnrNumber(e.target.value)} className="px-3 py-2 text-sm font-mono-legal rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <select value={caseType} onChange={(e) => setCaseType(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                {['Criminal', 'Civil', 'Writ / Constitutional', 'Family', 'Consumer', 'Commercial / Contract', 'Cheque Bounce (138 NI)', 'Motor Accident (MACT)', 'Labour'].map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
              <select value={caseStatus} onChange={(e) => setCaseStatus(e.target.value as CaseStatus)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                {(['Active', 'Pending Filing', 'Under Argument', 'Reserved for Orders', 'Closed', 'Disposed'] as CaseStatus[]).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input type="date" value={nextHearingDate} onChange={(e) => setNextHearingDate(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input placeholder="Applicable Sections (e.g., BNS 318(4), NI 138)" value={sections} onChange={(e) => setSections(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 md:col-span-2" />
              <textarea rows={2} placeholder="Case notes & strategy reminders" value={caseNotes} onChange={(e) => setCaseNotes(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 md:col-span-3" />
              <div className="md:col-span-3 flex justify-end gap-2">
                <button type="button" onClick={() => setShowCaseForm(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white">Save Case</button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            {filteredCases.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No cases recorded yet. Click <strong>New Case</strong> to start tracking your chamber docket.
              </div>
            ) : (
              <table className="min-w-full text-xs divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-4 py-3 text-left">Case ID / CNR</th>
                    <th className="px-4 py-3 text-left">Title &amp; Parties</th>
                    <th className="px-4 py-3 text-left">Court</th>
                    <th className="px-4 py-3 text-left">Next Hearing</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredCases.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono-legal whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-white">{c.caseCode}</div>
                        {c.cnrNumber && <div className="text-[11px] text-slate-500">{c.cnrNumber}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-white">{c.title}</div>
                        <div className="text-slate-500">{c.clientName || '—'} vs {c.opposingParty || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{c.court || '—'}</td>
                      <td className="px-4 py-3 font-mono-legal whitespace-nowrap text-slate-700 dark:text-slate-300">{c.nextHearingDate || '—'}</td>
                      <td className="px-4 py-3">
                        <select
                          value={c.status}
                          onChange={(e) => updateCaseStatus(c.id, e.target.value as CaseStatus)}
                          className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          {(['Active', 'Pending Filing', 'Under Argument', 'Reserved for Orders', 'Closed', 'Disposed'] as CaseStatus[]).map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => deleteCase(c.id)} className="text-slate-400 hover:text-rose-600" aria-label="Delete case">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-base font-semibold text-[#0B1F3A] dark:text-white mb-4">{monthLabel}</h2>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((day, idx) => {
                if (!day) return <div key={idx} className="h-16 sm:h-20" />;
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayHearings = hearings.filter((h) => h.date === dateStr);
                const isToday = day === today.getDate();
                return (
                  <div
                    key={idx}
                    className={`h-16 sm:h-20 p-1.5 rounded-lg border text-xs flex flex-col ${
                      isToday
                        ? 'border-violet-500 bg-violet-50/50 dark:bg-violet-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <span className="font-mono-legal text-[11px] font-medium text-slate-700 dark:text-slate-300">{day}</span>
                    {dayHearings.slice(0, 2).map((dh) => (
                      <span key={dh.id} className="mt-0.5 text-[10px] truncate text-violet-800 dark:text-violet-300 font-medium">
                        {dh.caseTitle}
                      </span>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <form onSubmit={createHearing} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Add Hearing Date</h3>
              <input placeholder="Case Title *" required value={hCaseTitle} onChange={(e) => setHCaseTitle(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input placeholder="Court" value={hCourt} onChange={(e) => setHCourt(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input type="date" required value={hDate} onChange={(e) => setHDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input placeholder="Purpose (Arguments / Filing / Orders)" value={hPurpose} onChange={(e) => setHPurpose(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <button type="submit" className="w-full py-2 text-xs font-semibold rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white">Schedule Hearing</button>
            </form>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Upcoming Hearings ({hearings.length})</h3>
              {hearings.length === 0 ? (
                <p className="text-xs text-slate-500">No hearings scheduled.</p>
              ) : (
                hearings.map((h) => (
                  <div key={h.id} className="text-xs border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium text-slate-900 dark:text-white">{h.caseTitle}</span>
                      <span className="font-mono-legal text-violet-700 dark:text-violet-400 shrink-0">{h.date}</span>
                    </div>
                    <p className="text-slate-500">{h.court || 'Court'} · {h.purpose || 'Hearing'}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'clients' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={createClient} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit">
            <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Add Client</h3>
            <input placeholder="Client Full Name *" required value={clName} onChange={(e) => setClName(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input placeholder="Phone Number" value={clPhone} onChange={(e) => setClPhone(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input placeholder="Email Address" type="email" value={clEmail} onChange={(e) => setClEmail(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input placeholder="Address" value={clAddress} onChange={(e) => setClAddress(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <button type="submit" className="w-full py-2 text-xs font-semibold rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white">Save Client</button>
          </form>
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Client Directory ({clients.length})</h3>
            {clients.length === 0 ? (
              <p className="text-xs text-slate-500">No clients saved yet.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {clients.map((cl) => (
                  <div key={cl.id} className="py-3 flex justify-between items-start gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{cl.name}</p>
                      <p className="text-slate-500 mt-0.5">{cl.phone || '—'} · {cl.email || '—'}</p>
                      {cl.address && <p className="text-slate-500">{cl.address}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={createTask} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit">
            <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Add Deadline / Task</h3>
            <input placeholder="Task description *" required value={tTitle} onChange={(e) => setTTitle(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input type="date" value={tDue} onChange={(e) => setTDue(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <select value={tPriority} onChange={(e) => setTPriority(e.target.value as 'Low' | 'Medium' | 'High')} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="Low">Low Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="High">High Priority</option>
            </select>
            <button type="submit" className="w-full py-2 text-xs font-semibold rounded-lg bg-[#0B1F3A] dark:bg-violet-600 text-white">Add Task</button>
          </form>
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-white">Tasks &amp; Filing Deadlines ({tasks.length})</h3>
            {tasks.length === 0 ? (
              <p className="text-xs text-slate-500">No tasks added yet.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {tasks.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => toggleTask(t)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/30 px-2 rounded"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {t.completed ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className={t.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white font-medium'}>
                        {t.title}
                      </span>
                    </div>
                    <span className="text-slate-500 whitespace-nowrap shrink-0 font-mono-legal">
                      {t.priority} · {t.dueDate || 'No date'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
