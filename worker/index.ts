/**
 * NYAYA ONE — Cloudflare Workers Free API Proxy
 * Zero-cost edge proxy for Kanoon.dev free pilot API and Gemini API Free Tier.
 *
 * Setup:
 *   npx wrangler secret put GEMINI_API_KEY
 *   npx wrangler deploy
 */

export interface Env {
  GEMINI_API_KEY: string;
  ALLOWED_ORIGIN?: string;
  DAILY_FREE_AI_LIMIT?: string;
  // Optional Cloudflare D1 binding for persistent per-user quota tracking across edge nodes
  // DB?: D1Database;
}

const KANOON_BASE = 'https://api.kanoon.dev';
const FREE_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'];

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allow = env.ALLOWED_ORIGIN || origin || '*';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Nyaya-User',
    'X-Content-Type-Options': 'nosniff',
  };
}

function json(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === '/api/health') {
      return json(
        {
          status: 'ok',
          runtime: 'cloudflare-workers-free',
          billingMode: 'zero-cost-free-tier',
          integrations: {
            geminiFreeTier: Boolean(env.GEMINI_API_KEY),
            kanoonDevPilot: true,
          },
        },
        200,
        cors
      );
    }

    if (url.pathname === '/api/kanoon/coverage' && request.method === 'GET') {
      try {
        const resp = await fetch(`${KANOON_BASE}/v1/coverage`, { headers: { Accept: 'application/json' } });
        if (resp.ok) {
          return json({ live: true, partialCoverage: true, coverage: await resp.json() }, 200, cors);
        }
      } catch {
        // fall through to documented summary
      }
      return json(
        {
          live: false,
          partialCoverage: true,
          coverage: {
            supremeCourt: 'Supreme Court of India judgments (1950 onward, partial pilot index).',
            highCourts: 'Orders from 25 High Courts (completeness varies by court).',
            statutes: 'Constitution, BNS 2023, BNSS 2023, BSA 2023, IPC, CrPC, IEA.',
          },
        },
        200,
        cors
      );
    }

    if (url.pathname === '/api/kanoon/search' && request.method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const limit = Math.min(20, Math.max(1, Number(url.searchParams.get('limit') || 10)));
      const nextUrlParam = url.searchParams.get('next_url') || '';
      if (q.length < 2 && !nextUrlParam) {
        return json({ error: 'Search query must be at least 2 characters.' }, 400, cors);
      }

      const targets: string[] = [];
      if (nextUrlParam) {
        const parsedNext = new URL(nextUrlParam, KANOON_BASE);
        if (parsedNext.origin === KANOON_BASE) targets.push(parsedNext.toString());
      } else {
        targets.push(`${KANOON_BASE}/v1/search?q=${encodeURIComponent(q)}&limit=${limit}`);
        targets.push(`${KANOON_BASE}/v1/judgments/search?q=${encodeURIComponent(q)}&limit=${limit}`);
      }

      for (const target of targets) {
        const resp = await fetch(target, { headers: { Accept: 'application/json' } });
        if (resp.status === 429) {
          return json({ error: 'Kanoon.dev shared free pilot rate limit reached. Please retry shortly.' }, 429, cors);
        }
        if (resp.ok) {
          const raw = (await resp.json()) as { data?: unknown[]; has_more?: boolean; next_url?: string | null };
          return json(
            { results: raw.data || [], hasMore: Boolean(raw.has_more), nextUrl: raw.next_url || null, partialCoverage: true },
            200,
            cors
          );
        }
      }
      return json({ error: 'Kanoon.dev pilot temporarily unavailable.' }, 502, cors);
    }

    // Free-tier Gemini proxy endpoint (stateless Interactions REST API)
    if (url.pathname === '/api/ai/research' && request.method === 'POST') {
      if (!env.GEMINI_API_KEY) {
        return json({ error: 'GEMINI_API_KEY is not configured in Cloudflare Worker secrets.' }, 503, cors);
      }
      const body = (await request.json().catch(() => ({}))) as { query?: string; language?: string };
      const queryText = String(body.query || '').trim();
      if (queryText.length < 3) {
        return json({ error: 'Please provide a valid legal query.' }, 400, cors);
      }

      for (const model of FREE_MODELS) {
        const gResp = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            model,
            input: `Conduct Indian legal research in ${body.language || 'English'} for: ${queryText}. Distinguish BNS/BNSS/BSA 2023 vs legacy IPC/CrPC/IEA. Do not fabricate citations.`,
            store: false,
          }),
        });
        if (gResp.status === 429) continue; // try next FREE model only
        if (gResp.ok) {
          const out = (await gResp.json()) as { output_text?: string };
          return json({ analysis: out.output_text || '', model, sources: [], verifiedCount: 0 }, 200, cors);
        }
      }
      return json({ error: 'Gemini API free-tier quota temporarily exhausted. Please retry later.' }, 429, cors);
    }

    return json({ error: 'Not found on Cloudflare Worker proxy.' }, 404, cors);
  },
};
