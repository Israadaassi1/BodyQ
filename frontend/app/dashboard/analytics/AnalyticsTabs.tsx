'use client';

import { useState, ReactNode } from 'react';

const TABS = ['Users', 'Revenue', 'Engagement', 'AI Performance', 'Retention'] as const;
type Tab = typeof TABS[number];

interface Props {
  usersTab: ReactNode;
  revenueTab: ReactNode;
  engagementTab: ReactNode;
  aiTab: ReactNode;
  retentionTab: ReactNode;
}

export default function AnalyticsTabs({ usersTab, revenueTab, engagementTab, aiTab, retentionTab }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>('Users');

  const content: Record<Tab, ReactNode> = {
    'Users': usersTab,
    'Revenue': revenueTab,
    'Engagement': engagementTab,
    'AI Performance': aiTab,
    'Retention': retentionTab,
  };

  return (
    <>
      <div style={{
        display: 'flex', gap: 4,
        borderBottom: '1px solid var(--bq-border)', paddingBottom: 0,
      }}>
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              padding: '10px 18px', fontFamily: 'var(--font-inter)', fontSize: 14, fontWeight: 500,
              color: activeTab === tab ? 'var(--bq-text-1)' : 'var(--bq-muted)',
              borderBottom: activeTab === tab ? '2px solid var(--bq-lime)' : '2px solid transparent',
              marginBottom: -1, transition: 'all 150ms ease',
            }}
          >
            {tab}
          </button>
        ))}
      </div>
      {content[activeTab]}
    </>
  );
}
