/** The simulated viewers. All names are invented. */
import type { Action } from './ranking';

const NAMES = [
  'Captain Soup',
  'Moth Parade',
  'Nine Lemons',
  'Old Kettle',
  'Paper Tiger',
  'Quiet Thunder',
  'Socks Again',
  'Tin Rocket',
  'Velvet Crab',
  'Wide Awake',
  'Extra Pickles',
  'Yellow Door',
  'Zero Umbrellas',
  'Banjo Weather',
  'Cold Toast',
  'Disco Badger',
  'Early Goose',
  'Foggy Lens',
  'Grand Biscuit',
  'Hollow Drum',
  'Inkblot',
  'Jam Session',
  'Lost Glove',
  'Midnight Bus',
];

export class Crowd {
  /** A few viewers are on a roll at any time. That is what makes the ranking move. */
  private eager = new Set<number>();

  constructor(private random = Math.random) {}

  /** Up to nine things that viewers did in the last fifth of a second. */
  next(): { id: string; name: string; action: Action }[] {
    if (this.eager.size === 0 || this.random() < 0.03) {
      this.eager = new Set(Array.from({ length: 4 }, () => this.pick()));
    }
    return Array.from({ length: Math.floor(this.random() * 10) }, () => {
      const eager = [...this.eager];
      const index = this.random() < 0.5 ? eager[Math.floor(this.random() * eager.length)]! : this.pick();
      return { id: `crowd-${index}`, name: NAMES[index]!, action: this.act() };
    });
  }

  private pick = () => Math.floor(this.random() * NAMES.length);

  private act(): Action {
    const dice = this.random();
    return dice < 0.7 ? 'like' : dice < 0.92 ? 'comment' : dice < 0.98 ? 'share' : 'gift';
  }
}
