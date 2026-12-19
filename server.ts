import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import mammoth from 'mammoth';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Free-tier limits (never silently upgrades or uses paid models)
const DAILY_FREE_AI_LIMIT = Math.max(5, Math.min(200, Number(process.env.DAILY_FREE_AI_LIMIT || 25)));
const MAX_UPLOAD_MB = Math.max(1, Math.min(10, Number(process.env.MAX_UPLOAD_MB || 5)));
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const MAX_BASE64_LENGTH = Math.ceil(MAX_UPLOAD_BYTES * 1.4);

// Strictly locked allowlist for free legal research API
const KANOON_ALLOWED_ORIGIN = 'https://api.kanoon.dev';

// Strictly FREE-TIER Gemini models only (never switch silently to paid models)
const MODEL_FREE_PRIMARY = 'gemini-helium';
const MODEL_FREE_FALLBACK = 'gemini-3.5-flash-lite';

const apiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        origin.startsWith('http://localhost:') ||
        origin.startsWith('https://localhost') ||
        origin.startsWith('capacitor://') ||
        origin.endsWith('.run.app') ||
        origin.endsWith('.pages.dev') ||
        (process.env.APP_URL && origin === process.env.APP_URL)
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: `${MAX_UPLOAD_MB + 3}mb` }));

// Shared throttling & per-user rate limiters
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 160,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this network. Please pause briefly and try again.' },
});

const aiBurstLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Free-tier AI rate limit reached (15 requests/min). Please retry in a minute.' },
});

const kanoonLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Shared Kanoon.dev free pilot limit reached. Please retry after a short pause.' },
});

app.use('/api', apiLimiter);

// Per-user daily free AI quota tracker (prevents one user exhausting shared free tier)
interface QuotaEntry {
  day: string;
  count: number;
}
const dailyQuotaStore = new Map<string, QuotaEntry>();

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getCallerKey(req: Request): string {
  const uidHeader = String(req.headers['x-nyaya-user'] || '').trim();
  const safeUid = /^[a-zA-Z0-9_\-]{4,128}$/.test(uidHeader) ? uidHeader : '';
  return safeUid ? `u:${safeUid}` : `ip:${req.ip || 'unknown'}`;
}

function readQuota(req: Request) {
  const key = getCallerKey(req);
  const day = todayKey();
  const existing = dailyQuotaStore.get(key);
  const used = existing && existing.day === day ? existing.count : 0;
  return {
    used,
    limit: DAILY_FREE_AI_LIMIT,
    remaining: Math.max(0, DAILY_FREE_AI_LIMIT - used),
    resetDate: `${day}T23:59:59Z`,
  };
}

function consumeDailyQuota(req: Request, res: Response): boolean {
  const key = getCallerKey(req);
  const day = todayKey();
  const existing = dailyQuotaStore.get(key);
  const current = existing && existing.day === day ? existing.count : 0;
  if (current >= DAILY_FREE_AI_LIMIT) {
    res.status(429).json({
      error: `Daily free-tier AI quota reached (${DAILY_FREE_AI_LIMIT}/${DAILY_FREE_AI_LIMIT} requests today). Your quota resets automatically at midnight UTC. No paid upgrade is required.`,
      quotaExhausted: true,
      quota: { used: current, limit: DAILY_FREE_AI_LIMIT, remaining: 0, resetDate: `${day}T23:59:59Z` },
    });
    return false;
  }
  if (dailyQuotaStore.size > 5000) {
    for (const [k, v] of dailyQuotaStore.entries()) {
      if (v.day !== day) dailyQuotaStore.delete(k);
    }
  }
  dailyQuotaStore.set(key, { day, count: current + 1 });
  return true;
}

const ALLOWED_LANGUAGES = [
  'English',
  'Tamil',
  'Hindi',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Bengali',
  'Marathi',
] as const;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
]);

function extractApiError(err: unknown): { status: number; message: string; isQuota?: boolean } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 502,
      message: 'AI service authentication failed. Please verify the free-tier GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      isQuota: true,
      message:
        'Gemini API free-tier quota is temporarily exhausted. Please wait a few moments and retry — NYAYA ONE stays strictly on the free tier and will not switch to a paid model.',
    };
  }
  return {
    status: 502,
    message: raw.length > 260 ? raw.slice(0, 260) + '...' : raw || 'Unable to process AI request.',
  };
}

function ensureApiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY (Free Tier) is not configured on the server. Add it in Settings > Secrets to enable AI features.',
    });
    return false;
  }
  return true;
}

// Execute a non-streaming free-tier Gemini call with retry + FREE-ONLY model fallback
async function runFreeTierInteraction(
  buildPayload: (model: string) => Record<string, unknown>
): Promise<{ interaction: { output_text?: string; steps?: unknown[] }; modelUsed: string }> {
  const models = [MODEL_FREE_PRIMARY, MODEL_FREE_FALLBACK];
  let lastErr: unknown;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const interaction = await ai.interactions.create(buildPayload(model) as never);
        return { interaction: interaction as { output_text?: string; steps?: unknown[] }, modelUsed: model };
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = msg.includes('503') || msg.includes('500') || msg.includes('UNAVAILABLE') || msg.includes('timeout');
        const isQuota = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
        if (isQuota) break; // try free fallback model
        if (!isTransient || attempt === 1) break;
        await new Promise((r) => setTimeout(r, 450 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastErr;
}

interface CitationSource {
  url: string;
  title?: string;
}

function extractCitations(interaction: unknown): CitationSource[] {
  const seen = new Set<string>();
  const sources: CitationSource[] = [];
  const steps =
    (interaction as {
      steps?: Array<{
        type?: string;
        content?: Array<{
          type?: string;
          annotations?: Array<{ type?: string; url?: string; title?: string }>;
        }>;
      }>;
    })?.steps ?? [];
  for (const step of steps) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              if (ann.url.startsWith('http://') || ann.url.startsWith('https://')) {
                seen.add(ann.url);
                sources.push({ url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

// Lightweight in-memory TTL cache for non-personal legal queries
const responseCache = new Map<string, { expiresAt: number; payload: unknown }>();
function getCache(key: string) {
  const item = responseCache.get(key);
  if (!item) return null;
  if (Date.now() > item.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return item.payload;
}
function setCache(key: string, payload: unknown, ttlMs = 20 * 60 * 1000) {
  if (responseCache.size > 120) {
    const oldest = responseCache.keys().next().value;
    if (oldest) responseCache.delete(oldest);
  }
  responseCache.set(key, { expiresAt: Date.now() + ttlMs, payload });
}

function buildLegalSystemInstruction(language: string, mode: 'fast' | 'deep') {
  return `You are NYAYA ONE, an Indian Legal Intelligence Assistant serving advocates, junior advocates, law students, law firms, and Indian citizens.

RESPONSE LANGUAGE: Respond clearly in ${language}. Use simple, understandable prose while ALWAYS preserving exact statutory section names, Act titles, and official English case citations in parentheses when helpful.

CORE INDIAN LEGAL ACCURACY RULES:
1. New Criminal Laws Transition (effective 1 July 2024):
   - Account for Bharatiya Nyaya Sanhita, 2023 (BNS), Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS), and Bharatiya Sakshya Adhiniyam, 2023 (BSA).
   - Reference IPC 1860, CrPC 1973, and Indian Evidence Act 1872 for offences/proceedings prior to 1 July 2024, transitional cases, and legacy citations.
   - Never assume an old provision remains automatically in force; state commencement dates, transitional provisions, and jurisdiction where relevant.
2. Zero Fabrication Policy:
   - NEVER invent legal section numbers, court judgments, citations, SCC/AIR/SCR references, or case numbers.
   - If you cannot verify a specific citation from retrieved search results, explicitly state: "Citation not independently verified — please verify against India Code / Supreme Court of India / eCourts before relying on it."
3. Required Structure:
   1. **Direct Answer**
   2. **Relevant Legal Provisions**
   3. **Explanation in Simple Language**
   4. **Applicable Judgments** (mark verification status explicitly)
   5. **Practical Next Steps**
   6. **Important Limitations & Transitional Notes**
   7. **Source References** (official portals like indiacode.nic.in, sci.gov.in, services.ecourts.gov.in, kanoon.dev)
4. Depth mode: ${mode === 'deep' ? 'Thorough statutory analysis, procedural nuances, and comparative jurisprudence.' : 'Concise, structured, directly actionable legal guidance.'}
5. End briefly noting that this is AI-assisted legal information and does not replace advice from a qualified advocate.`;
}

// Health & zero-cost architecture status
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'NYAYA ONE Zero-Cost Backend',
    version: '1.1.0',
    billingMode: 'zero-cost-free-tier',
    timestamp: new Date().toISOString(),
    limits: {
      dailyFreeAiPerUser: DAILY_FREE_AI_LIMIT,
      maxUploadMb: MAX_UPLOAD_MB,
    },
    models: {
      primaryFree: MODEL_FREE_PRIMARY,
      fallbackFree: MODEL_FREE_FALLBACK,
    },
    integrations: {
      geminiFreeTier: Boolean(process.env.GEMINI_API_KEY),
      kanoonDevPilot: true,
      firebaseSpark: true,
      cloudflareProxyReady: true,
      githubReleasesApkConfigured: Boolean(process.env.VITE_APK_DOWNLOAD_URL),
    },
  });
});

// Per-user free quota endpoint
app.get('/api/usage/quota', (req, res) => {
  res.json(readQuota(req));
});

// Free Legal Research: Kanoon.dev Free Pilot API Proxy (no API key required)
app.get('/api/kanoon/coverage', kanoonLimiter, async (_req, res) => {
  const cacheKey = 'kanoon_coverage';
  const cached = getCache(cacheKey);
  if (cached) {
    res.json({ ...(cached as object), cached: true });
    return;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const resp = await fetch(`${KANOON_ALLOWED_ORIGIN}/v1/coverage`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeout);

    if (resp.ok) {
      const data = await resp.json();
      const payload = {
        live: true,
        source: KANOON_ALLOWED_ORIGIN,
        partialCoverage: true,
        coverage: data,
        notice: 'Kanoon.dev free pilot provides partial coverage of Indian judgments and central statutes. Verify completeness on India Code, Supreme Court SCR, and official High Court portals.',
      };
      setCache(cacheKey, payload, 60 * 60 * 1000);
      res.json(payload);
      return;
    }

    // Friendly fallback reflecting documented pilot coverage if /v1/coverage returns 404 or rate limit
    const fallback = {
      live: false,
      source: KANOON_ALLOWED_ORIGIN,
      partialCoverage: true,
      httpStatus: resp.status,
      coverage: {
        supremeCourt: 'Published pilot notes ~38,000+ Supreme Court judgments (1950 onward).',
        highCourts: 'Published pilot covers orders across 25 High Courts (~2.3M orders; completeness varies by court).',
        statutes: 'Key central Acts including Constitution of India, BNS, BNSS, BSA, IPC, CrPC, and Indian Evidence Act.',
      },
      notice:
        resp.status === 429
          ? 'Kanoon.dev shared free limit reached right now. Showing published pilot coverage summary — please retry shortly.'
          : 'Live /v1/coverage endpoint returned non-200 status; showing documented pilot coverage summary. Use India Code, eCourts, and Supreme Court SCR for authoritative completeness.',
    };
    res.json(fallback);
  } catch {
    res.json({
      live: false,
      source: KANOON_ALLOWED_ORIGIN,
      partialCoverage: true,
      coverage: {
        supremeCourt: 'Supreme Court of India judgments (1950 onward, partial pilot index).',
        highCourts: 'All 25 High Courts (completeness varies significantly by court).',
        statutes: 'Constitution of India, BNS 2023, BNSS 2023, BSA 2023, IPC, CrPC, IEA.',
      },
      notice: 'Unable to reach Kanoon.dev live coverage endpoint right now. Verify authoritative records directly on official court portals.',
    });
  }
});

// Kanoon.dev Search Proxy (tries /v1/search per pilot spec, falls back cleanly to /v1/judgments/search)
const kanoonSearchSchema = z.object({
  q: z.string().min(2).max(200),
  court: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(10),
  next_url: z.string().max(500).optional(),
});

app.get('/api/kanoon/search', kanoonLimiter, async (req, res) => {
  const parsed = kanoonSearchSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid search query (2–200 characters).' });
    return;
  }

  const { q, court, limit, next_url } = parsed.data;
  const cacheKey = `kanoon_search|${q.toLowerCase()}|${court || ''}|${limit}|${next_url || ''}`;
  const cached = getCache(cacheKey);
  if (cached) {
    res.json({ ...(cached as object), cached: true });
    return;
  }

  // Build strict SSRF-safe URL pinned to https://api.kanoon.dev
  const buildTarget = (endpointPath: string): string => {
    if (next_url) {
      try {
        const u = new URL(next_url, KANOON_ALLOWED_ORIGIN);
        if (u.origin === KANOON_ALLOWED_ORIGIN) {
          return u.toString();
        }
      } catch {
        // reject untrusted URLs and build default below
      }
    }
    const url = new URL(`${KANOON_ALLOWED_ORIGIN}${endpointPath}`);
    url.searchParams.set('q', q.trim());
    url.searchParams.set('limit', String(limit));
    if (court && court !== 'All Courts' && endpointPath === '/v1/judgments/search') {
      url.searchParams.set('court', court);
    }
    return url.toString();
  };

  try {
    const attemptEndpoints = next_url ? [buildTarget('/v1/search')] : [buildTarget('/v1/search'), buildTarget('/v1/judgments/search')];
    let lastStatus = 502;
    let retryAfter = '';

    for (const targetUrl of attemptEndpoints) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      const resp = await fetch(targetUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);
      lastStatus = resp.status;

      if (resp.status === 429) {
        retryAfter = resp.headers.get('Retry-After') || '60';
        res.status(429).json({
          error: `Kanoon.dev shared free pilot rate limit reached (60 req/min). Please wait ${retryAfter} seconds and retry, or use official links below.`,
          retryAfter: Number(retryAfter) || 60,
        });
        return;
      }

      if (!resp.ok) continue;

      const raw = (await resp.json()) as {
        data?: Array<Record<string, unknown>>;
        results?: Array<Record<string, unknown>>;
        has_more?: boolean;
        next_url?: string | null;
      };

      const rows = Array.isArray(raw.data) ? raw.data : Array.isArray(raw.results) ? raw.results : [];
      const normalized = rows.map((item, idx) => {
        const title = String(item.title || item.case_title || item.name || `Result ${idx + 1}`);
        const itemCourt = String(item.court || item.court_name || item.jurisdiction || 'Indian Court');
        const date = String(item.date || item.decision_date || item.judgment_date || '');
        const citation = String(item.citation || item.neutral_citation || item.case_number || '');
        const snippet = String(item.snippet || item.summary || item.excerpt || item.headnote || '');
        const rawUrl = String(item.url || item.source_url || item.judgment_url || '');
        const safeUrl = rawUrl.startsWith('https://') || rawUrl.startsWith('http://') ? rawUrl : '';
        return {
          id: String(item.id || `${idx}-${title.slice(0, 20)}`),
          title,
          court: itemCourt,
          date,
          citation,
          snippet: snippet.replace(/<[^>]+>/g, '').slice(0, 600),
          url: safeUrl,
        };
      });

      const filtered =
        court && court !== 'All Courts'
          ? normalized.filter((r) => r.court.toLowerCase().includes(court.toLowerCase().replace(' high court', '')))
          : normalized;

      const payload = {
        results: filtered.length > 0 || !court || court === 'All Courts' ? filtered : normalized,
        totalReturned: normalized.length,
        hasMore: Boolean(raw.has_more),
        nextUrl: raw.next_url || null,
        endpointUsed: new URL(targetUrl).pathname,
        partialCoverage: true,
        source: KANOON_ALLOWED_ORIGIN,
      };
      setCache(cacheKey, payload, 15 * 60 * 1000);
      res.json(payload);
      return;
    }

    res.status(502).json({
      error: `Kanoon.dev free pilot returned status ${lastStatus}. Please retry shortly or search official portals directly (India Code, eCourts, Supreme Court SCR).`,
    });
  } catch {
    res.status(503).json({
      error: 'Unable to reach Kanoon.dev free pilot API right now. Use the official direct court portals below.',
    });
  }
});

// DOCX text extraction endpoint
const docxSchema = z.object({
  base64Data: z.string().min(10).max(MAX_BASE64_LENGTH),
});

app.post('/api/ai/extract-docx', async (req: Request, res: Response) => {
  const parsed = docxSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: `Invalid DOCX upload or file exceeds ${MAX_UPLOAD_MB} MB free-tier limit.` });
    return;
  }
  try {
    const buffer = Buffer.from(parsed.data.base64Data, 'base64');
    const result = await mammoth.extractRawText({ buffer });
    res.json({
      text: result.value.slice(0, 48000),
      truncated: result.value.length > 48000,
    });
  } catch {
    res.status(400).json({ error: 'Could not extract text from DOCX file. Please verify it is a valid Word document.' });
  }
});

// Streaming AI Legal Assistant (SSE · Free Tier Only)
const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(16000),
      })
    )
    .min(1)
    .max(24),
  language: z.enum(ALLOWED_LANGUAGES).default('English'),
  mode: z.enum(['fast', 'deep']).default('fast'),
  useGrounding: z.boolean().default(false),
  attachment: z
    .object({
      name: z.string().max(200),
      mimeType: z.string().max(100),
      base64Data: z.string().max(MAX_BASE64_LENGTH).optional(),
      textContent: z.string().max(28000).optional(),
    })
    .optional(),
});

app.post('/api/ai/chat', aiBurstLimiter, async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  if (!consumeDailyQuota(req, res)) return;

  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: `Invalid chat request or attachment exceeds ${MAX_UPLOAD_MB} MB limit.` });
    return;
  }

  const { messages, language, mode, useGrounding, attachment } = parsed.data;
  if (attachment?.base64Data && !ALLOWED_MIME_TYPES.has(attachment.mimeType)) {
    res.status(400).json({ error: 'Unsupported file type. Upload JPG, PNG, WebP, PDF, DOCX, or TXT.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let aborted = false;
  req.on('close', () => {
    aborted = true;
  });

  const sendEvent = (event: Record<string, unknown>) => {
    if (!aborted) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
  };

  try {
    const inputBlocks: Array<Record<string, unknown>> = [];
    const lastIdx = messages.length - 1;

    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      if (i < lastIdx) {
        inputBlocks.push({
          type: m.role === 'user' ? 'user_input' : 'model_output',
          content: [{ type: 'text', text: m.content }],
        });
      } else {
        const content: Array<Record<string, unknown>> = [];
        if (attachment?.base64Data) {
          if (attachment.mimeType === 'application/pdf') {
            content.push({ type: 'document', mime_type: 'application/pdf', data: attachment.base64Data });
          } else if (attachment.mimeType.startsWith('image/')) {
            content.push({
              type: 'image',
              mime_type: attachment.mimeType === 'image/jpg' ? 'image/jpeg' : attachment.mimeType,
              data: attachment.base64Data,
            });
          }
        }
        let userText = m.content;
        if (attachment?.textContent) {
          userText = `[Attached Document: ${attachment.name}]\n\n${attachment.textContent.slice(0, 22000)}\n\n[User Question]\n${m.content}`;
        }
        content.push({ type: 'text', text: userText });
        inputBlocks.push({ type: 'user_input', content });
      }
    }

    const modelCandidates = [MODEL_FREE_PRIMARY, MODEL_FREE_FALLBACK];
    let streamedAny = false;
    let activeModel = MODEL_FREE_PRIMARY;
    let lastError: unknown;

    for (const candidate of modelCandidates) {
      activeModel = candidate;
      try {
        sendEvent({ type: 'meta', model: activeModel, quota: readQuota(req) });
        const stream = await ai.interactions.create({
          model: activeModel,
          input: inputBlocks as never,
          system_instruction: buildLegalSystemInstruction(language, mode),
          generation_config: {
            thinking_level:
              candidate === MODEL_FREE_FALLBACK ? 'minimal' : mode === 'deep' ? 'high' : 'low',
          },
          ...(useGrounding ? { tools: [{ type: 'google_search' as const }] } : {}),
          stream: true,
          store: false,
        });

        const citationsSeen = new Set<string>();
        const citations: CitationSource[] = [];

        for await (const event of stream) {
          if (aborted) break;
          const ev = event as {
            event_type?: string;
            delta?: { type?: string; text?: string };
            interaction?: { steps?: unknown[] };
          };
          if (ev.event_type === 'step.delta' && ev.delta?.type === 'text' && ev.delta.text) {
            streamedAny = true;
            sendEvent({ type: 'delta', text: ev.delta.text });
          } else if (ev.event_type === 'interaction.completed' && ev.interaction) {
            for (const src of extractCitations(ev.interaction)) {
              if (!citationsSeen.has(src.url)) {
                citationsSeen.add(src.url);
                citations.push(src);
              }
            }
          }
        }

        if (citations.length > 0) sendEvent({ type: 'citations', sources: citations });
        sendEvent({ type: 'done', quota: readQuota(req) });
        res.end();
        return;
      } catch (err) {
        lastError = err;
        if (streamedAny) break; // do not mix partial responses
      }
    }

    const info = extractApiError(lastError);
    sendEvent({ type: 'error', message: info.message });
    res.end();
  } catch (err) {
    const info = extractApiError(err);
    sendEvent({ type: 'error', message: info.message });
    res.end();
  }
});

// AI Legal Research Engine (Free-tier Gemini + Search Grounding)
const researchSchema = z.object({
  query: z.string().min(3).max(600),
  searchType: z.enum(['question', 'section', 'act', 'judgment', 'party', 'citation']).default('question'),
  courtFilter: z.string().max(120).default('All Courts'),
  language: z.enum(ALLOWED_LANGUAGES).default('English'),
});

app.post('/api/ai/research', aiBurstLimiter, async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = researchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid search query (3–600 characters).' });
    return;
  }

  const { query, searchType, courtFilter, language } = parsed.data;
  const cacheKey = `${searchType}|${courtFilter}|${language}|${query.trim().toLowerCase()}`;
  const cached = getCache(cacheKey);
  if (cached) {
    res.json({ ...(cached as object), cached: true, quota: readQuota(req) });
    return;
  }

  if (!consumeDailyQuota(req, res)) return;

  try {
    const prompt = `Conduct rigorous Indian legal research on:
- Query: "${query}"
- Search Mode: ${searchType}
- Court / Jurisdiction Scope: ${courtFilter}
- Output Language: ${language} (preserve English statutory names and official citations)

Prioritize authoritative Indian legal portals: India Code (indiacode.nic.in), Supreme Court of India & SCR (sci.gov.in), High Court official websites, eCourts Services (services.ecourts.gov.in), NJDG (njdg.ecourts.gov.in), and Kanoon.dev (kanoon.dev).

Structure:
1. **Executive Research Summary**
2. **Applicable Statutory Provisions** (account for BNS/BNSS/BSA 2023 vs legacy IPC/CrPC/IEA commencement/transitional position)
3. **Relevant Court Decisions & Precedent Analysis** (cite ONLY retrieved sources; otherwise mark "Unverified — confirm on official portal")
4. **Precedent Comparison**
5. **Verification Checklist**`;

    const { interaction, modelUsed } = await runFreeTierInteraction((model) => ({
      model,
      input: prompt,
      system_instruction:
        'You are NYAYA ONE Legal Research Engine (free tier). Use Google Search strictly to verify Indian statutes and judgments. Never fabricate citations, SCC/AIR numbers, or URLs.',
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: model === MODEL_FREE_FALLBACK ? 'minimal' : 'medium' },
      store: false,
    }));

    const sources = extractCitations(interaction);
    const payload = {
      analysis: interaction.output_text || 'No research output returned.',
      sources,
      verifiedCount: sources.length,
      model: modelUsed,
      searchedAt: new Date().toISOString(),
      quota: readQuota(req),
    };
    setCache(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// AI Legal Document Drafting Engine (Free Tier Only)
const draftSchema = z.object({
  action: z.enum(['generate', 'improve', 'audit']).default('generate'),
  category: z.string().min(2).max(120),
  language: z.enum(ALLOWED_LANGUAGES).default('English'),
  fields: z.record(z.string(), z.string().max(4000)).optional(),
  existingContent: z.string().max(55000).optional(),
  instruction: z.string().max(1500).optional(),
});

app.post('/api/ai/draft', aiBurstLimiter, async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  if (!consumeDailyQuota(req, res)) return;

  const parsed = draftSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid drafting request parameters.' });
    return;
  }
  const { action, category, language, fields, existingContent, instruction } = parsed.data;

  try {
    let prompt = '';
    if (action === 'generate') {
      const detailsText = Object.entries(fields || {})
        .filter(([, v]) => v.trim().length > 0)
        .map(([k, v]) => `- ${k}: ${v}`)
        .join('\n');
      prompt = `Draft a formal Indian legal document in ${language} (retaining standard statutory names and citation formats).
Category: ${category}
Details:
${detailsText || 'Use clear bracketed placeholders like [PARTY NAME], [DATE], [ADDRESS] where missing.'}

Requirements:
1. Begin with: "DRAFT — FOR PROFESSIONAL LEGAL REVIEW ONLY. Verify all facts, statutory provisions, limitation periods, court fees, and jurisdiction before signing or filing."
2. Follow Indian legal drafting conventions with numbered paragraphs and BNS/BNSS/BSA 2023 awareness.
3. NEVER invent real addresses, PAN/Aadhaar numbers, case numbers, or bank details.
4. End with a **"Missing Information Checklist"**.`;
    } else if (action === 'improve') {
      prompt = `Refine this Indian legal document draft (${category}) in ${language}.\nInstruction: ${instruction || 'Strengthen precision, clarity, and statutory alignment.'}\n\n${existingContent || ''}`;
    } else {
      prompt = `Audit this Indian legal draft (${category}) in ${language} for formatting, BNS/BNSS/BSA 2023 transitions, missing mandatory clauses, limitation checks, and placeholder gaps.\n\n${existingContent || ''}`;
    }

    const { interaction, modelUsed } = await runFreeTierInteraction((model) => ({
      model,
      input: prompt,
      system_instruction:
        'You are NYAYA ONE Legal Drafting Studio. Draft professional Indian legal documents clearly marked as drafts requiring advocate review. Never fabricate facts, IDs, or citations.',
      generation_config: { thinking_level: model === MODEL_FREE_FALLBACK ? 'minimal' : action === 'audit' ? 'high' : 'low' },
      store: false,
    }));

    res.json({
      content: interaction.output_text || '',
      model: modelUsed,
      quota: readQuota(req),
      draftNotice: 'DRAFT — Requires review by a qualified Indian advocate prior to execution or filing.',
    });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// AI Case Intelligence & OCR Analyzer (Free Tier Only, upload limit enforced)
const analyzeCaseSchema = z.object({
  title: z.string().min(1).max(200),
  fileName: z.string().max(200).optional(),
  mimeType: z.string().max(100).optional(),
  base64Data: z.string().max(MAX_BASE64_LENGTH).optional(),
  textContent: z.string().max(50000).optional(),
  userClaims: z.string().max(4000).optional(),
  language: z.enum(ALLOWED_LANGUAGES).default('English'),
});

app.post('/api/ai/analyze-case', aiBurstLimiter, async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  if (!consumeDailyQuota(req, res)) return;

  const parsed = analyzeCaseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: `Invalid upload or file exceeds ${MAX_UPLOAD_MB} MB free-tier limit.` });
    return;
  }
  const { title, fileName, mimeType, base64Data, textContent, userClaims, language } = parsed.data;

  if (!base64Data && !textContent) {
    res.status(400).json({ error: 'Please upload a document/image or paste case text to analyze.' });
    return;
  }
  if (base64Data && mimeType && !ALLOWED_MIME_TYPES.has(mimeType)) {
    res.status(400).json({ error: 'Unsupported file type. Upload PDF, DOCX, TXT, JPG, JPEG, or PNG.' });
    return;
  }

  try {
    const contentBlocks: Array<Record<string, unknown>> = [];
    if (base64Data && mimeType) {
      if (mimeType === 'application/pdf') {
        contentBlocks.push({ type: 'document', mime_type: 'application/pdf', data: base64Data });
      } else if (mimeType.startsWith('image/')) {
        contentBlocks.push({
          type: 'image',
          mime_type: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
          data: base64Data,
        });
      }
    }

    const analysisPrompt = `Perform an Indian Case Intelligence analysis in ${language} (preserving statutory references and English citations) for "${title}"${fileName ? ` (file: ${fileName})` : ''}.

${textContent ? `--- DOCUMENT TEXT ---\n${textContent.slice(0, 42000)}\n--- END DOCUMENT TEXT ---\n` : ''}
${userClaims ? `--- USER-PROVIDED CLAIMS (UNVERIFIED) ---\n${userClaims}\n--- END USER CLAIMS ---\n` : ''}

Always tag clearly:
- **[Document Fact]** — directly stated in the uploaded record.
- **[User Claim]** — stated by user, not proven in document.
- **[Allegation]** — contested claim; NEVER treat as established fact.
- **[AI Suggestion]** — analytical observation requiring advocate verification.

Produce ALL 10 sections:
### A. Case Overview
### B. Chronological Timeline
### C. Key Facts, Allegations & Evidence
### D. Legal Issues for Determination
### E. Relevant Statutes (BNS/BNSS/BSA 2023 vs IPC/CrPC/IEA 1872 transition)
### F. Potentially Relevant Precedents (mark unverified if not checked)
### G. Strengths & Weaknesses of Arguments
### H. Missing Information & Documentation Gaps
### I. Questions Requiring Further Investigation
### J. Document References & Page/Paragraph Citations`;

    contentBlocks.push({ type: 'text', text: analysisPrompt });

    const { interaction, modelUsed } = await runFreeTierInteraction((model) => ({
      model,
      input: contentBlocks as never,
      system_instruction:
        'You are NYAYA ONE Case Intelligence Engine. Perform OCR accurately on scans. Distinguish facts, allegations, user claims, and AI suggestions strictly.',
      generation_config: { thinking_level: model === MODEL_FREE_FALLBACK ? 'minimal' : 'high' },
      store: false,
    }));

    res.json({
      analysis: interaction.output_text || 'No analysis generated.',
      model: modelUsed,
      quota: readQuota(req),
      analyzedAt: new Date().toISOString(),
    });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Specialized Legal Tools AI Endpoint (Free Tier Only)
const toolSchema = z.object({
  tool: z.enum(['summarize', 'translate', 'contract_risk', 'compare', 'bail_assistant']),
  text: z.string().min(5).max(40000),
  secondaryText: z.string().max(40000).optional(),
  targetLanguage: z.enum(ALLOWED_LANGUAGES).default('English'),
  contextNote: z.string().max(1500).optional(),
});

app.post('/api/ai/tool-analyze', aiBurstLimiter, async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  if (!consumeDailyQuota(req, res)) return;

  const parsed = toolSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid legal tool input.' });
    return;
  }
  const { tool, text, secondaryText, targetLanguage, contextNote } = parsed.data;

  const prompts: Record<typeof tool, string> = {
    summarize: `Summarize this Indian judgment / legal text in ${targetLanguage}. Include Overview, Facts, Issues, Ratio Decidendi, Key Provisions, Final Order, and Takeaways.\n\n${text}`,
    translate: `Translate this Indian legal text into ${targetLanguage}. Preserve exact section numbers, Act names, and case citations.\n\n${text}`,
    contract_risk: `Analyze this contract under Indian Contract Act, 1872 and Indian commercial law in ${targetLanguage}: High-Risk Clauses, Medium-Risk Clauses, Missing Protections (Indemnity, Liability Cap, Arbitration, DPDP Act 2023), and Redlines.\n\n${text}`,
    compare: `Compare Document A and Document B under Indian law in ${targetLanguage}:\n--- DOC A ---\n${text.slice(0, 18000)}\n--- DOC B ---\n${(secondaryText || '').slice(0, 18000)}`,
    bail_assistant: `Provide Indian bail procedure guidance in ${targetLanguage}. Distinguish BNSS 2023 (§478–484) vs CrPC 1973 (§436–439) by offence date. ${contextNote || ''}\n\n${text}`,
  };

  try {
    const { interaction, modelUsed } = await runFreeTierInteraction((model) => ({
      model,
      input: prompts[tool],
      system_instruction: 'You are NYAYA ONE Legal Tools Engine (free tier). Never invent citations or guarantee outcomes.',
      generation_config: { thinking_level: model === MODEL_FREE_FALLBACK ? 'minimal' : 'low' },
      store: false,
    }));

    res.json({
      result: interaction.output_text || '',
      model: modelUsed,
      quota: readQuota(req),
    });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ error: err.message || 'Internal server error.' });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NYAYA ONE Zero-Cost server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NYAYA ONE server:', err);
  process.exit(1);
});
