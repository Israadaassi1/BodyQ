'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import PageHeader from '@/components/dashboard/PageHeader';

interface LiveEvent {
  id: string;
  type: 'workout_start' | 'session_end' | 'ai_request' | 'signup' | 'subscription';
  user: string;
  detail: string;
  ts: Date;
}

const EVENT_COLORS: Record<LiveEvent['type'], string> = {
  workout_start: '#22c55e',
  session_end: 'var(--bq-muted)',
  ai_request: 'var(--bq-purple)',
  signup: 'var(--bq-lime)',
  subscription: 'var(--chart-blue)',
};

const EVENT_LABELS: Record<LiveEvent['type'], string> = {
  workout_start: 'Workout Start',
  session_end: 'Session End',
  ai_request: 'AI Request',
  signup: 'New Signup',
  subscription: 'Subscription',
};

const card: React.CSSProperties = {
  background: 'var(--bq-surface-1)',
  border: '1px solid var(--bq-border)',
  borderRadius: 12, padding: 20,
};

export default function RealtimePage() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [paused, setPaused] = useState(false);
  const [activeUsers, setActiveUsers] = useState(0);
  const [signupsToday, setSignupsToday] = useState(0);
  const [sessionsToday, setSessionsToday] = useState(0);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const addEvent = useCallback((event: LiveEvent) => {
    if (pausedRef.current) return;
    setEvents((prev) => [event, ...prev].slice(0, 50));
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const today = new Date().toISOString().split('T')[0];

    async function loadInitialCounts() {
      const [
        { count: active },
        { count: signups },
        { count: sessions },
      ] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true })
          .gte('last_active', today),
        supabase.from('profiles').select('*', { count: 'exact', head: true })
          .gte('created_at', today),
        supabase.from('ai_sessions').select('*', { count: 'exact', head: true })
          .gte('created_at', today),
      ]);
      setActiveUsers(active ?? 0);
      setSignupsToday(signups ?? 0);
      setSessionsToday(sessions ?? 0);
    }

    async function loadRecentEvents() {
      const [{ data: recentWorkouts }, { data: recentAI }, { data: recentProfiles }] = await Promise.all([
        supabase.from('workout_sessions')
          .select('id, user_id, started_at, ended_at, notes, profiles(full_name)')
          .order('started_at', { ascending: false })
          .limit(10),
        supabase.from('ai_sessions')
          .select('id, user_id, type, created_at, profiles(full_name)')
          .order('created_at', { ascending: false })
          .limit(10),
        supabase.from('profiles')
          .select('id, full_name, email, created_at')
          .order('created_at', { ascending: false })
          .limit(5),
      ]);

      const initial: LiveEvent[] = [];

      (recentWorkouts ?? []).forEach((w) => {
        const name = (w.profiles as unknown as { full_name: string } | null)?.full_name ?? 'Unknown';
        initial.push({
          id: `ws-${w.id}`,
          type: w.ended_at ? 'session_end' : 'workout_start',
          user: name,
          detail: w.notes ?? (w.ended_at ? 'Session completed' : 'Started workout'),
          ts: new Date(w.ended_at ?? w.started_at),
        });
      });

      (recentAI ?? []).forEach((s) => {
        const name = (s.profiles as unknown as { full_name: string } | null)?.full_name ?? 'Unknown';
        initial.push({
          id: `ai-${s.id}`,
          type: 'ai_request',
          user: name,
          detail: s.type ?? 'AI session',
          ts: new Date(s.created_at),
        });
      });

      (recentProfiles ?? []).forEach((p) => {
        const isToday = p.created_at?.startsWith(today);
        if (isToday) {
          initial.push({
            id: `signup-${p.id}`,
            type: 'signup',
            user: p.full_name ?? p.email ?? 'New user',
            detail: 'Joined BodyQ',
            ts: new Date(p.created_at),
          });
        }
      });

      initial.sort((a, b) => b.ts.getTime() - a.ts.getTime());
      setEvents(initial.slice(0, 50));
    }

    loadInitialCounts();
    loadRecentEvents();

    const workoutChannel = supabase
      .channel('realtime-workouts')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'workout_sessions',
      }, async (payload) => {
        const row = payload.new as { id: string; user_id: string; started_at: string; notes?: string };
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', row.user_id)
          .single();
        addEvent({
          id: `ws-${row.id}-${Date.now()}`,
          type: 'workout_start',
          user: profile?.full_name ?? 'Unknown',
          detail: row.notes ?? 'Started workout',
          ts: new Date(row.started_at),
        });
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'workout_sessions',
      }, async (payload) => {
        const row = payload.new as { id: string; user_id: string; ended_at?: string; notes?: string };
        if (row.ended_at) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('id', row.user_id)
            .single();
          addEvent({
            id: `ws-end-${row.id}-${Date.now()}`,
            type: 'session_end',
            user: profile?.full_name ?? 'Unknown',
            detail: row.notes ?? 'Session completed',
            ts: new Date(row.ended_at),
          });
        }
      })
      .subscribe();

    const aiChannel = supabase
      .channel('realtime-ai')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'ai_sessions',
      }, async (payload) => {
        const row = payload.new as { id: string; user_id: string; type: string; created_at: string };
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', row.user_id)
          .single();
        addEvent({
          id: `ai-${row.id}-${Date.now()}`,
          type: 'ai_request',
          user: profile?.full_name ?? 'Unknown',
          detail: row.type ?? 'AI session',
          ts: new Date(row.created_at),
        });
        setSessionsToday(prev => prev + 1);
      })
      .subscribe();

    const signupChannel = supabase
      .channel('realtime-signups')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'profiles',
      }, (payload) => {
        const row = payload.new as { id: string; full_name?: string; email?: string; created_at: string };
        addEvent({
          id: `signup-${row.id}-${Date.now()}`,
          type: 'signup',
          user: row.full_name ?? row.email ?? 'New user',
          detail: 'Joined BodyQ',
          ts: new Date(row.created_at),
        });
        setSignupsToday(prev => prev + 1);
        setActiveUsers(prev => prev + 1);
      })
      .subscribe();

    const subsChannel = supabase
      .channel('realtime-subs')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'subscriptions',
      }, async (payload) => {
        const row = payload.new as { id: string; user_id: string; plan?: string; status?: string; created_at: string };
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', row.user_id)
          .single();
        const planLabel = row.plan ? `${row.plan.charAt(0).toUpperCase()}${row.plan.slice(1)}` : 'plan';
        addEvent({
          id: `sub-${row.id}-${Date.now()}`,
          type: 'subscription',
          user: profile?.full_name ?? 'Unknown',
          detail: `${row.status === 'active' ? 'Subscribed to' : 'Updated'} ${planLabel}`,
          ts: new Date(row.created_at),
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(workoutChannel);
      supabase.removeChannel(aiChannel);
      supabase.removeChannel(signupChannel);
      supabase.removeChannel(subsChannel);
    };
  }, [addEvent]);

  const typeCounts = events.reduce<Record<string, number>>((acc, e) => {
    acc[e.type] = (acc[e.type] ?? 0) + 1;
    return acc;
  }, {});

  const EVENT_TYPES: LiveEvent['type'][] = ['workout_start', 'session_end', 'ai_request', 'signup', 'subscription'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <PageHeader
        title="Real-Time"
        description="Live activity stream — events from Supabase realtime"
        action={
          <button
            onClick={() => setPaused((p) => !p)}
            style={{
              background: paused ? 'var(--bq-purple)' : 'var(--bq-surface-3)',
              border: '1px solid var(--bq-border)', borderRadius: 8,
              padding: '8px 18px', fontFamily: 'var(--font-inter)', fontSize: 13,
              fontWeight: 600, color: 'var(--bq-text-1)', cursor: 'pointer',
            }}
          >
            {paused ? '▶ Resume' : '⏸ Pause'}
          </button>
        }
      />

      {/* Live KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        {[
          { label: 'Active Users Today', value: activeUsers, color: '#22c55e' },
          { label: 'AI Sessions Today', value: sessionsToday, color: 'var(--bq-purple)' },
          { label: 'Events Captured', value: events.length, color: 'var(--bq-lime)' },
          { label: 'Signups Today', value: signupsToday, color: 'var(--chart-blue)' },
        ].map((kpi) => (
          <div key={kpi.label} style={{ ...card }}>
            <p style={{ fontFamily: 'var(--font-inter)', fontSize: 12, color: 'var(--bq-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
              {kpi.label}
            </p>
            <p style={{ fontFamily: 'var(--font-inter)', fontSize: 28, fontWeight: 700, color: kpi.color }}>
              {kpi.value}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: kpi.color, animation: paused ? 'none' : 'pulse-dot 1.5s infinite' }} />
              <span style={{ fontFamily: 'var(--font-inter)', fontSize: 11, color: 'var(--bq-muted)' }}>
                {paused ? 'Paused' : 'Live'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Event breakdown + stream */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 16 }}>
        {/* Breakdown */}
        <div style={card}>
          <p style={{ fontFamily: 'var(--font-inter)', fontWeight: 600, fontSize: 14, color: 'var(--bq-text-1)', marginBottom: 16 }}>
            Event Breakdown
          </p>
          {EVENT_TYPES.map((type) => {
            const count = typeCounts[type] ?? 0;
            const pct = events.length > 0 ? Math.round((count / events.length) * 100) : 0;
            return (
              <div key={type} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontFamily: 'var(--font-inter)', fontSize: 12, color: 'var(--bq-text-2)' }}>
                    {EVENT_LABELS[type]}
                  </span>
                  <span style={{ fontFamily: 'var(--font-inter)', fontSize: 12, fontWeight: 600, color: 'var(--bq-text-1)' }}>
                    {count}
                  </span>
                </div>
                <div style={{ height: 5, background: 'var(--bq-surface-3)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: EVENT_COLORS[type], borderRadius: 3, transition: 'width 0.5s ease' }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Live stream */}
        <div style={{ ...card, maxHeight: 420, overflowY: 'auto' }} className="dash-scroll">
          <p style={{ fontFamily: 'var(--font-inter)', fontWeight: 600, fontSize: 14, color: 'var(--bq-text-1)', marginBottom: 12 }}>
            Live Event Stream
          </p>
          {events.length === 0 ? (
            <p style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-muted)', padding: '20px 0' }}>
              Waiting for events... Activity will appear here in real-time.
            </p>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: 10,
                  padding: '8px 0', borderBottom: '1px solid var(--bq-border)',
                }}
              >
                <div style={{
                  width: 8, height: 8, borderRadius: '50%', marginTop: 5, flexShrink: 0,
                  background: EVENT_COLORS[ev.type],
                }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{
                      fontFamily: 'var(--font-inter)', fontSize: 11, fontWeight: 600,
                      color: EVENT_COLORS[ev.type],
                      background: `${EVENT_COLORS[ev.type]}18`,
                      borderRadius: 4, padding: '1px 7px',
                    }}>
                      {EVENT_LABELS[ev.type]}
                    </span>
                    <span style={{ fontFamily: 'var(--font-inter)', fontSize: 13, color: 'var(--bq-text-1)', fontWeight: 500 }}>
                      {ev.user}
                    </span>
                    <span style={{ fontFamily: 'var(--font-inter)', fontSize: 12, color: 'var(--bq-muted)' }}>
                      — {ev.detail}
                    </span>
                  </div>
                </div>
                <span style={{ fontFamily: 'var(--font-inter)', fontSize: 11, color: 'var(--bq-text-3)', flexShrink: 0 }}>
                  {ev.ts.toLocaleTimeString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <style>{`
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(1.3); }
        }
      `}</style>
    </div>
  );
}
