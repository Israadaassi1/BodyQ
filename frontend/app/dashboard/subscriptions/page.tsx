import { unstable_noStore as noStore } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getKPISummary, getRevenueBreakdown, getMRRTrend, getSparklineData } from '@/lib/supabase/queries/analytics';
import KPICard from '@/components/dashboard/KPICard';
import AreaChartCard from '@/components/dashboard/AreaChartCard';
import PieChartCard from '@/components/dashboard/PieChartCard';
import PageHeader from '@/components/dashboard/PageHeader';
import PlanBadge from '@/components/dashboard/PlanBadge';

async function getAtRiskUsers() {
  const supabase = createClient();
  const cutoff = new Date(Date.now() - 7 * 86400000).toISOString();
  const { data } = await supabase
    .from('profiles')
    .select('id, full_name, plan, last_active')
    .in('plan', ['pro', 'elite'])
    .lt('last_active', cutoff)
    .order('last_active', { ascending: true })
    .limit(20);

  return (data ?? []).map((u) => {
    const daysInactive = Math.floor((Date.now() - new Date(u.last_active).getTime()) / 86400000);
    return {
      id: u.id,
      name: u.full_name ?? 'Unknown',
      plan: u.plan ?? 'free',
      lastActive: `${daysInactive} days ago`,
      daysInactive,
    };
  });
}

export default async function SubscriptionsPage() {
  noStore();

  const [kpi, revenue, mrrTrend, spark, atRiskUsers] = await Promise.all([
    getKPISummary().catch(() => null),
    getRevenueBreakdown().catch(() => []),
    getMRRTrend(30).catch(() => []),
    getSparklineData('mrr', 7).catch(() => []),
    getAtRiskUsers().catch(() => []),
  ]);

  const mrr = kpi?.mrr ?? 0;
  const mrrDisplay = mrr >= 100 ? (mrr / 100) : mrr;
  const churnRate = kpi?.churnRate ?? 0;

  const supabase = createClient();
  const { count: activeSubscribers } = await supabase
    .from('subscriptions')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'active');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <PageHeader title="Subscriptions" description="MRR, churn, and plan distribution" />

      {/* KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        <KPICard label="MRR" value={mrrDisplay} prefix="$" delta={kpi?.mrrDelta ?? 0} deltaLabel="vs last month" sparkData={spark} highlight />
        <KPICard label="Active Subscribers" value={activeSubscribers ?? 0} delta={0} deltaLabel="vs last month" sparkData={spark} />
        <KPICard label="Churn Rate" value={churnRate} suffix="%" decimals={1} delta={kpi?.churnDelta ?? 0} deltaLabel="churn vs last month" sparkData={spark} />
      </div>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        <AreaChartCard
          title="MRR Trend (30 days)"
          data={mrrTrend}
          dataKeys={[{ key: 'mrr', color: 'var(--chart-lime)', label: 'MRR ($)' }]}
        />
        <PieChartCard title="Revenue by Plan" data={revenue} />
      </div>

      {/* At-risk users */}
      <div style={{
        background: 'var(--bq-surface-2)', border: '1px solid var(--bq-border)',
        borderRadius: 12, padding: 24,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <p style={{ fontFamily: 'var(--font-inter)', fontWeight: 600, fontSize: 15, color: 'var(--bq-text-1)', marginBottom: 4 }}>
              At-Risk Users
            </p>
            <p style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-muted)' }}>
              Paid subscribers inactive for 7+ days
            </p>
          </div>
          <button style={{
            background: 'none', border: '1px solid var(--bq-border)', borderRadius: 8,
            padding: '7px 14px', fontFamily: 'var(--font-inter)', fontSize: 12,
            color: 'var(--bq-text-2)', cursor: 'pointer',
          }}>
            Export
          </button>
        </div>

        {/* Table header */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 100px 120px 120px 120px',
          gap: 12, padding: '8px 12px',
          borderBottom: '1px solid var(--bq-border)',
        }}>
          {['User', 'Plan', 'Last Active', 'Days Inactive', 'Action'].map((h) => (
            <span key={h} style={{ fontFamily: 'var(--font-inter)', fontSize: 11, fontWeight: 600, color: 'var(--bq-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</span>
          ))}
        </div>

        {atRiskUsers.length === 0 && (
          <p style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-muted)', textAlign: 'center', padding: 20 }}>
            No at-risk users found.
          </p>
        )}
        {atRiskUsers.map((u) => (
          <div key={u.id} style={{
            display: 'grid', gridTemplateColumns: '1fr 100px 120px 120px 120px',
            gap: 12, padding: '12px',
            borderBottom: '1px solid var(--bq-border)',
            alignItems: 'center',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 30, height: 30, borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--bq-purple), #4A28D4)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: 'var(--font-inter)', fontWeight: 700, fontSize: 12, color: '#fff', flexShrink: 0,
              }}>
                {u.name.charAt(0)}
              </div>
              <span style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-text-1)', fontWeight: 500 }}>{u.name}</span>
            </div>
            <PlanBadge plan={u.plan} />
            <span style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-muted)' }}>{u.lastActive}</span>
            <span style={{
              fontFamily: 'var(--font-inter)', fontSize: 13, fontWeight: 600,
              color: u.daysInactive >= 14 ? '#ef4444' : '#eab308',
            }}>{u.daysInactive}d</span>
            <button style={{
              background: 'none', border: '1px solid var(--bq-border)', borderRadius: 6,
              padding: '5px 12px', fontFamily: 'var(--font-inter)', fontSize: 12,
              color: 'var(--bq-purple)', cursor: 'pointer',
            }}>
              Send Nudge
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
