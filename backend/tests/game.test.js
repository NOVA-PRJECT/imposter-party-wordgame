const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createRoom, joinRoom, deleteRoom, rooms, safePlayerList } = require('../serverModules/roomManager');
const game = require('../serverModules/gameManager');
const { getRandomWord } = require('../serverModules/utils/wordLoader');
const { validateSettings } = require('../serverModules/utils/settings');
const { sanitizeString } = require('../serverModules/utils/sanitizer');

function fixture(count = 5) {
  const { room } = createRoom('host', 'Host', 20);
  for (let i = 1; i < count; i++) joinRoom(room.code, `p${i}`, `Player ${i}`);
  const events = [];
  const io = { to: target => ({ emit: (event, payload) => events.push({ target, event, payload }) }) };
  return { room, io, events };
}
afterEach(() => { for (const code of rooms.keys()) deleteRoom(code); });

test('five connected players can start; roles stay private', () => {
  const { room, io, events } = fixture();
  game.startGame(room, io);
  assert.equal(room.phase, 'discussion');
  assert.equal(room.players.filter(p => p.isImposter).length, 1);
  assert.equal(events.filter(e => e.event === 'game:roleAssigned').length, 5);
  for (const player of safePlayerList(room)) {
    assert.equal(player.isImposter, undefined);
    assert.equal(player.reconnectToken, undefined);
    assert.equal(player.socketId, undefined);
  }
  const imposter = room.players.find(p => p.isImposter);
  assert.equal(events.find(e => e.target === imposter.socketId).payload.word, null);
});

for (const hintMode of [false, true]) {
  for (const meaningMode of [false, true]) {
    test(`private role cards respect hintMode=${hintMode} and meaningMode=${meaningMode}`, () => {
      const { room, io, events } = fixture();
      Object.assign(room.settings, { hintMode, meaningMode });
      game.startGame(room, io);
      for (const player of room.players) {
        const role = events.find(e => e.target === player.socketId && e.event === 'game:roleAssigned').payload;
        assert.equal(role.hint, player.isImposter && hintMode ? room.currentHint : null);
        assert.equal(role.meaning, !player.isImposter && meaningMode ? room.currentMeaning : null);
      }
    });
  }
}

test('offline slots never get a role; online players get the full imposter count', () => {
  const { room, io } = fixture(7);
  room.players[0].disconnected = true;
  room.settings.imposterCount = 2;
  for (let i = 0; i < 100; i++) {
    room.phase = 'lobby';
    game.startGame(room, io);
    assert.equal(room.players[0].isAlive, false);
    assert.equal(room.players[0].isImposter, false);
    assert.equal(game.getRole(room, room.players[0]), null);
    assert.equal(room.players.filter(p => !p.disconnected && p.isImposter).length, 2);
  }
});

test('start requires connected players and cannot restart a running game', () => {
  const { room, io } = fixture();
  room.players.slice(2).forEach(p => { p.disconnected = true; });
  assert.throws(() => game.startGame(room, io), /2 online/);
  room.players.forEach(p => { p.disconnected = false; });
  game.startGame(room, io);
  const word = room.currentWord;
  assert.throws(() => game.startGame(room, io), /already/);
  assert.equal(room.currentWord, word);
});

test('rejoin preserves host identity, vote targets and role across socket changes', () => {
  const { room, io } = fixture();
  game.startGame(room, io);
  game.callVote(room, io);
  game.submitVote(room, 'p1', 'host', io);
  const host = room.players[0];
  const oldRole = game.getRole(room, host);
  host.disconnected = true;
  const result = joinRoom(room.code, 'host-new', 'Host', host.reconnectToken);
  assert.equal(result.newPlayer.id, 'host');
  assert.equal(result.newPlayer.socketId, 'host-new');
  assert.equal(room.hostId, 'host');
  assert.equal(room.players[1].vote, 'host');
  assert.deepEqual(game.getRole(room, host), oldRole);
  assert.equal(room.players.length, 5);
});

test('same socket joining twice is idempotent; invalid tokens cannot create extra players', () => {
  const { room } = fixture();
  joinRoom(room.code, 'p1', 'Player 1');
  assert.equal(room.players.length, 5);
  assert.throws(() => joinRoom(room.code, 'another', 'Another', 'invalid'), /expired/);
  assert.equal(room.players.length, 5);
});

test('votes reject self, dead, offline and repeated votes without changing ballots', () => {
  const { room, io } = fixture();
  game.startGame(room, io);
  assert.throws(() => game.submitVote(room, 'host', 'p1', io), /closed/);
  game.callVote(room, io);
  assert.throws(() => game.submitVote(room, 'host', 'host', io), /another/);
  room.players[1].disconnected = true;
  assert.throws(() => game.submitVote(room, 'host', 'p1', io), /another/);
  room.players[2].isAlive = false;
  assert.throws(() => game.submitVote(room, 'p2', 'host', io), /living/);
  game.submitVote(room, 'host', 'p3', io);
  assert.throws(() => game.submitVote(room, 'host', 'p4', io), /already/);
  assert.equal(room.players[3].voteCount, 1);
  assert.equal(safePlayerList(room)[3].voteCount, 0);
});

test('untimed voting completes without waiting for disconnected players', () => {
  const { room, io } = fixture();
  room.settings.votingTimerSeconds = 0;
  game.startGame(room, io);
  room.players[4].disconnected = true;
  game.callVote(room, io);
  assert.equal(room.votingTimerRef, null);
  for (let i = 0; i < 4; i++) game.submitVote(room, room.players[i].socketId, room.players[(i + 1) % 4].id, io);
  assert.equal(room.phase, 'proceeding');
});

test('tally is idempotent and old timers cannot move a new game forward', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { room, io, events } = fixture();
  game.startGame(room, io);
  game.callVote(room, io);
  game.tallyVotes(room.code, io);
  game.tallyVotes(room.code, io);
  assert.equal(events.filter(e => e.event === 'game:phaseChanged' && e.payload.phase === 'proceeding').length, 1);
  game.finishGame(room, io, 'imposters');
  game.playAgain(room, io);
  game.startGame(room, io);
  game.callVote(room, io);
  game.tallyVotes(room.code, io);
  t.mock.timers.tick(3000);
  assert.equal(room.phase, 'vote-result');
  game.nextRound(room, io);
  assert.equal(room.round, 2);
  game.callVote(room, io);
  game.tallyVotes(room.code, io);
  t.mock.timers.tick(3000);
  assert.equal(room.phase, 'vote-result');
  assert.equal(room.round, 2);
});

test('tie/no votes eliminates nobody and advances with the same secret word', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { room, io } = fixture();
  game.startGame(room, io);
  const word = room.currentWord;
  game.callVote(room, io);
  game.tallyVotes(room.code, io);
  t.mock.timers.tick(3000);
  assert.equal(room.voteResult.tie, true);
  assert.equal(room.players.filter(p => p.isAlive).length, 5);
  t.mock.timers.tick(3000);
  assert.equal(room.phase, 'discussion');
  assert.equal(room.round, 2);
  assert.equal(room.currentWord, word);
});

test('eliminating the final imposter wins for the crew', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { room, io } = fixture();
  game.startGame(room, io);
  game.callVote(room, io);
  const imposter = room.players.find(p => p.isImposter);
  imposter.voteCount = 3;
  game.tallyVotes(room.code, io);
  t.mock.timers.tick(3000);
  assert.equal(room.voteResult.winCondition, 'crewmates');
  assert.equal(room.voteResult.revealedPlayers.length, 5);
  assert.equal(room.phase, 'game-over');
});

test('parity gives imposters the win', () => {
  const { room } = fixture(4);
  room.players[0].isImposter = true;
  room.players[1].isImposter = true;
  assert.equal(game.checkWinCondition(room), 'imposters');
});

test('correct guesses with punctuation work; crew and dead imposters cannot guess', () => {
  const { room, io } = fixture();
  game.startGame(room, io);
  room.currentWord = sanitizeString("King's Cross & Co.", 40);
  const imposter = room.players.find(p => p.isImposter);
  const crew = room.players.find(p => !p.isImposter);
  assert.throws(() => game.submitWordGuess(room, crew.socketId, room.currentWord, io), /imposters/);
  assert.throws(() => game.submitWordGuess(room, imposter.socketId, {}, io), /word/);
  game.callVote(room, io);
  game.submitWordGuess(room, imposter.socketId, " KING'S CROSS & CO. ", io);
  assert.equal(room.phase, 'game-over');
  assert.equal(room.votingTimerRef, null);
  assert.equal(room.voteResult.guessedBy.id, imposter.id);
});

test('custom-only draws always return a word and avoid immediate repeats', () => {
  const custom = ['One', 'Two'].map(word => ({ word, hint: 'Clue', meaning: '' }));
  const history = {};
  for (let i = 0; i < 100; i++) {
    const previous = history.lastWord;
    const result = getRandomWord(['custom_only'], custom, history);
    assert.ok(result?.word);
    assert.notEqual(result.word, previous);
    assert.equal(history.lastCategory, 'custom_only');
  }
  assert.throws(() => getRandomWord(['custom_only'], []), /Add custom words/);
});

test('custom and built-in packs alternate; selecting general means only general', () => {
  const history = {};
  for (let i = 0; i < 20; i++) {
    const previous = history.lastCategory;
    getRandomWord(['general', 'custom_only'], [{ word: 'Custom', hint: 'Clue' }], history);
    assert.notEqual(history.lastCategory, previous);
  }
  for (let i = 0; i < 20; i++) {
    const state = {};
    getRandomWord(['general'], [], state);
    assert.equal(state.lastCategory, 'general');
  }
});

test('settings only accept known fields and valid values', () => {
  const { room } = fixture();
  for (const imposterCount of [-1, 0, 1.5, '1', 2]) assert.throws(() => validateSettings(room, { imposterCount }));
  assert.throws(() => validateSettings(room, { selectedCategories: ['unknown'] }));
  assert.throws(() => validateSettings(room, { hintMode: 'false' }));
  assert.throws(() => validateSettings(room, { votingTimerSeconds: -1 }));
  assert.throws(() => validateSettings(room, { maxPlayers: 4 }));
  assert.deepEqual(validateSettings(room, { imposterCount: 1, injected: true }), { imposterCount: 1 });
});

test('twenty-player rooms have twenty distinct colors', () => {
  const { room } = fixture(20);
  assert.equal(new Set(room.players.map(p => p.color)).size, 20);
});
