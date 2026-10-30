const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { Server } = require('socket.io');
const { io: connect } = require('socket.io-client');
const { initSocketServer } = require('../lib/socketServer');
const { rooms, deleteRoom } = require('../serverModules/roomManager');

function waitFor(socket, event, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { socket.off(event, listener); reject(new Error(`Timed out waiting for ${event}`)); }, 5000);
    function listener(payload) {
      if (!predicate(payload)) return;
      clearTimeout(timeout);
      socket.off(event, listener);
      resolve(payload);
    }
    socket.on(event, listener);
  });
}
async function send(socket, event, data, response, predicate) {
  const result = waitFor(socket, response, predicate);
  if (data === undefined) socket.emit(event);
  else socket.emit(event, data);
  return result;
}
async function setup(t, count = 5, transport = 'websocket', disconnectGraceMs = 60000) {
  const http = createServer();
  const io = new Server(http);
  initSocketServer(io, { disconnectGraceMs });
  await new Promise(resolve => http.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${http.address().port}`;
  const clients = [];
  async function newClient() {
    const client = connect(url, { transports: [transport], forceNew: true, reconnection: false, autoConnect: false });
    clients.push(client);
    const connected = waitFor(client, 'connect');
    client.connect();
    await connected;
    return client;
  }
  t.after(async () => {
    clients.forEach(c => c.disconnect());
    await new Promise(resolve => io.close(resolve));
    for (const code of rooms.keys()) deleteRoom(code);
  });
  const host = await newClient();
  const created = await send(host, 'room:create', { playerName: 'Host' }, 'room:created');
  const sessions = [{ ...created, playerName: 'Host' }];
  for (let i = 1; i < count; i++) {
    const client = await newClient();
    sessions.push({ ...await send(client, 'room:join', { code: created.code, playerName: `P${i}` }, 'room:joined'), playerName: `P${i}` });
  }
  return { io, host, clients, sessions, room: rooms.get(created.code), newClient };
}

test('five real clients rejoin after network loss, then start successfully', async t => {
  const { host, clients, sessions, room } = await setup(t);
  const originalId = room.players[2].id;
  const offline = waitFor(host, 'room:updated', p => p.players.find(p => p.id === originalId)?.disconnected);
  clients[2].disconnect();
  await offline;
  const connected = waitFor(clients[2], 'connect');
  clients[2].connect();
  await connected;
  const joined = await send(clients[2], 'room:join', {
    code: room.code, reconnectToken: sessions[2].reconnectToken, playerName: 'P2',
  }, 'room:joined');
  assert.equal(joined.room.myId, originalId);
  assert.notEqual(clients[2].id, originalId);
  assert.equal(joined.room.players.filter(p => !p.disconnected).length, 5);
  const roles = clients.map(client => waitFor(client, 'game:roleAssigned'));
  await send(host, 'game:start', undefined, 'game:phaseChanged', p => p.phase === 'discussion');
  const assigned = await Promise.all(roles);
  assert.equal(assigned.filter(r => r.isImposter).length, 1);
  assert.equal(assigned.filter(r => r.word).length, 4);
});

test('host migrates immediately and returning host sees the correct authority', async t => {
  const { host, clients, sessions, room } = await setup(t);
  const migrated = waitFor(clients[1], 'room:hostMigrated');
  host.disconnect();
  const migration = await migrated;
  assert.equal(migration.newHostId, room.players[1].id);
  const connected = waitFor(host, 'connect');
  host.connect(); await connected;
  const joined = await send(host, 'room:join', { code: room.code, reconnectToken: sessions[0].reconnectToken }, 'room:joined');
  assert.equal(joined.room.players.filter(p => p.isHost).length, 1);
  assert.equal(joined.room.players.find(p => p.id === joined.room.myId).isHost, false);
  const error = await send(host, 'game:start', undefined, 'error');
  assert.match(error.message, /host/);
  await send(clients[1], 'game:start', undefined, 'game:phaseChanged', p => p.phase === 'discussion');
});

test('reconnect during voting restores private role, accepted ballot and remaining timer', async t => {
  const { host, clients, sessions, room } = await setup(t);
  await send(host, 'game:start', undefined, 'game:phaseChanged');
  await send(host, 'game:callVote', undefined, 'game:phaseChanged', p => p.phase === 'voting');
  const targetId = room.players[0].id;
  await send(clients[2], 'game:submitVote', { votedForId: targetId }, 'game:voteAccepted');
  const offline = waitFor(host, 'room:updated', p => p.players[2].disconnected);
  clients[2].disconnect(); await offline;
  const connected = waitFor(clients[2], 'connect');
  clients[2].connect(); await connected;
  const { room: snapshot } = await send(clients[2], 'room:join', {
    code: room.code, reconnectToken: sessions[2].reconnectToken,
  }, 'room:joined');
  assert.equal(snapshot.phase, 'voting');
  assert.equal(snapshot.myVote, targetId);
  assert.ok(snapshot.myRole);
  assert.ok(snapshot.timerSeconds > 0 && snapshot.timerSeconds <= 10);
  assert.equal(snapshot.players[2].hasVoted, true);
  assert.equal(snapshot.players[0].voteCount, 0);
});

test('untimed voting finishes after the last unvoted player disconnects', async t => {
  const { host, clients, room } = await setup(t, 3, 'polling');
  await send(host, 'room:updateSettings', { settings: { votingTimerSeconds: 0 } }, 'room:settingsUpdated');
  await send(host, 'game:start', undefined, 'game:phaseChanged');
  await send(host, 'game:callVote', undefined, 'game:phaseChanged', p => p.phase === 'voting');
  await send(clients[1], 'game:submitVote', { votedForId: room.players[0].id }, 'game:voteAccepted');
  const remaining = room.players.find(p => p.id !== room.players[0].id && !p.hasVoted);
  await send(host, 'game:submitVote', { votedForId: remaining.id }, 'game:voteAccepted');
  // Disconnect the last unvoted player: the server must not wait forever with the timer off.
  const proceeding = waitFor(host, 'game:phaseChanged', p => p.phase === 'proceeding');
  clients.find(c => c.id === remaining.socketId).disconnect();
  await proceeding;
  assert.equal(room.phase, 'proceeding');
});

test('leaving removes transport membership; a new room does not receive old room broadcasts', async t => {
  const { io, host, clients, room } = await setup(t);
  const departed = clients[2];
  const left = waitFor(host, 'room:updated', p => p.players.length === 4);
  departed.emit('room:leave'); await left;
  const created = await send(departed, 'room:create', { playerName: 'New Host' }, 'room:created');
  assert.notEqual(created.code, room.code);
  assert.equal(room.players.length, 4);
  assert.equal((await send(departed, 'room:join', { code: room.code, playerName: 'P2' }, 'error')).message, 'Leave your current room first');
  assert.deepEqual([...io.sockets.sockets.get(departed.id).rooms].sort(), [departed.id, created.code].sort());
});

test('invalid payloads and invalid settings return errors without crashing or corrupting state', async t => {
  const { host, room } = await setup(t);
  const error = await send(host, 'room:updateSettings', { settings: { imposterCount: -2 } }, 'error');
  assert.match(error.message, /whole number/);
  assert.equal(room.settings.imposterCount, 1);
  await send(host, 'room:editCustomWord', { index: '0' }, 'error');
  await send(host, 'game:submitVote', null, 'error');
  await send(host, 'game:start', undefined, 'game:phaseChanged', p => p.phase === 'discussion');
  await send(host, 'room:updateSettings', { settings: { hintMode: true } }, 'error');
  assert.equal(room.settings.hintMode, false);
  await send(host, 'game:start', undefined, 'error');
});

test('rejoining game-over restores the actual winner and revealed identities', async t => {
  const { host, clients, sessions, room } = await setup(t);
  await send(host, 'game:start', undefined, 'game:phaseChanged');
  const imposter = room.players.find(p => p.isImposter);
  const imposterClient = clients.find(c => c.id === imposter.socketId);
  const over = waitFor(host, 'game:voteResult');
  imposterClient.emit('game:guessWord', { guess: room.currentWord });
  const result = await over;
  assert.equal(result.winCondition, 'imposters');
  const index = 2;
  const offline = waitFor(host, 'room:updated', p => p.players[index].disconnected);
  clients[index].disconnect(); await offline;
  const connected = waitFor(clients[index], 'connect');
  clients[index].connect(); await connected;
  const { room: snapshot } = await send(clients[index], 'room:join', {
    code: room.code, reconnectToken: sessions[index].reconnectToken,
  }, 'room:joined');
  assert.equal(snapshot.phase, 'game-over');
  assert.equal(snapshot.voteResult.winCondition, 'imposters');
  assert.equal(snapshot.voteResult.revealedPlayers.length, 5);
  assert.equal(snapshot.voteResult.word, room.currentWord);
  const activeHost = clients.find(c => c.id === room.players.find(p => p.isHost).socketId);
  await send(activeHost, 'game:playAgain', undefined, 'game:phaseChanged', p => p.phase === 'lobby');
  assert.equal(room.voteResult, null);
  assert.equal(room.currentWord, null);
  assert.ok(room.players.every(p => p.isAlive && !p.isImposter && !p.hasVoted));
});

test('expired disconnects free the seat and reject stale recovery tokens', async t => {
  const { host, clients, sessions, room } = await setup(t, 5, 'websocket', 80);
  const removedId = room.players[2].id;
  const expired = waitFor(host, 'room:updated', p => p.players.length === 4);
  clients[2].disconnect(); await expired;
  assert.equal(room.players.some(p => p.id === removedId), false);
  const connected = waitFor(clients[2], 'connect');
  clients[2].connect(); await connected;
  const error = await send(clients[2], 'room:join', { code: room.code, reconnectToken: sessions[2].reconnectToken }, 'error');
  assert.equal(error.code, 'SESSION_EXPIRED');
  assert.equal(room.players.length, 4);
});

test('a permanently departed target unlocks affected ballots and removes their vote totals', async t => {
  const { host, clients, room } = await setup(t);
  await send(host, 'game:start', undefined, 'game:phaseChanged');
  await send(host, 'game:callVote', undefined, 'game:phaseChanged', p => p.phase === 'voting');
  const target = room.players.find(p => !p.isImposter && !p.isHost);
  const voter = room.players.find(p => p.id !== target.id && !p.isHost);
  await send(clients.find(c => c.id === voter.socketId), 'game:submitVote', { votedForId: target.id }, 'game:voteAccepted');
  const left = waitFor(host, 'room:updated', p => p.players.length === 4);
  clients.find(c => c.id === target.socketId).emit('room:leave'); await left;
  assert.equal(voter.hasVoted, false);
  assert.equal(voter.vote, null);
  assert.equal(room.players.reduce((sum, p) => sum + p.voteCount, 0), 0);
});

test('a replacement session evicts the previous socket and preserves stable host identity', async t => {
  const { io, host, newClient, sessions, room } = await setup(t);
  const replacement = await newClient();
  const replaced = waitFor(host, 'room:sessionReplaced');
  const { room: snapshot } = await send(replacement, 'room:join', { code: room.code, reconnectToken: sessions[0].reconnectToken }, 'room:joined');
  await replaced;
  assert.equal(snapshot.myId, room.hostId);
  assert.equal(room.players.length, 5);
  assert.equal(io.sockets.sockets.get(host.id).rooms.has(room.code), false);
  const error = await send(host, 'game:start', undefined, 'error');
  assert.match(error.message, /not in a room/);
  await send(replacement, 'game:start', undefined, 'game:phaseChanged');
});

test('proceeding and vote-result snapshots restore vote breakdown and results', async t => {
  const { host, clients, sessions, room } = await setup(t);
  await send(host, 'room:updateSettings', { settings: { votingTimerSeconds: 0 } }, 'room:settingsUpdated');
  await send(host, 'game:start', undefined, 'game:phaseChanged');
  await send(host, 'game:callVote', undefined, 'game:phaseChanged', p => p.phase === 'voting');
  const resultPromise = waitFor(host, 'game:voteResult');
  for (let i = 0; i < clients.length; i++) {
    await send(clients[i], 'game:submitVote', { votedForId: room.players[(i + 1) % clients.length].id }, 'game:voteAccepted');
  }
  assert.equal(room.phase, 'proceeding');
  const { room: proceeding } = await send(clients[2], 'room:join', { code: room.code, reconnectToken: sessions[2].reconnectToken }, 'room:joined');
  assert.equal(proceeding.phase, 'proceeding');
  assert.equal(proceeding.voteBreakdown.reduce((sum, p) => sum + p.voters.length, 0), 5);
  assert.ok(proceeding.timerSeconds > 0 && proceeding.timerSeconds <= 3);
  const result = await resultPromise;
  assert.equal(result.tie, true);
  const { room: snapshot } = await send(clients[2], 'room:join', { code: room.code, reconnectToken: sessions[2].reconnectToken }, 'room:joined');
  assert.equal(snapshot.phase, 'vote-result');
  assert.equal(snapshot.voteResult.tie, true);
  assert.ok(snapshot.timerSeconds > 0 && snapshot.timerSeconds <= 3);
});
