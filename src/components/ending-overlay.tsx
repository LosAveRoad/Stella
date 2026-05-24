import { useGameStore } from '../lib/store';

export function EndingOverlay() {
  const store = useGameStore();
  const endingType = store.endingType;

  if (!endingType) return null;

  const isGood = endingType === 'good';

  return (
    <div className="absolute inset-0 z-[100] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.95)' }}>
      <div
        className="max-w-md mx-4 rounded-xl p-8 text-center"
        style={{
          background: isGood
            ? 'linear-gradient(135deg, #0d1a14, #142018)'
            : 'linear-gradient(135deg, #1a0d0d, #201414)',
          border: `1px solid ${isGood ? '#2a5a38' : '#5a2a2a'}`,
          boxShadow: `0 0 40px ${isGood ? '#40806022' : '#80404022'}`,
        }}
      >
        <div className="text-3xl font-bold mb-4 tracking-wider" style={{
          color: isGood ? '#5aaa70' : '#aa5a5a',
        }}>
          {isGood ? '圆满结局' : '遗憾结局'}
        </div>

        <div className="text-sm leading-relaxed mb-6" style={{ color: isGood ? '#4a8a5a' : '#8a4a4a' }}>
          {isGood ? (
            <>
              <p className="mb-3">
                你凭借一路走来的专属记忆，成功辨明了真正的 Stella。
              </p>
              <p className="mb-3">
                真正的羁绊无法被复制。你们携手推开大门，阳光洒在脸上。
              </p>
              <p style={{ opacity: 0.7 }}>
                那些在黑暗中互相扶持的记忆，成为了最珍贵的信物。
              </p>
            </>
          ) : (
            <>
              <p className="mb-3">
                你选错了。复制体露出诡异的微笑，真 Stella 的呼喊被铁门隔绝。
              </p>
              <p className="mb-3">
                离开密室后，你发现身边的"她"对那些共同经历一无所知。
              </p>
              <p style={{ opacity: 0.7 }}>
                虚假的陪伴，永远无法填补记忆的空白。
              </p>
            </>
          )}
        </div>

        <button
          onClick={() => {
            localStorage.removeItem('blind-room-save');
            window.location.reload();
          }}
          className="rounded-lg px-6 py-2 text-sm font-bold tracking-wider transition-colors"
          style={{
            background: isGood
              ? 'linear-gradient(180deg, #2a4030, #1a2a20)'
              : 'linear-gradient(180deg, #3a2020, #2a1010)',
            border: `1px solid ${isGood ? '#3a5a40' : '#5a3030'}`,
            color: isGood ? '#6aaa70' : '#aa6a6a',
          }}
        >
          重新开始
        </button>
      </div>
    </div>
  );
}
