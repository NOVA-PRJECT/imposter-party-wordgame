import { GameView } from '@/types/game';
import LobbyScreen from '@/components/screens/LobbyScreen';
import RoleRevealScreen from '@/components/screens/RoleRevealScreen';
import DiscussionScreen from '@/components/screens/DiscussionScreen';
import VotingScreen from '@/components/screens/VotingScreen';
import VoteResultScreen from '@/components/screens/VoteResultScreen';
import GameOverScreen from '@/components/screens/GameOverScreen';
import DeadScreen from '@/components/screens/DeadScreen';
export default function PhaseGate({ gameState }: { gameState: GameView }) {
  const { phase, players, myId } = gameState;
  const me = players.find((player) => player.id === myId);
  if (
    me &&
    !me.isAlive &&
    ['discussion', 'voting', 'proceeding'].includes(phase)
  )
    return <DeadScreen gameState={gameState} />;
  switch (phase) {
    case 'lobby':
      return <LobbyScreen gameState={gameState} />;
    case 'role-reveal':
      return <RoleRevealScreen gameState={gameState} />;
    case 'discussion':
      return <DiscussionScreen gameState={gameState} />;
    case 'voting':
    case 'proceeding':
      return <VotingScreen gameState={gameState} />;
    case 'vote-result':
      return <VoteResultScreen gameState={gameState} />;
    case 'game-over':
      return <GameOverScreen gameState={gameState} />;
    default:
      return (
        <p className="empty-state" role="status">
          Setting the scene…
        </p>
      );
  }
}
