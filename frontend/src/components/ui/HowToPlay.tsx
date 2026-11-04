import React from 'react';
import { ArrowRight, MessageCircle, Smartphone, Vote } from 'lucide-react';
import Dialog from './Dialog';
import Button from './Button';
export default function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <Dialog
      title="A word. A bluff. A vote."
      description="Get everyone in the same room, with their own phone."
      onClose={onClose}
    >
      <ol className="how-steps">
        <li>
          <Smartphone />
          <div>
            <h3>01. Gather your suspects</h3>
            <p>
              Create a room and share its code. You need 3–20 players. No
              account needed.
            </p>
          </div>
        </li>
        <li>
          <MessageCircle />
          <div>
            <h3>02. Know it. Or fake it.</h3>
            <p>
              Privately reveal your role. Crewmates share a secret word.
              Imposters have to blend in. Take turns giving subtle clues out
              loud.
            </p>
          </div>
        </li>
        <li>
          <Vote />
          <div>
            <h3>03. Compare alibis</h3>
            <p>
              The host calls a vote. Choose the person you suspect. The
              most-voted player is eliminated; a tie eliminates nobody.
            </p>
          </div>
        </li>
      </ol>
      <div className="note">
        <strong>How do you win?</strong>
        <p>
          Crewmates win by finding every imposter. Imposters win when they equal
          or outnumber the remaining crewmates—or guess the secret word.
        </p>
      </div>
      <Button fullWidth onClick={onClose}>
        Let’s play <ArrowRight size={18} />
      </Button>
    </Dialog>
  );
}
