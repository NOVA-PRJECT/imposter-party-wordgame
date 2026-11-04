import React, { StrictMode } from 'react';
import {
  renderHook,
  render,
  act,
  cleanup,
  screen,
} from '@testing-library/react';
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { useGame } from '../src/hooks/useGame';
import LobbyScreen from '../src/components/screens/LobbyScreen';
import DeadScreen from '../src/components/screens/DeadScreen';

const { socket } = vi.hoisted(() => {
  const listeners = new Map<string, Set<(...args: any[]) => void>>();
  const socket = {
    connected: true,
    id: 'transport-id',
    listeners,
    connect: vi.fn(),
    emit: vi.fn(),
    on: (event: string, listener: (...args: any[]) => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(listener);
    },
    off: (event: string, listener: (...args: any[]) => void) =>
      listeners.get(event)?.delete(listener),
    receive: (event: string, payload?: any) =>
      listeners.get(event)?.forEach((listener) => listener(payload)),
  };
  return { socket };
});
vi.mock('../src/lib/socket', () => ({ getSocket: () => socket }));
const session = {
  code: 'ABCDEF',
  reconnectToken: 'secret',
  playerName: 'Host',
};
function players() {
  return [
    {
      id: 'stable-id',
      name: 'Host',
      color: 'red',
      isHost: true,
      isAlive: true,
      disconnected: false,
      hasVoted: false,
      voteCount: 0,
    },
    {
      id: 'other',
      name: 'Other',
      color: 'blue',
      isHost: false,
      isAlive: true,
      disconnected: false,
      hasVoted: false,
      voteCount: 0,
    },
    {
      id: 'third',
      name: 'Third',
      color: 'green',
      isHost: false,
      isAlive: true,
      disconnected: false,
      hasVoted: false,
      voteCount: 0,
    },
  ];
}
function snapshot(extra: any = {}) {
  return {
    room: {
      code: session.code,
      myId: 'stable-id',
      phase: 'lobby',
      players: players(),
      settings: {
        maxPlayers: 10,
        imposterCount: 1,
        votingTimerSeconds: 10,
        wordCategory: 'general',
        selectedCategories: [],
        hintMode: false,
        meaningMode: false,
      },
      categories: [
        { id: 'general', label: 'General' },
        { id: 'animals', label: 'Animals' },
      ],
      customWords: [],
      ...extra,
    },
    reconnectToken: session.reconnectToken,
  };
}
const receive = (event: string, payload?: any) =>
  act(() => socket.receive(event, payload));
beforeEach(() => {
  vi.clearAllMocks();
  socket.listeners.clear();
  socket.connected = true;
  socket.id = 'transport-id';
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('room recovery and authoritative game state', () => {
  test('automatically restores a saved session after refresh and preserves the stable player ID', () => {
    sessionStorage.setItem('imposter_party_session', JSON.stringify(session));
    const { result } = renderHook(() => useGame());
    expect(socket.emit).toHaveBeenCalledWith('room:join', session);
    expect(result.current.connectionStatus).toBe('reconnecting');
    receive('room:joined', snapshot());
    expect(result.current.myId).toBe('stable-id');
    expect(result.current.isHost).toBe(true);
    expect(result.current.connectionStatus).toBe('connected');
  });
  test('network reconnect rejoins with the token, never a fresh duplicate player', () => {
    const { result } = renderHook(() => useGame());
    receive('room:created', snapshot());
    socket.connected = false;
    receive('disconnect');
    expect(result.current.connectionStatus).toBe('reconnecting');
    socket.id = 'new-transport';
    socket.connected = true;
    receive('connect');
    expect(socket.emit).toHaveBeenLastCalledWith('room:join', session);
    receive(
      'room:joined',
      snapshot({
        phase: 'voting',
        myRole: { isImposter: false, word: 'Volcano' },
        myVote: 'other',
        players: players().map((p) => ({
          ...p,
          hasVoted: p.id === 'stable-id',
        })),
        timerSeconds: 7,
      }),
    );
    expect(result.current.myVote).toBe('other');
    expect(result.current.myRole?.word).toBe('Volcano');
    expect(result.current.timer).toBe(7);
    expect(result.current.myId).toBe('stable-id');
  });
  test('recovered results include winner, word and identities', () => {
    const { result } = renderHook(() => useGame());
    const voteResult = {
      eliminated: null,
      tie: false,
      players: players(),
      winCondition: 'crewmates',
      word: 'Volcano',
      revealedPlayers: [],
    };
    receive('room:joined', snapshot({ phase: 'game-over', voteResult }));
    expect(result.current.phase).toBe('game-over');
    expect(result.current.voteResult?.winCondition).toBe('crewmates');
    expect(result.current.voteResult?.word).toBe('Volcano');
  });
  test('returning to a visible tab requests a complete room snapshot', () => {
    renderHook(() => useGame());
    receive('room:joined', snapshot());
    socket.emit.mockClear();
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(socket.emit).toHaveBeenLastCalledWith('room:join', session);
  });
  test('offline actions are not buffered and cannot affect a later round', () => {
    const { result } = renderHook(() => useGame());
    receive('room:joined', snapshot());
    socket.connected = false;
    receive('disconnect');
    socket.emit.mockClear();
    act(() => result.current.actions.submitVote('other'));
    expect(socket.emit).not.toHaveBeenCalled();
    expect(result.current.myVote).toBe(null);
  });
  test('votes lock only after server acceptance and reset when a target leaves', () => {
    const { result } = renderHook(() => useGame());
    receive('room:joined', snapshot({ phase: 'voting' }));
    act(() => result.current.actions.submitVote('other'));
    expect(result.current.myVote).toBe(null);
    receive('error', { message: 'Choose another player' });
    expect(result.current.myVote).toBe(null);
    receive('game:voteAccepted', { votedForId: 'other' });
    expect(result.current.myVote).toBe('other');
    receive('room:updated', {
      players: players().filter((p) => p.id !== 'other'),
    });
    expect(result.current.myVote).toBe(null);
  });
  test('host ownership comes from the new roster and can be revoked', () => {
    const { result } = renderHook(() => useGame());
    receive('room:joined', snapshot());
    receive('room:updated', {
      players: players().map((p) => ({ ...p, isHost: p.id === 'other' })),
    });
    expect(result.current.isHost).toBe(false);
  });
  test('new votes and replay clear stale progress, roles and guess results', () => {
    const { result } = renderHook(() => useGame());
    receive('room:joined', snapshot());
    receive('game:roleAssigned', { isImposter: true });
    receive('game:guessResult', { success: false, message: 'Wrong' });
    receive('game:voteAccepted', { votedForId: 'other' });
    receive('game:phaseChanged', { phase: 'voting', players: players() });
    expect(result.current.myVote).toBe(null);
    expect(result.current.voteProgress?.votedCount).toBe(0);
    expect(result.current.guessResult).toBe(null);
    receive('game:phaseChanged', { phase: 'lobby', players: players() });
    expect(result.current.myRole).toBe(null);
  });
  test('expired sessions return to home with a useful error', () => {
    const { result } = renderHook(() => useGame());
    receive('room:joined', snapshot());
    receive('error', { message: 'Room expired', code: 'SESSION_EXPIRED' });
    expect(sessionStorage.getItem('imposter_party_session')).toBe(null);
    expect(result.current.roomCode).toBe('');
    expect(result.current.error).toBe('Room expired');
    expect(result.current.connectionStatus).toBe('connected');
  });
  test('leaving while recovery is pending ignores a late join response', () => {
    const { result } = renderHook(() => useGame());
    act(() => result.current.actions.leaveRoom());
    receive('room:joined', snapshot());
    expect(result.current.roomCode).toBe('');
    expect(sessionStorage.getItem('imposter_party_session')).toBe(null);
    expect(socket.emit).toHaveBeenLastCalledWith('room:leave');
  });
  test('StrictMode leaves one listener per event and cleans all listeners on unmount', () => {
    const { unmount } = renderHook(() => useGame(), { wrapper: StrictMode });
    expect(socket.listeners.get('game:guessResult')?.size).toBe(1);
    expect(socket.listeners.get('connect')?.size).toBe(1);
    unmount();
    expect(
      [...socket.listeners.values()].every((listeners) => listeners.size === 0),
    ).toBe(true);
  });
  test('timers use a deadline and ignore server/phone clock differences', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useGame());
    receive('game:phaseChanged', {
      phase: 'voting',
      players: players(),
      timerSeconds: 10,
      serverTimestamp: Date.now() + 3600000,
    });
    expect(result.current.timer).toBe(10);
    act(() => vi.advanceTimersByTime(4500));
    expect(result.current.timer).toBe(6);
    receive('game:phaseChanged', { phase: 'discussion', players: players() });
    expect(result.current.timer).toBe(null);
  });
});

describe('game controls', () => {
  test('lobby displays the connected count separately and disables starting below three', () => {
    const { result } = renderHook(() => useGame());
    receive(
      'room:joined',
      snapshot({
        players: players().map((p) => ({
          ...p,
          disconnected: p.id === 'third',
        })),
      }),
    );
    render(<LobbyScreen gameState={result.current} />);
    expect(screen.getByText('2 online')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /Players 2 \/ 10/ }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'Need at least 3 players' })
        .hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.getByText(/1 reconnecting/)).toBeTruthy();
  });
  test('custom pack selection does not tick all built-in packs by array length', () => {
    const { result } = renderHook(() => useGame());
    receive(
      'room:joined',
      snapshot({
        settings: {
          ...snapshot().room.settings,
          selectedCategories: ['general', 'custom_only'],
        },
      }),
    );
    render(<LobbyScreen gameState={result.current} />);
    expect(screen.queryByText(/All 2 Packs/)).toBe(null);
  });
  test('an eliminated host can still call a vote', () => {
    const { result } = renderHook(() => useGame());
    receive(
      'room:joined',
      snapshot({
        phase: 'discussion',
        myRole: { isImposter: false, word: 'Volcano' },
      }),
    );
    render(<DeadScreen gameState={result.current} />);
    expect(screen.getByRole('button', { name: 'Call Vote' })).toBeTruthy();
  });
});
