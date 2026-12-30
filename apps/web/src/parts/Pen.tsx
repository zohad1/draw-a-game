import styles from './Pen.module.css';

export type PenColour = 'dark' | 'red' | 'green' | 'blue';

/** A felt-tip that lies on the table. */
export function Pen({ colour }: { colour: PenColour }) {
  return (
    <svg className={`${styles.pen} ${styles[colour]}`} viewBox="0 0 168 30" aria-hidden="true">
      <path className={styles.ink} d="M2 15 11 11v8z" />
      <path className={styles.ink} d="M11 9h9l8-3v18l-8-3h-9z" />
      <rect className={styles.barrel} x="28" y="4" width="106" height="22" rx="3" />
      <path className={styles.ink} d="M44 4h9v22h-9zM134 6h26a6 6 0 0 1 6 6v6a6 6 0 0 1-6 6h-26z" />
    </svg>
  );
}
