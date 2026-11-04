import React from 'react';
import { Check, X } from 'lucide-react';
import { PLAYER_COLORS } from '@/lib/colors';
import { ColorId } from '@/types/game';
import Dialog from './Dialog';
export default function ColorPicker({
  currentColor,
  occupiedColors,
  onSelect,
  onClose,
}: {
  currentColor: ColorId;
  occupiedColors: ColorId[];
  onSelect: (color: ColorId) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      title="Pick your color."
      description="One color, one player. Make yourself easy to spot."
      onClose={onClose}
    >
      <div className="color-grid">
        {PLAYER_COLORS.map((color) => {
          const selected = currentColor === color.id;
          const taken = occupiedColors.includes(color.id) && !selected;
          return (
            <button
              type="button"
              key={color.id}
              disabled={taken}
              aria-label={`${color.label}${taken ? ', taken' : ''}`}
              aria-pressed={selected}
              className={`color-option ${selected ? 'is-selected' : ''}`}
              onClick={() => {
                onSelect(color.id);
                onClose();
              }}
            >
              <span style={{ background: color.hex }}>
                {selected ? (
                  <Check size={18} />
                ) : taken ? (
                  <X size={16} />
                ) : null}
              </span>
              <small>{color.label}</small>
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}
