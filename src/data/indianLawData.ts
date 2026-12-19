export type SupportedLanguage =
  | 'English'
  | 'Tamil'
  | 'Hindi'
  | 'Telugu'
  | 'Malayalam'
  | 'Kannada'
  | 'Bengali'
  | 'Marathi';

export const SUPPORTED_LANGUAGES: Array<{ code: SupportedLanguage; native: string; bcp47: string }> = [
  { code: 'English', native: 'English', bcp47: 'en-IN' },
  { code: 'Tamil', native: 'தமிழ்', bcp47: 'ta-IN' },
  { code: 'Hindi', native: 'हिन्दी', bcp47: 'hi-IN' },
  { code: 'Telugu', native: 'తెలుగు', bcp47: 'te-IN' },
  { code: 'Malayalam', native: 'മലയാളം', bcp47: 'ml-IN' },
  { code: 'Kannada', native: 'ಕನ್ನಡ', bcp47: 'kn-IN' },
  { code: 'Bengali', native: 'বাংলা', bcp47: 'bn-IN' },
  { code: 'Marathi', native: 'मराठी', bcp47: 'mr-IN' },
];

export type UserRole = 'advocate' | 'junior_advocate' | 'law_student' | 'general_user';

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  advocate: 'Practicing Advocate',
  junior_advocate: 'Junior Advocate',
  law_student: 'Law Student',
  general_user: 'General User / Citizen',
};

export interface SectionMapping {
  oldSection: string;
  newSection: string;
  title: string;
  summary: string;
  notes?: string;
}

export const IPC_TO_BNS_MAPPINGS: SectionMapping[] = [
  { oldSection: 'IPC 34', newSection: 'BNS 3(5)', title: 'Acts done by several persons in furtherance of common intention', summary: 'Joint criminal liability for acts committed with shared common intention.' },
  { oldSection: 'IPC 120B', newSection: 'BNS 61(2)', title: 'Criminal conspiracy', summary: 'Punishment for agreement to commit an offence or illegal act by illegal means.' },
  { oldSection: 'IPC 124A', newSection: 'BNS 152', title: 'Acts endangering sovereignty, unity and integrity of India', summary: 'Replaces sedition with provisions targeting secession, armed rebellion, or subversive acts.', notes: 'Substantively rewritten from IPC 124A.' },
  { oldSection: 'IPC 143 / 147', newSection: 'BNS 189 / 191', title: 'Unlawful assembly and rioting', summary: 'Defines unlawful assembly of five or more persons and punishment for rioting.' },
  { oldSection: 'IPC 279', newSection: 'BNS 281', title: 'Rash driving on a public way', summary: 'Driving or riding rashly or negligently so as to endanger human life.' },
  { oldSection: 'IPC 299', newSection: 'BNS 100', title: 'Culpable homicide', summary: 'Causing death with intention or knowledge likely to cause death.' },
  { oldSection: 'IPC 300', newSection: 'BNS 101', title: 'Murder', summary: 'Defines when culpable homicide amounts to murder, including statutory exceptions.' },
  { oldSection: 'IPC 302', newSection: 'BNS 103', title: 'Punishment for murder', summary: 'Death or imprisonment for life, and fine; adds sub-section (2) for mob lynching on specified grounds.', notes: 'Check BNS 103(2) addition.' },
  { oldSection: 'IPC 304', newSection: 'BNS 105', title: 'Culpable homicide not amounting to murder', summary: 'Prescribes punishment based on intention vs knowledge.' },
  { oldSection: 'IPC 304A', newSection: 'BNS 106', title: 'Causing death by negligence', summary: 'Sub-section (1) covers negligent acts (and medical practitioners); (2) covers hit-and-run failure to report.', notes: 'BNS 106(2) commencement subject to official notification.' },
  { oldSection: 'IPC 304B', newSection: 'BNS 80', title: 'Dowry death', summary: 'Death of a woman within 7 years of marriage linked to cruelty/harassment for dowry.' },
  { oldSection: 'IPC 306', newSection: 'BNS 108', title: 'Abetment of suicide', summary: 'Punishment for abetting the commission of suicide.' },
  { oldSection: 'IPC 307', newSection: 'BNS 109', title: 'Attempt to murder', summary: 'Act done with such intention or knowledge that if death occurred, it would be murder.' },
  { oldSection: 'IPC 319 / 323', newSection: 'BNS 114 / 115(2)', title: 'Voluntarily causing hurt', summary: 'Defines hurt and prescribes punishment up to 1 year or fine.' },
  { oldSection: 'IPC 324 / 326', newSection: 'BNS 118', title: 'Voluntarily causing hurt/grievous hurt by dangerous weapons', summary: 'Consolidates dangerous weapon hurt and grievous hurt offences.' },
  { oldSection: 'IPC 354', newSection: 'BNS 74', title: 'Assault or criminal force to woman with intent to outrage modesty', summary: 'Minimum 1 year extending to 5 years imprisonment and fine.' },
  { oldSection: 'IPC 354A', newSection: 'BNS 75', title: 'Sexual harassment', summary: 'Unwelcome physical contact, advances, demand for sexual favours, or sexually coloured remarks.' },
  { oldSection: 'IPC 375 / 376', newSection: 'BNS 63 / 64', title: 'Rape and punishment for rape', summary: 'Definition and punishment for sexual assault/rape; enhanced punishments in aggravated cases.' },
  { oldSection: 'IPC 378 / 379', newSection: 'BNS 303', title: 'Theft', summary: 'Dishonest taking of movable property; introduces community service for certain first-time petty theft.' },
  { oldSection: 'IPC 383 / 384', newSection: 'BNS 308', title: 'Extortion', summary: 'Putting any person in fear of injury to dishonestly induce delivery of property.' },
  { oldSection: 'IPC 390 / 392', newSection: 'BNS 309', title: 'Robbery', summary: 'Aggravated theft or extortion involving death, hurt, or wrongful restraint.' },
  { oldSection: 'IPC 405 / 406', newSection: 'BNS 316', title: 'Criminal breach of trust', summary: 'Dishonest misappropriation or conversion of entrusted property.' },
  { oldSection: 'IPC 415 / 420', newSection: 'BNS 318', title: 'Cheating and dishonestly inducing delivery of property', summary: 'BNS 318(4) corresponds to IPC 420.' },
  { oldSection: 'IPC 463 / 465 / 468', newSection: 'BNS 336', title: 'Forgery and forgery for purpose of cheating', summary: 'Making a false document or electronic record with fraudulent intent.' },
  { oldSection: 'IPC 498A', newSection: 'BNS 85 / 86', title: 'Cruelty by husband or relatives of husband', summary: 'BNS 85 prescribes punishment; BNS 86 defines "cruelty".' },
  { oldSection: 'IPC 499 / 500', newSection: 'BNS 356', title: 'Defamation', summary: 'Includes community service as a sentencing option under BNS 356(2).' },
  { oldSection: 'IPC 503 / 506', newSection: 'BNS 351', title: 'Criminal intimidation', summary: 'Threatening injury to person, reputation, or property with intent to cause alarm.' },
  { oldSection: 'IPC 509', newSection: 'BNS 79', title: 'Word, gesture or act intended to insult modesty of a woman', summary: 'Simple imprisonment up to 3 years and fine.' },
  { oldSection: 'New Provision', newSection: 'BNS 111', title: 'Organised crime', summary: 'New dedicated central offence covering continuing unlawful activity by syndicates.' },
  { oldSection: 'New Provision', newSection: 'BNS 112', title: 'Petty organised crime', summary: 'Covers group theft, snatching, cheating, ticket black-marketing, etc.' },
  { oldSection: 'New Provision', newSection: 'BNS 113', title: 'Terrorist act', summary: 'New standalone provision defining and punishing terrorist acts in general penal law.' },
  { oldSection: 'New Provision', newSection: 'BNS 69', title: 'Sexual intercourse by employing deceitful means', summary: 'New offence including false promise of marriage without intention to fulfil.' },
  { oldSection: 'New Provision', newSection: 'BNS 304', title: 'Snatching', summary: 'Separate offence created distinct from ordinary theft.' },
];

export const CRPC_TO_BNSS_MAPPINGS: SectionMapping[] = [
  { oldSection: 'CrPC 41', newSection: 'BNSS 35', title: 'When police may arrest without warrant', summary: 'Retains safeguards and requires prior DSP permission for certain offences (3–7 yrs) involving seniors/infirm.' },
  { oldSection: 'CrPC 41A', newSection: 'BNSS 35(3)', title: 'Notice of appearance before police officer', summary: 'Mandatory appearance notice where immediate arrest is not required.' },
  { oldSection: 'CrPC 91', newSection: 'BNSS 94', title: 'Summons to produce document or other thing', summary: 'Explicitly includes electronic communication and digital devices.' },
  { oldSection: 'CrPC 125', newSection: 'BNSS 144', title: 'Order for maintenance of wives, children and parents', summary: 'Substantive maintenance proceeding retained with updated numbering.' },
  { oldSection: 'CrPC 144', newSection: 'BNSS 163', title: 'Power to issue order in urgent cases of nuisance or apprehended danger', summary: 'Urgent preventive prohibitory orders by District/Executive Magistrates.' },
  { oldSection: 'CrPC 154', newSection: 'BNSS 173', title: 'Information in cognizable cases (FIR & Zero FIR / e-FIR)', summary: 'Codifies Zero FIR and electronic FIR (signature required within 3 days). Introduces preliminary inquiry for 3–7 yr offences.' },
  { oldSection: 'CrPC 156(3)', newSection: 'BNSS 175(3)', title: 'Magistrate order for police investigation', summary: 'Requires affidavit and consideration of police officer submissions before ordering investigation.' },
  { oldSection: 'CrPC 161', newSection: 'BNSS 180', title: 'Examination of witnesses by police', summary: 'Audio-video electronic recording permitted for witness statements.' },
  { oldSection: 'CrPC 164', newSection: 'BNSS 183', title: 'Recording of confessions and statements before Magistrate', summary: 'Mandatory recording for certain serious offences; allows audio-video means.' },
  { oldSection: 'CrPC 167', newSection: 'BNSS 187', title: 'Procedure when investigation cannot be completed in 24 hours', summary: 'Allows up to 15 days police custody in parts within initial 40/60 days of 60/90 day remand window.' },
  { oldSection: 'CrPC 173', newSection: 'BNSS 193', title: 'Report of police officer on completion of investigation (Chargesheet)', summary: 'Victim/informant must be updated on investigation progress within 90 days; electronic filing permitted.' },
  { oldSection: 'CrPC 200', newSection: 'BNSS 223', title: 'Examination of complainant', summary: 'Accused gets an opportunity of being heard before Magistrate takes cognizance of a complaint.' },
  { oldSection: 'CrPC 227', newSection: 'BNSS 250', title: 'Discharge (Sessions trial)', summary: 'Accused may apply for discharge within 60 days from committal.' },
  { oldSection: 'CrPC 313', newSection: 'BNSS 351', title: 'Power to examine the accused', summary: 'Examination of accused regarding incriminating circumstances.' },
  { oldSection: 'CrPC 353 / 354', newSection: 'BNSS 392', title: 'Judgment timelines', summary: 'Judgment normally pronounced within 30 days (extendable to 45 days with recorded reasons).' },
  { oldSection: 'CrPC 436', newSection: 'BNSS 478', title: 'In what cases bail to be taken (Bailable offences)', summary: 'Bail as a right in bailable offences; indigent person bond relaxation.' },
  { oldSection: 'CrPC 436A', newSection: 'BNSS 479', title: 'Maximum period for which undertrial prisoner can be detained', summary: 'First-time offenders eligible for release after 1/3rd of maximum sentence (subject to exceptions).' },
  { oldSection: 'CrPC 437', newSection: 'BNSS 480', title: 'When bail may be taken in case of non-bailable offence', summary: 'Bail before courts other than High Court or Court of Session.' },
  { oldSection: 'CrPC 438', newSection: 'BNSS 482', title: 'Direction for grant of bail to person apprehending arrest (Anticipatory Bail)', summary: 'Applied before Court of Session or High Court.' },
  { oldSection: 'CrPC 439', newSection: 'BNSS 483', title: 'Special powers of High Court or Court of Session regarding bail', summary: 'Regular bail and cancellation of bail powers.' },
  { oldSection: 'CrPC 482', newSection: 'BNSS 528', title: 'Saving of inherent powers of High Court', summary: 'Quashing FIRs/proceedings and securing ends of justice.' },
];

export const IEA_TO_BSA_MAPPINGS: SectionMapping[] = [
  { oldSection: 'IEA 3', newSection: 'BSA 2', title: 'Definitions (Document & Evidence)', summary: 'Expands "document" and "evidence" explicitly to cover electronic and digital records.' },
  { oldSection: 'IEA 6', newSection: 'BSA 4', title: 'Relevancy of facts forming part of same transaction (Res gestae)', summary: 'Retains res gestae rule.' },
  { oldSection: 'IEA 24–27', newSection: 'BSA 22–23', title: 'Confessions & discovery facts', summary: 'Consolidates confession rules; proviso retains admissibility of fact discovered pursuant to information in custody.' },
  { oldSection: 'IEA 32(1)', newSection: 'BSA 26(a)', title: 'Dying declaration', summary: 'Statements by person who is dead regarding cause of death.' },
  { oldSection: 'IEA 45', newSection: 'BSA 39', title: 'Opinions of experts', summary: 'Includes forensic, scientific, and electronic evidence examiners.' },
  { oldSection: 'IEA 59 / 60', newSection: 'BSA 54 / 55', title: 'Proof of facts by oral evidence & direct oral evidence', summary: 'Oral evidence must be direct (seen/heard/perceived).' },
  { oldSection: 'IEA 61 / 62', newSection: 'BSA 56 / 57', title: 'Primary evidence', summary: 'Recognizes properly stored electronic/digital records and video recordings as primary evidence.' },
  { oldSection: 'IEA 65', newSection: 'BSA 60', title: 'Cases in which secondary evidence may be given', summary: 'Covers oral/written admissions and copies compared with originals.' },
  { oldSection: 'IEA 65B', newSection: 'BSA 63', title: 'Admissibility of electronic records (Certificate)', summary: 'Requires prescribed Schedule certificate signed by person in charge AND an expert (with hash value field).', notes: 'Major operational change for cyber/digital evidence.' },
  { oldSection: 'IEA 91 / 92', newSection: 'BSA 94 / 95', title: 'Exclusion of oral by documentary evidence', summary: 'Protects written contracts and dispositions from contradictory oral variance.' },
  { oldSection: 'IEA 101–103', newSection: 'BSA 104–106', title: 'Burden of proof', summary: 'He who asserts must prove.' },
  { oldSection: 'IEA 113B', newSection: 'BSA 118', title: 'Presumption as to dowry death', summary: 'Statutory presumption when cruelty/harassment soon before death is shown.' },
  { oldSection: 'IEA 114A', newSection: 'BSA 120', title: 'Presumption as to absence of consent in certain rape prosecutions', summary: 'Retains statutory presumption.' },
  { oldSection: 'IEA 115', newSection: 'BSA 121', title: 'Estoppel', summary: 'Prevents party from denying truth of representation acted upon by another.' },
  { oldSection: 'IEA 126', newSection: 'BSA 132', title: 'Professional communications (Advocate-Client Privilege)', summary: 'Protects confidential legal communications made during professional employment.' },
  { oldSection: 'IEA 133', newSection: 'BSA 138', title: 'Accomplice evidence', summary: 'An accomplice is a competent witness against an accused person.' },
  { oldSection: 'IEA 137 / 138', newSection: 'BSA 142 / 143', title: 'Examination-in-chief, cross-examination & order of examinations', summary: 'Core trial examination sequence.' },
];

export interface LegalDictionaryItem {
  term: string;
  category: string;
  definition: string;
  statuteRef?: string;
}

export const LEGAL_DICTIONARY: LegalDictionaryItem[] = [
  { term: 'Ratio Decidendi', category: 'Jurisprudence', definition: 'The binding legal principle or core reason upon which a court judgment is decided. Distinguishable from obiter dicta.' },
  { term: 'Obiter Dicta', category: 'Jurisprudence', definition: 'Judicial observations made in passing that are persuasive rather than strictly binding precedent.' },
  { term: 'Res Judicata', category: 'Civil Procedure', definition: 'A matter already conclusively adjudicated between the same parties cannot be re-litigated.', statuteRef: 'CPC Section 11' },
  { term: 'Res Sub Judice', category: 'Civil Procedure', definition: 'Stay of a subsequent suit when the matter in issue is already directly and substantially pending in a previously instituted suit.', statuteRef: 'CPC Section 10' },
  { term: 'Caveat', category: 'Civil Procedure', definition: 'A formal notice requesting the court not to pass any ex-parte order without notifying the caveator.', statuteRef: 'CPC Section 148A' },
  { term: 'Anticipatory Bail', category: 'Criminal Law', definition: 'A pre-arrest direction issued by a Court of Session or High Court directing release on bail if arrested for a non-bailable offence.', statuteRef: 'BNSS Section 482 / CrPC Section 438' },
  { term: 'Zero FIR', category: 'Criminal Procedure', definition: 'An FIR registered by any police station regardless of territorial jurisdiction, later transferred to the jurisdictional station.', statuteRef: 'BNSS Section 173(1)' },
  { term: 'Cognizable Offence', category: 'Criminal Procedure', definition: 'An offence for which a police officer may arrest without a warrant in accordance with the First Schedule.', statuteRef: 'BNSS Section 2(g)' },
  { term: 'Habeas Corpus', category: 'Constitutional Law', definition: 'A writ directing the detaining authority to produce a detained person before the court to test legality of detention.', statuteRef: 'Constitution Articles 32 & 226' },
  { term: 'Mandamus', category: 'Constitutional Law', definition: 'A writ commanding a public authority or body to perform a mandatory public duty.', statuteRef: 'Constitution Articles 32 & 226' },
  { term: 'Locus Standi', category: 'Procedural Law', definition: 'The legal standing or sufficient connection of a party to bring an action before the court (relaxed in PILs).' },
  { term: 'Prima Facie', category: 'Evidence', definition: 'At first sight; sufficient initial evidence to establish a fact or raise a presumption unless rebutted.' },
  { term: 'Mens Rea', category: 'Criminal Law', definition: 'The guilty mind or criminal intent required as an essential element for most criminal offences.' },
  { term: 'Injunction', category: 'Civil Relief', definition: 'A court order restraining a party from doing a specified act or mandating an act to preserve rights.', statuteRef: 'CPC Order XXXIX / Specific Relief Act' },
  { term: 'Vakalatnama', category: 'Practice', definition: 'Written authorization executed by a client empowering an advocate to appear, plead, and act on their behalf in court.' },
  { term: 'Special Leave Petition (SLP)', category: 'Constitutional Law', definition: 'Petition seeking discretionary permission of the Supreme Court of India to appeal against any judgment or order.', statuteRef: 'Constitution Article 136' },
];

export interface KnowledgeItem {
  id: string;
  category: 'Constitutional Provision' | 'Central Act' | 'Landmark Judgment' | 'Court Portal' | 'Amendment / Transition';
  title: string;
  citationOrCode: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  lastVerified: string;
}

export const KNOWLEDGE_LIBRARY: KnowledgeItem[] = [
  {
    id: 'kb-const-14',
    category: 'Constitutional Provision',
    title: 'Article 14 — Equality Before Law',
    citationOrCode: 'Constitution of India, Part III',
    summary: 'Guarantees equality before the law and equal protection of the laws within the territory of India; bars arbitrary state action.',
    sourceName: 'India Code',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerified: '2026-10-01',
  },
  {
    id: 'kb-const-21',
    category: 'Constitutional Provision',
    title: 'Article 21 — Protection of Life and Personal Liberty',
    citationOrCode: 'Constitution of India, Part III',
    summary: 'No person shall be deprived of life or personal liberty except according to procedure established by law (fair, just, and reasonable).',
    sourceName: 'India Code',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerified: '2026-10-01',
  },
  {
    id: 'kb-bns-2023',
    category: 'Central Act',
    title: 'Bharatiya Nyaya Sanhita, 2023 (BNS)',
    citationOrCode: 'Act No. 45 of 2023 · Effective 1 July 2024',
    summary: 'Replaces the Indian Penal Code, 1860 for offences committed on or after 1 July 2024. Contains 358 sections introducing community service and new standalone offences.',
    sourceName: 'India Code',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerified: '2026-11-15',
  },
  {
    id: 'kb-bnss-2023',
    category: 'Central Act',
    title: 'Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS)',
    citationOrCode: 'Act No. 46 of 2023 · Effective 1 July 2024',
    summary: 'Replaces the Code of Criminal Procedure, 1973. Codifies Zero FIR, e-FIR, electronic summons, forensic mandates, and timeline-bound judgments.',
    sourceName: 'India Code',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerified: '2026-11-15',
  },
  {
    id: 'kb-bsa-2023',
    category: 'Central Act',
    title: 'Bharatiya Sakshya Adhiniyam, 2023 (BSA)',
    citationOrCode: 'Act No. 47 of 2023 · Effective 1 July 2024',
    summary: 'Replaces the Indian Evidence Act, 1872. Modernizes primary/secondary evidence rules and Section 63 electronic record admissibility certificates.',
    sourceName: 'India Code',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerified: '2026-11-15',
  },
  {
    id: 'kb-ni-138',
    category: 'Central Act',
    title: 'Negotiable Instruments Act, 1881 — Section 138',
    citationOrCode: 'Act No. 26 of 1881',
    summary: 'Dishonour of cheque for insufficiency of funds or exceeding arrangement, subject to mandatory statutory notice and filing timelines.',
    sourceName: 'India Code',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerified: '2026-10-12',
  },
  {
    id: 'kb-dpdp-2023',
    category: 'Amendment / Transition',
    title: 'Digital Personal Data Protection Act, 2023',
    citationOrCode: 'Act No. 22 of 2023',
    summary: 'India’s framework for lawful processing of digital personal data, consent obligations, data fiduciary duties, and individual rights.',
    sourceName: 'MeitY / India Code',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerified: '2026-10-20',
  },
  {
    id: 'kb-case-kesavananda',
    category: 'Landmark Judgment',
    title: 'Kesavananda Bharati v. State of Kerala',
    citationOrCode: '(1973) 4 SCC 225 · Supreme Court of India',
    summary: 'Established the Basic Structure Doctrine limiting Parliament’s amending power under Article 368.',
    sourceName: 'Supreme Court of India',
    sourceUrl: 'https://www.sci.gov.in/',
    lastVerified: '2026-10-01',
  },
  {
    id: 'kb-case-puttaswamy',
    category: 'Landmark Judgment',
    title: 'Justice K.S. Puttaswamy (Retd.) v. Union of India',
    citationOrCode: '(2017) 10 SCC 1 · Supreme Court of India',
    summary: 'Unanimous 9-judge bench affirmed Right to Privacy as an intrinsic fundamental right under Articles 14, 19, and 21.',
    sourceName: 'Supreme Court of India',
    sourceUrl: 'https://www.sci.gov.in/',
    lastVerified: '2026-10-01',
  },
  {
    id: 'kb-case-arnesh',
    category: 'Landmark Judgment',
    title: 'Arnesh Kumar v. State of Bihar',
    citationOrCode: '(2014) 8 SCC 273 · Supreme Court of India',
    summary: 'Laid down anti-automatic-arrest safeguards and compliance requirements under Section 41 / 41A CrPC (now BNSS Section 35) for offences punishable up to 7 years.',
    sourceName: 'Supreme Court of India',
    sourceUrl: 'https://www.sci.gov.in/',
    lastVerified: '2026-10-01',
  },
  {
    id: 'kb-case-lalita',
    category: 'Landmark Judgment',
    title: 'Lalita Kumari v. Government of Uttar Pradesh',
    citationOrCode: '(2014) 2 SCC 1 · Supreme Court of India',
    summary: 'Held registration of FIR is mandatory if information discloses commission of a cognizable offence; defined limited categories for preliminary inquiry.',
    sourceName: 'Supreme Court of India',
    sourceUrl: 'https://www.sci.gov.in/',
    lastVerified: '2026-10-01',
  },
  {
    id: 'kb-portal-ecourts',
    category: 'Court Portal',
    title: 'eCourts Services & NJDG',
    citationOrCode: 'Official Judiciary Portal',
    summary: 'Track CNR numbers, cause lists, orders, and District/High Court case pendency statistics directly through official judiciary services.',
    sourceName: 'eCourts Services',
    sourceUrl: 'https://services.ecourts.gov.in/',
    lastVerified: '2026-12-01',
  },
];

export interface DraftTemplate {
  id: string;
  category: string;
  description: string;
  fields: Array<{ key: string; label: string; placeholder: string; required?: boolean; multiline?: boolean }>;
}

export const DRAFT_TEMPLATES: DraftTemplate[] = [
  {
    id: 'legal-notice',
    category: 'Legal Notice',
    description: 'Formal pre-litigation demand or cease-and-desist notice issued through an advocate.',
    fields: [
      { key: 'Sender Name & Address', label: 'Sender / Client Name & Address', placeholder: 'Name, S/o / D/o, full postal address', required: true },
      { key: 'Recipient Name & Address', label: 'Recipient / Opposite Party', placeholder: 'Name, designation/entity, address', required: true },
      { key: 'Factual Background', label: 'Key Facts & Dates', placeholder: 'Summarize agreement/event, dates, and breach', required: true, multiline: true },
      { key: 'Demand / Relief', label: 'Specific Demand & Timeline', placeholder: 'Amount or action demanded within 15/30 days', required: true },
    ],
  },
  {
    id: 'cheque-bounce-notice',
    category: 'Cheque Bounce Notice (u/s 138 NI Act)',
    description: 'Statutory 30-day demand notice following dishonour of cheque for insufficient funds.',
    fields: [
      { key: 'Payee Details', label: 'Payee (Holder) Name & Address', placeholder: 'Complainant full details', required: true },
      { key: 'Drawer Details', label: 'Drawer (Issuer) Name & Address', placeholder: 'Accused name and address', required: true },
      { key: 'Cheque Number, Date & Amount', label: 'Cheque Number, Date & Amount (INR)', placeholder: 'e.g. Cheque #402198 dated 10-10-2026 for Rs. 2,50,000', required: true },
      { key: 'Bank Name & Return Memo Date', label: 'Bank, Branch & Dishonour Memo Date', placeholder: 'State bank name, memo date, and return reason', required: true },
      { key: 'Legally Enforceable Debt', label: 'Underlying Liability / Debt Context', placeholder: 'Invoice, loan agreement, or supply details', multiline: true },
    ],
  },
  {
    id: 'consumer-complaint',
    category: 'Consumer Complaint',
    description: 'Complaint under Consumer Protection Act, 2019 before District/State/National Commission.',
    fields: [
      { key: 'Commission Forum', label: 'Commission Jurisdiction', placeholder: 'District Consumer Disputes Redressal Commission, [City]', required: true },
      { key: 'Complainant Details', label: 'Complainant Name & Address', placeholder: 'Full name and address', required: true },
      { key: 'Opposite Party', label: 'Opposite Party (Seller / Provider)', placeholder: 'Company/Brand name & address', required: true },
      { key: 'Transaction & Defect', label: 'Purchase Date, Invoice, Value & Deficiency', placeholder: 'Explain defect or deficiency in service', required: true, multiline: true },
      { key: 'Relief Sought', label: 'Refund / Replacement / Compensation', placeholder: 'Exact relief requested' },
    ],
  },
  {
    id: 'bail-application',
    category: 'Bail Application',
    description: 'Regular bail application under BNSS Sections 480/483 (or transitional CrPC 437/439).',
    fields: [
      { key: 'Court Name', label: 'Court Name & Location', placeholder: 'Court of Sessions / High Court of [State]', required: true },
      { key: 'FIR & Police Station', label: 'FIR No., Year, Police Station & Sections', placeholder: 'Include offence date to confirm BNSS vs CrPC', required: true },
      { key: 'Accused Custody Date', label: 'Date of Arrest & Custody Period', placeholder: 'e.g. Arrested on DD-MM-YYYY' },
      { key: 'Grounds for Bail', label: 'Key Bail Grounds', placeholder: 'Cooperation, clean antecedents, no flight risk, medical/parity', multiline: true },
    ],
  },
  {
    id: 'anticipatory-bail',
    category: 'Anticipatory Bail Application',
    description: 'Pre-arrest bail petition under BNSS Section 482 / CrPC Section 438.',
    fields: [
      { key: 'Court Name', label: 'Sessions Court / High Court', placeholder: 'Hon’ble High Court / Court of Session', required: true },
      { key: 'FIR / Apprehension', label: 'FIR Details or Basis of Apprehension', placeholder: 'Case details and sections invoked', required: true },
      { key: 'Applicant Background', label: 'Applicant Details & Roots in Society', placeholder: 'Occupation, permanent residence, cooperation willingness', multiline: true },
    ],
  },
  {
    id: 'affidavit',
    category: 'Affidavit',
    description: 'General sworn affidavit format with deponent verification clause.',
    fields: [
      { key: 'Deponent Details', label: 'Deponent Name, Parentage, Age & Address', placeholder: 'Full legal description of deponent', required: true },
      { key: 'Purpose / Forum', label: 'Court / Authority / Purpose', placeholder: 'Where this affidavit will be submitted', required: true },
      { key: 'Statements of Fact', label: 'Key Sworn Statements', placeholder: 'Facts to state paragraph by paragraph', required: true, multiline: true },
    ],
  },
  {
    id: 'petition',
    category: 'General Civil Petition',
    description: 'Structured petition format for Indian civil courts and tribunals.',
    fields: [
      { key: 'Court & Cause Title', label: 'Court Name & Parties', placeholder: 'Petitioner vs Respondent', required: true },
      { key: 'Provision', label: 'Governing Statutory Provision', placeholder: 'e.g. CPC / Family / Commercial Court', required: true },
      { key: 'Facts & Grounds', label: 'Material Facts & Grounds', placeholder: 'Outline chronology and legal grounds', multiline: true },
    ],
  },
  {
    id: 'writ-petition',
    category: 'Writ Petition (Art. 226 / Art. 32)',
    description: 'Constitutional writ petition template for High Court or Supreme Court.',
    fields: [
      { key: 'Court & Writ Type', label: 'Court & Writ Nature', placeholder: 'High Court (Art. 226) — Mandamus / Certiorari / Habeas Corpus', required: true },
      { key: 'Petitioner & Respondents', label: 'Parties', placeholder: 'Petitioner vs State / Authority', required: true },
      { key: 'Impugned Action', label: 'Impugned Order / Fundamental Right Affected', placeholder: 'Describe administrative action and Articles infringed', multiline: true },
    ],
  },
  {
    id: 'rental-agreement',
    category: 'Rental / Lease Agreement',
    description: '11-month residential or commercial leave & license / lease agreement.',
    fields: [
      { key: 'Landlord & Tenant', label: 'Lessor / Landlord & Lessee / Tenant', placeholder: 'Full names and addresses', required: true },
      { key: 'Property Address', label: 'Demised Premises Address', placeholder: 'Flat/floor, building, city, PIN', required: true },
      { key: 'Rent, Deposit & Tenure', label: 'Monthly Rent, Security Deposit & Duration', placeholder: 'e.g. Rs. 25,000/mo, Rs. 1,00,000 deposit, 11 months', required: true },
      { key: 'Special Terms', label: 'Notice Period, Maintenance & Restrictions', placeholder: 'e.g. 2 months notice, no sub-letting', multiline: true },
    ],
  },
  {
    id: 'sale-agreement',
    category: 'Sale Agreement',
    description: 'Agreement to sell immovable property or movable assets with earnest money terms.',
    fields: [
      { key: 'Vendor & Purchaser', label: 'Seller & Buyer Details', placeholder: 'Full legal names and addresses', required: true },
      { key: 'Property / Asset Schedule', label: 'Property Description / Survey No.', placeholder: 'Boundaries, area, registration district', required: true },
      { key: 'Consideration & Timeline', label: 'Total Price, Advance & Completion Period', placeholder: 'Amounts and payment milestones', required: true },
    ],
  },
  {
    id: 'partnership-agreement',
    category: 'Partnership Deed / Agreement',
    description: 'Partnership deed aligned with the Indian Partnership Act, 1932.',
    fields: [
      { key: 'Firm Name & Business', label: 'Firm Name, Office & Nature of Business', placeholder: 'Registered/proposed business details', required: true },
      { key: 'Partners & Profit Ratio', label: 'Partners, Capital Contribution & PSR', placeholder: 'List partners, capital, and share %', required: true, multiline: true },
    ],
  },
  {
    id: 'employment-agreement',
    category: 'Employment Agreement',
    description: 'Employment contract covering compensation, IP, confidentiality, and termination.',
    fields: [
      { key: 'Employer & Employee', label: 'Company Name & Employee Name', placeholder: 'Entity details & designation', required: true },
      { key: 'Compensation & Notice', label: 'CTC, Probation, Work Location & Notice Period', placeholder: 'e.g. Rs. 12 LPA, 3-month probation, 60 days notice', required: true },
      { key: 'Special Clauses', label: 'Confidentiality, IP & Non-Solicitation', placeholder: 'Optional bespoke clauses', multiline: true },
    ],
  },
  {
    id: 'memorandum',
    category: 'Legal Memorandum',
    description: 'Structured internal legal memo covering Issue, Rule, Application, and Conclusion.',
    fields: [
      { key: 'Addressee & Subject', label: 'To / Matter / Subject', placeholder: 'Senior Advocate / Client / Issue title', required: true },
      { key: 'Questions Presented', label: 'Legal Questions & Facts', placeholder: 'State facts and specific queries', required: true, multiline: true },
    ],
  },
  {
    id: 'complaint',
    category: 'Police / Magistrate Complaint',
    description: 'Formal written complaint to Station House Officer or Magistrate (BNSS §173 / §223).',
    fields: [
      { key: 'Authority', label: 'Addressed Authority / Police Station', placeholder: 'SHO [Police Station] / Hon’ble Magistrate', required: true },
      { key: 'Complainant & Accused', label: 'Complainant & Alleged Offender Details', placeholder: 'Names, addresses, known contact details', required: true },
      { key: 'Incident Chronology', label: 'Date, Time, Place & Narrative of Events', placeholder: 'Stick strictly to verifiable facts', required: true, multiline: true },
    ],
  },
  {
    id: 'reply-to-notice',
    category: 'Reply to Legal Notice',
    description: 'Point-by-point legal reply denying, clarifying, or responding to an opposing notice.',
    fields: [
      { key: 'Original Notice Reference', label: 'Notice Date & Sender Advocate', placeholder: 'Reference date and advocate name', required: true },
      { key: 'Our Client Details', label: 'Client Name & Position', placeholder: 'Who is issuing this reply', required: true },
      { key: 'Point-wise Defence', label: 'Key Denials, Facts & Counter-Demands', placeholder: 'Outline factual rebuttal', required: true, multiline: true },
    ],
  },
  {
    id: 'written-submissions',
    category: 'Written Submissions',
    description: 'Concise court-ready written arguments summarizing issues, precedents, and prayers.',
    fields: [
      { key: 'Court & Case No.', label: 'Court, Case Title & Case Number', placeholder: 'Full cause title', required: true },
      { key: 'Core Arguments', label: 'Submissions & Statutory Basis', placeholder: 'Summarize numbered points to emphasize', required: true, multiline: true },
    ],
  },
  {
    id: 'application',
    category: 'Miscellaneous Court Application',
    description: 'Interim/procedural court application (exemption, adjournment, condonation, etc.).',
    fields: [
      { key: 'Court & Case', label: 'Court, Case No. & Parties', placeholder: 'Matter details', required: true },
      { key: 'Application Purpose', label: 'Nature of Application & Relief', placeholder: 'e.g. Condonation of delay under Section 5 Limitation Act', required: true, multiline: true },
    ],
  },
  {
    id: 'rti-application',
    category: 'RTI Application',
    description: 'Application under Section 6(1) of the Right to Information Act, 2005.',
    fields: [
      { key: 'PIO & Department', label: 'Public Information Officer & Department', placeholder: 'Ministry / State Department / Office address', required: true },
      { key: 'Applicant Details', label: 'Applicant Name & Return Address', placeholder: 'Full postal address & fee mode', required: true },
      { key: 'Information Sought', label: 'Specific Information Questions', placeholder: 'Numbered concise points seeking official records', required: true, multiline: true },
    ],
  },
];
