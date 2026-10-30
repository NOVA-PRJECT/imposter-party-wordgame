import { useState, useEffect, useRef } from 'react';
import { getSocket } from '@/lib/socket';
import { GameState, Player, RoomSettings, VoteResult, RoomSnapshot } from '@/types/game';

const SESSION_KEY = 'imposter_party_session';
interface Session { code: string; reconnectToken: string; playerName: string }
const initialState: GameState = {
  phase: 'lobby', roomCode: '', players: [], myId: '', myRole: null,
  settings: { maxPlayers: 10, imposterCount: 1, votingTimerSeconds: 10, wordCategory: 'general', selectedCategories: [], hintMode: false, meaningMode: false },
  isHost: false, myVote: null, voteProgress: null, voteResult: null, voteBreakdown: [],
  timer: null, categories: [], customWordCount: 0, customWords: [], error: null,
  guessResult: null, connectionStatus: 'connecting',
};

function readSession(): Session | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    return typeof session?.code === 'string' && typeof session?.reconnectToken === 'string' ? session : null;
  } catch { return null; }
}
const progress = (players: Player[]) => {
  const eligible = players.filter(p => p.isAlive && !p.disconnected);
  return { votedCount: eligible.filter(p => p.hasVoted).length, totalAlive: eligible.length };
};

export function useGame(initialRoomCode = '') {
  const [state, setState] = useState<GameState>({ ...initialState, roomCode: initialRoomCode });
  const sessionRef = useRef<Session | null>(null);
  const readyRef = useRef(false);
  const membershipWantedRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function saveSession(session: Session | null) {
    sessionRef.current = session;
    try {
      if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch { /* Reconnection still works in this tab when storage is unavailable. */ }
  }
  function stopTimer() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }
  function startTimer(seconds: number | null | undefined) {
    stopTimer();
    if (typeof seconds !== 'number') {
      setState(s => ({ ...s, timer: null }));
      return;
    }
    // Use a local deadline: server and phone clocks do not have to agree.
    const deadline = Date.now() + Math.max(0, seconds * 1000);
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setState(s => ({ ...s, timer: remaining }));
      if (!remaining) stopTimer();
    };
    timerRef.current = setInterval(tick, 250);
    tick();
  }

  useEffect(() => {
    const socket = getSocket();
    sessionRef.current = readSession();
    const onConnect = () => {
      const session = sessionRef.current;
      readyRef.current = !session;
      setState(s => ({ ...s, connectionStatus: session ? 'reconnecting' : 'connected', error: null }));
      if (session) socket.emit('room:join', session);
    };
    const onDisconnect = () => {
      readyRef.current = false;
      stopTimer();
      setState(s => ({ ...s, connectionStatus: 'reconnecting' }));
    };
    const acceptRoom = ({ room, reconnectToken }: { room: RoomSnapshot; reconnectToken: string }) => {
      if (!membershipWantedRef.current) {
        socket.emit('room:leave');
        return;
      }
      const myId = room.myId;
      const me = room.players.find((p: Player) => p.id === myId);
      saveSession({ code: room.code, reconnectToken, playerName: me?.name || '' });
      readyRef.current = true;
      setState({
        ...initialState, phase: room.phase || 'lobby', roomCode: room.code,
        players: room.players, myId, myRole: room.myRole ?? null,
        settings: room.settings, categories: room.categories,
        customWords: room.customWords ?? [], customWordCount: room.customWords?.length ?? 0,
        isHost: Boolean(me?.isHost), myVote: room.myVote ?? null,
        voteResult: room.voteResult ?? null, voteBreakdown: room.voteBreakdown ?? [],
        voteProgress: progress(room.players), connectionStatus: 'connected',
      });
      startTimer(room.timerSeconds);
    };
    const onPlayers = ({ players }: { players: Player[] }) => {
      setState(s => ({
        ...s, players, isHost: Boolean(players.find(p => p.id === s.myId)?.isHost),
        voteProgress: progress(players),
        myVote: players.find(p => p.id === s.myId)?.hasVoted && players.some(p => p.id === s.myVote) ? s.myVote : null,
      }));
    };
    const onPhase = ({ phase, players, timerSeconds, voteBreakdown }: any) => {
      setState(s => ({
        ...s, phase, players: players ?? s.players,
        isHost: Boolean((players ?? s.players).find((p: Player) => p.id === s.myId)?.isHost),
        myRole: phase === 'lobby' ? null : s.myRole,
        myVote: ['lobby', 'discussion', 'voting'].includes(phase) ? null : s.myVote,
        voteProgress: progress(players ?? s.players), voteResult: null,
        voteBreakdown: voteBreakdown ?? [], guessResult: null, error: null,
      }));
      startTimer(timerSeconds);
    };
    const onResult = (result: VoteResult) => {
      setState(s => ({ ...s, phase: result.winCondition ? 'game-over' : 'vote-result', players: result.players, voteResult: result, timer: null, guessResult: null }));
      startTimer(result.winCondition ? null : result.timerSeconds);
    };
    const onError = ({ message, code }: { message: string; code?: string }) => {
      if (code === 'SESSION_EXPIRED') {
        saveSession(null);
        readyRef.current = socket.connected;
        stopTimer();
        setState({ ...initialState, connectionStatus: socket.connected ? 'connected' : 'reconnecting', error: message });
      } else setState(s => ({ ...s, error: message }));
    };
    const onReplaced = () => {
      membershipWantedRef.current = false;
      saveSession(null);
      stopTimer();
      setState({ ...initialState, connectionStatus: 'connected', error: 'Your player session was opened in another tab.' });
    };
    const listeners: Record<string, (...args: any[]) => void> = {
      connect: onConnect, disconnect: onDisconnect,
      'room:created': acceptRoom, 'room:joined': acceptRoom, 'room:updated': onPlayers,
      'room:settingsUpdated': ({ settings }) => setState(s => ({ ...s, settings, error: null })),
      'room:customWordsUpdated': ({ customWords, count }) => setState(s => ({ ...s, customWords, customWordCount: count, error: null })),
      'room:hostMigrated': ({ newHostId }) => setState(s => ({ ...s, isHost: newHostId === s.myId })),
      'room:sessionReplaced': onReplaced,
      'game:roleAssigned': myRole => setState(s => ({ ...s, myRole, guessResult: null })),
      'game:phaseChanged': onPhase, 'game:voteUpdate': onPlayers,
      'game:voteAccepted': ({ votedForId }) => setState(s => ({ ...s, myVote: votedForId, error: null })),
      'game:voteResult': onResult,
      'game:guessResult': guessResult => setState(s => ({ ...s, guessResult })),
      error: onError,
      connect_error: () => setState(s => ({ ...s, connectionStatus: 'reconnecting', error: 'Cannot reach the game server. Retrying connection...' })),
    };
    Object.entries(listeners).forEach(([event, listener]) => socket.on(event, listener));
    // On mobile, resume the transport and restore the room after returning from the background.
    const resume = () => {
      if (document.visibilityState === 'hidden') return;
      if (!socket.connected) socket.connect();
      else if (sessionRef.current) {
        readyRef.current = false;
        setState(s => ({ ...s, connectionStatus: 'reconnecting' }));
        socket.emit('room:join', sessionRef.current);
      }
    };
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    if (socket.connected) onConnect();
    else socket.connect();
    return () => {
      Object.entries(listeners).forEach(([event, listener]) => socket.off(event, listener));
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
      stopTimer();
    };
  }, []);

  const socket = getSocket();
  function emit(event: string, data?: unknown) {
    if (!socket.connected || !readyRef.current) {
      setState(s => ({ ...s, error: 'Reconnecting to the room. Please try again when connected.' }));
      if (!socket.connected) socket.connect();
      return;
    }
    if (data === undefined) socket.emit(event);
    else socket.emit(event, data);
  }
  const actions = {
    createRoom: (playerName: string, maxPlayers = 10) => {
      membershipWantedRef.current = true;
      emit('room:create', { playerName, maxPlayers });
    },
    joinRoom: (code: string, playerName: string) => {
      membershipWantedRef.current = true;
      const session = sessionRef.current;
      emit('room:join', { code, playerName, reconnectToken: session?.code === code.toUpperCase() ? session.reconnectToken : undefined });
    },
    startGame: () => emit('game:start'), callVote: () => emit('game:callVote'),
    submitVote: (votedForId: string) => emit('game:submitVote', { votedForId }),
    nextRound: () => emit('game:nextRound'), playAgain: () => emit('game:playAgain'),
    updateSettings: (settings: Partial<RoomSettings>) => emit('room:updateSettings', { settings }),
    addCustomWord: (word: string, meaning: string, hint: string) => emit('room:addCustomWord', { word, meaning, hint }),
    editCustomWord: (index: number, word: string, meaning: string, hint: string) => emit('room:editCustomWord', { index, word, meaning, hint }),
    deleteCustomWord: (index: number) => emit('room:deleteCustomWord', { index }),
    changeColor: (colorId: string) => emit('player:colorChange', { colorId }),
    guessWord: (guess: string) => emit('game:guessWord', { guess }),
    leaveRoom: () => {
      membershipWantedRef.current = false;
      saveSession(null);
      stopTimer();
      if (socket.connected) socket.emit('room:leave');
      readyRef.current = socket.connected;
      setState({ ...initialState, connectionStatus: socket.connected ? 'connected' : 'reconnecting' });
    },
    clearGuessResult: () => setState(s => ({ ...s, guessResult: null })),
    clearError: () => setState(s => ({ ...s, error: null })),
  };
  return { ...state, actions };
}
