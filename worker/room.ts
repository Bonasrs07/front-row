/**
 * The room: one Durable Object, the only place where points are added. Every screen is
 * connected to this same object, so there is one order of events and one ranking.
 */
import { DurableObject } from 'cloudflare:workers';
import { Crowd } from './crowd';
import { type Action, POINTS, Ranking, type Row } from './ranking';

export type Board = {
  top: Row[];
  you?: Row & { place: number };
  guest?: string;
  events: number;
  screens: number;
  /** Seconds left in this stream. Zero when nothing is running. */
  left: number;
};

const SEND_EVERY = 250; // milliseconds between two updates, however many events come in
const SAVE_EVERY = 5_000;
const CROWD_EVERY = 200;
const STREAM = 3 * 60_000;
const MAX_SCREENS = 100;
const MAX_ACTIONS = 8; // for each guest, each second

type Guest = { name: string; second: number; actions: number };

export class Room extends DurableObject {
  private ranking = new Ranking();
  private endsAt = 0;
  private guests = 0;
  private lastSave = 0;
  private sending = false;
  private crowd: ReturnType<typeof setInterval> | undefined;

  constructor(ctx: DurableObjectState, env: object) {
    super(ctx, env);
    // Cloudflare may stop this object and start it again. It carries on from the last save.
    void ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<ReturnType<Room['toSave']>>('room');
      if (!saved) return;
      this.ranking = new Ranking(saved.ranking);
      this.endsAt = saved.endsAt;
      this.guests = saved.guests;
      if (this.isLive()) this.play();
    });
  }

  /** A screen connects. It gets the whole board at once, so it does not matter when it arrives. */
  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('This is a WebSocket address.', { status: 426 });
    if (this.ctx.getWebSockets().length >= MAX_SCREENS) return new Response('The room is full.', { status: 503 });

    const { 0: client, 1: server } = new WebSocketPair();
    // With acceptWebSocket the object can sleep while screens stay connected, and sleeping is free.
    this.ctx.acceptWebSocket(server);
    if (new URL(request.url).searchParams.has('guest')) {
      this.guests += 1;
      server.serializeAttachment({ name: `Guest ${this.guests}`, second: 0, actions: 0 } satisfies Guest);
    }
    if (this.isLive()) this.play();
    this.sendSoon();
    server.send(this.boardFor(server));
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    const guest = socket.deserializeAttachment() as Guest | null;
    if (message === 'start') return this.start();
    if (!guest || typeof message !== 'string' || !Object.hasOwn(POINTS, message)) return;

    const second = Math.floor(Date.now() / 1000);
    const actions = guest.second === second ? guest.actions + 1 : 1;
    socket.serializeAttachment({ ...guest, second, actions });
    if (actions > MAX_ACTIONS || !this.isLive()) return;

    this.ranking.add(guest.name, guest.name, message as Action);
    this.sendSoon();
  }

  override webSocketClose(socket: WebSocket) {
    socket.close(); // Answers the goodbye, or the page would wait for it.
    this.sendSoon();
  }

  private isLive() {
    return this.endsAt > Date.now();
  }

  private start() {
    if (this.isLive()) return;
    this.ranking = new Ranking();
    this.endsAt = Date.now() + STREAM;
    this.save();
    this.play();
    this.sendSoon();
  }

  /** Lets the simulated viewers act until the stream ends. */
  private play() {
    if (this.crowd) return;
    const crowd = new Crowd();
    this.crowd = setInterval(() => {
      if (!this.isLive() || this.ctx.getWebSockets().length === 0) {
        this.rest(); // The stream is over, or nobody is watching.
      } else {
        for (const { id, name, action } of crowd.next()) this.ranking.add(id, name, action);
        if (Date.now() - this.lastSave > SAVE_EVERY) this.save();
      }
      this.sendSoon();
    }, CROWD_EVERY);
  }

  private rest() {
    clearInterval(this.crowd);
    this.crowd = undefined;
    this.save();
  }

  /**
   * Many events, few messages. The first event starts a short wait, and the ones that follow
   * wait with it. Then each screen gets the board as it is, not a list of what happened.
   */
  private sendSoon() {
    if (this.sending) return;
    this.sending = true;
    setTimeout(() => {
      this.sending = false;
      const rows = this.ranking.rows();
      for (const socket of this.ctx.getWebSockets()) {
        try {
          socket.send(this.boardFor(socket, rows));
        } catch {
          // This screen has just gone. The others still get theirs.
        }
      }
    }, SEND_EVERY);
  }

  private boardFor(socket: WebSocket, rows = this.ranking.rows()) {
    const guest = (socket.deserializeAttachment() as Guest | null)?.name;
    const place = rows.findIndex((row) => row.id === guest) + 1;
    const board: Board = {
      top: rows.slice(0, 8),
      ...(guest && { guest }),
      ...(place > 0 && { you: { ...rows[place - 1]!, place } }),
      events: this.ranking.events,
      screens: this.ctx.getWebSockets().length,
      left: Math.max(0, Math.ceil((this.endsAt - Date.now()) / 1000)),
    };
    return JSON.stringify(board);
  }

  private save() {
    this.lastSave = Date.now();
    void this.ctx.storage.put('room', this.toSave());
  }

  private toSave() {
    return { ranking: this.ranking.toSave(), endsAt: this.endsAt, guests: this.guests };
  }
}
