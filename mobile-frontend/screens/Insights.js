/**
 * mobile-frontend/screens/Insights.js
 *
 * Analytics screen — fully connected to Home + Training data.
 *
 * DATA FLOW
 *   useInsights(period) fetches:
 *     • get_insights_data RPC       → chart, heatmap, streak, avg stats
 *     • food_logs direct query      → nutritionSummary (avg cal/protein/carbs/fat)
 *     • workout_sessions direct     → workoutSummary (count, duration, calories)
 *     • getMuscleFatigue()          → muscleFatigue (from Training screen source)
 *     • get_user_ai_history RPC     → aiHistory coaching log
 *   generateAndCacheInsights()      → AI discovery cards via Groq Edge Function
 *                                     (now receives muscle fatigue in rawStats)
 *
 *   useFocusEffect → refresh() on every screen focus so data is always current
 *   after logging food/sleep/water on Home or finishing a workout on Training.
 */
import { useCallback, useEffect, useState } from 'react';
import { FS } from '../constants/typography';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { useInsights } from '../hooks/useInsights';
import { useMilestones } from '../context/MilestoneContext';
import { generateAndCacheInsights } from '../services/yaraInsightsService';
import { buildReportHtmlForViewing } from '../services/reportService';
import { AppEvents, on } from '../lib/eventBus';
import { error as logError } from '../lib/logger';
import ReportCard from '../components/reports/ReportCard';
import ReportViewer from '../components/reports/ReportViewer';
import MilestonePath from '../components/reports/MilestonePath';

const PERIODS = ['Week', 'Month', '3 Months'];

function Skeleton({ width, height, style, color }) {
  return (
    <View style={[{ width, height, backgroundColor: color || '#2D2252', borderRadius: 8, opacity: 0.6 }, style]} />
  );
}

// ─── Macro bar ────────────────────────────────────────────────────────────────
function MacroBar({ label, grams, color, total, TC }) {
  const pct = total > 0 ? Math.min((grams / total) * 100, 100) : 0;
  return (
    <View style={st.macroRow}>
      <Text style={[st.macroLabel, { color: TC.sub }]}>{label}</Text>
      <View style={[st.macroBarBg, { backgroundColor: TC.barBg }]}>
        <View style={[st.macroBarFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={[st.macroVal, { color }]}>{grams}g</Text>
    </View>
  );
}

// ─── Muscle fatigue row ───────────────────────────────────────────────────────
function FatigueRow({ muscle, TC }) {
  const color = muscle.fatigue_pct >= 70 ? TC.accent
    : muscle.fatigue_pct >= 40            ? TC.orange
    : TC.lime;
  return (
    <View style={st.fatigueRow}>
      <View style={[st.fatigueDot, { backgroundColor: color }]} />
      <Text style={[st.fatigueName, { color: TC.textSecondary }]}>{muscle.muscle_name}</Text>
      <View style={[st.fatigueBarBg, { backgroundColor: TC.barBg }]}>
        <View style={[st.fatigueBarFill, { width: `${muscle.fatigue_pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={[st.fatiguePct, { color }]}>{muscle.fatigue_pct}%</Text>
    </View>
  );
}


// ─── Main screen ──────────────────────────────────────────────────────────────
export default function Insights() {
  const { isDark, colors: TC } = useTheme();
  const [period, setPeriod] = useState('Week');

  const {
    metrics, trendData, heatmapData,
    rawStats, userId, isLoading, error,
    nutritionSummary, workoutSummary, muscleFatigue,
    aiHistory, refresh,
  } = useInsights(period);

  const { currentStreak, getProgress, isUnlocked, fetchUnlocks, checkMilestones } = useMilestones();
  const milestoneProgress = getProgress();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  function reportPeriodLabel(type) {
    const now = new Date();
    const fmt = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (type === 'weekly') {
      const dow = now.getDay();
      const daysToLastMon = dow === 0 ? 6 : dow - 1;
      const lastSun = new Date(now); lastSun.setDate(now.getDate() - daysToLastMon - 1);
      const lastMon = new Date(lastSun); lastMon.setDate(lastSun.getDate() - 6);
      return `${fmt(lastMon)} – ${fmt(lastSun)}`;
    }
    if (type === 'monthly') {
      const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return prev.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    if (type === 'quarterly') {
      const end = new Date(now); end.setDate(now.getDate() - 1);
      const start = new Date(end); start.setDate(end.getDate() - 89);
      return `${fmt(start)} – ${fmt(end)}`;
    }
    if (type === 'biannual') {
      const end = new Date(now); end.setDate(now.getDate() - 1);
      const start = new Date(end); start.setDate(end.getDate() - 179);
      return `${fmt(start)} – ${fmt(end)}`;
    }
    const end = new Date(now); end.setDate(now.getDate() - 1);
    const start = new Date(end); start.setDate(end.getDate() - 364);
    return `${fmt(start)} – ${fmt(end)}`;
  }

  const [reportHtml, setReportHtml] = useState(null);
  const [reportVisible, setReportVisible] = useState(false);

  async function handleDownload(reportType) {
    if (!userId) return;
    try {
      setReportVisible(true);
      setReportHtml(null);
      const html = await buildReportHtmlForViewing(userId, reportType);
      setReportHtml(html);
    } catch (err) {
      logError('[Insights] Report generation error:', err);
      setReportVisible(false);
      Alert.alert('Report Error', 'Failed to generate the report. Please try again.');
    }
  }

  useFocusEffect(useCallback(() => {
    refresh();
    fetchUnlocks();
    checkMilestones();
  }, [refresh, fetchUnlocks, checkMilestones]));

  // Auto-refresh when user logs activity elsewhere in the app
  useEffect(() => {
    const unsubs = [
      on(AppEvents.WORKOUT_COMPLETED, refresh),
      on(AppEvents.MEAL_LOGGED,       refresh),
      on(AppEvents.WATER_LOGGED,      refresh),
      on(AppEvents.SLEEP_LOGGED,      refresh),
    ];
    return () => unsubs.forEach(fn => fn());
  }, [refresh]);

  const [aiInsights,      setAiInsights]      = useState([]);
  const [insightsLoading, setInsightsLoading] = useState(false);

  const data = trendData?.[period]?.length > 0 ? trendData[period] : [0];
  const max  = Math.max(...data, 1);

  useEffect(() => { setAiInsights([]); }, [period]);

  useEffect(() => {
    if (isLoading || !rawStats || !userId) return;
    setInsightsLoading(true);
    generateAndCacheInsights(userId, rawStats, period)
      .then(cards => setAiInsights(cards ?? []))
      .catch(err  => logError('[Insights] AI cards error:', err))
      .finally(() => setInsightsLoading(false));
  }, [isLoading, period, userId, rawStats]);

  // Heatmap date math
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dow        = today.getDay();
  const daysToMon  = dow === 0 ? 6 : dow - 1;
  const thisMonday = new Date(today);
  thisMonday.setDate(today.getDate() - daysToMon);

  function heatColor(intensity) {
    if (intensity >= 4) return TC.accent;
    if (intensity === 3) return TC.highlight;
    if (intensity === 2) return isDark ? '#4A2F8A' : '#C4B5F0';
    if (intensity === 1) return isDark ? '#2D1F5E' : '#DDD5F2';
    return isDark ? '#1A1432' : '#EDE8FA';
  }

  if (error) {
    return (
      <LinearGradient colors={TC.gradient} style={[st.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: TC.errorLight, fontSize: 14, textAlign: 'center', padding: 20 }}>
          Failed to load insights.{'\n'}Check your connection and try again.
        </Text>
      </LinearGradient>
    );
  }

  if (isLoading) {
    return (
      <LinearGradient colors={TC.gradient} style={[st.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: TC.sub, fontSize: 14 }}>Loading your insights...</Text>
      </LinearGradient>
    );
  }

  const macroTotal = (nutritionSummary?.avgProtein ?? 0) +
                     (nutritionSummary?.avgCarbs   ?? 0) +
                     (nutritionSummary?.avgFat     ?? 0);

  const cardStyle = [st.card, { backgroundColor: TC.card, borderColor: TC.border, shadowColor: TC.shadowCard, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 1, shadowRadius: 20, elevation: 6 }];
  const legendColors = [
    { c: TC.lime, l: 'Fresh' },
    { c: TC.orange, l: 'Sore' },
    { c: TC.accent, l: 'Fatigued' },
  ];
  const heatLegendColors = [
    isDark ? '#1A1432' : '#EDE8FA',
    isDark ? '#2D1F5E' : '#DDD5F2',
    isDark ? '#4A2F8A' : '#C4B5F0',
    TC.highlight,
  ];

  return (
    <LinearGradient colors={TC.gradient} style={st.root}>
      <ScrollView
        contentContainerStyle={st.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={TC.lime} colors={[TC.lime]} />
        }
      >

        {/* ── Header ── */}
        <View style={st.header}>
          <Text style={[st.title, { color: TC.text }]}>Insights</Text>
        </View>

        {/* ── Period selector ── */}
        <View style={[st.periodRow, { backgroundColor: TC.cardAlt, borderColor: TC.borderHard }]}>
          {PERIODS.map(p => (
            <TouchableOpacity
              key={p}
              style={[st.periodBtn, period === p && [st.periodBtnActive, { backgroundColor: TC.highlight }]]}
              onPress={() => setPeriod(p)}
            >
              <Text style={[st.periodLabel, { color: TC.sub }, period === p && { color: TC.text }]}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Health Score Trend ── */}
        <View style={cardStyle}>
          <Text style={[st.cardTitle, { color: TC.text }]}>Health Score Trend</Text>
          <Text style={[st.cardSub, { color: TC.sub }]}>Workout · Steps · Food · Sleep · Water</Text>
          <View style={st.lineChart}>
            {data.map((val, i) => {
              const barH   = max > 0 ? (val / max) * 100 : 0;
              const isLast = i === data.length - 1;
              return (
                <View key={i} style={st.lineBarCol}>
                  {isLast && <Text style={[st.lineBarTip, { color: TC.lime }]}>{val}</Text>}
                  <View style={[st.lineBar, { height: barH, backgroundColor: TC.borderHard }, isLast && { backgroundColor: TC.highlight }]} />
                </View>
              );
            })}
          </View>
          <View style={st.chartFooter}>
            <Text style={[st.chartFooterLabel, { color: TC.sub }]}>Low: {Math.min(...data)}</Text>
            <Text style={[st.chartFooterLabel, { color: TC.sub }]}>Avg: {Math.round(data.reduce((a, b) => a + b, 0) / data.length)}</Text>
            <Text style={[st.chartFooterLabel, { color: TC.sub }]}>Peak: {max}</Text>
          </View>
        </View>

        {/* ── Summary Metrics Grid ── */}
        <View style={st.metricsGrid}>
          {(metrics ?? []).map(m => (
            <View key={m.label} style={[st.metricCard, { backgroundColor: TC.card, borderColor: TC.border, shadowColor: TC.shadowCard, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 12, elevation: 3 }]}>
              <Text style={[st.metricValue, { color: TC.text }]}>{m.value}</Text>
              <Text style={[st.metricLabel, { color: TC.sub }]}>{m.label}</Text>
              <View style={[st.deltaBadge, m.up ? st.deltaUp : st.deltaDown]}>
                <Text style={[st.deltaText, m.up ? st.deltaTextUp : st.deltaTextDown]}>
                  {m.up ? '↑' : '↓'} {m.delta}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* ── Nutrition Overview ── */}
        <Text style={[st.sectionTitle, { color: TC.text }]}>Nutrition Overview</Text>
        <View style={cardStyle}>
          {nutritionSummary ? (
            <>
              <View style={st.nutritionHeader}>
                <View>
                  <Text style={[st.nutritionCal, { color: TC.text }]}>{nutritionSummary.avgCal}</Text>
                  <Text style={[st.nutritionCalLabel, { color: TC.sub }]}>avg kcal / day</Text>
                </View>
                <View style={[st.nutritionBadge, { backgroundColor: TC.highlight + '20', borderColor: TC.borderHard }]}>
                  <Text style={[st.nutritionBadgeTxt, { color: TC.accent }]}>
                    {nutritionSummary.loggedDays} day{nutritionSummary.loggedDays !== 1 ? 's' : ''} logged
                  </Text>
                </View>
              </View>
              <MacroBar label="Protein" grams={nutritionSummary.avgProtein} color={TC.accent} total={macroTotal} TC={TC} />
              <MacroBar label="Carbs"   grams={nutritionSummary.avgCarbs}   color={TC.lime} total={macroTotal} TC={TC} />
              <MacroBar label="Fat"     grams={nutritionSummary.avgFat}     color={TC.orange} total={macroTotal} TC={TC} />
            </>
          ) : (
            <Text style={[st.emptyTxt, { color: TC.sub }]}>No food logged yet this {period.toLowerCase()}.</Text>
          )}
        </View>

        {/* ── Workout Breakdown ── */}
        <Text style={[st.sectionTitle, { color: TC.text }]}>Workout Breakdown</Text>
        <View style={[cardStyle, st.workoutRow]}>
          <View style={st.workoutStat}>
            <Text style={[st.workoutStatVal, { color: TC.text }]}>{workoutSummary?.count ?? 0}</Text>
            <Text style={[st.workoutStatLabel, { color: TC.sub }]}>Sessions</Text>
          </View>
          <View style={[st.workoutDivider, { backgroundColor: TC.borderHard }]} />
          <View style={st.workoutStat}>
            <Text style={[st.workoutStatVal, { color: TC.text }]}>{workoutSummary?.avgDurationMin ?? 0}</Text>
            <Text style={[st.workoutStatLabel, { color: TC.sub }]}>Avg min</Text>
          </View>
          <View style={[st.workoutDivider, { backgroundColor: TC.borderHard }]} />
          <View style={st.workoutStat}>
            <Text style={[st.workoutStatVal, { color: TC.text }]}>{workoutSummary?.totalCal ?? 0}</Text>
            <Text style={[st.workoutStatLabel, { color: TC.sub }]}>kcal burned</Text>
          </View>
        </View>

        {/* ── Recovery Status ── */}
        {muscleFatigue?.length > 0 && (
          <>
            <Text style={[st.sectionTitle, { color: TC.text }]}>Recovery Status</Text>
            <View style={cardStyle}>
              <Text style={[st.cardSub, { color: TC.sub }]}>From your last training sessions</Text>
              {muscleFatigue.slice(0, 5).map(m => (
                <FatigueRow key={m.muscle_name} muscle={m} TC={TC} />
              ))}
              <View style={st.fatigueLegend}>
                {legendColors.map(({ c, l }) => (
                  <View key={l} style={st.fatigueLegendItem}>
                    <View style={[st.fatigueDot, { backgroundColor: c }]} />
                    <Text style={[st.fatigueLegendTxt, { color: TC.sub }]}>{l}</Text>
                  </View>
                ))}
              </View>
            </View>
          </>
        )}

        {/* ── AI Discoveries ── */}
        <Text style={[st.sectionTitle, { color: TC.text }]}>AI Discoveries</Text>
        {insightsLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <View key={i} style={[st.insightCard, { backgroundColor: TC.cardAlt, borderColor: TC.borderHard, borderLeftColor: TC.borderHard }]}>
                <View style={st.insightHeader}>
                  <Skeleton width={32} height={32} style={{ borderRadius: 6 }} color={TC.barBg} />
                  <View style={st.insightMeta}>
                    <Skeleton width={70}  height={11} style={{ marginBottom: 6 }} color={TC.barBg} />
                    <Skeleton width={140} height={14} color={TC.barBg} />
                  </View>
                </View>
                <Skeleton width="100%" height={38} style={{ marginTop: 4 }} color={TC.barBg} />
              </View>
            ))
          : aiInsights.length > 0
            ? aiInsights.map((ins, i) => (
                <View key={i} style={[st.insightCard, { backgroundColor: TC.cardAlt, borderColor: TC.borderHard, borderLeftColor: ins.color }]}>
                  <View style={st.insightHeader}>
                    <Text style={st.insightIcon}>{ins.icon}</Text>
                    <View style={st.insightMeta}>
                      <Text style={[st.insightTag, { color: ins.color }]}>{ins.tag}</Text>
                      <Text style={[st.insightTitle, { color: TC.text }]}>{ins.title}</Text>
                    </View>
                  </View>
                  <Text style={[st.insightText, { color: TC.textSecondary }]}>{ins.text}</Text>
                </View>
              ))
            : (
                <View style={[cardStyle, { alignItems: 'center', paddingVertical: 24 }]}>
                  <Text style={{ fontSize: 32, marginBottom: 8 }}>🤖</Text>
                  <Text style={[st.emptyTxt, { color: TC.sub }]}>Not enough data yet.{'\n'}Keep logging to unlock AI insights!</Text>
                </View>
              )
        }

        {/* ── Activity Heatmap ── */}
        <Text style={[st.sectionTitle, { color: TC.text }]}>Activity Heatmap</Text>
        <View style={cardStyle}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, di) => (
            <View key={day} style={st.heatRow}>
              <Text style={[st.heatDay, { color: TC.sub }]}>{day}</Text>
              {Array.from({ length: 6 }).map((_, hi) => {
                const cellDate = new Date(thisMonday);
                cellDate.setDate(thisMonday.getDate() - (5 - hi) * 7 + di);
                const dateStr   = cellDate.toISOString().split('T')[0];
                const intensity = heatmapData?.[dateStr] ?? 0;
                return <View key={hi} style={[st.heatCell, { backgroundColor: heatColor(intensity) }]} />;
              })}
            </View>
          ))}
          <View style={st.heatLegend}>
            <Text style={[st.heatLegendLabel, { color: TC.sub }]}>Less</Text>
            {heatLegendColors.map((c, i) => (
              <View key={i} style={[st.heatCell, { backgroundColor: c }]} />
            ))}
            <Text style={[st.heatLegendLabel, { color: TC.sub }]}>More</Text>
          </View>
        </View>

        {/* ── Performance Reports ── */}
        <Text style={[st.sectionTitle, { color: TC.text }]}>Performance Reports</Text>
        <MilestonePath progress={milestoneProgress} currentStreak={currentStreak} />
        <View style={cardStyle}>
          <Text style={[st.cardSub, { color: TC.sub }]}>Unlock reports by maintaining your daily streak</Text>
          {['weekly', 'monthly', 'quarterly', 'biannual', 'yearly'].map(type => {
            const unlocked = isUnlocked(type);
            const state = unlocked ? 'available' : 'not_available';
            return (
              <ReportCard
                key={type}
                reportType={type}
                state={state}
                periodLabel={unlocked ? reportPeriodLabel(type) : 'Locked'}
                onDownload={() => unlocked && handleDownload(type)}
              />
            );
          })}
        </View>

        {/* ── Recent AI Coaching ── */}
        {aiHistory?.length > 0 && (
          <>
            <Text style={[st.sectionTitle, { color: TC.text }]}>Recent AI Coaching</Text>
            {aiHistory.slice(0, 5).map((item, i) => (
              <View key={i} style={[st.coachCard, { backgroundColor: TC.cardAlt, borderColor: TC.borderHard, borderLeftColor: TC.highlight }]}>
                <View style={st.coachHeader}>
                  <Text style={[st.coachType, { color: TC.highlight }]}>{item.insight_type?.toUpperCase()}</Text>
                  <Text style={[st.coachDate, { color: TC.sub }]}>
                    {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                </View>
                <Text style={[st.coachText, { color: TC.textSecondary }]}>{item.message}</Text>
              </View>
            ))}
          </>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>

      <ReportViewer
        visible={reportVisible}
        html={reportHtml}
        onClose={() => { setReportVisible(false); setReportHtml(null); }}
      />
    </LinearGradient>
  );
}


const st = StyleSheet.create({
  root:   { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 20 },

  header:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title:       { fontSize: FS.screenTitle, fontWeight: '800' },

  periodRow:         { flexDirection: 'row', borderRadius: 12, padding: 4, marginBottom: 20, borderWidth: 1 },
  periodBtn:         { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  periodBtnActive:   {},
  periodLabel:       { fontSize: FS.body, fontWeight: '600' },

  card:             { borderRadius: 20, padding: 18, marginBottom: 20, borderWidth: 1 },
  cardTitle:        { fontSize: FS.btnPrimary, fontWeight: '700', marginBottom: 4 },
  cardSub:          { fontSize: FS.sub, marginBottom: 14 },

  lineChart:        { flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 4, marginBottom: 12 },
  lineBarCol:       { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  lineBarTip:       { fontSize: FS.label, fontWeight: '700', marginBottom: 3 },
  lineBar:          { width: '80%', borderRadius: 4 },
  lineBarActive:    {},
  chartFooter:      { flexDirection: 'row', justifyContent: 'space-between' },
  chartFooterLabel: { fontSize: FS.sub },

  metricsGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  metricCard:    { borderRadius: 16, padding: 16, width: '47%', borderWidth: 1, alignItems: 'flex-start' },
  metricValue:   { fontSize: FS.screenTitle, fontWeight: '800' },
  metricLabel:   { fontSize: FS.btnSecondary, marginTop: 2, marginBottom: 8 },
  deltaBadge:    { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  deltaUp:       { backgroundColor: 'rgba(205,242,126,0.15)' },
  deltaDown:     { backgroundColor: 'rgba(255,100,100,0.15)' },
  deltaText:     { fontSize: FS.sub, fontWeight: '700' },
  deltaTextUp:   { color: '#CDF27E' },
  deltaTextDown: { color: '#FF6464' },

  sectionTitle: { fontSize: FS.sectionTitle, fontWeight: '700', marginBottom: 12 },
  emptyTxt:     { fontSize: FS.body, textAlign: 'center', lineHeight: 20 },

  // Nutrition
  nutritionHeader:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  nutritionCal:       { fontSize: FS.hero, fontWeight: '800', letterSpacing: -1 },
  nutritionCalLabel:  { fontSize: FS.sub, marginTop: 2 },
  nutritionBadge:     { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1 },
  nutritionBadgeTxt:  { fontSize: FS.sub, fontWeight: '700' },
  macroRow:           { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  macroLabel:         { fontSize: FS.btnSecondary, width: 48 },
  macroBarBg:         { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  macroBarFill:       { height: 6, borderRadius: 3 },
  macroVal:           { fontSize: FS.btnSecondary, fontWeight: '700', width: 36, textAlign: 'right' },

  // Workout breakdown
  workoutRow:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  workoutStat:     { alignItems: 'center', flex: 1 },
  workoutStatVal:  { fontSize: FS.screenTitle, fontWeight: '800' },
  workoutStatLabel:{ fontSize: FS.sub, marginTop: 4 },
  workoutDivider:  { width: 1, height: 40 },

  // Recovery / muscle fatigue
  fatigueRow:        { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  fatigueDot:        { width: 8, height: 8, borderRadius: 4 },
  fatigueName:       { fontSize: FS.btnSecondary, fontWeight: '600', width: 80 },
  fatigueBarBg:      { flex: 1, height: 5, borderRadius: 3, overflow: 'hidden' },
  fatigueBarFill:    { height: 5, borderRadius: 3 },
  fatiguePct:        { fontSize: FS.sub, fontWeight: '800', width: 34, textAlign: 'right' },
  fatigueLegend:     { flexDirection: 'row', gap: 12, marginTop: 8, justifyContent: 'flex-end' },
  fatigueLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  fatigueLegendTxt:  { fontSize: FS.label },

  // AI cards
  insightCard:   { borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderLeftWidth: 4 },
  insightHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  insightIcon:   { fontSize: 28 },
  insightMeta:   { flex: 1 },
  insightTag:    { fontSize: FS.label, fontWeight: '700', letterSpacing: 1, marginBottom: 2 },
  insightTitle:  { fontSize: FS.btnPrimary, fontWeight: '700' },
  insightText:   { fontSize: FS.body, lineHeight: 19 },

  // Heatmap
  heatRow:          { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  heatDay:          { fontSize: FS.label, width: 28 },
  heatCell:         { width: 28, height: 28, borderRadius: 6 },
  heatLegend:       { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, justifyContent: 'flex-end' },
  heatLegendLabel:  { fontSize: FS.label },

  // AI coaching history
  coachCard:   { borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderLeftWidth: 4 },
  coachHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  coachType:   { fontSize: FS.label, fontWeight: '800', letterSpacing: 1 },
  coachDate:   { fontSize: FS.label },
  coachText:   { fontSize: FS.body, lineHeight: 19 },
});
