import { useState, useRef, useEffect, useCallback } from 'react';
import { useWorld } from 'koota/react';
import { useGameStore } from '../lib/store';
import { sendChatMessage } from '../lib/ai/chat-actions';
import type { GameStateConfig } from '../lib/ai/chat-actions';
import { IsStella, IsPlayer, Transform, SwitchState, DoorState, DialState, LightState, Emotion, IsRoom } from '../traits';
import { checkWin } from '../systems/check-win';

// Keywords that indicate Stella pulled the switch in her narration
const SWITCH_PULL_KEYWORDS = ['拉闸', '拉下', '拉开', '拉动了', '拉动', '拉了一下', '扳下', '掰下'];

/** Auto-trigger pull_switch if Stella's reply mentions it but AI forgot the action */
function autoTriggerPullSwitch(world: any, reply: string): boolean {
  const hasKeyword = SWITCH_PULL_KEYWORDS.some((kw) => reply.includes(kw));
  if (!hasKeyword) return false;

  const stellaEntity = world.queryFirst(IsStella, IsPlayer, Transform);
  if (!stellaEntity) return false;

  const stellaPos = stellaEntity.get(Transform)!.position;
  const switches = world.query(SwitchState, Transform);

  let toggled = false;
  switches.forEach((swEntity: any) => {
    const swPos = swEntity.get(Transform)!.position;
    const dist = stellaPos.distanceTo(swPos);
    if (dist < 1.5) {
      const ss = swEntity.get(SwitchState)!;
      if (!ss.isOn) {
        ss.isOn = true;
        swEntity.set(SwitchState, ss);
        toggled = true;
      }
    }
  });
  return toggled;
}

/**
 * Build GameStateConfig from current store + ECS world for sending to AI.
 */
function buildConfigFromWorld(
  store: ReturnType<typeof useGameStore.getState>,
  world: ReturnType<typeof useWorld>
): GameStateConfig {
  // Gather switch states from ECS
  const switchStates: Array<{ id: string; isOn: boolean }> = [];
  world.query(SwitchState).forEach((entity) => {
    const ss = entity.get(SwitchState);
    switchStates.push({ id: `switch-${switchStates.length + 1}`, isOn: ss?.isOn ?? false });
  });

  // Check door state
  let doorUnlocked = false;
  world.query(DoorState).forEach((entity) => {
    const ds = entity.get(DoorState);
    if (ds?.isUnlocked) doorUnlocked = true;
  });

  // Get Stella's current grid position
  let stellaGridX = 0;
  let stellaGridY = 0;
  const stellaEntity = world.queryFirst(IsStella, IsPlayer, Transform);
  if (stellaEntity) {
    const stella = stellaEntity.get(IsStella);
    if (stella) {
      stellaGridX = stella.gridX;
      stellaGridY = stella.gridY;
    }
  }

  return {
    currentLevel: store.currentLevel,
    affinity: store.affinity,
    trust: store.trust,
    chatHistory: store.chatHistory,
    messagesRemaining: store.messagesRemaining,
    switchStates,
    doorUnlocked,
    powerOn: true,
    stellaGridX,
    stellaGridY,
    level2DialStates: store.currentLevel === 2 ? (() => {
      const dials: Array<{ groupIndex: number; value: number; target: number; isReal: boolean; position: string }> = [];
      world.query(DialState).forEach((entity) => {
        const d = entity.get(DialState)!;
        dials.push({
          groupIndex: d.groupIndex,
          value: d.value,
          target: d.target,
          isReal: d.isReal,
          position: d.isReal ? 'real' : 'fake',
        });
      });
      return dials;
    })() : undefined,
    level3LightStates: store.currentLevel === 3 ? (() => {
      const lights: Array<{ color: string; gridX: number; gridY: number; brightness: number; isCarried: boolean; targetGridX: number; targetGridY: number; targetBrightness: number }> = [];
      world.query(LightState, Transform).forEach((entity) => {
        const ls = entity.get(LightState)!;
        const t = entity.get(Transform)!;
        const gx = Math.round(t.position.x - 0.5);
        const gy = Math.round(t.position.z - 0.5);
        lights.push({
          color: ls.color,
          gridX: gx,
          gridY: gy,
          brightness: ls.brightness,
          isCarried: ls.isCarried,
          targetGridX: ls.targetGridX,
          targetGridY: ls.targetGridY,
          targetBrightness: ls.targetBrightness,
        });
      });
      return lights;
    })() : undefined,
  };
}

export function DialogOverlay() {
  const store = useGameStore();
  const world = useWorld();
  const [inputText, setInputText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-focus input when dialog opens
  useEffect(() => {
    if (store.isDialogOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [store.isDialogOpen]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [store.dialogMessages]);

  const handleSend = useCallback(async () => {
    const text = inputText.trim();
    if (!text || store.isSending || store.messagesRemaining <= 0) return;

    setInputText('');

    const config = buildConfigFromWorld(store, world);

    let actionWasPullSwitch = false;

    const handleAction = (action: string | string[], reply: string) => {
      const actions: string[] = Array.isArray(action) ? action : [action];

      const stellaEntity = world.queryFirst(IsStella, IsPlayer, Transform);
      if (!stellaEntity) return;

      const stella = stellaEntity.get(IsStella)!;
      const transform = stellaEntity.get(Transform)!;

      const moveActions: string[] = [];

      for (const act of actions) {
        if (!act || act === 'null') continue;

        if (act === 'pull_switch') {
          const switches = world.query(SwitchState, Transform);
          switches.forEach((swEntity) => {
            const swPos = swEntity.get(Transform)!.position;
            const dist = transform.position.distanceTo(swPos);
            if (dist < 1.5) {
              const ss = swEntity.get(SwitchState)!;
              if (!ss.isOn) {
                ss.isOn = true;
                swEntity.set(SwitchState, ss);
                actionWasPullSwitch = true;
                store.triggerDeviceUpdate();
                checkWin(world);
              }
            }
          });
        } else if (act.startsWith('move_')) {
          moveActions.push(act);
        } else if (act.startsWith('set_dial_')) {
          // set_dial_{idx}_{value} — directly set dial to a value
          const parts = act.split('_'); // ['set', 'dial', '{idx}', '{value}']
          const dialIdx = parseInt(parts[2]);
          const value = parseInt(parts[3]);

          world.query(DialState).forEach((entity) => {
            const dial = entity.get(DialState)!;
            if (dial.groupIndex === dialIdx) {
              dial.value = Math.max(0, Math.min(9, value));
              entity.set(DialState, dial);
              store.triggerDeviceUpdate();
              checkWin(world);
            }
          });
        } else if (act.startsWith('turn_dial_')) {
          const parts = act.split('_'); // ['turn', 'dial', '{idx}', 'up'/'down']
          const dialIdx = parseInt(parts[2]);
          const direction = parts[3]; // 'up' or 'down'

          const dialEntities = world.query(DialState);
          dialEntities.forEach((entity) => {
            const dial = entity.get(DialState)!;
            if (dial.groupIndex === dialIdx) {
              if (direction === 'up') {
                dial.value = (dial.value + 1) % 10;
              } else {
                dial.value = (dial.value - 1 + 10) % 10;
              }
              entity.set(DialState, dial);
              store.triggerDeviceUpdate();
              checkWin(world);
            }
          });
        } else if (act === 'drop_light') {
          // Drop any carried light at Stella's current position
          world.query(LightState, Transform).forEach((entity) => {
            const ls = entity.get(LightState)!;
            if (ls.isCarried) {
              ls.isCarried = false;
              const t = entity.get(Transform)!;
              t.position.set(stella.gridX + 0.5, 0.5, stella.gridY + 0.5);
              entity.set(LightState, ls);
              entity.set(Transform, t);
            }
          });
          store.triggerDeviceUpdate();
          checkWin(world);
        } else if (act.startsWith('carry_light_')) {
          const color = act.replace('carry_light_', '');
          // First drop any currently carried light
          world.query(LightState).forEach((entity) => {
            const ls = entity.get(LightState)!;
            if (ls.isCarried) ls.isCarried = false;
            entity.set(LightState, ls);
          });
          // Then carry the specified color (if Stella is adjacent)
          world.query(LightState, Transform).forEach((entity) => {
            const ls = entity.get(LightState)!;
            if (ls.color === color) {
              const lightPos = entity.get(Transform)!.position;
              const dist = transform.position.distanceTo(lightPos);
              if (dist < 1.5) {
                ls.isCarried = true;
                entity.set(LightState, ls);
              }
            }
          });
          store.triggerDeviceUpdate();
        } else if (act.startsWith('set_brightness_')) {
          // set_brightness_red_2
          const parts = act.split('_'); // ['set', 'brightness', '{color}', '{level}']
          const color = parts[2];
          const level = parseInt(parts[3]);
          world.query(LightState).forEach((entity) => {
            const ls = entity.get(LightState)!;
            if (ls.color === color) {
              ls.brightness = Math.max(1, Math.min(3, level));
              entity.set(LightState, ls);
            }
          });
          store.triggerDeviceUpdate();
          checkWin(world);
        }
      }

      if (moveActions.length > 0) {
        stella.moveQueue = [...stella.moveQueue, ...moveActions];

        if (!stella.isMoving && stella.moveQueue.length > 0) {
          const first = stella.moveQueue.shift()!;
          const roomEntity = world.queryFirst(IsRoom);
          const maxGridX = roomEntity ? roomEntity.get(IsRoom)!.gridCols - 1 : 2;
          const maxGridY = roomEntity ? roomEntity.get(IsRoom)!.gridRows - 1 : 2;

          const dx = first === 'move_left' ? -1 : first === 'move_right' ? 1 : 0;
          const dy = first === 'move_up' ? -1 : first === 'move_down' ? 1 : 0;
          const newX = stella.gridX + dx;
          const newY = stella.gridY + dy;

          if (newX >= 0 && newX <= maxGridX && newY >= 0 && newY <= maxGridY) {
            stella.targetGridX = newX;
            stella.targetGridY = newY;
            stella.isMoving = true;
            stella.moveDirX = dx;
            stella.moveDirY = dy;
          }
        }
      }

      if (actions.length > 0) {
        stellaEntity.set(IsStella, stella);
      }
    };

    const replyText = await sendChatMessage(text, handleAction, config, {
      setSending: (v) => store.setSending(v),
      addChatHistory: (role, content) => store.addChatHistory(role, content),
      addMessage: (speaker, text) => store.addMessage(speaker, text),
      updateEmotion: (fearDelta, trustDelta) => {
        store.updateEmotion(fearDelta, trustDelta);
        const stellaEntity = world.queryFirst(IsStella, IsPlayer, Emotion);
        if (stellaEntity) {
          const emotion = stellaEntity.get(Emotion)!;
          emotion.fear = Math.max(0, Math.min(100, emotion.fear + fearDelta));
          emotion.trust = Math.max(0, Math.min(100, emotion.trust + trustDelta));
          stellaEntity.set(Emotion, emotion);
        }
      },
      setMessagesRemaining: (v) => store.setMessagesRemaining(v),
      getMessagesRemaining: () => store.messagesRemaining,
    });

    // Safety net: if AI narrated pulling switch but forgot the action, auto-trigger
    if (!actionWasPullSwitch && replyText) {
      const didAuto = autoTriggerPullSwitch(world, replyText);
      if (didAuto) {
        store.triggerDeviceUpdate();
        checkWin(world);
        store.addMessage('系统', '⚡ 电闸已拉下！');
        store.addMemoryLog('第一关：在黑暗中摸到了位于左下角的电闸，拉下后灯光亮起');
      }
    }
  }, [inputText, store, world]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
    if (e.key === 'Escape') {
      store.toggleDialog();
    }
  };

  if (!store.isDialogOpen) return null;

  const canSend = inputText.trim().length > 0 && !store.isSending && store.messagesRemaining > 0;

  // Read fear from ECS
  const stellaEntity = world.queryFirst(IsStella, Emotion);
  const fear = stellaEntity ? stellaEntity.get(Emotion)!.fear : 0;

  return (
    <div className="absolute inset-0 pointer-events-auto z-50 flex items-end justify-center pb-4 pl-4">
      <div className="flex gap-2 w-full max-w-3xl mx-4">

        {/* Side panel — status indicators */}
        <div className="flex flex-col gap-2 w-28 shrink-0">
          {/* Fear meter */}
          <div
            className="rounded-md p-2"
            style={{
              background: 'linear-gradient(135deg, #1a1410 0%, #2a1f15 100%)',
              border: '1px solid #4a3520',
              boxShadow: 'inset 0 0 8px rgba(0,0,0,0.6)',
            }}
          >
            <div className="text-[10px] mb-1.5 tracking-wider" style={{ color: '#8a7a60' }}>
              恐惧值
            </div>
            <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: '#0d0a07' }}>
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${fear}%`,
                  background: fear > 60
                    ? 'linear-gradient(90deg, #8b2500, #cc3300)'
                    : fear > 30
                      ? 'linear-gradient(90deg, #8b6914, #cc8800)'
                      : 'linear-gradient(90deg, #2a5040, #408060)',
                }}
              />
            </div>
            <div className="text-right text-[10px] mt-1" style={{ color: '#6a5a40' }}>
              {Math.round(fear)}%
            </div>
          </div>

          {/* Signal strength */}
          <div
            className="rounded-md p-2"
            style={{
              background: 'linear-gradient(135deg, #1a1410 0%, #2a1f15 100%)',
              border: '1px solid #4a3520',
              boxShadow: 'inset 0 0 8px rgba(0,0,0,0.6)',
            }}
          >
            <div className="text-[10px] mb-1.5 tracking-wider" style={{ color: '#8a7a60' }}>
              信号强度
            </div>
            <div className="flex items-end gap-0.5 h-4">
              {[0.25, 0.5, 0.75, 1].map((threshold, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-sm"
                  style={{
                    height: `${threshold * 100}%`,
                    background: store.messagesRemaining > i
                      ? '#408060'
                      : '#2a2015',
                    boxShadow: store.messagesRemaining > i
                      ? '0 0 4px #40806055'
                      : 'none',
                  }}
                />
              ))}
            </div>
            <div className="text-right text-[10px] mt-1" style={{ color: '#6a5a40' }}>
              {store.messagesRemaining}次
            </div>
          </div>

          {/* Close button */}
          <button
            className="rounded-md py-1.5 text-[10px] tracking-wider transition-colors"
            style={{
              background: 'linear-gradient(135deg, #1a1410 0%, #2a1f15 100%)',
              border: '1px solid #4a3520',
              color: '#6a5a40',
            }}
            onClick={() => store.toggleDialog()}
          >
            关闭 [ESC]
          </button>
        </div>

        {/* Main communicator panel */}
        <div
          className="flex-1 flex flex-col rounded-lg overflow-hidden"
          style={{
            background: 'linear-gradient(180deg, #1a1510 0%, #12100b 100%)',
            border: '1px solid #3a2a18',
            boxShadow: 'inset 0 0 15px rgba(0,0,0,0.7), 0 0 20px rgba(0,0,0,0.5)',
          }}
        >
          {/* Header bar */}
          <div
            className="flex items-center gap-2 px-3 py-1.5"
            style={{
              background: 'linear-gradient(90deg, #2a1f15 0%, #1a1510 100%)',
              borderBottom: '1px solid #3a2a18',
            }}
          >
            {/* Blinking indicator */}
            <div className="relative w-2 h-2">
              <div
                className="absolute inset-0 rounded-full animate-ping"
                style={{ background: '#40806055' }}
              />
              <div
                className="absolute inset-0 rounded-full"
                style={{ background: '#408060', boxShadow: '0 0 6px #408060' }}
              />
            </div>
            <span className="text-[11px] font-bold tracking-widest" style={{ color: '#6a8a60' }}>
              COMM-LINK
            </span>
            <span className="text-[9px] ml-auto" style={{ color: '#4a3a28' }}>
              FREQ 147.3MHz
            </span>
          </div>

          {/* Scanline effect */}
          <div
            className="pointer-events-none absolute inset-0 z-10 opacity-[0.03]"
            style={{
              backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, #000 2px, #000 4px)',
            }}
          />

          {/* Messages area */}
          <div className="px-3 py-2 space-y-1.5 overflow-y-auto flex-1" style={{ maxHeight: '10rem' }}>
            {store.dialogMessages.length === 0 && (
              <div className="text-center py-3" style={{ color: '#3a3020' }}>
                <div className="text-[10px] tracking-wider">信号已连接 · 等待输入</div>
              </div>
            )}
            {store.dialogMessages.map((msg, i) => (
              <div key={i} className={`flex ${msg.speaker === 'Stella' ? 'justify-start' : 'justify-end'}`}>
                <div
                  className="max-w-[80%] rounded px-2.5 py-1 text-[11px] leading-relaxed"
                  style={{
                    background: msg.speaker === 'Stella'
                      ? 'linear-gradient(135deg, #0d1a14 0%, #142018 100%)'
                      : 'linear-gradient(135deg, #1a1a10 0%, #20200f 100%)',
                    border: `1px solid ${msg.speaker === 'Stella' ? '#1a3a28' : '#2a2a18'}`,
                    color: msg.speaker === 'Stella' ? '#5a9a70' : '#8a8a50',
                  }}
                >
                  <div className="text-[8px] mb-0.5 tracking-wider" style={{ opacity: 0.4 }}>
                    {msg.speaker === 'Stella' ? '◄ STELLA' : 'YOU ►'}
                  </div>
                  {msg.text}
                </div>
              </div>
            ))}
            {store.isSending && (
              <div className="flex justify-start">
                <div
                  className="rounded px-2.5 py-1 text-[11px] animate-pulse"
                  style={{ color: '#3a6a4a', background: '#0d1a14', border: '1px solid #1a3a28' }}
                >
                  ◄ 接收中...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input bar */}
          <div
            className="flex gap-2 px-3 py-1.5 items-center"
            style={{
              background: '#0a0806',
              borderTop: '1px solid #2a2018',
            }}
          >
            <span className="text-[10px]" style={{ color: '#4a3a28' }}>{'>'}</span>
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={store.messagesRemaining <= 0 ? '信号中断...' : '输入指令...'}
              disabled={store.isSending || store.messagesRemaining <= 0}
              className="flex-1 bg-transparent text-[12px] placeholder-opacity-30 focus:outline-none"
              style={{
                color: '#7a8a60',
                borderColor: 'transparent',
                caretColor: '#408060',
              }}
            />
            <button
              onClick={handleSend}
              disabled={!canSend}
              className="rounded px-2.5 py-1 text-[10px] font-bold tracking-wider transition-colors"
              style={{
                background: canSend
                  ? 'linear-gradient(180deg, #2a4030 0%, #1a2a20 100%)'
                  : '#1a1510',
                border: `1px solid ${canSend ? '#3a5a40' : '#2a2018'}`,
                color: canSend ? '#6aaa70' : '#3a3020',
                cursor: canSend ? 'pointer' : 'not-allowed',
              }}
            >
              SEND
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
