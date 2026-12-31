import '@fontsource/league-gothic';
import { createRoot } from 'react-dom/client';
import { Marquee } from './Marquee';
import './styles.css';
import { useRoom } from './useRoom';

/** Only the board, on a transparent page, to put on top of a video in OBS. */
function Overlay() {
  const { board } = useRoom({ guest: false });
  return board ? <Marquee rows={board.top} size={5} /> : null;
}

createRoot(document.getElementById('root')!).render(<Overlay />);
