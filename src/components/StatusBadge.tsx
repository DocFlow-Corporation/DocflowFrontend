import type { ReactNode } from 'react';

type Tone = 'neutral' | 'active' | 'success' | 'danger' | 'warning' | 'info';

export function StatusBadge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: Tone;
}) {
  return <span className={`status-badge status-badge--${tone}`}>{children}</span>;
}
