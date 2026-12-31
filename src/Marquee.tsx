import type { CSSProperties } from 'react';
import type { Row } from '../worker/ranking';

/**
 * A cinema sign. The strips stay in the same order on the page and only change their height,
 * so a viewer who climbs slides past the others. Screen readers get a plain list instead.
 */
export function Marquee({ rows, size, you }: { rows: Row[]; size: number; you?: string | undefined }) {
  const shown = rows.slice(0, size);
  const strips = shown.map((row, index) => ({ ...row, index })).sort((a, b) => (a.id < b.id ? -1 : 1));
  return (
    <div className="marquee">
      <div className="lamps" aria-hidden="true" style={{ '--size': size } as CSSProperties}>
        {strips.map(({ id, name, points, index }) => (
          <p key={id} className={id === you ? 'strip you' : 'strip'} style={{ '--index': index } as CSSProperties}>
            <b>{index + 1}</b>
            <span>{name}</span>
            <i>{points.toLocaleString('en-US')}</i>
          </p>
        ))}
      </div>
      <ol className="hidden" aria-label="Ranking">
        {shown.map(({ id, name, points }) => (
          <li key={id}>
            {name}, {points} points
          </li>
        ))}
      </ol>
    </div>
  );
}
