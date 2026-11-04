import React, { useEffect, useRef, useState } from 'react';
import { Check, Edit2, Plus, Trash2, X } from 'lucide-react';
import { GameView } from '@/types/game';
import Dialog from './Dialog';
import Button from './Button';
const emptyDraft = { word: '', meaning: '', hint: '' };
export default function CustomWordsEditor({
  gameState,
  onClose,
}: {
  gameState: GameView;
  onClose: () => void;
}) {
  const { customWords, actions, error } = gameState;
  const [draft, setDraft] = useState(emptyDraft);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [validation, setValidation] = useState('');
  const [pending, setPending] = useState(false);
  const pendingWordsRef = useRef('');
  const inputRef = useRef<HTMLInputElement>(null);
  const unchanged =
    editing !== null &&
    (['word', 'meaning', 'hint'] as const).every(
      (key) => (customWords[editing]?.[key] ?? '') === draft[key].trim(),
    );
  useEffect(() => {
    if (pending && JSON.stringify(customWords) !== pendingWordsRef.current) {
      setPending(false);
      setDraft(emptyDraft);
      setEditing(null);
      setDeleting(null);
      inputRef.current?.focus();
    }
  }, [customWords]);
  useEffect(() => {
    if (error) setPending(false);
  }, [error]);
  return (
    <Dialog
      wide
      title="Make it an inside joke."
      description="Add your own words, with an optional meaning and a one-word hint for hint mode."
      onClose={onClose}
    >
      <form
        className="stack custom-word-form"
        onSubmit={(event) => {
          event.preventDefault();
          setValidation('');
          if (!draft.word.trim() || unchanged) return;
          if (!draft.hint.trim() || /\s/.test(draft.hint.trim())) {
            setValidation('Use one word for the hint, with no spaces.');
            return;
          }
          actions.clearError();
          pendingWordsRef.current = JSON.stringify(customWords);
          setPending(true);
          if (editing === null)
            actions.addCustomWord(
              draft.word.trim(),
              draft.meaning.trim(),
              draft.hint.trim(),
            );
          else
            actions.editCustomWord(
              editing,
              draft.word.trim(),
              draft.meaning.trim(),
              draft.hint.trim(),
            );
        }}
      >
        <div className="split-fields">
          <label className="field">
            <span>Secret word</span>
            <input
              ref={inputRef}
              value={draft.word}
              onChange={(e) => setDraft({ ...draft, word: e.target.value })}
              placeholder="e.g. Moonwalk"
              maxLength={40}
              required
            />
          </label>
          <label className="field">
            <span>One-word hint</span>
            <input
              value={draft.hint}
              onChange={(e) => setDraft({ ...draft, hint: e.target.value })}
              placeholder="e.g. Dance"
              maxLength={20}
              required
            />
          </label>
        </div>
        <label className="field">
          <span>
            Meaning <small>optional</small>
          </span>
          <input
            value={draft.meaning}
            onChange={(e) => setDraft({ ...draft, meaning: e.target.value })}
            placeholder="A little context for your crewmates"
            maxLength={100}
          />
        </label>
        {(validation || error) && (
          <p role="alert" className="field-error">
            {validation || error}
          </p>
        )}
        <div className="button-row">
          {editing !== null && (
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(null);
                setDraft(emptyDraft);
              }}
            >
              Cancel edit
            </Button>
          )}
          <Button
            type="submit"
            disabled={
              pending ||
              unchanged ||
              (editing === null && customWords.length >= 200) ||
              !draft.word.trim() ||
              !draft.hint.trim()
            }
          >
            {editing === null ? <Plus size={16} /> : <Check size={16} />}
            {pending
              ? 'Saving…'
              : editing === null
                ? 'Add word'
                : 'Save changes'}
          </Button>
        </div>
      </form>
      <div className="section-heading">
        <h3>Your word pack</h3>
        <span className="badge">{customWords.length} / 200</span>
      </div>
      {!customWords.length ? (
        <div className="empty-state">
          <p>Your best inside joke belongs here.</p>
          <span className="muted">
            Add a word above, then choose Custom words in your word packs.
          </span>
        </div>
      ) : (
        <ul className="custom-word-list">
          {customWords.map((entry, index) => (
            <li key={entry.id ?? index}>
              <div className="custom-word-info">
                <strong>{entry.word}</strong>
                <span className="muted">
                  Hint: {entry.hint}
                  {entry.meaning ? ` · ${entry.meaning}` : ''}
                </span>
              </div>
              {deleting === index ? (
                <div className="button-row">
                  <span className="small">Remove?</span>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Confirm removing ${entry.word}`}
                    disabled={pending}
                    onClick={() => {
                      pendingWordsRef.current = JSON.stringify(customWords);
                      setPending(true);
                      actions.deleteCustomWord(index);
                    }}
                  >
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Cancel removing word"
                    onClick={() => setDeleting(null)}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="button-row">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Edit ${entry.word}`}
                    onClick={() => {
                      setEditing(index);
                      setDraft({
                        word: entry.word,
                        meaning: entry.meaning,
                        hint: entry.hint,
                      });
                      setValidation('');
                    }}
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${entry.word}`}
                    onClick={() => setDeleting(index)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
