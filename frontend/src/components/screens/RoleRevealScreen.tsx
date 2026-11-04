import React from 'react';
import { GameView } from '@/types/game';
import RoleCard from '@/components/ui/RoleCard';
import PhaseHeader from '@/components/ui/PhaseHeader';
export default function RoleRevealScreen({
  gameState,
}: {
  gameState: GameView;
}) {
  return (
    <div className="game-page">
      <PhaseHeader
        step={1}
        label="YOUR SECRET ROLE"
        title="Just between us."
        description="Take a private look, then keep your phone close."
      />
      <div className="role-reveal-wrap">
        <RoleCard role={gameState.myRole} />
      </div>
    </div>
  );
}
