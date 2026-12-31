import type { Room } from './room';

export { Room } from './room';

type Env = { ROOM: DurableObjectNamespace<Room> };

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/live') return new Response('There is nothing here.', { status: 404 });
    return env.ROOM.getByName('main').fetch(request);
  },
} satisfies ExportedHandler<Env>;
