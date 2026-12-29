import { unstable_noStore as noStore } from 'next/cache';
import {
  getKPISummary,
  getUserGrowth,
  getRevenueBreakdown,
  getMRRTrend,
  getEngagementMetrics,
  getRetentionCohorts,
} from '@/lib/supabase/queries/analytics';
import { getAIAccuracyTrend } from '@/lib/supabase/queries/ai';
import PageHeader from '@/components/dashboard/PageHeader';
import AreaChartCard from '@/components/dashboard/AreaChartCard';
import BarChartCard from '@/components/dashboard/BarChartCard';
import PieChartCard from '@/components/dashboard/PieChartCard';
import AnalyticsTabs from './AnalyticsTabs';

export default async function AnalyticsPage() {
  noStore();

  const [kpi, growth, revenue, mrrTrend, aiTrend, engagement, cohorts] = await Promise.all([
    getKPISummary().catch(() => null),
    getUserGrowth(30).catch(() => []),
    getRevenueBreakdown().catch(() => []),
    getMRRTrend(30).catch(() => []),
    getAIAccuracyTrend(30).catch(() => []),
    getEngagementMetrics().catch(() => ({
      sessionsPerUser: 0, avgSessionMinutes: 0, dauMauRatio: 0, featureAdoption: [],
    })),
    getRetentionCohorts(4).catch(() => []),
  ]);

  const totalUsers = kpi?.totalUsers ?? 0;
  const activeToday = kpi?.activeToday ?? 0;
  const dauRatio = totalUsers > 0 ? Math.round((activeToday / totalUsers) * 1000) / 10 : 0;

  const thisMonthStart = new Date();
  thisMonthStart.setDate(1);
  thisMonthStart.setHours(0, 0, 0, 0);
  const newThisMonth = growth.filter(
    (g) => new Date(g.date) >= thisMonthStart
  ).reduce((sum, g) => sum + g.newUsers, 0);

  const lastMonthGrowth = growth.filter((g) => {
    const d = new Date(g.date);
    return d < thisMonthStart;
  });
  const lastMonthNew = lastMonthGrowth.reduce((sum, g) => sum + g.newUsers, 0);
  const newMonthDelta = lastMonthNew > 0
    ? Math.round(((newThisMonth - lastMonthNew) / lastMonthNew) * 100)
    : 0;

  const mrr = kpi?.mrr ?? 0;
  const mrrDisplay = mrr >= 100 ? `$${(mrr / 100).toLocaleString()}` : `$${mrr.toLocaleString()}`;
  const arr = mrr >= 100 ? (mrr / 100) * 12 : mrr * 12;
  const arrDisplay = `$${arr.toLocaleString()}`;
  const payingUsers = revenue.reduce((s, r) => s + (r.value > 0 ? 1 : 0), 0);
  const arpu = payingUsers > 0 ? `$${(mrr / payingUsers / 100).toFixed(2)}` : '$0';

  const aiTrendData = aiTrend.length > 0
    ? aiTrend.map((d) => ({ ...d, target: 95 }))
    : [];

  const avgAccuracy = aiTrendData.length > 0
    ? (aiTrendData.reduce((s, d) => s + (d.accuracy ?? 0), 0) / aiTrendData.length).toFixed(1)
    : '—';

  const sessionsToday = kpi?.aiSessionsToday ?? 0;

  const d1Avg = cohorts.length > 0 ? Math.round(cohorts.reduce((s, c) => s + c.d1, 0) / cohorts.length) : 0;
  const d7Avg = cohorts.length > 0 ? Math.round(cohorts.reduce((s, c) => s + c.d7, 0) / cohorts.length) : 0;
  const d30Avg = cohorts.length > 0 ? Math.round(cohorts.reduce((s, c) => s + c.d30, 0) / cohorts.length) : 0;

  const usersTab = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        <MetricCard label="Total Users" value={totalUsers.toLocaleString()} sub={`${kpi?.totalUsersDelta ?? 0 >= 0 ? '+' : ''}${kpi?.totalUsersDelta ?? 0}% this week`} />
        <MetricCard label="Active Today" value={activeToday.toLocaleString()} sub={`${dauRatio}% DAU ratio`} />
        <MetricCard label="New This Month" value={newThisMonth.toLocaleString()} sub={`${newMonthDelta >= 0 ? '+' : ''}${newMonthDelta}% vs last month`} />
      </div>
      <AreaChartCard
        title="User Growth (30 days)"
        data={growth as unknown as Record<string, unknown>[]}
        dataKeys={[
          { key: 'newUsers', color: 'var(--chart-purple)', label: 'New Users' },
          { key: 'churned', color: 'var(--chart-teal)', label: 'Churned' },
        ]}
      />
      <BarChartCard
        title="Daily New Signups"
        data={growth.slice(-14) as unknown as Record<string, unknown>[]}
        series={[{ key: 'newUsers', label: 'New Signups', color: 'var(--chart-purple)' }]}
      />
    </div>
  );

  const revenueTab = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        <MetricCard label="MRR" value={mrrDisplay} sub={`${(kpi?.mrrDelta ?? 0) >= 0 ? '+' : ''}${kpi?.mrrDelta ?? 0}% vs last month`} />
        <MetricCard label="ARR" value={arrDisplay} sub="Annualized" />
        <MetricCard label="ARPU" value={arpu} sub="Per paying user" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        <AreaChartCard
          title="MRR Trend (30 days)"
          data={mrrTrend as Record<string, unknown>[]}
          dataKeys={[{ key: 'mrr', color: 'var(--chart-lime)', label: 'MRR ($)' }]}
        />
        <PieChartCard title="Plan Distribution" data={revenue} />
      </div>
    </div>
  );

  const engagementTab = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        <MetricCard label="Sessions / User" value={engagement.sessionsPerUser.toString()} sub="Avg per active user" />
        <MetricCard label="Avg Session" value={`${engagement.avgSessionMinutes} min`} sub="Per workout session" />
        <MetricCard label="DAU / MAU" value={`${engagement.dauMauRatio}%`} sub="Stickiness ratio" />
      </div>
      <div style={{
        background: 'var(--bq-surface-1)', border: '1px solid var(--bq-border)',
        borderRadius: 12, padding: 24,
      }}>
        <p style={{ fontFamily: 'var(--font-inter)', fontWeight: 600, fontSize: 14, color: 'var(--bq-text-1)', marginBottom: 20 }}>Feature Adoption</p>
        {engagement.featureAdoption.map((f) => (
          <ProgressBar key={f.name} label={f.name} value={f.pct} color="var(--chart-purple)" />
        ))}
        {engagement.featureAdoption.length === 0 && (
          <p style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-muted)' }}>No adoption data available yet.</p>
        )}
      </div>
    </div>
  );

  const aiTab = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        <MetricCard label="Avg Accuracy" value={avgAccuracy !== '—' ? `${avgAccuracy}%` : '—'} sub="Posture analysis" />
        <MetricCard label="Sessions Today" value={sessionsToday.toLocaleString()} sub={`${(kpi?.aiSessionsDelta ?? 0) >= 0 ? '+' : ''}${kpi?.aiSessionsDelta ?? 0}% vs yesterday`} />
        <MetricCard label="AI Trend Points" value={aiTrendData.length.toString()} sub="Days of data" />
        <MetricCard label="Target" value="95%" sub="Accuracy goal" />
      </div>
      {aiTrendData.length > 0 ? (
        <AreaChartCard
          title="Posture Accuracy Trend"
          data={aiTrendData as Record<string, unknown>[]}
          dataKeys={[
            { key: 'accuracy', color: 'var(--chart-lime)', label: 'Accuracy (%)' },
            { key: 'target', color: 'var(--chart-purple)', label: 'Target (95%)' },
          ]}
        />
      ) : (
        <div style={{ background: 'var(--bq-surface-1)', border: '1px solid var(--bq-border)', borderRadius: 12, padding: 40, textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--font-inter)', fontSize: 14, color: 'var(--bq-muted)' }}>No AI accuracy data available yet.</p>
        </div>
      )}
    </div>
  );

  const retentionTab = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        <MetricCard label="D1 Retention" value={`${d1Avg}%`} sub="Users returning day 1" />
        <MetricCard label="D7 Retention" value={`${d7Avg}%`} sub="Users returning day 7" />
        <MetricCard label="D30 Retention" value={`${d30Avg}%`} sub="Users returning day 30" />
      </div>
      <div style={{
        background: 'var(--bq-surface-1)', border: '1px solid var(--bq-border)',
        borderRadius: 12, padding: 24,
      }}>
        <p style={{ fontFamily: 'var(--font-inter)', fontWeight: 600, fontSize: 14, color: 'var(--bq-text-1)', marginBottom: 4 }}>Cohort Retention</p>
        <p style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-muted)', marginBottom: 20 }}>Monthly cohort analysis — % of users still active</p>
        {cohorts.length === 0 ? (
          <p style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-muted)' }}>No cohort data available yet.</p>
        ) : (
          cohorts.map((row) => (
            <div key={row.month} style={{
              display: 'grid', gridTemplateColumns: '120px 1fr 1fr 1fr',
              gap: 16, alignItems: 'center', padding: '10px 0',
              borderBottom: '1px solid var(--bq-border)',
            }}>
              <span style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-text-2)' }}>{row.month}</span>
              {[row.d1, row.d7, row.d30].map((v, i) => (
                <div key={i}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 11, color: 'var(--bq-muted)', fontFamily: 'var(--font-inter)' }}>D{[1, 7, 30][i]}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--bq-text-1)', fontFamily: 'var(--font-inter)' }}>{v}%</span>
                  </div>
                  <div style={{ height: 4, background: 'var(--bq-surface-3)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${v}%`, background: 'var(--chart-purple)', borderRadius: 2 }} />
                  </div>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <PageHeader title="Analytics" description="Deep-dive platform metrics across all dimensions" />
      <AnalyticsTabs
        usersTab={usersTab}
        revenueTab={revenueTab}
        engagementTab={engagementTab}
        aiTab={aiTab}
        retentionTab={retentionTab}
      />
    </div>
  );
}

function MetricCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div style={{
      background: 'var(--bq-surface-1)', border: '1px solid var(--bq-border)',
      borderRadius: 12, padding: '20px 24px',
    }}>
      <p style={{ fontFamily: 'var(--font-inter)', fontSize: 12, color: 'var(--bq-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{label}</p>
      <p style={{ fontFamily: 'var(--font-inter)', fontSize: 28, fontWeight: 700, color: 'var(--bq-text-1)', marginBottom: 4 }}>{value}</p>
      {sub && <p style={{ fontFamily: 'var(--font-inter)', fontSize: 12, color: 'var(--bq-muted)' }}>{sub}</p>}
    </div>
  );
}

function ProgressBar({ label, value, color = 'var(--bq-purple)' }: { label: string; value: number; color?: string }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-text-2)' }}>{label}</span>
        <span style={{ fontFamily: 'var(--font-inter)', fontSize: 13, fontWeight: 600, color: 'var(--bq-text-1)' }}>{value}%</span>
      </div>
      <div style={{ height: 6, background: 'var(--bq-surface-3)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${value}%`, background: color, borderRadius: 3, transition: 'width 600ms ease' }} />
      </div>
    </div>
  );
}
