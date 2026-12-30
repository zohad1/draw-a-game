import type { ReactNode } from 'react';
import styles from './Robot.module.css';

type Mood = 'busy' | 'happy' | 'stuck';
const MOUTH: Record<Mood, string> = {
  busy: 'M26 48h20',
  happy: 'M24 45q12 11 24 0',
  stuck: 'M25 50q5-7 11-2t11-2',
};

/** The robot tries every drawing before a person plays it, and says how it went. */
export function Robot({ mood, children }: { mood: Mood; children: ReactNode }) {
  return (
    <div className={styles.robot}>
      <svg viewBox="0 0 72 72" className={mood === 'busy' ? styles.busy : ''} aria-hidden="true">
        <path d="M36 14V5M32 5h8M10 32H4v13h6M62 32h6v13h-6" />
        <path className={styles.head} d="M12 16q24-4 48 0 3 22 0 43-24 4-48 0-3-21 0-43z" />
        <path d={MOUTH[mood]} />
        <path className={styles.eyes} d="M26 30v5M46 30v5" />
      </svg>
      <p role="status">{children}</p>
    </div>
  );
}
