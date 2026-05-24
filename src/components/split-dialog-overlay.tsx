import { useState, useRef, useEffect, useCallback } from 'react';
import { useWorld } from 'koota/react';
import { useGameStore } from '../lib/store';
import { sendSplitMessage } from '../lib/ai/chat-actions';
import { TimerState } from '../traits';

type Message = { speaker: 'player' | 'A' | 'B'; text: string };

export function SplitDialogOverlay() {
  const store = useGameStore();
  const world = useWorld();
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isSending, setIsSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (inputRef.current) inputRef.current.focus();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Read timer from ECS
  let timeRemaining = 30;
  let isExpired = false;
  world.query(TimerState).forEach((entity) => {
    const t = entity.get(TimerState)!;
    timeRemaining = t.timeRemaining;
    isExpired = t.isExpired;
  });

  const handleSend = useCallback(async () => {
    const text = inputText.trim();
    if (!text || isSending) return;
    setInputText('');
    setIsSending(true);

    setMessages((prev) => [...prev, { speaker: 'player', text }]);

    try {
      const { replyA, replyB } = await sendSplitMessage(
        text,
        {
          chatHistory: store.chatHistory,
          affinity: store.affinity,
          trust: store.trust,
          currentLevel: 4,
          memoryLog: store.memoryLog,
          messagesRemaining: 999,
          switchStates: [],
          doorUnlocked: false,
          powerOn: true,
          stellaGridX: 0,
          stellaGridY: 0,
        },
        {
          setSending: () => {},
          addChatHistory: (role, content) => store.addChatHistory(role, content),
          addMessage: () => {},
          updateEmotion: (fearDelta, trustDelta) => store.updateEmotion(fearDelta, trustDelta),
          setMessagesRemaining: () => {},
          getMessagesRemaining: () => 999,
        }
      );

      const newMsgs: Message[] = [];
      if (replyA) newMsgs.push({ speaker: 'A', text: replyA });
      else newMsgs.push({ speaker: 'A', text: '...信号干扰...' });
      if (replyB) newMsgs.push({ speaker: 'B', text: replyB });
      else newMsgs.push({ speaker: 'B', text: '...信号干扰...' });
      setMessages((prev) => [...prev, ...newMsgs]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { speaker: 'A', text: '...信号中断...' },
        { speaker: 'B', text: '...信号中断...' },
      ]);
    } finally {
      setIsSending(false);
    }
  }, [inputText, isSending, store, world]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleChoice = (choice: 'left' | 'right') => {
    // Real Stella is always left (gridX=0)
    const choseReal = choice === 'left';
    store.setLevel4Choice(choice);
    store.setEndingType(choseReal ? 'good' : 'bad');
  };

  const timerColor = timeRemaining <= 10 ? '#cc3333' : '#6aaa70';
  const timerFlash = timeRemaining <= 10 && timeRemaining > 0;

  const canSend = inputText.trim().length > 0 && !isSending;

  return (
    <div className="absolute bottom-0 left-0 right-0 pointer-events-none z-50 flex items-end justify-center pb-4 pl-4">
      <div className="flex gap-2 w-full max-w-3xl mx-4 pointer-events-auto">

        {/* Main communicator panel */}
        <div
          className="flex-1 flex flex-col rounded-lg overflow-hidden"
          style={{
            background: 'linear-gradient(180deg, #1a1510 0%, #12100b 100%)',
            border: '1px solid #3a2a18',
            boxShadow: 'inset 0 0 15px rgba(0,0,0,0.7), 0 0 20px rgba(0,0,0,0.5)',
          }}
        >
          {/* Header bar with timer */}
          <div
            className="flex items-center gap-2 px-3 py-1.5"
            style={{
              background: 'linear-gradient(90deg, #2a1f15 0%, #1a1510 100%)',
              borderBottom: '1px solid #3a2a18',
            }}
          >
            <div className="relative w-2 h-2">
              <div className="absolute inset-0 rounded-full animate-ping" style={{ background: '#40806055' }} />
              <div className="absolute inset-0 rounded-full" style={{ background: '#408060', boxShadow: '0 0 6px #408060' }} />
            </div>
            <span className="text-[11px] font-bold tracking-widest" style={{ color: '#6a8a60' }}>
              COMM-LINK
            </span>
            {/* Timer */}
            <div
              className={`ml-auto rounded px-2 py-0.5 text-[11px] font-bold tracking-wider ${timerFlash ? 'animate-pulse' : ''}`}
              style={{
                color: timerColor,
                border: `1px solid ${timeRemaining <= 10 ? '#5a2020' : '#2a3a28'}`,
                background: timeRemaining <= 10 ? 'rgba(50,20,20,0.5)' : 'rgba(20,30,20,0.5)',
              }}
            >
              {isExpired ? '时间到!' : `${Math.ceil(timeRemaining)}s`}
            </div>
          </div>

          {/* Scanline effect */}
          <div
            className="pointer-events-none absolute inset-0 z-10 opacity-[0.03]"
            style={{ backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, #000 2px, #000 4px)' }}
          />

          {/* Messages area */}
          <div className="px-3 py-2 space-y-1.5 overflow-y-auto flex-1" style={{ maxHeight: '10rem' }}>
            {messages.length === 0 && (
              <div className="text-center py-3" style={{ color: '#3a3020' }}>
                <div className="text-[10px] tracking-wider">信号已连接 · 双通道接收中</div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.speaker === 'player' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className="max-w-[85%] rounded px-2.5 py-1 text-[11px] leading-relaxed"
                  style={{
                    background: msg.speaker === 'player'
                      ? 'linear-gradient(135deg, #1a1a10 0%, #20200f 100%)'
                      : msg.speaker === 'A'
                        ? 'linear-gradient(135deg, #0d1a14 0%, #142018 100%)'
                        : 'linear-gradient(135deg, #1a0d18 0%, #201420 100%)',
                    border: `1px solid ${
                      msg.speaker === 'player'
                        ? '#2a2a18'
                        : msg.speaker === 'A'
                          ? '#1a3a28'
                          : '#3a1a30'
                    }`,
                    color: msg.speaker === 'player'
                      ? '#8a8a50'
                      : msg.speaker === 'A'
                        ? '#5a9a70'
                        : '#aa5a80',
                  }}
                >
                  <div className="text-[8px] mb-0.5 tracking-wider" style={{ opacity: 0.5 }}>
                    {msg.speaker === 'player'
                      ? 'YOU ►'
                      : msg.speaker === 'A'
                        ? '◄ STELLA-A'
                        : '◄ STELLA-B'}
                  </div>
                  {msg.text}
                </div>
              </div>
            ))}
            {isSending && (
              <div className="flex justify-start">
                <div className="rounded px-2.5 py-1 text-[11px] animate-pulse" style={{ color: '#3a6a4a', background: '#0d1a14', border: '1px solid #1a3a28' }}>
                  ◄ 接收中...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input bar */}
          <div
            className="flex gap-2 px-3 py-1.5 items-center"
            style={{ background: '#0a0806', borderTop: '1px solid #2a2018' }}
          >
            <span className="text-[10px]" style={{ color: '#4a3a28' }}>{'>'}</span>
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isExpired ? '时间到！请选择开门' : '向两位Stella提问...'}
              disabled={isSending || isExpired}
              className="flex-1 bg-transparent text-[12px] placeholder-opacity-30 focus:outline-none"
              style={{ color: '#7a8a60', caretColor: '#408060' }}
            />
            {!isExpired && (
              <button
                onClick={handleSend}
                disabled={!canSend}
                className="rounded px-2.5 py-1 text-[10px] font-bold tracking-wider transition-colors"
                style={{
                  background: canSend ? 'linear-gradient(180deg, #2a4030 0%, #1a2a20 100%)' : '#1a1510',
                  border: `1px solid ${canSend ? '#3a5a40' : '#2a2018'}`,
                  color: canSend ? '#6aaa70' : '#3a3020',
                  cursor: canSend ? 'pointer' : 'not-allowed',
                }}
              >
                SEND
              </button>
            )}
          </div>
        </div>

        {/* Right side — door selection panel */}
        <div className="flex flex-col gap-2 w-28 shrink-0">
          {/* Door A button */}
          <button
            onClick={() => handleChoice('left')}
            className="rounded-md py-2 px-2 text-[10px] font-bold tracking-wider transition-colors cursor-pointer"
            style={{
              background: isExpired
                ? 'linear-gradient(180deg, #2a4030 0%, #1a2a20 100%)'
                : 'linear-gradient(135deg, #1a1410 0%, #2a1f15 100%)',
              border: `1px solid ${isExpired ? '#3a5a40' : '#4a3520'}`,
              color: isExpired ? '#6aaa70' : '#5a5a40',
              boxShadow: isExpired ? '0 0 8px #40806044' : 'none',
            }}
          >
            <div className="text-[8px] mb-0.5 opacity-60">◄ STELLA-A</div>
            选择左门
          </button>

          {/* Door B button */}
          <button
            onClick={() => handleChoice('right')}
            className="rounded-md py-2 px-2 text-[10px] font-bold tracking-wider transition-colors cursor-pointer"
            style={{
              background: isExpired
                ? 'linear-gradient(180deg, #3a2030 0%, #2a1020 100%)'
                : 'linear-gradient(135deg, #1a1410 0%, #2a1f15 100%)',
              border: `1px solid ${isExpired ? '#5a3040' : '#4a3520'}`,
              color: isExpired ? '#aa5a70' : '#5a5a40',
              boxShadow: isExpired ? '0 0 8px #aa5a7044' : 'none',
            }}
          >
            <div className="text-[8px] mb-0.5 opacity-60">STELLA-B ►</div>
            选择右门
          </button>

          {/* Close button */}
          <button
            className="rounded-md py-1.5 text-[10px] tracking-wider transition-colors cursor-pointer"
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
      </div>
    </div>
  );
}
