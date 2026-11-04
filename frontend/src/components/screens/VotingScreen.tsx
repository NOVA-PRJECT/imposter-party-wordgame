import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Lock, Target } from 'lucide-react';
import { GameView } from '@/types/game';
import PhaseHeader from '@/components/ui/PhaseHeader';
import VotePlayerCard from '@/components/ui/VotePlayerCard';
import Button from '@/components/ui/Button';
import GuessWordDialog from '@/components/ui/GuessWordDialog';
import Dialog from '@/components/ui/Dialog';
import RoleCard from '@/components/ui/RoleCard';
import { playVoteCast } from '@/lib/audioManager';
export default function VotingScreen({ gameState }: { gameState: GameView }) {
  const {
    phase,
    players,
    myId,
    myRole,
    myVote,
    timer,
    voteBreakdown,
    actions,
  } = gameState;
  const [selected, setSelected] = useState<string | null>(null);
  const [privateDialog, setPrivateDialog] = useState<'role' | 'guess' | null>(
    null,
  );
  const [pending, setPending] = useState(false);
  const me = players.find((player) => player.id === myId);
  const proceeding = phase === 'proceeding';
  const hasVoted = Boolean(me?.hasVoted || myVote);
  const eligible = players.filter(
    (player) => player.isAlive && !player.disconnected,
  );
  const voted = eligible.filter((player) => player.hasVoted).length;
  const target = players.find(
    (player) =>
      player.id === selected &&
      player.isAlive &&
      !player.disconnected &&
      player.id !== myId,
  );
  useEffect(() => {
    setPending(false);
  }, [gameState.error, myVote, me?.hasVoted]);
  useEffect(() => {
    if (!pending) return;
    const timeout = setTimeout(() => setPending(false), 5000);
    return () => clearTimeout(timeout);
  }, [pending]);
  useEffect(() => {
    if (proceeding) setPrivateDialog(null);
  }, [proceeding]);
  return (
    <div className="game-page">
      <PhaseHeader
        step={2}
        label={proceeding ? 'THE VOTES ARE IN' : 'THE MOMENT OF TRUTH'}
        title={proceeding ? 'Let’s see those alibis.' : 'Who’s bluffing?'}
        description={
          proceeding
            ? 'The table has spoken. Your suspect is about to be revealed.'
            : 'Choose your suspect. Your vote is final once it’s confirmed.'
        }
        aside={
          <div
            className={`voting-clock ${timer !== null && timer <= 5 ? 'is-urgent' : ''}`}
          >
            <Clock size={20} />
            <span>{timer === null ? 'No timer' : `${timer}s`}</span>
          </div>
        }
      />
      <div className="voting-summary">
        <span>
          {proceeding ? (
            <>
              <CheckCircle2 size={16} /> Voting closed
            </>
          ) : (
            <>
              <Lock size={15} /> Votes stay private until the reveal
            </>
          )}
        </span>
        <strong>
          {voted}
          <span> / {eligible.length} voted</span>
        </strong>
      </div>
      <div
        className="vote-progress-track"
        aria-label={`${voted} of ${eligible.length} players have voted`}
      >
        <span
          style={{
            width: `${eligible.length ? (voted / eligible.length) * 100 : 0}%`,
          }}
        />
      </div>
      <div className="vote-grid">
        {players.map((player) => (
          <VotePlayerCard
            key={player.id}
            player={player}
            isMe={player.id === myId}
            hasVoted={hasVoted || pending}
            isVotedByMe={myVote === player.id}
            isSelected={selected === player.id}
            isProceeding={proceeding}
            voters={
              voteBreakdown.find((item) => item.targetId === player.id)?.voters
            }
            onSelect={(id) => {
              if (!hasVoted && !pending && !proceeding)
                setSelected(id === selected ? null : id);
            }}
          />
        ))}
      </div>
      <div className="vote-action-bar" aria-live="polite">
        {proceeding ? (
          <div className="vote-status">
            <CheckCircle2 />
            <div>
              <strong>Every vote tells a story.</strong>
              <p>
                Revealing the result{timer === null ? '…' : ` in ${timer}s…`}
              </p>
            </div>
          </div>
        ) : hasVoted ? (
          <div className="vote-status">
            <CheckCircle2 />
            <div>
              <strong>Your vote is in.</strong>
              <p>Watch the room. Someone knows something.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="vote-status">
              <div className="selection-dot" />
              <div>
                <strong>
                  {target
                    ? `Suspecting ${target.name}?`
                    : 'Trust your instinct.'}
                </strong>
                <p>
                  {target
                    ? 'Confirm to lock in your vote.'
                    : 'Tap a player, then confirm your choice.'}
                </p>
              </div>
            </div>
            <Button
              disabled={!target || pending}
              onClick={() => {
                if (target) {
                  playVoteCast();
                  setPending(true);
                  actions.submitVote(target.id);
                }
              }}
            >
              {pending ? 'Sending vote…' : 'Confirm vote'}
              <ArrowRight size={17} />
            </Button>
          </>
        )}
      </div>
      {me?.isAlive && !proceeding && (
        <div className="center guess-link">
          <Button variant="ghost" onClick={() => setPrivateDialog('role')}>
            <Lock size={16} /> View my private card
          </Button>
        </div>
      )}
      {privateDialog === 'role' && (
        <Dialog
          title="For your eyes only."
          onClose={() => setPrivateDialog(null)}
        >
          <RoleCard
            role={myRole}
            onGuess={() => {
              actions.clearGuessResult();
              setPrivateDialog('guess');
            }}
          />
        </Dialog>
      )}
      {privateDialog === 'guess' && (
        <GuessWordDialog
          gameState={gameState}
          onClose={() => setPrivateDialog(null)}
        />
      )}
    </div>
  );
}
