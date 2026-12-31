// Pages serves the files. Only /api goes further, to the Worker with the room.
export default {
  fetch(request, env) {
    return env.ROOM_WORKER.fetch(request);
  },
};
