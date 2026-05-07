import { createClient } from '@/lib/supabase/server';

export interface AISession {
  id: string;
  user_id: string;
  type: string;
  duration: number;
  accuracy: number | null;
  created_at: string;
  error: string | null;
  user_name?: string;
}

export async function getRecentAISessions(limit = 10): Promise<AISession[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from('ai_sessions')
    .select('*, profiles(full_name)')
    .order('created_at', { ascending: false })
    .limit(limit);

  return (data ?? []).map((s) => ({
    ...s,
    user_name: (s.profiles as { full_name: string } | null)?.full_name ?? 'Unknown',
  }));
}

export async function getAIAccuracyTrend(days = 30) {
  const supabase = createClient();
  const from = new Date(Date.now() - days * 86400000).toISOString();
  const { data } = await supabase
    .from('ai_sessions')
    .select('created_at, accuracy, type')
    .eq('type', 'posture')
    .gte('created_at', from)
    .order('created_at');

  const map: Record<string, { sum: number; count: number }> = {};
  (data ?? []).forEach((s) => {
    const d = s.created_at.split('T')[0];
    if (!map[d]) map[d] = { sum: 0, count: 0 };
    if (s.accuracy) { map[d].sum += s.accuracy; map[d].count++; }
  });

  return Object.entries(map).map(([date, { sum, count }]) => ({
    date,
    accuracy: count > 0 ? Math.round(sum / count) : null,
    target: 95,
  }));
}

export async function getAIErrorLog(limit = 50) {
  const supabase = createClient();
  const { data } = await supabase
    .from('ai_sessions')
    .select('id, user_id, type, created_at, error, profiles(full_name)')
    .not('error', 'is', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  return data ?? [];
}

export interface AIKPIs {
  accuracyToday: number;
  accuracyDelta: number;
  errorRate: number;
  errorRateDelta: number;
  sessionsToday: number;
  sessionsDelta: number;
}

export async function getAIKPIs(): Promise<AIKPIs> {
  const supabase = createClient();
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
  const twoWeeksAgo = new Date(Date.now() - 14 * 86400000).toISOString().split('T')[0];

  const [
    { data: todaySessions },
    { count: todayCount },
    { count: yesterdayCount },
    { data: weekSessions },
    { data: prevWeekSessions },
  ] = await Promise.all([
    supabase.from('ai_sessions').select('accuracy, error')
      .gte('created_at', today),
    supabase.from('ai_sessions').select('*', { count: 'exact', head: true })
      .gte('created_at', today),
    supabase.from('ai_sessions').select('*', { count: 'exact', head: true })
      .gte('created_at', yesterday).lt('created_at', today),
    supabase.from('ai_sessions').select('accuracy, error')
      .gte('created_at', weekAgo),
    supabase.from('ai_sessions').select('accuracy, error')
      .gte('created_at', twoWeeksAgo).lt('created_at', weekAgo),
  ]);

  const todayList = todaySessions ?? [];
  const weekList = weekSessions ?? [];
  const prevList = prevWeekSessions ?? [];

  const todayAccValues = todayList.filter(s => s.accuracy != null).map(s => s.accuracy as number);
  const accuracyToday = todayAccValues.length > 0
    ? Math.round(todayAccValues.reduce((a, b) => a + b, 0) / todayAccValues.length * 10) / 10
    : 0;

  const yesterdayAcc = prevList.filter(s => s.accuracy != null).map(s => s.accuracy as number);
  const prevAccuracy = yesterdayAcc.length > 0
    ? Math.round(yesterdayAcc.reduce((a, b) => a + b, 0) / yesterdayAcc.length * 10) / 10
    : 0;

  const weekErrors = weekList.filter(s => s.error != null).length;
  const prevErrors = prevList.filter(s => s.error != null).length;
  const errorRate = weekList.length > 0
    ? Math.round((weekErrors / weekList.length) * 1000) / 10
    : 0;
  const prevErrorRate = prevList.length > 0
    ? Math.round((prevErrors / prevList.length) * 1000) / 10
    : 0;

  const tc = todayCount ?? 0;
  const yc = yesterdayCount ?? 0;
  const sessionsDelta = yc > 0 ? Math.round(((tc - yc) / yc) * 1000) / 10 : 0;

  return {
    accuracyToday,
    accuracyDelta: Math.round((accuracyToday - prevAccuracy) * 10) / 10,
    errorRate,
    errorRateDelta: Math.round((errorRate - prevErrorRate) * 10) / 10,
    sessionsToday: tc,
    sessionsDelta,
  };
}

export async function getAISparkline(days = 7) {
  const supabase = createClient();
  const from = new Date(Date.now() - days * 86400000).toISOString();
  const { data } = await supabase
    .from('ai_sessions')
    .select('created_at, accuracy')
    .gte('created_at', from)
    .order('created_at');

  const dayMap: Record<number, { sum: number; count: number }> = {};
  (data ?? []).forEach((s) => {
    const dayIdx = Math.floor((new Date(s.created_at).getTime() - (Date.now() - days * 86400000)) / 86400000);
    if (dayIdx >= 0 && dayIdx < days) {
      if (!dayMap[dayIdx]) dayMap[dayIdx] = { sum: 0, count: 0 };
      if (s.accuracy != null) {
        dayMap[dayIdx].sum += s.accuracy;
        dayMap[dayIdx].count++;
      }
    }
  });

  return Array.from({ length: days }, (_, i) => ({
    day: i,
    v: dayMap[i] && dayMap[i].count > 0
      ? Math.round(dayMap[i].sum / dayMap[i].count)
      : 0,
  }));
}
