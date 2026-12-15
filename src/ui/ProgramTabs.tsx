import { useState } from 'react';

/** Calisthenics or Taekwondo [T01]. */
export type Program = 'cali' | 'tkd';

const KEY = 'program';

function read(): Program {
  try {
    return localStorage.getItem(KEY) === 'tkd' ? 'tkd' : 'cali';
  } catch {
    return 'cali';
  }
}

/** The open tab survives a reload. */
export function useProgram(): [Program, (p: Program) => void] {
  const [p, set] = useState<Program>(read);
  return [
    p,
    (next) => {
      set(next);
      try {
        localStorage.setItem(KEY, next);
      } catch {
        // Private mode: it just opens on Calisthenics next time.
      }
      window.scrollTo(0, 0);
    },
  ];
}

/** The two big tabs at the top of every screen (not in the player). */
export function ProgramTabs({ program, onChange }: { program: Program; onChange: (p: Program) => void }) {
  return (
    <div className="program-tabs" role="tablist" aria-label="Training">
      {(
        [
          ['cali', 'Calisthenics'],
          ['tkd', 'Taekwondo'],
        ] as const
      ).map(([id, label]) => (
        <button key={id} role="tab" aria-selected={program === id} className={program === id ? 'on' : ''} onClick={() => program !== id && onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
