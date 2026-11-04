import React, { useEffect, useState } from 'react';
import { ArrowRight, MessageCircle, Target, Vote } from 'lucide-react';
import { GameView } from '@/types/game';
import Button from '@/components/ui/Button';
import RoleCard from '@/components/ui/RoleCard';
import PhaseHeader from '@/components/ui/PhaseHeader';
import PlayerCard from '@/components/ui/PlayerCard';
import Dialog from '@/components/ui/Dialog';
import GuessWordDialog from '@/components/ui/GuessWordDialog';
import { playNewRound, playRoleReveal } from '@/lib/audioManager';
export default function DiscussionScreen({
  gameState,
}: {
  gameState: GameView;
}) {
  const { players, myRole, myId, isHost, actions } = gameState;
  const [dialog, setDialog] = useState<'vote' | 'guess' | null>(null);
  const alive = players.filter((p) => p.isAlive);
  useEffect(() => {
    playNewRound();
    playRoleReveal();
  }, []);
  return (
    <div className="game-page">
      <PhaseHeader
        step={1}
        label="THE DISCUSSION"
        title="Keep a straight face."
        description="Give your clues out loud. Someone’s making theirs up."
        aside={
          <span className="badge">
            <MessageCircle size={14} /> {alive.length} still in
          </span>
        }
      />
      <div className="discussion-grid">
        <RoleCard
          role={gameState.connectionStatus === 'connected' ? myRole : null}
          onGuess={() => {
            actions.clearGuessResult();
            setDialog('guess');
          }}
        />
        <div className="stack">
          <section className="panel discussion-instructions">
            <span className="eyebrow">THE ART OF A GOOD BLUFF</span>
            <h2>
              Say a little.
              <br /> Listen a lot.
            </h2>
            <p className="muted">
              Go around the room and give a subtle clue. Ask a question or two.
              Who sounds a little too convincing?
            </p>
            <div className="note">
              <MessageCircle size={20} />
              <p>
                Don’t say the secret word. The imposters can guess it to steal
                the win.
              </p>
            </div>
          </section>
          <section className="panel">
            <div className="section-heading">
              <h3>Still at the table</h3>
              <span className="badge">{alive.length}</span>
            </div>
            <div className="compact-roster">
              {alive.map((player) => (
                <PlayerCard
                  key={player.id}
                  player={player}
                  isMe={player.id === myId}
                />
              ))}
            </div>
          </section>
          <div className="stack action-area">
            {isHost ? (
              <>
                <Button fullWidth onClick={() => setDialog('vote')}>
                  <Vote size={18} /> Ready to vote? <ArrowRight size={18} />
                </Button>
                <p className="small muted center">
                  As host, you decide when the group has heard enough.
                </p>
              </>
            ) : (
              <div className="waiting-host">
                <span className="status-dot" /> Your host will call the vote.
              </div>
            )}
          </div>
        </div>
      </div>
      {dialog === 'vote' && (
        <Dialog
          title="Time to compare alibis?"
          description="Everyone still in the game will choose a suspect on their phone."
          onClose={() => setDialog(null)}
        >
          <div className="note">
            <Vote size={21} />
            <p>
              {gameState.settings.votingTimerSeconds
                ? `Players have ${gameState.settings.votingTimerSeconds} seconds to cast their vote.`
                : 'No timer. Voting ends once all connected players have voted.'}
            </p>
          </div>
          <div className="button-row">
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Keep talking
            </Button>
            <Button
              onClick={() => {
                setDialog(null);
                actions.callVote();
              }}
            >
              Start voting <ArrowRight size={17} />
            </Button>
          </div>
        </Dialog>
      )}
      {dialog === 'guess' && (
        <GuessWordDialog
          gameState={gameState}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
