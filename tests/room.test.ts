import { evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, expect, test, vi } from 'vitest';
import type { Board, Room } from '../worker/room';

const rooms = (env as unknown as { ROOM: DurableObjectNamespace<Room> }).ROOM;
const open: WebSocket[] = [];

afterEach(() => {
  for (const socket of open.splice(0)) socket.close();
});

/** A screen keeps every update it gets, like the page does. */
async function screen(room: DurableObjectStub<Room>, path = '/api/live?guest') {
  const answer = await room.fetch(`https://demo.test${path}`, { headers: { Upgrade: 'websocket' } });
  if (!answer.webSocket) return { status: answer.status, updates: [], send: () => {}, last: () => undefined };
  const updates: Board[] = [];
  const socket = answer.webSocket;
  socket.addEventListener('message', ({ data }) => void updates.push(JSON.parse(data as string)));
  socket.accept();
  open.push(socket);
  return { status: 101, updates, send: (message: string) => socket.send(message), last: () => updates.at(-1) };
}

/** A stream without the simulated viewers, so the numbers are exact. */
async function quietStream(room: DurableObjectStub<Room>) {
  await runInDurableObject(room, (instance) =>
    Object.assign(instance, { endsAt: Date.now() + 60_000, play: () => {} }),
  );
}

const newRoom = () => rooms.getByName(crypto.randomUUID());

test('two screens show the same ranking', async () => {
  const room = newRoom();
  await quietStream(room);
  const [ana, ben] = [await screen(room), await screen(room)];
  ana.send('comment');
  ben.send('gift');
  await vi.waitFor(() => expect(ana.last()?.events).toBe(2));
  const top = [
    { id: 'Guest 2', name: 'Guest 2', points: 50 },
    { id: 'Guest 1', name: 'Guest 1', points: 5 },
  ];
  expect(ana.last()).toMatchObject({ top, you: { place: 2, points: 5 }, screens: 2 });
  expect(ben.last()).toMatchObject({ top, you: { place: 1, points: 50 } });
});

test('hundreds of events become a few updates, and no point is lost', async () => {
  const room = newRoom();
  await quietStream(room);
  const watcher = await screen(room);
  const guests = await Promise.all(Array.from({ length: 40 }, () => screen(room)));
  await vi.waitFor(() => expect(watcher.last()?.screens).toBe(41));
  const before = watcher.updates.length;

  for (const guest of guests) for (let i = 0; i < 8; i++) guest.send('like');
  await vi.waitFor(() => expect(watcher.last()?.events).toBe(320), 5000);
  expect(watcher.updates.length - before).toBeLessThan(12);
  const points = await runInDurableObject(room, (instance) =>
    instance['ranking'].rows().reduce((sum, row) => sum + row.points, 0),
  );
  expect(points).toBe(320);
});

test('a screen that opens late gets the whole board at once', async () => {
  const room = newRoom();
  await quietStream(room);
  const early = await screen(room);
  early.send('share');
  await vi.waitFor(() => expect(early.last()?.events).toBe(1));
  const late = await screen(room);
  await vi.waitFor(() => expect(late.updates.length).toBeGreaterThan(0));
  expect(late.updates[0]).toMatchObject({ top: [{ name: 'Guest 1', points: 10 }], events: 1 });
});

test('one guest cannot flood the room, and unknown messages do nothing', async () => {
  const room = newRoom();
  await quietStream(room);
  const guest = await screen(room);
  for (let i = 0; i < 500; i++) guest.send('gift');
  for (const junk of ['', 'toString', '{"points":1000000}', 'x'.repeat(5000)]) guest.send(junk);
  await vi.waitFor(() => expect(guest.last()?.events).toBeGreaterThan(0));
  await new Promise((done) => setTimeout(done, 400));
  expect(guest.last()!.events).toBeLessThanOrEqual(24); // eight each second, for the seconds this took
});

test('an overlay only watches', async () => {
  const room = newRoom();
  await quietStream(room);
  const overlay = await screen(room, '/api/live');
  overlay.send('gift');
  const guest = await screen(room);
  guest.send('like');
  await vi.waitFor(() => expect(overlay.last()?.events).toBe(1));
  expect(overlay.last()).not.toHaveProperty('guest');
});

test('the simulated viewers play from the start to the end of the stream', async () => {
  const room = newRoom();
  const watcher = await screen(room);
  await vi.waitFor(() => expect(watcher.last()?.left).toBe(0));
  watcher.send('start');
  await vi.waitFor(() => expect(watcher.last()?.top.length).toBeGreaterThan(3), 5000);
  expect(watcher.last()!.left).toBeGreaterThan(170);

  await runInDurableObject(room, (instance) => void (instance['endsAt'] = Date.now()));
  await vi.waitFor(() => expect(watcher.last()?.left).toBe(0));
  const { events } = watcher.last()!;
  watcher.send('like');
  await new Promise((done) => setTimeout(done, 600));
  expect(watcher.last()!.events).toBe(events);
});

test('when Cloudflare restarts the room, the ranking and the screens are still there', async () => {
  const room = newRoom();
  await quietStream(room);
  const guest = await screen(room);
  guest.send('gift');
  await vi.waitFor(() => expect(guest.last()?.events).toBe(1));
  await runInDurableObject(room, (instance) => instance['save']());

  await evictDurableObject(room);
  guest.send('like');
  await vi.waitFor(() => expect(guest.last()?.you?.points).toBe(51));
});

test('the room says when it is full', async () => {
  const room = newRoom();
  for (let i = 0; i < 100; i++) await screen(room);
  expect((await screen(room)).status).toBe(503);
});
