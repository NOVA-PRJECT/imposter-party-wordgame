const crypto = require('crypto');
const { generateRoomCode } = require('./utils/codeGenerator');
const { getNextAvailableColor, isColorAvailable } = require('./utils/colorManager');

const rooms = new Map();

// Stale room reaper interval (runs every 10 minutes, cleans rooms inactive for > 2 hours)
const reaper = setInterval(() => {
  const now = Date.now();
  const TWO_HOURS = 2 * 60 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    if ((room.players.every(p => p.disconnected) && now - room.lastActive > TWO_HOURS) || room.players.length === 0) {
      deleteRoom(code);
    }
  }
}, 10 * 60 * 1000);
reaper.unref();

function safePlayerList(room) {
  return room.players.map(({ id, name, color, isHost, isAlive, hasVoted, voteCount, disconnected, disconnectExpiresAt }) => ({
    id,
    name,
    color,
    isHost,
    isAlive,
    hasVoted,
    voteCount: room.phase === 'voting' ? 0 : voteCount,
    disconnected,
    disconnectExpiresAt: disconnected ? disconnectExpiresAt : null,
  }));
}

function generateReconnectToken() {
  return crypto.randomBytes(16).toString('hex');
}

function createRoom(hostSocketId, playerName, requestedMaxPlayers = 10) {
  const existingCodes = new Set(rooms.keys());
  const code = generateRoomCode(existingCodes);

  const maxPlayers = Math.max(3, Math.min(20, parseInt(requestedMaxPlayers, 10) || 10));

  const reconnectToken = generateReconnectToken();

  const initialPlayer = {
    id: hostSocketId,
    socketId: hostSocketId,
    name: playerName.trim() || 'Player 1',
    color: 'red',
    isHost: true,
    isAlive: true,
    isImposter: false,
    vote: null,
    hasVoted: false,
    voteCount: 0,
    disconnected: false,
    inGame: false,
    disconnectExpiresAt: null,
    disconnectTimer: null,
    reconnectToken,
  };

  const room = {
    code,
    hostId: hostSocketId,
    phase: 'lobby',
    players: [initialPlayer],
    settings: {
      maxPlayers,
      imposterCount: 1,
      votingTimerSeconds: 10, // Default 10 seconds
      wordCategory: 'general',
      selectedCategories: [], // Empty array means ALL categories ticked by default
      hintMode: false,
      meaningMode: false,
    },
    customWords: [],
    currentWord: null,
    currentMeaning: null,
    currentHint: null,
    round: 0,
    votingTimerRef: null,
    proceedingTimerRef: null,
    nextRoundTimerRef: null,
    phaseEndsAt: null,
    voteResult: null,
    voteBreakdown: [],
    lastActive: Date.now(),
  };

  rooms.set(code, room);
  return { code, player: safePlayerList(room)[0], room, reconnectToken };
}

function joinRoom(code, socketId, playerName, reconnectToken = null) {
  const room = rooms.get(code.toUpperCase());
  if (!room) {
    throw new Error('Room not found');
  }

  room.lastActive = Date.now();
  const cleanName = playerName.trim() || 'Player';
  const currentPlayer = room.players.find(p => p.socketId === socketId && !p.disconnected);
  if (currentPlayer) return { room, newPlayer: currentPlayer, isRejoining: true };

  // SECURE RECONNECTION via secret token
  if (reconnectToken) {
    const existingPlayer = room.players.find(p => p.reconnectToken === reconnectToken);
    if (existingPlayer) {
      if (existingPlayer.disconnectTimer) {
        clearTimeout(existingPlayer.disconnectTimer);
        existingPlayer.disconnectTimer = null;
      }
      existingPlayer.disconnected = false;
      existingPlayer.disconnectExpiresAt = null;
      const previousSocketId = existingPlayer.socketId;
      existingPlayer.socketId = socketId;
      return { room, newPlayer: existingPlayer, isRejoining: true, previousSocketId };
    }
    throw new Error('Your room session has expired. Please join again.');
  }

  if (room.phase !== 'lobby') {
    throw new Error('Game already in progress');
  }

  if (room.players.length >= room.settings.maxPlayers) {
    throw new Error(`Room is full (Max ${room.settings.maxPlayers} players)`);
  }

  const duplicateName = room.players.some(
    p => p.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicateName) {
    throw new Error(`Name "${cleanName}" is already taken in this room`);
  }

  const usedColors = room.players.map(p => p.color);
  const color = getNextAvailableColor(usedColors);
  const newReconnectToken = generateReconnectToken();

  const newPlayer = {
    id: socketId,
    socketId,
    name: cleanName || `Player ${room.players.length + 1}`,
    color,
    isHost: false,
    isAlive: true,
    isImposter: false,
    vote: null,
    hasVoted: false,
    voteCount: 0,
    disconnected: false,
    inGame: false,
    disconnectExpiresAt: null,
    disconnectTimer: null,
    reconnectToken: newReconnectToken,
  };

  room.players.push(newPlayer);
  return { room, newPlayer, isRejoining: false };
}

function changePlayerColor(socketId, colorId) {
  const room = findRoomBySocketId(socketId);
  if (!room) throw new Error('Player not in room');
  if (room.phase !== 'lobby') throw new Error('Cannot change color during game');

  room.lastActive = Date.now();

  const otherUsedColors = room.players
    .filter(p => p.socketId !== socketId)
    .map(p => p.color);

  if (!isColorAvailable(colorId, otherUsedColors)) {
    throw new Error('Color already taken or invalid');
  }

  const player = room.players.find(p => p.socketId === socketId);
  if (player) {
    player.color = colorId;
  }

  return room;
}

function findRoomBySocketId(socketId) {
  for (const room of rooms.values()) {
    if (room.players.some(p => p.socketId === socketId && !p.disconnected)) {
      return room;
    }
  }
  return null;
}

function getRoom(code) {
  return rooms.get(code.toUpperCase());
}

function deleteRoom(code) {
  const room = rooms.get(code);
  if (room) {
    for (const key of ['votingTimerRef', 'proceedingTimerRef', 'nextRoundTimerRef']) {
      clearTimeout(room[key]);
    }
    room.players.forEach(p => clearTimeout(p.disconnectTimer));
  }
  rooms.delete(code);
}

module.exports = {
  rooms,
  safePlayerList,
  createRoom,
  joinRoom,
  changePlayerColor,
  findRoomBySocketId,
  getRoom,
  deleteRoom,
};
