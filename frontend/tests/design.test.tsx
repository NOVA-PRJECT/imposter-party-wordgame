import React from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { GameView } from '../src/types/game';
import HomeScreen from '../src/components/screens/HomeScreen';
import LobbyScreen from '../src/components/screens/LobbyScreen';
import VotingScreen from '../src/components/screens/VotingScreen';
import DiscussionScreen from '../src/components/screens/DiscussionScreen';
import RoleCard from '../src/components/ui/RoleCard';
import Dialog from '../src/components/ui/Dialog';
import CustomWordsEditor from '../src/components/ui/CustomWordsEditor';

function game(overrides: Partial<GameView> = {}): GameView {
  return {
    connectionStatus: 'connected',
    phase: 'lobby',
    roomCode: 'ABC123',
    myId: 'me',
    isHost: true,
    players: [
      {
        id: 'me',
        name: 'Alex',
        color: 'red',
        isAlive: true,
        isHost: true,
        disconnected: false,
        hasVoted: false,
        voteCount: 0,
      },
      {
        id: 'bea',
        name: 'Bea',
        color: 'blue',
        isAlive: true,
        isHost: false,
        disconnected: false,
        hasVoted: false,
        voteCount: 0,
      },
      {
        id: 'sam',
        name: 'Sam',
        color: 'green',
        isAlive: true,
        isHost: false,
        disconnected: false,
        hasVoted: false,
        voteCount: 0,
      },
    ],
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
    myRole: {
      isImposter: false,
      word: 'Volcano',
      meaning: 'A mountain',
      hint: null,
      fellowImposters: [],
    },
    myVote: null,
    voteProgress: null,
    voteBreakdown: [],
    voteResult: null,
    timer: null,
    customWords: [],
    customWordCount: 0,
    error: null,
    actions: Object.fromEntries(
      [
        'createRoom',
        'joinRoom',
        'startGame',
        'callVote',
        'submitVote',
        'nextRound',
        'playAgain',
        'updateSettings',
        'addCustomWord',
        'editCustomWord',
        'deleteCustomWord',
        'changeColor',
        'guessWord',
        'leaveRoom',
        'clearError',
        'clearGuessResult',
      ].map((name) => [name, vi.fn()]),
    ) as unknown as GameView['actions'],
    ...overrides,
  };
}
beforeEach(() => {
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test('invite links open the join flow with a valid code and submit the actual alias', () => {
  window.history.replaceState(null, '', '/?room=abc123');
  const state = game();
  render(<HomeScreen gameState={state} />);
  expect(screen.getByLabelText(/Room code/).getAttribute('value')).toBe(
    'ABC123',
  );
  fireEvent.change(screen.getByLabelText(/What should we call you/), {
    target: { value: '  Jordan  ' },
  });
  fireEvent.click(screen.getByRole('button', { name: /Join the party/ }));
  expect(state.actions.joinRoom).toHaveBeenCalledWith('ABC123', 'Jordan');
  expect(state.actions.createRoom).not.toHaveBeenCalled();
});

test('private role content is absent until revealed and hides on returning to the background', () => {
  render(<RoleCard role={game().myRole} />);
  expect(screen.queryByText('Volcano')).toBeNull();
  fireEvent.keyDown(screen.getByRole('button', { name: /Swipe up to reveal/ }), { key: 'ArrowUp' });
  expect(screen.getByText('Volcano')).toBeTruthy();
  fireEvent.keyUp(screen.getByRole('button', { name: /Swipe up to reveal/ }), { key: 'ArrowUp' });
  expect(screen.queryByText('Volcano')).toBeNull();
  fireEvent.keyDown(screen.getByRole('button', { name: /Swipe up to reveal/ }), { key: 'ArrowUp' });
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(screen.queryByText('Volcano')).toBeNull();
});

test('the cover follows the held finger in both directions and closes on every release', () => {
  render(<RoleCard role={game().myRole} />);
  const cover = screen.getByRole('button', { name: /Swipe up to reveal/ });
  // jsdom lacks pointer capture and PointerEvent coordinates.
  cover.setPointerCapture = vi.fn();
  const pointer = (type: string, y: number, x = 20) =>
    fireEvent(cover, Object.assign(new MouseEvent(type, {
      bubbles: true, clientX: x, clientY: y,
    }), { pointerId: 1 }));
  pointer('pointerdown', 200);
  pointer('pointerup', 200);
  fireEvent.click(cover, { detail: 1 });
  expect(screen.queryByText('Volcano')).toBeNull();
  pointer('pointerdown', 200);
  pointer('pointermove', 180);
  expect(cover.style.transform).toContain('-20px');
  pointer('pointerup', 180);
  expect(screen.queryByText('Volcano')).toBeNull();
  pointer('pointerdown', 200);
  pointer('pointermove', 100);
  pointer('pointercancel', 100);
  expect(screen.queryByText('Volcano')).toBeNull();
  pointer('pointerdown', 200);
  pointer('pointerup', 110, 170);
  expect(screen.queryByText('Volcano')).toBeNull();
  pointer('pointerdown', 200);
  pointer('pointermove', 0);
  expect(screen.getByText('Volcano')).toBeTruthy();
  expect(cover.style.transform).toContain('-200px');
  pointer('pointermove', 100);
  expect(cover.style.transform).toContain('-100px');
  pointer('pointerup', 100);
  expect(screen.queryByText('Volcano')).toBeNull();
});

test('dialogs trap keyboard focus, close with Escape and restore the trigger focus', () => {
  const close = vi.fn();
  const trigger = document.createElement('button');
  document.body.appendChild(trigger);
  trigger.focus();
  const { unmount } = render(
    <Dialog title="Your move" onClose={close}>
      <button type="button">Last action</button>
    </Dialog>,
  );
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Close dialog' }),
  );
  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Last action' }),
  );
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Close dialog' }),
  );
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(close).toHaveBeenCalledOnce();
  unmount();
  expect(document.activeElement).toBe(trigger);
  trigger.remove();
});

test('the host confirms before opening timed voting', () => {
  const state = game({ phase: 'discussion' });
  render(<DiscussionScreen gameState={state} />);
  fireEvent.click(screen.getByRole('button', { name: /Ready to vote/ }));
  expect(state.actions.callVote).not.toHaveBeenCalled();
  expect(screen.getByText(/Players have 10 seconds/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Start voting/ }));
  expect(state.actions.callVote).toHaveBeenCalledOnce();
});

test('voting requires selecting then confirming a connected suspect and prevents duplicate submissions', () => {
  const state = game({ phase: 'voting', timer: 10 });
  render(<VotingScreen gameState={state} />);
  expect(
    screen
      .getByRole('button', { name: /Confirm vote/ })
      .hasAttribute('disabled'),
  ).toBe(true);
  fireEvent.click(
    screen.getByRole('button', { name: 'Bea, select as suspect' }),
  );
  expect(state.actions.submitVote).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Confirm vote/ }));
  expect(state.actions.submitVote).toHaveBeenCalledWith('bea');
  fireEvent.click(screen.getByRole('button', { name: /Sending vote/ }));
  expect(state.actions.submitVote).toHaveBeenCalledOnce();
});

test('a target disconnecting after selection disables confirmation without locking a vote', () => {
  const state = game({ phase: 'voting' });
  const { rerender } = render(<VotingScreen gameState={state} />);
  fireEvent.click(
    screen.getByRole('button', { name: 'Bea, select as suspect' }),
  );
  rerender(
    <VotingScreen
      gameState={{
        ...state,
        players: state.players.map((player) => ({
          ...player,
          disconnected: player.id === 'bea',
        })),
      }}
    />,
  );
  expect(
    screen
      .getByRole('button', { name: /Confirm vote/ })
      .hasAttribute('disabled'),
  ).toBe(true);
  expect(state.actions.submitVote).not.toHaveBeenCalled();
});

test('players cannot edit host settings, and an invalid imposter count can be corrected in one tap', () => {
  const state = game();
  const { rerender } = render(
    <LobbyScreen gameState={{ ...state, isHost: false }} />,
  );
  expect(
    screen.queryByRole('button', { name: 'Decrease imposters' }),
  ).toBeNull();
  expect(screen.queryByRole('button', { name: /Start the game/ })).toBeNull();
  rerender(
    <LobbyScreen
      gameState={{
        ...state,
        settings: { ...state.settings, imposterCount: 4 },
      }}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Decrease imposters' }));
  expect(state.actions.updateSettings).toHaveBeenCalledWith({
    imposterCount: 1,
  });
});

test.each([
  ['Hint mode', 'hintMode'],
  ['Meaning mode', 'meaningMode'],
] as const)('%s is visible in the lobby and only the host can toggle it', (name, key) => {
  const state = game();
  const { rerender } = render(<LobbyScreen gameState={state} />);
  const control = screen.getByRole('checkbox', { name: new RegExp(name) }) as HTMLInputElement;
  expect(control.closest('details')).toBeNull();
  expect(control.checked).toBe(false);
  fireEvent.click(control);
  expect(state.actions.updateSettings).toHaveBeenLastCalledWith({ [key]: true });

  const enabled = { ...state, settings: { ...state.settings, [key]: true } };
  rerender(<LobbyScreen gameState={enabled} />);
  fireEvent.click(control);
  expect(state.actions.updateSettings).toHaveBeenLastCalledWith({ [key]: false });
  rerender(<LobbyScreen gameState={{ ...enabled, isHost: false }} />);
  expect(control.checked).toBe(true);
  expect(control.disabled).toBe(true);
});

test('custom word drafts survive server errors and clear only after the saved pack arrives', () => {
  const state = game();
  const { rerender } = render(
    <CustomWordsEditor gameState={state} onClose={vi.fn()} />,
  );
  fireEvent.change(screen.getByLabelText('Secret word'), {
    target: { value: 'Moonwalk' },
  });
  fireEvent.change(screen.getByLabelText('One-word hint'), {
    target: { value: 'Dance' },
  });
  rerender(
    <CustomWordsEditor
      gameState={{ ...state, customWords: [] }}
      onClose={vi.fn()}
    />,
  );
  expect((screen.getByLabelText('Secret word') as HTMLInputElement).value).toBe(
    'Moonwalk',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Add word' }));
  expect(state.actions.addCustomWord).toHaveBeenCalledWith(
    'Moonwalk',
    '',
    'Dance',
  );
  rerender(
    <CustomWordsEditor
      gameState={{ ...state, error: 'Try again' }}
      onClose={vi.fn()}
    />,
  );
  expect((screen.getByLabelText('Secret word') as HTMLInputElement).value).toBe(
    'Moonwalk',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Add word' }));
  rerender(
    <CustomWordsEditor
      gameState={{
        ...state,
        customWords: [{ word: 'Moonwalk', hint: 'Dance', meaning: '' }],
      }}
      onClose={vi.fn()}
    />,
  );
  expect((screen.getByLabelText('Secret word') as HTMLInputElement).value).toBe(
    '',
  );
});

test('hidden imposter cards and voting controls do not disclose the role', () => {
  const state = game({
    phase: 'discussion',
    myRole: {
      isImposter: true,
      word: null,
      meaning: null,
      hint: 'Lava',
      fellowImposters: [],
    },
  });
  const { unmount } = render(<DiscussionScreen gameState={state} />);
  expect(
    screen.queryByRole('button', { name: /Guess the secret word/ }),
  ).toBeNull();
  fireEvent.keyDown(screen.getByRole('button', { name: /Swipe up to reveal/ }), { key: 'ArrowUp' });
  expect(
    screen.getByRole('button', { name: /Guess the secret word/ }),
  ).toBeTruthy();
  unmount();
  render(<VotingScreen gameState={{ ...state, phase: 'voting' }} />);
  expect(
    screen.queryByRole('button', { name: /Guess the secret word/ }),
  ).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'View my private card' }));
  fireEvent.keyDown(screen.getByRole('button', { name: /Swipe up to reveal/ }), { key: 'ArrowUp' });
  fireEvent.click(
    screen.getByRole('button', { name: /Guess the secret word/ }),
  );
  expect(
    screen.getByRole('dialog', { name: 'Think you know the word?' }),
  ).toBeTruthy();
});

test('room setup tabs support keyboard selection and preserve the alias', () => {
  render(<HomeScreen gameState={game()} />);
  fireEvent.change(screen.getByLabelText(/What should we call you/), {
    target: { value: 'Taylor' },
  });
  fireEvent.keyDown(screen.getByRole('tab', { name: 'Host a room' }), {
    key: 'ArrowRight',
  });
  expect(
    screen
      .getByRole('tab', { name: 'Join a room' })
      .getAttribute('aria-selected'),
  ).toBe('true');
  expect(
    (screen.getByLabelText(/What should we call you/) as HTMLInputElement)
      .value,
  ).toBe('Taylor');
  expect(document.activeElement).toBe(
    screen.getByRole('tab', { name: 'Join a room' }),
  );
});
