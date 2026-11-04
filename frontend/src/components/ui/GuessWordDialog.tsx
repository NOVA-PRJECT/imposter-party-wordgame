import React, { useState } from 'react';
import { ArrowRight, Target } from 'lucide-react';
import { GameView } from '@/types/game';
import Dialog from './Dialog';
import Button from './Button';
export default function GuessWordDialog({
  gameState,
  onClose,
}: {
  gameState: GameView;
  onClose: () => void;
}) {
  const [guess, setGuess] = useState('');
  return (
    <Dialog
      title="Think you know the word?"
      description="An exact guess wins the game for the imposters. Spelling matters; capitalization doesn’t."
      onClose={onClose}
    >
      <div className="note">
        <Target size={20} />
        <p>
          Make your move when you’re ready. Your guess stays private unless it
          wins.
        </p>
      </div>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (guess.trim()) {
            gameState.actions.clearGuessResult();
            gameState.actions.guessWord(guess.trim());
          }
        }}
      >
        <label className="field">
          <span>The secret word</span>
          <input
            autoFocus
            value={guess}
            onChange={(event) => setGuess(event.target.value)}
            maxLength={40}
            placeholder="What’s your best guess?"
            required
            autoComplete="off"
          />
        </label>
        {gameState.guessResult && (
          <p className="field-error" role="status">
            {gameState.guessResult.message}
          </p>
        )}
        <Button type="submit" fullWidth disabled={!guess.trim()}>
          Submit guess <ArrowRight size={18} />
        </Button>
      </form>
    </Dialog>
  );
}
