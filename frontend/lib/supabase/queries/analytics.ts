import { createClient } from '@/lib/supabase/server';

export interface KPISummary {
  totalUsers: number;
  activeToday: number;
  mrr: number;
  aiSessionsToday: number;
  churnRate: number;
  totalUsersDelta: number;
  activeTodayDelta: number;
  mrrDelta: number;
  aiSessionsDelta: number;
  churnDelta: number;
}

export interface DailyUserGrowth {
  date: string;
  newUsers: number;
  churned: number;
}

export interface SparkPoint { day: number; v: number; }

export interface EngagementMetrics {
  sessionsPerUser: number;
  avgSessionMinutes: number;
  dauMauRatio: number;
  featureAdoption: { name: string; pct: number }[];
}

export interface RetentionCohort {
  month: string;
  d1: number;
  d7: number;
  d30: number;
}

function pctDelta(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export async function getKPISummary(): Promise<KPISummary> {
  const supabase = createClient();
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
  const twoWeeksAgo = new Date(Date.now() - 14 * 86400000).toISOString().split('T')[0];
  const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
  const twoMonthsAgo = new Date(Date.now() - 60 * 86400000).toISOString().split('T')[0];

  const [
    { count: totalUsers },
    { count: activeToday },
    { count: activeYesterday },
    { count: newThisWeek },
    { count: newLastWeek },
    { count: activeLast30 },
    { count: activeLast60to30 },
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .gte('last_active', today),
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .gte('last_active', yesterday).lt('last_active', today),
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .gte('created_at', weekAgo),
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .gte('created_at', twoWeeksAgo).lt('created_at', weekAgo),
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .gte('last_active', monthAgo),
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .gte('last_active', twoMonthsAgo).lt('last_active', monthAgo),
  ]);

  const { data: subs } = await supabase
    .from('subscriptions')
    .select('amount')
    .eq('status', 'active');
  const mrr = (subs ?? []).reduce((sum, s) => sum + (s.amount ?? 0), 0);

  const { data: prevSubs } = await supabase
    .from('subscriptions')
    .select('amount')
    .eq('status', 'active')
    .lte('created_at', monthAgo);
  const prevMrr = (prevSubs ?? []).reduce((sum, s) => sum + (s.amount ?? 0), 0);

  const [{ count: aiSessionsToday }, { count: aiSessionsYesterday }] = await Promise.all([
    supabase.from('ai_sessions').select('id', { count: 'exact', head: true })
      .gte('created_at', today),
    supabase.from('ai_sessions').select('id', { count: 'exact', head: true })
      .gte('created_at', yesterday).lt('created_at', today),
  ]);

  const total = totalUsers ?? 0;
  const active30 = activeLast30 ?? 0;
  const active60to30 = activeLast60to30 ?? 0;
  const churnedLast30 = total > 0 ? total - active30 : 0;
  const churnedPrev30 = total > 0 ? total - active60to30 : 0;
  const churnRate = total > 0 ? Math.round((churnedLast30 / total) * 1000) / 10 : 0;
  const prevChurnRate = total > 0 ? Math.round((churnedPrev30 / total) * 1000) / 10 : 0;

  return {
    totalUsers: total,
    activeToday: activeToday ?? 0,
    mrr,
    aiSessionsToday: aiSessionsToday ?? 0,
    churnRate,
    totalUsersDelta: pctDelta(newThisWeek ?? 0, newLastWeek ?? 0),
    activeTodayDelta: pctDelta(activeToday ?? 0, activeYesterday ?? 0),
    mrrDelta: pctDelta(mrr, prevMrr),
    aiSessionsDelta: pctDelta(aiSessionsToday ?? 0, aiSessionsYesterday ?? 0),
    churnDelta: Math.round((churnRate - prevChurnRate) * 10) / 10,
  };
}

export async function getUserGrowth(days = 30): Promise<DailyUserGrowth[]> {
  const supabase = createClient();
  const from = new Date(Date.now() - days * 86400000).toISOString();

  const [{ data: signups }, { data: lastActive }] = await Promise.all([
    supabase.from('profiles').select('created_at').gte('created_at', from).order('created_at'),
    supabase.from('profiles').select('last_active, created_at')
      .not('last_active', 'is', null)
      .lt('last_active', from),
  ]);

  const signupMap: Record<string, number> = {};
  (signups ?? []).forEach((r) => {
    const d = r.created_at.split('T')[0];
    signupMap[d] = (signupMap[d] ?? 0) + 1;
  });

  const churnMap: Record<string, number> = {};
  (lastActive ?? []).forEach((r) => {
    if (r.last_active) {
      const d = r.last_active.split('T')[0];
      churnMap[d] = (churnMap[d] ?? 0) + 1;
    }
  });

  const result: DailyUserGrowth[] = [];
  for (let i = 0; i < days; i++) {
    const date = new Date(Date.now() - (days - 1 - i) * 86400000).toISOString().split('T')[0];
    result.push({
      date,
      newUsers: signupMap[date] ?? 0,
      churned: churnMap[date] ?? 0,
    });
  }
  return result;
}

export async function getSparklineData(metric: string, days = 7): Promise<SparkPoint[]> {
  const supabase = createClient();
  const from = new Date(Date.now() - days * 86400000).toISOString();

  if (metric === 'totalUsers' || metric === 'activeToday') {
    const { data } = await supabase
      .from('profiles')
      .select('created_at')
      .gte('created_at', from)
      .order('created_at');

    const dayMap: Record<number, number> = {};
    (data ?? []).forEach((r) => {
      const dayIdx = Math.floor((new Date(r.created_at).getTime() - (Date.now() - days * 86400000)) / 86400000);
      if (dayIdx >= 0 && dayIdx < days) dayMap[dayIdx] = (dayMap[dayIdx] ?? 0) + 1;
    });
    return Array.from({ length: days }, (_, i) => ({ day: i, v: dayMap[i] ?? 0 }));
  }

  if (metric === 'mrr') {
    const { data } = await supabase
      .from('subscriptions')
      .select('amount, created_at')
      .eq('status', 'active')
      .order('created_at');

    let running = 0;
    const points: SparkPoint[] = [];
    for (let i = 0; i < days; i++) {
      const cutoff = new Date(Date.now() - (days - 1 - i) * 86400000).toISOString();
      const dayTotal = (data ?? [])
        .filter(s => s.created_at <= cutoff)
        .reduce((sum, s) => sum + (s.amount ?? 0), 0);
      running = dayTotal;
      points.push({ day: i, v: running });
    }
    return points;
  }

  if (metric === 'aiSessionsToday') {
    const { data } = await supabase
      .from('ai_sessions')
      .select('created_at')
      .gte('created_at', from)
      .order('created_at');

    const dayMap: Record<number, number> = {};
    (data ?? []).forEach((r) => {
      const dayIdx = Math.floor((new Date(r.created_at).getTime() - (Date.now() - days * 86400000)) / 86400000);
      if (dayIdx >= 0 && dayIdx < days) dayMap[dayIdx] = (dayMap[dayIdx] ?? 0) + 1;
    });
    return Array.from({ length: days }, (_, i) => ({ day: i, v: dayMap[i] ?? 0 }));
  }

  if (metric === 'churnRate') {
    const { data } = await supabase
      .from('profiles')
      .select('last_active')
      .not('last_active', 'is', null);

    const { count: total } = await supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true });

    const points: SparkPoint[] = [];
    for (let i = 0; i < days; i++) {
      const cutoff = new Date(Date.now() - (days - 1 - i) * 86400000).toISOString();
      const inactive = (data ?? []).filter(u => u.last_active && u.last_active < cutoff).length;
      const rate = (total ?? 0) > 0 ? Math.round((inactive / (total ?? 1)) * 100) : 0;
      points.push({ day: i, v: rate });
    }
    return points;
  }

  return Array.from({ length: days }, (_, i) => ({ day: i, v: 0 }));
}

export async function getRevenueBreakdown() {
  const supabase = createClient();
  const { data } = await supabase
    .from('subscriptions')
    .select('plan, amount')
    .eq('status', 'active');

  const breakdown: Record<string, number> = { pro: 0, elite: 0, other: 0 };
  (data ?? []).forEach((s) => {
    const plan = (s.plan as string)?.toLowerCase();
    if (plan === 'pro') breakdown.pro += s.amount ?? 0;
    else if (plan === 'elite') breakdown.elite += s.amount ?? 0;
    else breakdown.other += s.amount ?? 0;
  });

  return [
    { name: 'Pro', value: breakdown.pro, color: 'var(--chart-purple)' },
    { name: 'Elite', value: breakdown.elite, color: 'var(--chart-lime)' },
    { name: 'Other', value: breakdown.other, color: 'var(--chart-blue)' },
  ];
}

export async function getMRRTrend(days = 30) {
  const supabase = createClient();
  const { data } = await supabase
    .from('subscriptions')
    .select('amount, created_at')
    .eq('status', 'active')
    .order('created_at');

  const points: { date: string; mrr: number }[] = [];
  for (let i = 0; i < days; i++) {
    const date = new Date(Date.now() - (days - 1 - i) * 86400000);
    const dateStr = date.toISOString().split('T')[0];
    const cutoff = date.toISOString();
    const mrr = (data ?? [])
      .filter(s => s.created_at <= cutoff)
      .reduce((sum, s) => sum + (s.amount ?? 0), 0);
    points.push({ date: dateStr, mrr });
  }
  return points;
}

export async function getEngagementMetrics(): Promise<EngagementMetrics> {
  const supabase = createClient();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
  const today = new Date().toISOString().split('T')[0];

  const [
    { count: dauCount },
    { count: mauCount },
    { data: sessions },
    { data: aiPosture },
    { data: aiNutrition },
    { data: workoutBrowser },
    { count: totalActive },
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .gte('last_active', today),
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .gte('last_active', thirtyDaysAgo),
    supabase.from('workout_sessions').select('user_id, started_at, ended_at')
      .gte('started_at', thirtyDaysAgo)
      .not('ended_at', 'is', null),
    supabase.from('ai_sessions').select('id')
      .eq('type', 'posture')
      .gte('created_at', thirtyDaysAgo),
    supabase.from('food_logs').select('id')
      .gte('consumed_at', thirtyDaysAgo),
    supabase.from('workout_sessions').select('id')
      .gte('started_at', thirtyDaysAgo),
    supabase.from('profiles').select('id', { count: 'exact', head: true })
      .gte('last_active', thirtyDaysAgo),
  ]);

  const sessionList = sessions ?? [];
  const uniqueUsers = new Set(sessionList.map(s => s.user_id));
  const sessionsPerUser = uniqueUsers.size > 0
    ? Math.round((sessionList.length / uniqueUsers.size) * 10) / 10
    : 0;

  const durations = sessionList
    .filter(s => s.ended_at && s.started_at)
    .map(s => (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60000);
  const avgSessionMinutes = durations.length > 0
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : 0;

  const dau = dauCount ?? 0;
  const mau = mauCount ?? 0;
  const dauMauRatio = mau > 0 ? Math.round((dau / mau) * 1000) / 10 : 0;

  const active = totalActive ?? 1;
  const featureAdoption = [
    { name: 'AI Posture Analysis', pct: Math.min(100, Math.round(((aiPosture ?? []).length / active) * 100)) },
    { name: 'Nutrition Tracking', pct: Math.min(100, Math.round(((aiNutrition ?? []).length / active) * 100)) },
    { name: 'Workout Browser', pct: Math.min(100, Math.round(((workoutBrowser ?? []).length / active) * 100)) },
  ];

  return { sessionsPerUser, avgSessionMinutes, dauMauRatio, featureAdoption };
}

export async function getRetentionCohorts(months = 4): Promise<RetentionCohort[]> {
  const supabase = createClient();
  const cohorts: RetentionCohort[] = [];

  for (let m = months - 1; m >= 0; m--) {
    const cohortStart = new Date();
    cohortStart.setMonth(cohortStart.getMonth() - m, 1);
    cohortStart.setHours(0, 0, 0, 0);

    const cohortEnd = new Date(cohortStart);
    cohortEnd.setMonth(cohortEnd.getMonth() + 1);

    const monthLabel = cohortStart.toLocaleString('en', { month: 'short', year: 'numeric' });

    const { data: cohortUsers } = await supabase
      .from('profiles')
      .select('id, last_active')
      .gte('created_at', cohortStart.toISOString())
      .lt('created_at', cohortEnd.toISOString());

    const users = cohortUsers ?? [];
    if (users.length === 0) {
      cohorts.push({ month: monthLabel, d1: 0, d7: 0, d30: 0 });
      continue;
    }

    const d1Cutoff = new Date(cohortStart.getTime() + 1 * 86400000).toISOString();
    const d7Cutoff = new Date(cohortStart.getTime() + 7 * 86400000).toISOString();
    const d30Cutoff = new Date(cohortStart.getTime() + 30 * 86400000).toISOString();

    const d1 = users.filter(u => u.last_active && u.last_active >= d1Cutoff).length;
    const d7 = users.filter(u => u.last_active && u.last_active >= d7Cutoff).length;
    const d30 = users.filter(u => u.last_active && u.last_active >= d30Cutoff).length;

    cohorts.push({
      month: monthLabel,
      d1: Math.round((d1 / users.length) * 100),
      d7: Math.round((d7 / users.length) * 100),
      d30: Math.round((d30 / users.length) * 100),
    });
  }

  return cohorts;
}
