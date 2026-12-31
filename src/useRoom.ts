import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action } from '../worker/ranking';
import type { Board } from '../worker/room';

/** Keeps one connection to the room and always holds the newest board. */
export function useRoom({ guest }: { guest: boolean }) {
  const [board, setBoard] = useState<Board>();
  const [online, setOnline] = useState(true);
  const [updates, setUpdates] = useState(0);
  const socket = useRef<WebSocket>(undefined);

  useEffect(() => {
    let live: WebSocket | undefined;
    let wait = 1000;
    let started = false;
    let retry: ReturnType<typeof setTimeout>;
    let silence: ReturnType<typeof setTimeout>;

    function connect() {
      const mine = new WebSocket(`/api/live${guest ? '?guest' : ''}`);
      live = socket.current = mine;

      const drop = () => {
        if (live !== mine) return;
        live = undefined;
        clearTimeout(silence);
        mine.close();
        setOnline(false);
        retry = setTimeout(connect, wait);
        wait = Math.min(wait * 2, 30_000);
      };

      mine.onclose = drop;
      mine.onmessage = ({ data }) => {
        if (live !== mine) return;
        const next = JSON.parse(data) as Board;
        // The first screen to arrive starts a stream. After that it takes a button.
        if (!started && next.left === 0) mine.send('start');
        started = true;
        wait = 1000;
        setOnline(true);
        setBoard(next);
        setUpdates((count) => count + 1);
        // A phone that changes networks may never hear that the line is dead. In a live
        // stream there is always news, so five seconds of silence mean the same.
        clearTimeout(silence);
        if (next.left > 0) silence = setTimeout(drop, 5000);
      };
    }

    connect();
    return () => {
      const last = live;
      live = undefined;
      clearTimeout(retry);
      clearTimeout(silence);
      last?.close();
    };
  }, [guest]);

  const send = useCallback((message: Action | 'start') => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(message);
  }, []);

  return { board, online, updates, send };
}
