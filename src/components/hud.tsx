import { useEffect, useRef } from 'react';
import { useWorld } from 'koota/react';
import { WinCondition, TimerState } from '../traits';
import { useGameStore } from '../lib/store';
import { ClueButton } from './clue-overlay';

export function HUD() {
  const world = useWorld();
  const store = useGameStore();

  // Subscribe to deviceUpdateCounter
  const deviceUpdateCounter = useGameStore((s) => s.deviceUpdateCounter);
  void deviceUpdateCounter;

  // Win condition
  const winCondEntity = world.queryFirst(WinCondition);
  const winCond = winCondEntity ? winCondEntity.get(WinCondition)! : null;
  const winComplete = winCond ? winCond.isComplete : false;
  const winProgress = winCond ? winCond.progress : 0;
  const winRequired = winCond ? winCond.required : 0;
  const winType = winCond ? winCond.type : 'switches';

  // Timer for Level 4
  let timeRemaining = -1;
  world.query(TimerState).forEach((entity) => {
    timeRemaining = entity.get(TimerState)!.timeRemaining;
  });

  // Level names
  const levelNames: Record<number, string> = {
    1: '觉醒',
    2: '转盘锁',
    3: '光影密码',
    4: '记忆审讯',
  };

  // Auto-transition after win — wait for door to finish opening, then reload
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (winComplete && store.currentLevel < 4) {
      const levelName = levelNames[store.currentLevel] ?? `第${store.currentLevel}关`;
      store.addMemoryLog(`完成了${levelName}：信任度${store.trust}，好感度${store.affinity}`);

      transitionTimer.current = setTimeout(() => {
        store.completeLevel();
      }, 2500);
    }
    return () => {
      if (transitionTimer.current) clearTimeout(transitionTimer.current);
    };
  }, [winComplete]);

  // Record memory for specific events (L1 switch, L2 dials, L3 lights)
  const prevProgressRef = useRef(0);
  useEffect(() => {
    if (winComplete && winProgress > prevProgressRef.current) {
      if (store.currentLevel === 1 && winType === 'switches') {
        store.addMemoryLog('第一关：在黑暗中摸到了电闸，拉下后灯光亮起，铁门解锁');
      }
      prevProgressRef.current = winProgress;
    }
  }, [winComplete]);

  // Start timer in Level 4 when dialog opens
  useEffect(() => {
    if (store.currentLevel === 4 && store.isDialogOpen) {
      world.query(TimerState).forEach((entity) => {
        const t = entity.get(TimerState)!;
        if (!t.isRunning && !t.isExpired) {
          t.isRunning = true;
          entity.set(TimerState, t);
        }
      });
    }
  }, [store.currentLevel, store.isDialogOpen]);

  return (
    <div className="absolute top-0 left-0 right-0 pointer-events-none p-3 font-mono text-sm">
      <div className="flex justify-between items-start">
        {/* Level indicator */}
        <div
          className="rounded px-2.5 py-1.5 text-[10px] tracking-wider"
          style={{
            background: 'linear-gradient(135deg, #1a141088 0%, #2a1f1588 100%)',
            border: '1px solid #3a2a1844',
            color: '#5a4a38',
          }}
        >
          <div>第 {store.currentLevel} 关 · {levelNames[store.currentLevel] ?? ''}</div>
          <div>进度 {winProgress}/{winRequired}</div>
          {store.messagesRemaining < 999 && (
            <div>信号 {store.messagesRemaining}次</div>
          )}
        </div>

        {/* Timer for Level 4 */}
        {timeRemaining >= 0 && (
          <div
            className={`rounded px-3 py-1.5 text-sm font-bold tracking-wider ${timeRemaining <= 10 ? 'animate-pulse' : ''}`}
            style={{
              background: timeRemaining <= 10 ? 'linear-gradient(135deg, #2a1010 0%, #3a1515 100%)' : 'linear-gradient(135deg, #1a141088 0%, #2a1f1588 100%)',
              border: `1px solid ${timeRemaining <= 10 ? '#5a2020' : '#3a2a1844'}`,
              color: timeRemaining <= 10 ? '#cc3333' : '#6aaa70',
            }}
          >
            {Math.ceil(timeRemaining)}s
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-col gap-2 pointer-events-auto">
          {/* Communicator button */}
          <button
            className="rounded px-3 py-1.5 text-[10px] font-bold tracking-wider transition-colors cursor-pointer"
            style={{
              background: store.isDialogOpen
                ? 'linear-gradient(135deg, #2a4030 0%, #1a2a20 100%)'
                : 'linear-gradient(135deg, #1a1410 0%, #2a1f15 100%)',
              border: `1px solid ${store.isDialogOpen ? '#3a5a40' : '#4a3520'}`,
              color: store.isDialogOpen ? '#6aaa70' : '#8a7a60',
              boxShadow: store.isDialogOpen ? '0 0 8px #40806044' : 'none',
            }}
            onClick={() => store.toggleDialog()}
          >
            {store.isDialogOpen ? '关闭通讯' : '打开通讯'}
          </button>

          {/* Clue button for L2 and L3 */}
          <ClueButton />

          {/* Skip level button */}
          {store.currentLevel < 4 && (
            <button
              className="rounded px-3 py-1.5 text-[10px] tracking-wider transition-colors cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #2a2015 0%, #1a1510 100%)',
                border: '1px solid #5a4020',
                color: '#8a6a30',
              }}
              onClick={() => {
                const levelName = levelNames[store.currentLevel] ?? `第${store.currentLevel}关`;
                store.addMemoryLog(`[跳关] 跳过了${levelName}`);
                store.completeLevel();
              }}
            >
              跳过本关
            </button>
          )}
        </div>
      </div>

      {/* Win message + transition */}
      {winComplete && store.currentLevel < 4 && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
          <div
            className="rounded-xl p-6"
            style={{
              background: 'linear-gradient(135deg, #0d1a1488 0%, #14201888 100%)',
              border: '1px solid #2a5a38',
              boxShadow: '0 0 30px #40806033',
            }}
          >
            <div className="text-2xl font-bold mb-2" style={{ color: '#5aaa70' }}>
              关卡完成！
            </div>
            <div className="text-sm" style={{ color: '#4a8a5a' }}>
              铁门缓缓打开...
            </div>
          </div>
        </div>
      )}

      {/* Level transition overlay */}
      {store.isLevelTransitioning && (
        <div className="absolute inset-0 bg-black z-[80]" />
      )}
    </div>
  );
}
