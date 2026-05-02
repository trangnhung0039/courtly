/** @type {import('socket.io').Server | null} */
let io = null;

/** @param {import('socket.io').Server} socketIO */
export function setIO(socketIO) {
  io = socketIO;
}

/** @returns {import('socket.io').Server} */
export function getIO() {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}
