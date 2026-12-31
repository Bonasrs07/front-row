import type { Action } from '../worker/ranking';
import { Marquee } from './Marquee';
import { useRoom } from './useRoom';

const ACTIONS: [Action, string, string][] = [
  ['like', 'Like', '+1'],
  ['comment', 'Comment', '+5'],
  ['share', 'Share', '+10'],
  ['gift', 'Send a gift', '+50'],
];

const number = (value: number) => value.toLocaleString('en-US');
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function App() {
  const { board, online, updates, send } = useRoom({ guest: true });
  const live = online && board !== undefined && board.left > 0;

  return (
    <main>
      <header>
        <p className="demo">Demo. All viewers are simulated, except you.</p>
        <h1>Front Row</h1>
        <p>A live ranking for streams. Points arrive by the second, and every open screen shows the same board.</p>
      </header>

      <section className="stage" aria-label="Live ranking">
        <Marquee rows={board?.top ?? []} size={8} you={board?.guest} />
        <p className="status" role="status">
          {!online
            ? 'The connection dropped. Trying again.'
            : !board
              ? 'Opening the room.'
              : live
                ? `Live, ${clock(board.left)} left`
                : 'This stream is over.'}
        </p>
        {board && online && !live && (
          <button className="start" onClick={() => send('start')}>
            Start another stream
          </button>
        )}
      </section>

      <section className="part">
        <h2>Take a seat</h2>
        <p>
          {board?.you ? (
            <>
              You are <strong>{board.you.name}</strong>, in place {board.you.place} with {number(board.you.points)}{' '}
              points.
            </>
          ) : board?.guest ? (
            <>
              You are <strong>{board.guest}</strong>. Send something to enter the ranking.
            </>
          ) : (
            'You get a guest name when the room opens.'
          )}
        </p>
        <div className="actions">
          {ACTIONS.map(([action, label, points]) => (
            <button key={action} disabled={!live} onClick={() => send(action)}>
              {label} <small>{points}</small>
            </button>
          ))}
        </div>

        <h2>See it on two screens</h2>
        <p>
          Open this page on your phone too, or open the <a href="/overlay/">overlay</a>: only the board, on a
          transparent page, ready for OBS. They all move together.
        </p>

        <h2>Many events, few messages</h2>
        <p>
          <strong>{number(board?.events ?? 0)}</strong> events have entered this stream. This page has needed{' '}
          <strong>{number(updates)}</strong> updates since you opened it, at most four a second, however busy the room
          gets.
        </p>
        <p className="credit">
          {board && `${board.screens} ${board.screens === 1 ? 'screen is' : 'screens are'} open now. `}
          Built with AI coding agents. <a href="https://github.com/Bonasrs07/front-row">Read the code on GitHub</a>
        </p>
      </section>
    </main>
  );
}
