import React from 'react';
import { ArrowRight, Scale, Shield } from 'lucide-react';
import { GameView } from '@/types/game';
import PhaseHeader from '@/components/ui/PhaseHeader';
import PlayerAvatar from '@/components/ui/PlayerAvatar';
import Button from '@/components/ui/Button';
import { MaskMark } from '@/components/ui/CardArtwork';
export default function VoteResultScreen({
  gameState,
}: {
  gameState: GameView;
}) {
  const { voteResult, timer, isHost, actions } = gameState;
  if (!voteResult)
    return (
      <div className="empty-state" role="status">
        Counting the votes…
      </div>
    );
  const { eliminated, tie, players } = voteResult;
  return (
    <div className="game-page">
      <PhaseHeader
        step={3}
        label="THE REVEAL"
        title={
          tie || !eliminated ? 'Nobody’s off the hook.' : 'One alibi, checked.'
        }
        description={
          tie || !eliminated
            ? 'No clear winner in the vote. Everyone still in gets another round.'
            : 'The votes are counted. Here’s who you sent away.'
        }
      />
      <div className="result-layout">
        <section
          className={`result-hero ${eliminated?.wasImposter ? 'result-hero--success' : ''}`}
        >
          {eliminated ? (
            <>
              <PlayerAvatar
                color={eliminated.color}
                name={eliminated.name}
                size="lg"
              />
              <span className="eyebrow">THE TABLE CHOSE</span>
              <h2>{eliminated.name}</h2>
              <span className="result-verdict">
                {eliminated.wasImposter ? <MaskMark /> : <Shield size={20} />}
                {eliminated.wasImposter
                  ? 'An imposter. Well spotted.'
                  : 'A crewmate. Awkward.'}
              </span>
              <p>
                {eliminated.wasImposter
                  ? 'One less bluff at the table. Keep your eyes open.'
                  : 'An innocent alibi. The real imposters are still out there.'}
              </p>
            </>
          ) : (
            <>
              <Scale size={64} strokeWidth={1.3} />
              <span className="eyebrow">THE VOTE WAS SPLIT</span>
              <h2>It’s a tie.</h2>
              <p>
                No one is eliminated. Same word. A fresh chance to spot the
                bluff.
              </p>
            </>
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">SHOW YOUR WORK</span>
              <h2>The vote breakdown</h2>
            </div>
          </div>
          <div className="result-votes">
            {[...players]
              .sort((a, b) => b.voteCount - a.voteCount)
              .map((player) => (
                <div className="result-vote-row" key={player.id}>
                  <PlayerAvatar
                    color={player.color}
                    name={player.name}
                    size="sm"
                  />
                  <strong>{player.name}</strong>
                  <div className="vote-meter">
                    <span
                      style={{
                        width: `${players.length ? (player.voteCount / players.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <span>{player.voteCount}</span>
                </div>
              ))}
          </div>
          <div className="next-round-note">
            <span className="status-dot" />
            <p>
              {timer === null
                ? 'The next discussion starts shortly.'
                : `Next discussion in ${timer}s.`}
              <small>Your word and role stay the same.</small>
            </p>
          </div>
          {isHost && (
            <Button variant="secondary" fullWidth onClick={actions.nextRound}>
              Continue now <ArrowRight size={17} />
            </Button>
          )}
        </section>
      </div>
    </div>
  );
}
