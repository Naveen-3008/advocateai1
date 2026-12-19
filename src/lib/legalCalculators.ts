// Deterministic statutory calculators using explicit Indian legal rules (NO AI guesses)

export interface CalculationStep {
  label: string;
  value: string;
  note?: string;
}

export interface ChequeBounceResult {
  chequeDate: string;
  validityExpiry: string;
  returnMemoDate: string;
  noticeDeadline: string;
  noticeSentDate?: string;
  paymentWindowEnd?: string;
  causeOfActionDate?: string;
  complaintDeadline?: string;
  applicableLaw: string;
  steps: CalculationStep[];
  assumptions: string[];
  exceptions: string[];
}

function addDays(dateStr: string, days: number): Date {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d;
}

function addMonths(dateStr: string, months: number): Date {
  const d = new Date(`${dateStr}T00:00:00`);
  const targetMonth = d.getMonth() + months;
  d.setMonth(targetMonth);
  return d;
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function calculateChequeBounceTimeline(
  chequeDate: string,
  returnMemoDate: string,
  noticeSentDate?: string,
  noticeReceiptDate?: string
): ChequeBounceResult {
  const validityEnd = addMonths(chequeDate, 3);
  const noticeDue = addDays(returnMemoDate, 30);

  const steps: CalculationStep[] = [
    {
      label: 'Cheque Date',
      value: chequeDate,
      note: 'Statutory validity runs for 3 months from the date drawn (RBI Circular DBOD.AML BC.No.47/14.01.001/2011-12).',
    },
    {
      label: 'Cheque Presentment Validity Ends',
      value: fmt(validityEnd),
      note: 'Cheque must be presented within 3 months of the date on the cheque.',
    },
    {
      label: 'Bank Return Memo Date (Receipt of Information)',
      value: returnMemoDate,
      note: 'Triggers the 30-day notice period under Section 138(b) proviso.',
    },
    {
      label: 'Last Date to Issue Statutory Demand Notice',
      value: fmt(noticeDue),
      note: 'Within 30 days of receiving dishonour information from the bank.',
    },
  ];

  let paymentWindowEnd: string | undefined;
  let causeOfActionDate: string | undefined;
  let complaintDeadline: string | undefined;

  if (noticeReceiptDate) {
    const payEnd = addDays(noticeReceiptDate, 15);
    const causeDate = addDays(noticeReceiptDate, 16);
    const fileEnd = addDays(fmt(causeDate), 30);
    paymentWindowEnd = fmt(payEnd);
    causeOfActionDate = fmt(causeDate);
    complaintDeadline = fmt(fileEnd);

    steps.push(
      {
        label: '15-Day Drawer Payment Window Ends',
        value: paymentWindowEnd,
        note: 'Section 138(c): Drawer has 15 clear days from receipt of notice to make payment.',
      },
      {
        label: 'Cause of Action Arises',
        value: causeOfActionDate,
        note: 'If payment remains unpaid after expiry of 15 days.',
      },
      {
        label: 'Last Date to File Criminal Complaint (u/s 142)',
        value: complaintDeadline,
        note: 'Within 1 month (approx. 30 days; verify exact calendar month) from cause of action.',
      }
    );
  }

  return {
    chequeDate,
    validityExpiry: fmt(validityEnd),
    returnMemoDate,
    noticeDeadline: fmt(noticeDue),
    noticeSentDate,
    paymentWindowEnd,
    causeOfActionDate,
    complaintDeadline,
    applicableLaw: 'Negotiable Instruments Act, 1881 — Sections 138 & 142 (r/w BNSS procedural provisions where applicable)',
    steps,
    assumptions: [
      'Notice period is calculated from the date payee receives bank dishonour memo.',
      'Complaint deadline uses 30 calendar days as a conservative estimate; Section 142(1)(b) uses "one month" (General Clauses Act, 1897).',
      'Dates assume standard calendar days without adjusting for court vacation or General Clauses Act holiday rollover.',
    ],
    exceptions: [
      'Court may condone delay in filing complaint under proviso to Section 142(1)(b) if sufficient cause is shown.',
      'Deemed service presumptions apply where registered notice is refused or unclaimed (General Clauses Act s.27).',
      'Verify exact jurisdictional court under Section 142(2) (payee bank branch location where cheque is delivered for collection).',
    ],
  };
}

export interface LimitationRule {
  id: string;
  label: string;
  articleOrAct: string;
  years?: number;
  days?: number;
  triggerDescription: string;
  notes: string;
}

export const LIMITATION_RULES: LimitationRule[] = [
  {
    id: 'money-lent',
    label: 'Suit for Recovery of Money Lent',
    articleOrAct: 'Limitation Act, 1963 — Article 19',
    years: 3,
    triggerDescription: 'Date when the loan is made',
    notes: 'Extended by written acknowledgment of debt under Section 18 or part-payment under Section 19 before expiry.',
  },
  {
    id: 'contract-breach',
    label: 'Suit for Compensation for Breach of Contract',
    articleOrAct: 'Limitation Act, 1963 — Article 55',
    years: 3,
    triggerDescription: 'Date when the contract is broken (or successive breach ceases)',
    notes: 'Check contract arbitration clauses; Limitation Act applies to arbitration via Section 43 of A&C Act, 1996.',
  },
  {
    id: 'specific-performance',
    label: 'Suit for Specific Performance of a Contract',
    articleOrAct: 'Limitation Act, 1963 — Article 54',
    years: 3,
    triggerDescription: 'Date fixed for performance, or when plaintiff has notice of refusal',
    notes: 'Read with Specific Relief Act, 1963 (as amended in 2018).',
  },
  {
    id: 'immovable-possession',
    label: 'Suit for Possession of Immovable Property (based on title)',
    articleOrAct: 'Limitation Act, 1963 — Article 65',
    years: 12,
    triggerDescription: 'When possession of defendant becomes adverse to plaintiff',
    notes: 'Subject to proof of uninterrupted adverse possession elements.',
  },
  {
    id: 'consumer-complaint',
    label: 'Consumer Complaint (District / State / National Commission)',
    articleOrAct: 'Consumer Protection Act, 2019 — Section 69',
    years: 2,
    triggerDescription: 'Date on which the cause of action has arisen',
    notes: 'Delay may be condoned for sufficient cause recorded in writing.',
  },
  {
    id: 'hc-appeal-civil',
    label: 'Civil Appeal to High Court (from decree/order)',
    articleOrAct: 'Limitation Act, 1963 — Article 116(a)',
    days: 90,
    triggerDescription: 'Date of the decree or order appealed from',
    notes: 'Time taken to obtain certified copy of decree/judgment excluded under Section 12.',
  },
  {
    id: 'lower-court-appeal',
    label: 'Civil Appeal to Court other than High Court',
    articleOrAct: 'Limitation Act, 1963 — Article 116(b)',
    days: 30,
    triggerDescription: 'Date of the decree or order appealed from',
    notes: 'Exclude certified copy preparation period u/s 12.',
  },
  {
    id: 'execution-decree',
    label: 'Execution of Civil Decree (other than mandatory injunction)',
    articleOrAct: 'Limitation Act, 1963 — Article 136',
    years: 12,
    triggerDescription: 'When decree or order becomes enforceable',
    notes: 'Mandatory injunction execution has a 3-year period (Article 135).',
  },
  {
    id: 'slp-supreme-court',
    label: 'Special Leave Petition (SLP) to Supreme Court (Civil / Non-Death Criminal)',
    articleOrAct: 'Limitation Act, 1963 — Article 133(c)',
    days: 90,
    triggerDescription: 'Date of judgment/order sought to be appealed (60 days if certificate refused)',
    notes: 'Verify exact Supreme Court Rules, 2013 & certified copy exclusions.',
  },
];

export function calculateLimitationDate(ruleId: string, triggerDate: string) {
  const rule = LIMITATION_RULES.find((r) => r.id === ruleId) || LIMITATION_RULES[0];
  const base = new Date(`${triggerDate}T00:00:00`);
  const end = new Date(base.getTime());
  if (rule.years) {
    end.setFullYear(end.getFullYear() + rule.years);
  }
  if (rule.days) {
    end.setDate(end.getDate() + rule.days);
  }
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  return {
    rule,
    triggerDate,
    expiryDate: fmt(end),
    daysRemaining: diffDays,
    isExpired: diffDays < 0,
    assumptions: [
      'Calculation runs straight from the entered cause-of-action date.',
      'Does not subtract time spent obtaining certified copies (Section 12) or bona fide proceedings in wrong court (Section 14).',
      'Does not account for written acknowledgment (Section 18), disability exceptions (Section 6), or statutory court holidays (Section 4).',
    ],
  };
}

export interface MACTInput {
  age: number;
  monthlyIncome: number;
  dependentsCount: number;
  employmentType: 'salaried' | 'self_employed';
  medicalBills: number;
  isFatal: boolean;
}

export function getSarlaVermaMultiplier(age: number): number {
  if (age <= 25) return 18;
  if (age <= 30) return 17;
  if (age <= 35) return 16;
  if (age <= 40) return 15;
  if (age <= 45) return 14;
  if (age <= 50) return 13;
  if (age <= 55) return 11;
  if (age <= 60) return 9;
  if (age <= 65) return 7;
  return 5;
}

export function estimateMACTCompensation(input: MACTInput) {
  const { age, monthlyIncome, dependentsCount, employmentType, medicalBills } = input;
  const multiplier = getSarlaVermaMultiplier(age);

  // Pranay Sethi future prospects guidelines
  let futureProspectPct = 0;
  if (employmentType === 'salaried') {
    if (age < 40) futureProspectPct = 50;
    else if (age <= 50) futureProspectPct = 30;
    else if (age <= 60) futureProspectPct = 15;
  } else {
    if (age < 40) futureProspectPct = 40;
    else if (age <= 50) futureProspectPct = 25;
    else if (age <= 60) futureProspectPct = 10;
  }

  // Personal living expense deduction (Sarla Verma standard for married deceased)
  let deductionPct = 50; // single / 1 dependent default conservative note
  if (dependentsCount >= 2 && dependentsCount <= 3) deductionPct = 33.33;
  else if (dependentsCount >= 4 && dependentsCount <= 6) deductionPct = 25;
  else if (dependentsCount > 6) deductionPct = 20;

  const annualIncome = monthlyIncome * 12;
  const withFutureProspects = annualIncome * (1 + futureProspectPct / 100);
  const netAnnualLoss = withFutureProspects * (1 - deductionPct / 100);
  const lossOfDependency = Math.round(netAnnualLoss * multiplier);

  // Conventional heads per Pranay Sethi (base 2017 figures + 10% every 3 years revision note)
  const lossOfEstate = 18150;
  const funeralExpenses = 18150;
  const consortium = Math.max(1, dependentsCount) * 48400;

  const totalEstimate = lossOfDependency + lossOfEstate + funeralExpenses + consortium + Math.round(medicalBills || 0);

  return {
    multiplier,
    futureProspectPct,
    deductionPct,
    annualIncome,
    netAnnualLoss: Math.round(netAnnualLoss),
    lossOfDependency,
    lossOfEstate,
    funeralExpenses,
    consortium,
    medicalBills: Math.round(medicalBills || 0),
    totalEstimate,
    applicableLaw:
      'Motor Vehicles Act, 1988 (Section 166) · Guided by Sarla Verma v. DTC (2009) 6 SCC 121 & National Insurance Co. v. Pranay Sethi (2017) 16 SCC 680',
    assumptions: [
      'Structured strictly as an illustrative estimate for fatal motor accident claims under Section 166.',
      'Conventional heads reflect baseline Pranay Sethi (2017) amounts adjusted by two 10% three-year escalations (subject to tribunal discretion).',
      'Interest rate (commonly 6%–9% p.a.) and contributory negligence deductions are NOT included.',
    ],
  };
}
