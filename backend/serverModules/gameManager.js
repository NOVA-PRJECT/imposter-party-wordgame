const { getRandomWord } = require('./utils/wordLoader');
const { getMaxImposters } = require('./utils/imposterRules');
const { safePlayerList, rooms } = require('./roomManager');

function clearGameTimers(room) {
  for (const key of ['votingTimerRef', 'proceedingTimerRef', 'nextRoundTimerRef']) {
    clearTimeout(room[key]);
    room[key] = null;
  }
  room.phaseEndsAt = null;
}

function phasePayload(room) {
  const now = Date.now();
  return {
    phase: room.phase,
    round: room.round,
    players: safePlayerList(room),
    timerSeconds: room.phaseEndsAt ? Math.max(0, (room.phaseEndsAt - now) / 1000) : null,
    serverTimestamp: now,
    voteBreakdown: room.voteBreakdown || [],
  };
}

function getRole(room, player) {
  if (!player.inGame || room.phase === 'lobby') return null;
  return {
    isImposter: player.isImposter,
    word: player.isImposter ? null : room.currentWord,
    meaning: !player.isImposter && room.settings.meaningMode ? room.currentMeaning : null,
    hint: player.isImposter && room.settings.hintMode ? room.currentHint : null,
    fellowImposters: player.isImposter ? room.players
      .filter(p => p.inGame && p.isImposter && p.id !== player.id)
      .map(p => ({ name: p.name, color: p.color })) : [],
  };
}

function emitRoles(room, io) {
  room.players.forEach(player => {
    if (!player.disconnected) io.to(player.socketId).emit('game:roleAssigned', getRole(room, player));
  });
}

function resetVotes(room) {
  room.voteBreakdown = [];
  room.players.forEach(p => {
    p.vote = null;
    p.hasVoted = false;
    p.voteCount = 0;
  });
}

function startGame(room, io) {
  if (room.phase !== 'lobby') throw new Error('A game is already in progress');
  const participants = room.players.filter(p => !p.disconnected);
  if (participants.length < 3) {
    throw new Error(`Need at least 3 connected players to start game (${participants.length} online)`);
  }
  const count = room.settings.imposterCount;
  const maxAllowed = getMaxImposters(participants.length);
  if (!Number.isInteger(count) || count < 1 || count > maxAllowed) {
    throw new Error(`Choose between 1 and ${maxAllowed} imposter(s) for ${participants.length} connected players`);
  }
  const categories = room.settings.selectedCategories;
  const categoryParam = Array.isArray(categories) ? categories : room.settings.wordCategory;
  const selectedEntry = getRandomWord(categoryParam, room.customWords, room);
  clearGameTimers(room);
  resetVotes(room);
  room.currentWord = selectedEntry.word;
  room.currentMeaning = selectedEntry.meaning;
  room.currentHint = selectedEntry.hint;
  room.voteResult = null;
  room.players.forEach(p => {
    p.inGame = !p.disconnected;
    p.isAlive = p.inGame;
    p.isImposter = false;
  });
  // Shuffle actual participants, so an offline slot can never receive an imposter role.
  const shuffled = [...participants];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  shuffled.slice(0, count).forEach(p => { p.isImposter = true; });
  room.round = 1;
  room.phase = 'discussion';
  room.lastActive = Date.now();
  emitRoles(room, io);
  io.to(room.code).emit('game:phaseChanged', phasePayload(room));
}

function nextRound(room, io) {
  if (room.phase !== 'vote-result') return;
  clearGameTimers(room);
  resetVotes(room);
  room.voteResult = null;
  room.round += 1;
  room.phase = 'discussion';
  emitRoles(room, io);
  io.to(room.code).emit('game:phaseChanged', phasePayload(room));
}

function callVote(room, io) {
  if (room.phase !== 'discussion') throw new Error('Voting can only begin during discussion');
  clearGameTimers(room);
  resetVotes(room);
  room.phase = 'voting';
  const seconds = room.settings.votingTimerSeconds;
  if (seconds > 0) {
    room.phaseEndsAt = Date.now() + seconds * 1000;
    room.votingTimerRef = setTimeout(() => tallyVotes(room.code, io), seconds * 1000);
  }
  io.to(room.code).emit('game:phaseChanged', phasePayload(room));
}

function submitVote(room, voterSocketId, votedForId, io) {
  if (room.phase !== 'voting') throw new Error('Voting is closed');
  const voter = room.players.find(p => p.socketId === voterSocketId && !p.disconnected);
  if (!voter?.isAlive) throw new Error('Only living players can vote');
  if (voter.hasVoted) throw new Error('You have already voted');
  const target = room.players.find(p => p.id === votedForId && p.isAlive && !p.disconnected);
  if (!target || target.id === voter.id) throw new Error('Choose another connected, living player');
  voter.hasVoted = true;
  voter.vote = target.id;
  target.voteCount += 1;
  io.to(voter.socketId).emit('game:voteAccepted', { votedForId: target.id });
  io.to(room.code).emit('game:voteUpdate', { players: safePlayerList(room) });
  maybeCompleteVoting(room, io);
}

function maybeCompleteVoting(room, io) {
  if (room.phase !== 'voting') return;
  // Keep a disconnected player's seat during the grace period, but do not wait for their vote.
  const voters = room.players.filter(p => p.isAlive && !p.disconnected);
  if (voters.length && voters.every(p => p.hasVoted)) tallyVotes(room.code, io);
}

function tallyVotes(roomCode, io) {
  const room = rooms.get(roomCode);
  if (!room || room.phase !== 'voting') return;
  clearGameTimers(room);
  room.voteBreakdown = room.players.map(target => ({
    targetId: target.id,
    voters: room.players.filter(p => p.vote === target.id)
      .map(p => ({ id: p.id, name: p.name, color: p.color })),
  }));
  room.phase = 'proceeding';
  room.phaseEndsAt = Date.now() + 3000;
  io.to(roomCode).emit('game:phaseChanged', phasePayload(room));
  room.proceedingTimerRef = setTimeout(() => {
    if (rooms.get(roomCode) === room) finalizeVoteResult(room, io);
  }, 3000);
}

function revealedPlayers(room) {
  return safePlayerList(room).map(p => ({
    ...p,
    isImposter: room.players.find(player => player.id === p.id).isImposter,
  }));
}

function finishGame(room, io, winCondition, extra = {}) {
  clearGameTimers(room);
  room.phase = 'game-over';
  room.voteResult = {
    eliminated: null, tie: false, players: safePlayerList(room), winCondition,
    revealedPlayers: revealedPlayers(room), word: room.currentWord, ...extra,
  };
  io.to(room.code).emit('game:voteResult', room.voteResult);
}

function finalizeVoteResult(room, io) {
  if (room.phase !== 'proceeding') return;
  clearGameTimers(room);
  const alive = room.players.filter(p => p.isAlive);
  const maxVotes = Math.max(0, ...alive.map(p => p.voteCount));
  const top = maxVotes > 0 ? alive.filter(p => p.voteCount === maxVotes) : [];
  const eliminated = top.length === 1 ? top[0] : null;
  if (eliminated) eliminated.isAlive = false;
  const extra = {
    eliminated: eliminated ? {
      id: eliminated.id, name: eliminated.name, color: eliminated.color,
      wasImposter: eliminated.isImposter,
    } : null,
    tie: !eliminated,
  };
  const win = checkWinCondition(room);
  if (win) return finishGame(room, io, win, extra);
  room.phase = 'vote-result';
  room.phaseEndsAt = Date.now() + 3000;
  room.voteResult = { ...extra, players: safePlayerList(room), winCondition: null, timerSeconds: 3 };
  io.to(room.code).emit('game:voteResult', room.voteResult);
  room.nextRoundTimerRef = setTimeout(() => {
    if (rooms.get(room.code) === room) nextRound(room, io);
  }, 3000);
}

function checkWinCondition(room) {
  const imposters = room.players.filter(p => p.isAlive && p.isImposter).length;
  const crew = room.players.filter(p => p.isAlive && !p.isImposter).length;
  if (imposters === 0) return 'crewmates';
  if (imposters >= crew) return 'imposters';
  return null;
}

function submitWordGuess(room, socketId, guess, io) {
  if (!['discussion', 'voting'].includes(room.phase)) {
    throw new Error('Can only guess word during discussion or voting');
  }
  const player = room.players.find(p => p.socketId === socketId && !p.disconnected);
  if (!player?.isImposter || !player.isAlive) throw new Error('Only living imposters can guess the word');
  if (typeof guess !== 'string' || !guess.trim() || guess.length > 40) throw new Error('Enter a word of up to 40 characters');
  if (guess.trim().toLowerCase() === room.currentWord.trim().toLowerCase()) {
    finishGame(room, io, 'imposters', {
      guessedBy: { id: player.id, name: player.name, color: player.color, word: room.currentWord },
    });
  } else {
    io.to(player.socketId).emit('game:guessResult', {
      success: false, message: `"${guess.trim()}" is not the secret word. Try again.`,
    });
  }
}

function playAgain(room, io) {
  clearGameTimers(room);
  resetVotes(room);
  room.phase = 'lobby';
  room.round = 0;
  room.voteResult = null;
  room.currentWord = room.currentMeaning = room.currentHint = null;
  room.players.forEach(p => {
    p.isAlive = true;
    p.isImposter = false;
    p.inGame = false;
  });
  io.to(room.code).emit('game:phaseChanged', phasePayload(room));
}

module.exports = {
  startGame, nextRound, callVote, submitVote, tallyVotes, checkWinCondition, submitWordGuess,
  clearGameTimers, phasePayload, getRole, finishGame, maybeCompleteVoting, playAgain,
};
