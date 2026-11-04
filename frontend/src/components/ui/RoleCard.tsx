import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Lock, Shield, Target } from 'lucide-react';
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
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    setVisible(false);
  }, [role?.word, role?.isImposter]);
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === 'hidden') setVisible(false);
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  return (
    <section
      className={`role-card ${visible ? 'is-revealed' : ''} ${visible && role?.isImposter ? 'role-card--imposter' : ''}`}
    >
      <div className="role-card-top">
        <span className="eyebrow">
          <Lock size={13} /> FOR YOUR EYES ONLY
        </span>
        <span className="card-serial">PRIVATE CARD</span>
      </div>
      {!visible ? (
        <div className="role-card-body">
          <MaskMark className="role-mask" />
          <h2>Your secret’s safe.</h2>
          <p>Make sure nobody’s peeking.</p>
          <Button
            variant="primary"
            onClick={() => setVisible(true)}
            disabled={!role}
          >
            <Eye size={17} />{' '}
            {role ? 'Reveal my role' : 'Waiting for your role…'}
          </Button>
        </div>
      ) : (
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
          <Button variant="secondary" onClick={() => setVisible(false)}>
            <EyeOff size={17} /> Hide my role
          </Button>
          {role?.isImposter && onGuess && (
            <Button variant="primary" onClick={onGuess}>
              <Target size={17} /> Guess the secret word
            </Button>
          )}
        </div>
      )}
      <div className="role-card-bottom">
        <span>KEEP A STRAIGHT FACE.</span>
        <span>✳</span>
        <span>TRUST NO ONE.</span>
      </div>
    </section>
  );
}
