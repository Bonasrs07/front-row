/** The rules of the ranking. No network and no clock in here, so they are easy to test. */
export const POINTS = { like: 1, comment: 5, share: 10, gift: 50 } as const;

export type Action = keyof typeof POINTS;
export type Row = { id: string; name: string; points: number };
type Score = Row & { reached: number };

export class Ranking {
  private scores = new Map<string, Score>();
  events = 0;

  constructor(saved?: { scores: Score[]; events: number }) {
    for (const score of saved?.scores ?? []) this.scores.set(score.id, score);
    this.events = saved?.events ?? 0;
  }

  add(id: string, name: string, action: Action) {
    this.events += 1;
    const points = (this.scores.get(id)?.points ?? 0) + POINTS[action];
    // `reached` is the number of the event that brought the viewer here. It settles draws.
    this.scores.set(id, { id, name, points, reached: this.events });
  }

  /** Most points first. In a draw, whoever got there first stays in front. */
  rows(): Row[] {
    return [...this.scores.values()]
      .sort((a, b) => b.points - a.points || a.reached - b.reached)
      .map(({ id, name, points }) => ({ id, name, points }));
  }

  toSave() {
    return { scores: [...this.scores.values()], events: this.events };
  }
}
