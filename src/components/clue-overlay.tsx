import { useState } from 'react';
import { useGameStore } from '../lib/store';

const CLUE_IMAGES: Record<number, string> = {
  2: '/L2.png',
  3: '/L3.jpg',
};

export function ClueButton() {
  const currentLevel = useGameStore((s) => s.currentLevel);
  const [showClue, setShowClue] = useState(false);

  const clueSrc = CLUE_IMAGES[currentLevel];
  if (!clueSrc) return null;

  return (
    <>
      <button
        className="rounded px-3 py-1.5 text-[10px] font-bold tracking-wider transition-colors cursor-pointer"
        style={{
          background: showClue
            ? 'linear-gradient(135deg, #2a3030 0%, #1a2520 100%)'
            : 'linear-gradient(135deg, #1a1410 0%, #2a1f15 100%)',
          border: `1px solid ${showClue ? '#3a5a50' : '#4a3520'}`,
          color: showClue ? '#6aaaa0' : '#8a7a60',
        }}
        onClick={() => setShowClue(true)}
      >
        线索
      </button>

      {showClue && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center pointer-events-auto"
          style={{ background: 'rgba(0,0,0,0.85)' }}
          onClick={() => setShowClue(false)}
        >
          <div
            className="relative max-w-[90vw] max-h-[85vh] rounded-lg overflow-hidden"
            style={{
              border: '2px solid #3a3020',
              boxShadow: '0 0 40px rgba(0,0,0,0.7)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={clueSrc}
              alt="线索"
              className="max-w-[90vw] max-h-[85vh] object-contain"
            />
            {/* Close button */}
            <button
              className="absolute top-2 right-2 rounded w-8 h-8 text-sm font-bold flex items-center justify-center cursor-pointer"
              style={{
                background: 'rgba(0,0,0,0.7)',
                border: '1px solid #5a4a30',
                color: '#8a7a60',
              }}
              onClick={() => setShowClue(false)}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  );
}
