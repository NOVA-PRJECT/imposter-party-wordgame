const crypto = require('crypto');
const {
  createRoom, joinRoom, changePlayerColor, findRoomBySocketId, deleteRoom, safePlayerList, rooms,
} = require('../serverModules/roomManager');
const {
  startGame, nextRound, callVote, submitVote, checkWinCondition, submitWordGuess,
  phasePayload, getRole, finishGame, maybeCompleteVoting, playAgain,
} = require('../serverModules/gameManager');
const { getCategories } = require('../serverModules/utils/wordLoader');
const { sanitizeString } = require('../serverModules/utils/sanitizer');
const { validateSettings } = require('../serverModules/utils/settings');

const DISCONNECT_GRACE_MS = 60000;

function roomView(room, player) {
  return {
    ...phasePayload(room), code: room.code, myId: player.id,
    myRole: getRole(room, player), myVote: player.vote,
    voteResult: room.voteResult ? { ...room.voteResult, players: safePlayerList(room) } : null,
    settings: room.settings, categories: getCategories(), customWords: room.customWords,
  };
}

function requireRoom(socket, { host = false, lobby = false } = {}) {
  const room = findRoomBySocketId(socket.id);
  if (!room) throw new Error('You are not in a room. Please rejoin.');
  const player = room.players.find(p => p.socketId === socket.id);
  if (host && room.hostId !== player.id) throw new Error('Only the host can do this');
  if (lobby && room.phase !== 'lobby') throw new Error('Room settings can only change in the lobby');
  room.lastActive = Date.now();
  return room;
}

function ensureNotInRoom(socket, code) {
  const existing = findRoomBySocketId(socket.id);
  if (existing && existing.code !== code) throw new Error('Leave your current room first');
}

function customWord(input) {
  const word = sanitizeString(input.word, 40);
  const meaning = sanitizeString(input.meaning, 100);
  const hint = sanitizeString(input.hint, 20);
  if (!word) throw new Error('Word cannot be empty');
  if (!hint || /\s/.test(hint)) throw new Error('Hint must be one word with no spaces');
  return { word, meaning, hint };
}

function initSocketServer(io, { disconnectGraceMs = DISCONNECT_GRACE_MS } = {}) {
  io.on('connection', socket => {
    let timestamps = [];
    socket.use(([event], next) => {
      const now = Date.now();
      timestamps = timestamps.filter(t => now - t < 3000);
      if (timestamps.length >= 30 && event !== 'room:leave') {
        socket.emit('error', { message: 'Please slow down and try again.', code: 'RATE_LIMITED' });
        return;
      }
      timestamps.push(now);
      next();
    });
    function on(event, handler) {
      socket.on(event, (input = {}) => {
        try {
          if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid request');
          handler(input);
        } catch (err) {
          socket.emit('error', {
            message: err.message,
            code: event === 'room:join' && input?.reconnectToken ? 'SESSION_EXPIRED' : 'ACTION_FAILED',
          });
        }
      });
    }
    on('room:create', ({ playerName, maxPlayers }) => {
      ensureNotInRoom(socket);
      const { code, player, room, reconnectToken } = createRoom(socket.id, sanitizeString(playerName, 16) || 'Player 1', maxPlayers);
      socket.join(code);
      socket.emit('room:created', { code, player, room: roomView(room, room.players[0]), reconnectToken });
    });
    on('room:join', ({ code, playerName, reconnectToken }) => {
      const cleanCode = sanitizeString(code, 6).toUpperCase();
      ensureNotInRoom(socket, cleanCode);
      const { room, newPlayer, previousSocketId } = joinRoom(cleanCode, socket.id, sanitizeString(playerName, 16) || 'Player', reconnectToken);
      if (previousSocketId && previousSocketId !== socket.id) {
        const previous = io.sockets.sockets.get(previousSocketId);
        previous?.leave(room.code);
        previous?.emit('room:sessionReplaced');
      }
      socket.join(room.code);
      migrateHost(room, io);
      socket.emit('room:joined', { room: roomView(room, newPlayer), reconnectToken: newPlayer.reconnectToken });
      io.to(room.code).emit('room:updated', { players: safePlayerList(room) });
    });
    on('player:colorChange', ({ colorId }) => {
      const room = changePlayerColor(socket.id, colorId);
      io.to(room.code).emit('room:updated', { players: safePlayerList(room) });
    });
    on('room:updateSettings', ({ settings }) => {
      const room = requireRoom(socket, { host: true, lobby: true });
      room.settings = { ...room.settings, ...validateSettings(room, settings) };
      io.to(room.code).emit('room:settingsUpdated', { settings: room.settings });
    });
    function emitCustomWords(room) {
      io.to(room.code).emit('room:customWordsUpdated', { customWords: room.customWords, count: room.customWords.length });
    }
    on('room:addCustomWord', input => {
      const room = requireRoom(socket, { host: true, lobby: true });
      if (room.customWords.length >= 200) throw new Error('Maximum 200 custom words per room');
      room.customWords.push({ id: crypto.randomUUID(), ...customWord(input) });
      emitCustomWords(room);
    });
    for (const action of ['edit', 'delete']) {
      on(`room:${action}CustomWord`, input => {
        const room = requireRoom(socket, { host: true, lobby: true });
        if (!Number.isInteger(input.index) || input.index < 0 || input.index >= room.customWords.length) {
          throw new Error('Invalid custom word index');
        }
        if (action === 'edit') room.customWords[input.index] = { ...room.customWords[input.index], ...customWord(input) };
        else room.customWords.splice(input.index, 1);
        emitCustomWords(room);
      });
    }
    on('room:leave', () => handlePlayerLeave(socket, io));
    on('game:start', () => startGame(requireRoom(socket, { host: true }), io));
    on('game:callVote', () => callVote(requireRoom(socket, { host: true }), io));
    on('game:submitVote', ({ votedForId }) => submitVote(requireRoom(socket), socket.id, votedForId, io));
    on('game:nextRound', () => nextRound(requireRoom(socket, { host: true }), io));
    on('game:playAgain', () => {
      const room = requireRoom(socket, { host: true });
      if (room.phase !== 'game-over') throw new Error('The game has not finished yet');
      playAgain(room, io);
    });
    on('game:guessWord', ({ guess }) => submitWordGuess(requireRoom(socket), socket.id, guess, io));
    socket.on('disconnect', () => handlePlayerLeave(socket, io, true, disconnectGraceMs));
  });
}

function migrateHost(room, io) {
  const current = room.players.find(p => p.id === room.hostId && !p.disconnected);
  const host = current || room.players.find(p => !p.disconnected) || room.players[0];
  if (!host) return;
  const changed = room.hostId !== host.id;
  room.hostId = host.id;
  room.players.forEach(p => { p.isHost = p.id === host.id; });
  if (changed) io.to(room.code).emit('room:hostMigrated', {
    newHostId: host.id, newHostName: host.name, newHostColor: host.color,
  });
}

function handlePlayerLeave(socket, io, disconnecting = false, disconnectGraceMs = DISCONNECT_GRACE_MS) {
  const room = findRoomBySocketId(socket.id);
  if (!room) return;
  const player = room.players.find(p => p.socketId === socket.id);
  socket.leave(room.code);
  room.lastActive = Date.now();
  if (disconnecting) {
    player.disconnected = true;
    player.disconnectExpiresAt = Date.now() + disconnectGraceMs;
    clearTimeout(player.disconnectTimer);
    player.disconnectTimer = setTimeout(() => {
      if (rooms.get(room.code) === room && player.disconnected) removePlayer(room, player.id, io);
    }, disconnectGraceMs);
    migrateHost(room, io);
    io.to(room.code).emit('room:updated', { players: safePlayerList(room) });
    maybeCompleteVoting(room, io);
  } else removePlayer(room, player.id, io);
}

function removePlayer(room, playerId, io) {
  const removed = room.players.find(p => p.id === playerId);
  if (!removed) return;
  clearTimeout(removed.disconnectTimer);
  room.players = room.players.filter(p => p.id !== playerId);
  if (!room.players.length) return deleteRoom(room.code);
  // A departed target is no longer a valid ballot. Let those voters choose again.
  room.players.forEach(p => {
    if (p.vote === playerId) { p.vote = null; p.hasVoted = false; }
    p.voteCount = 0;
  });
  if (room.phase === 'proceeding') {
    room.voteBreakdown = room.players.map(target => ({
      targetId: target.id,
      voters: room.players.filter(p => p.vote === target.id)
        .map(p => ({ id: p.id, name: p.name, color: p.color })),
    }));
  }
  room.players.forEach(p => {
    const target = room.players.find(target => target.id === p.vote);
    if (target) target.voteCount++;
  });
  migrateHost(room, io);
  io.to(room.code).emit('room:updated', { players: safePlayerList(room) });
  if (!['lobby', 'game-over'].includes(room.phase)) {
    const win = checkWinCondition(room);
    if (win) finishGame(room, io, win);
    else {
      const wasProceeding = room.phase === 'proceeding';
      maybeCompleteVoting(room, io);
      if (wasProceeding) io.to(room.code).emit('game:phaseChanged', phasePayload(room));
    }
  }
}

module.exports = { initSocketServer };
