import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SERVICE_KEY') ?? ''

let _sb: any = null
function getSb() {
  if (!_sb && SUPABASE_URL && SERVICE_KEY) {
    _sb = createClient(SUPABASE_URL, SERVICE_KEY)
  }
  return _sb
}

export async function checkRateLimit(
  fnName: string,
  maxRequests: number,
  userId?: string | null,
  req?: Request,
  windowSeconds = 60,
): Promise<boolean> {
  const sb = getSb()
  if (!sb) return true

  const identifier = userId
    ? userId
    : req?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const key = `${fnName}:${identifier}`

  try {
    const { data } = await sb.rpc('check_rate_limit', {
      p_key: key,
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
    })
    return data !== false
  } catch {
    return true
  }
}

export function rateLimitResponse(corsHeaders: Record<string, string>) {
  return new Response(
    JSON.stringify({ error: 'Rate limit exceeded. Please try again shortly.' }),
    { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  )
}
