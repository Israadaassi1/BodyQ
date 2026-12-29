import { unstable_noStore as noStore } from 'next/cache';
import { getAIAccuracyTrend, getAIErrorLog, getAIKPIs, getAISparkline } from '@/lib/supabase/queries/ai';
import KPICard from '@/components/dashboard/KPICard';
import AreaChartCard from '@/components/dashboard/AreaChartCard';
import DataTable, { Column } from '@/components/dashboard/DataTable';
import PageHeader from '@/components/dashboard/PageHeader';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const errorColumns: Column<any>[] = [
  {
    key: 'user_id',
    header: 'User',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render: (r: any) => (
      <span style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-text-1)' }}>
        {r.profiles?.full_name ?? `${String(r.user_id).slice(0, 8)}…`}
      </span>
    ),
  },
  {
    key: 'type',
    header: 'Type',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render: (r: any) => (
      <span style={{
        background: 'rgba(124,92,252,0.12)', color: 'var(--bq-purple)',
        borderRadius: 5, padding: '2px 8px', fontSize: 12,
        fontFamily: 'var(--font-inter)', fontWeight: 500,
      }}>{r.type}</span>
    ),
  },
  {
    key: 'error',
    header: 'Error',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render: (r: any) => (
      <span style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: '#ef4444' }}>{r.error}</span>
    ),
  },
  {
    key: 'created_at',
    header: 'Time',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    render: (r: any) => (
      <span style={{ fontFamily: 'var(--font-inter)', fontSize: 12, color: 'var(--bq-muted)' }}>
        {new Date(r.created_at).toLocaleString()}
      </span>
    ),
  },
];

export default async function AIPage() {
  noStore();

  const [rawTrend, errorLog, kpis, spark] = await Promise.all([
    getAIAccuracyTrend(30).catch(() => []),
    getAIErrorLog(50).catch(() => []),
    getAIKPIs().catch(() => ({
      accuracyToday: 0, accuracyDelta: 0, errorRate: 0,
      errorRateDelta: 0, sessionsToday: 0, sessionsDelta: 0,
    })),
    getAISparkline(7).catch(() => Array.from({ length: 7 }, (_, i) => ({ day: i, v: 0 }))),
  ]);

  const trend = rawTrend.length > 0
    ? rawTrend.map((d) => ({ ...d, target: 95 }))
    : [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const errors = (errorLog as any[]).filter((r: any) => r.error != null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <PageHeader title="AI Engine" description="Posture analysis, recommendations, and model health" />

      {/* KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        <KPICard label="Accuracy Today" value={kpis.accuracyToday} suffix="%" decimals={1} delta={kpis.accuracyDelta} deltaLabel="vs last period" sparkData={spark} />
        <KPICard label="Error Rate" value={kpis.errorRate} suffix="%" decimals={1} delta={kpis.errorRateDelta} deltaLabel="vs last period" sparkData={spark} />
        <KPICard label="Sessions Today" value={kpis.sessionsToday} delta={kpis.sessionsDelta} deltaLabel="vs yesterday" sparkData={spark} />
        <KPICard label="Errors Logged" value={errors.length} delta={0} deltaLabel="total" sparkData={spark} />
      </div>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
        {trend.length > 0 ? (
          <AreaChartCard
            title="Posture Accuracy Trend"
            data={trend}
            dataKeys={[
              { key: 'accuracy', color: 'var(--chart-lime)', label: 'Accuracy (%)' },
              { key: 'target', color: 'var(--chart-purple)', label: 'Target (95%)' },
            ]}
          />
        ) : (
          <div style={{
            background: 'var(--bq-surface-2)', border: '1px solid var(--bq-border)',
            borderRadius: 12, padding: 40, textAlign: 'center',
          }}>
            <p style={{ fontFamily: 'var(--font-inter)', fontSize: 14, color: 'var(--bq-muted)' }}>
              No AI accuracy trend data available yet. Data will appear as users complete posture analysis sessions.
            </p>
          </div>
        )}
      </div>

      {/* Error log */}
      <div style={{ background: 'var(--bq-surface-2)', border: '1px solid var(--bq-border)', borderRadius: 12, padding: 20 }}>
        <p style={{ fontFamily: 'var(--font-syne)', fontWeight: 700, fontSize: 15, color: 'var(--bq-white)', marginBottom: 16 }}>
          Error Log
        </p>
        {errors.length > 0 ? (
          <DataTable columns={errorColumns} data={errors} rowKey={(r) => r.id} />
        ) : (
          <p style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-muted)' }}>No errors logged.</p>
        )}
      </div>
    </div>
  );
}
