import React, { useState, useEffect, useRef } from 'react';
import { ArrowUp, Lock, Shield, Target } from 'lucide-react';
import { MyRole } from '@/types/game';
import { MaskMark } from './CardArtwork';
import Button from './Button';
export default function RoleCard({
  role,
  onGuess,
}: {
  role: MyRole | null;
  onGuess?: () => void;
}) {
  const [heldKey, setHeldKey] = useState<string | null>(null);
  const [lift, setLift] = useState(0);
  const drag = useRef<{ id: number; y: number } | null>(null);
  function conceal() {
    drag.current = null;
    setLift(0);
    setHeldKey(null);
  }
  useEffect(() => {
    conceal();
  }, [role?.word, role?.isImposter]);
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === 'hidden') conceal();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('blur', conceal);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('blur', conceal);
    };
  }, []);
  const showContent = heldKey !== null || lift > 0;
  function endDrag(e: React.PointerEvent) {
    if (drag.current?.id === e.pointerId) conceal();
  }
  return (
    <section
      className={`role-card ${showContent && role?.isImposter ? 'role-card--imposter' : ''}`}
    >
      <div className="role-card-top">
        <span className="eyebrow">
          <Lock size={13} /> FOR YOUR EYES ONLY
        </span>
        <span className="card-serial">PRIVATE CARD</span>
      </div>
      {showContent && (
        <div className="role-card-body">
          <span className="role-label">
            {role?.isImposter ? <MaskMark /> : <Shield size={18} />}
            {role?.isImposter ? 'YOU ARE THE IMPOSTER' : 'YOU ARE A CREWMATE'}
          </span>
          <h2 className="secret-word">
            {role?.isImposter ? 'Play it cool.' : role?.word}
          </h2>
          <p>
            {role?.isImposter
              ? 'Listen closely. Blend in. Make them believe you.'
              : 'Give a clue that proves you know it. Don’t say the word.'}
          </p>
          {role?.meaning && (
            <div className="role-extra">
              <span className="eyebrow">THE MEANING</span>
              <p>{role.meaning}</p>
            </div>
          )}
          {role?.hint && (
            <div className="role-extra">
              <span className="eyebrow">YOUR ONE-WORD HINT</span>
              <strong>{role.hint}</strong>
            </div>
          )}
          {!!role?.fellowImposters?.length && (
            <div className="role-extra">
              <span className="eyebrow">YOUR FELLOW IMPOSTERS</span>
              <p>{role.fellowImposters.map((p) => p.name).join(', ')}</p>
            </div>
          )}
          {role?.isImposter && onGuess && (
            <Button
              variant="primary"
              aria-keyshortcuts="G"
              onClick={() => {
                conceal();
                onGuess();
              }}
            >
              <Target size={17} /> Guess the secret word <kbd>G</kbd>
            </Button>
          )}
        </div>
      )}
      <div className="role-card-bottom">
        <span>KEEP A STRAIGHT FACE.</span>
        <span>✳</span>
        <span>TRUST NO ONE.</span>
      </div>
      <button
        type="button"
        className="role-cover"
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Swipe up to reveal my role and hold to peek. With a keyboard, hold the up arrow."
        disabled={!role}
        style={{
          transform: heldKey ? 'translateY(-100%)' : `translateY(max(-100%, -${lift}px))`,
          transition: showContent ? 'none' : undefined,
        }}
        onPointerDown={(e) => {
          if (heldKey || drag.current || e.button !== 0) return;
          drag.current = { id: e.pointerId, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!start || start.id !== e.pointerId) return;
          setLift(Math.max(0, start.y - e.clientY));
        }}
        onPointerUp={endDrag}
        onLostPointerCapture={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={(e) => {
          if (['ArrowUp', ' ', 'Enter'].includes(e.key)) {
            e.preventDefault();
            if (!e.repeat && !drag.current && !heldKey) setHeldKey(e.key);
          } else if (showContent && e.key.toLowerCase() === 'g' && role?.isImposter && onGuess) {
            conceal();
            onGuess();
          }
        }}
        onKeyUp={(e) => { if (e.key === heldKey) conceal(); }}
        onBlur={() => setHeldKey(null)}
      >
        <Lock size={16} />
        <MaskMark className="role-mask" />
        <strong>Your secret’s safe.</strong>
        <span>Let go to cover your role.</span>
        <span className="role-cover-prompt">
          <ArrowUp size={18} /> {role ? 'Swipe up and hold' : 'Waiting for your role…'}
        </span>
      </button>
    </section>
  );
}
