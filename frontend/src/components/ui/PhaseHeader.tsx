import React from 'react';
const phases = ['Gather', 'Discuss', 'Vote', 'Reveal'];
export default function PhaseHeader({
  step,
  label,
  title,
  description,
  aside,
}: {
  step: number;
  label: string;
  title: string;
  description: string;
  aside?: React.ReactNode;
}) {
  return (
    <header className="phase-header">
      <div className="phase-topline">
        <span className="eyebrow">{label}</span>
        <ol className="phase-steps" aria-label="Game progress">
          {phases.map((phase, i) => (
            <li
              key={phase}
              aria-current={step === i ? 'step' : undefined}
              className={
                i === step ? 'is-active' : i < step ? 'is-complete' : ''
              }
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              <span className="phase-step-name">{phase}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="phase-heading-row">
        <div>
          <h1>{title}</h1>
          <p className="muted">{description}</p>
        </div>
        {aside}
      </div>
    </header>
  );
}
