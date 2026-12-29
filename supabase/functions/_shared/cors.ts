const ALLOWED_RAW = Deno.env.get('ALLOWED_ORIGINS') ?? 'http://localhost:3000,http://localhost:8081,http://localhost:19006'
const ALLOWED = ALLOWED_RAW.split(',').map((s) => s.trim())

export function makeCorsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin && ALLOWED.includes(origin) ? origin : ALLOWED[0]
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}

export const corsHeaders = makeCorsHeaders(null)
