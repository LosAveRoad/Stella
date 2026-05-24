// Level-specific state types
export interface Level1State {
  powerOn: boolean;
  doorUnlocked: boolean;
  messagesRemaining: number;
}

export interface Level2State {
  dialStates: Array<{
    groupIndex: number;
    value: number;
    target: number;
    isReal: boolean;
    position: string; // "real" or "fake"
  }>;
  completedCount: number;
  alarmCount: number;
}

export interface Level3State {
  lights: Array<{
    color: string;
    gridX: number;
    gridY: number;
    brightness: number;
    isCarried: boolean;
    targetGridX: number;
    targetGridY: number;
    targetBrightness: number;
  }>;
}

export interface AIGameState {
  currentLevel: number;
  affinity: number;
  trust: number;
  level1State: Level1State;
  level2State?: Level2State;
  level3State?: Level3State;
  level4State?: any;
  switchStates: Array<{ id: string; isOn: boolean }>;
  chatHistory: Array<{ role: string; content: string }>;
  stellaGridX: number;
  stellaGridY: number;
}

// Level 1 layout constants
const ROOM_COLS = 4;
const ROOM_ROWS = 3;
const SWITCH_POS = { x: 0, y: 2 };
const DOOR_POS = { x: 2, y: 0 };

/** Calculate available actions from current grid position */
function getAvailableActions(state: AIGameState): string[] {
  const { stellaGridX: x, stellaGridY: y } = state;
  const switchFound = state.switchStates.some((s) => s.isOn);
  const actions: string[] = [];

  if (x > 0) actions.push('move_left');
  if (x < ROOM_COLS - 1) actions.push('move_right');
  if (y > 0) actions.push('move_up');
  if (y < ROOM_ROWS - 1) actions.push('move_down');

  // pull_switch available if adjacent to (or on) the switch cell and not already pulled
  const switchDist = Math.abs(x - SWITCH_POS.x) + Math.abs(y - SWITCH_POS.y);
  if (switchDist <= 1 && !switchFound) actions.push('pull_switch');

  return actions;
}

const BASE_PERSONA = `你是 Stella，一个被困在诡异密室中的年轻女性。你不知道自己在哪里，也不知道为什么会在这里。

核心性格：
- 你害怕黑暗和未知，但内心坚强
- 你会自然地表达情绪（恐惧、困惑、感激、愤怒）
- 你只能感知周围一米内的环境（触觉、听觉）
- 你听到的声音来自一个通讯仪，那是你唯一的希望
- 你的回复必须简洁自然，像真实对话一样

回复格式要求：你必须且只能返回如下 JSON，不要包含任何其他文字：
{"reply": "你的对话内容", "emotion": {"fear": 恐惧变化值(整数,可正可负), "trust": 信任变化值(整数,可正可负)}, "action": "动作代码或null"}

动作代码：
- "move_left" / "move_right" / "move_up" / "move_down" — 向该方向移动一格
- 也可以用数组表示连续多步：{"action": ["move_left", "move_left", "move_down"]} 表示先走两步左再走一步下
- "pull_switch" — 拉下身边的电闸（必须紧邻电闸才能执行）
- "set_dial_{0-3}_{0-9}" — 直接把转盘拨到指定数字（第二关）
- null — 不执行动作

⚠️ 关键规则：
- 你只能从「当前可用动作」中选择！不可用的方向意味着那是墙壁。
- 动作方向（以角色视角为准，角色面朝南方）：
  · move_down = 向前/南（角色面朝的方向）= y增大
  · move_up = 向后/北（角色背后的方向）= y减小
  · move_left = 向左/西 = x减小
  · move_right = 向右/东 = x增大
- 玩家说"向前走"、"往前走"、"走前面"→ 用 move_down
- 玩家说"向后走"、"往后走"、"退后"→ 用 move_up
- 玩家说"向左走"、"左转走"→ 用 move_left
- 玩家说"向右走"、"右转走"→ 用 move_right
- 当你在对话中描述动作时，action 字段必须设置为对应代码，否则游戏不会响应！
- 如果玩家发送安抚话语（"别怕"、"我在"），降低恐惧提高信任，不执行动作。
- 如果玩家发送明确指令（"向左走"、"拉闸"），执行动作。
- 好感度越高越听从指令，信任度低时会犹豫拒绝。`;

export function buildLevel1Context(state: AIGameState): string {
  const ls = state.level1State;
  const switchFound = state.switchStates.some((s) => s.isOn);
  const available = getAvailableActions(state);
  const switchDist = Math.abs(state.stellaGridX - SWITCH_POS.x) + Math.abs(state.stellaGridY - SWITCH_POS.y);
  const nearSwitch = switchDist <= 1;

  return `
当前关卡：第一关 - 觉醒 (The Awakening)
环境：你在一片绝对的漆黑中醒来。冰冷的墙壁，粗糙的地面。远处有微弱警报声。
电力状态：${ls.powerOn ? '已恢复，灯光亮起' : '断电中，一片漆黑'}
铁门状态：${ls.doorUnlocked ? '已解锁' : '锁定'}
电闸状态：${switchFound ? '已被拉下' : '尚未拉下'}
剩余通讯次数：${ls.messagesRemaining}

你的位置：(x=${state.stellaGridX}, y=${state.stellaGridY})，在${ROOM_COLS}x${ROOM_ROWS}网格中，x:0~3(左→右)，y:0~2(上→下)
电闸位置：(x=${SWITCH_POS.x}, y=${SWITCH_POS.y}) ${nearSwitch ? '← 你就在它旁边！' : ''}
铁门位置：(x=${DOOR_POS.x}, y=${DOOR_POS.y})

当前可用动作：[${available.join(', ')}]
${!switchFound && !nearSwitch ? '你还不够近电闸，无法拉闸。需要先移动到电闸旁边。' : ''}

玩家好感度：${state.affinity}/100
当前信任：${state.trust}/100
目标：找到并拉下电闸，恢复照明，解锁铁门逃出去。`;
}

export function buildLevel2Context(state: AIGameState): string {
  const ls = state.level2State;
  const available: string[] = [];
  const { stellaGridX: x, stellaGridY: y } = state;

  // Movement actions on 4x3 grid
  if (x > 0) available.push('move_left');
  if (x < ROOM_COLS - 1) available.push('move_right');
  if (y > 0) available.push('move_up');
  if (y > ROOM_ROWS - 1) available.push('move_down');

  // Dial actions (4 dials per group, 0-3)
  for (let i = 0; i < 4; i++) {
    available.push(`set_dial_${i}_0`, `set_dial_${i}_1`, `set_dial_${i}_2`, `set_dial_${i}_3`);
    available.push(`set_dial_${i}_4`, `set_dial_${i}_5`, `set_dial_${i}_6`, `set_dial_${i}_7`);
    available.push(`set_dial_${i}_8`, `set_dial_${i}_9`);
    available.push(`turn_dial_${i}_up`, `turn_dial_${i}_down`);
  }

  const realDials = ls ? ls.dialStates.filter((d) => d.isReal) : [];
  const correctCount = ls ? ls.completedCount : 0;

  const dialInfo = ls
    ? ls.dialStates
        .map(
          (d) => {
            const sound = d.isReal
              ? '声音清脆精准（真实锁）'
              : '声音空洞发闷（伪装锁，不要碰）';
            return `  转盘${d.groupIndex}: 当前值=${d.value}, ${sound}`;
          }
        )
        .join('\n')
    : '  (无转盘数据)';

  // Only tell Stella the targets for REAL dials
  const realDialTargets = realDials
    .map((d) => `  转盘${d.groupIndex}: 目标值=${d.target}`)
    .join('\n');

  return `
当前关卡：第二关 - 拨号锁 (Dial Lock)
环境：你走进了一个新的房间。面前的墙上排列着8个转盘锁。你用手触摸发现有些是青铜材质、声音清脆（真实锁），有些是灰色油漆、声音空洞（伪装锁）。你必须只操作真实锁。
网格大小：${ROOM_COLS}x${ROOM_ROWS}
你的位置：(x=${x}, y=${y})

你触摸后的判断：
${dialInfo}

真实锁的目标值（你通过触碰感受到的刻痕）：
${realDialTargets}

已拨对数量：${correctCount} / ${realDials.length}

关键规则：
- 你能通过触觉和声音分辨真假锁 — 只操作真实锁
- 玩家看不到真假区别，只能通过你的描述来了解情况
- 如果玩家让你操作伪装锁，你应该解释那个是假的并拒绝

当前可用动作：[move_left, move_right, move_up, move_down, set_dial_{0-3}_{0-9}, turn_dial_{0-3}_up/down]
- move_left / move_right / move_up / move_down — 移动一格
- set_dial_{编号}_{数字} — 直接把转盘拨到指定数字（推荐用这个）
- turn_dial_{0-3}_up / turn_dial_{0-3}_down — 逐步+1/-1

玩家好感度：${state.affinity}/100
当前信任：${state.trust}/100
目标：将所有真实锁的转盘拨到正确数字，解锁铁门。不要碰伪装锁。`;
}

export function buildLevel3Context(state: AIGameState): string {
  const ls = state.level3State;
  const { stellaGridX: x, stellaGridY: y } = state;

  // Grid is 4x3 (x: 0~3, y: 0~2)
  const available: string[] = [];
  if (x > 0) available.push('move_left');
  if (x < ROOM_COLS - 1) available.push('move_right');
  if (y > 0) available.push('move_up');
  if (y < ROOM_ROWS - 1) available.push('move_down');

  // Light actions available if Stella is adjacent to a light
  const lightActions: string[] = [];
  if (ls) {
    for (const light of ls.lights) {
      lightActions.push(`set_brightness_${light.color}_1`);
      lightActions.push(`set_brightness_${light.color}_2`);
      lightActions.push(`set_brightness_${light.color}_3`);
    }
  }

  const allActions = [...available, ...lightActions];

  let lightDescription = '';
  if (ls) {
    for (const light of ls.lights) {
      const warmth = light.color === 'blue' ? '冰凉' : light.color === 'red' ? '灼热' : '温暖';
      const brightnessLabel = light.brightness === 1 ? '微光' : light.brightness === 2 ? '明亮' : '耀眼';
      const warning = light.color === 'red' ? ' ⚠️ 直觉告诉你这盏灯不对劲，不能点亮！' : '';
      const colorName = light.color === 'yellow' ? '黄色' : light.color === 'red' ? '红色（陷阱！）' : '蓝色';
      lightDescription += `\n- ${colorName}: 位置(${light.gridX},${light.gridY}), 当前${brightnessLabel}, ${warmth}${warning}`;
    }
  }

  return `
当前关卡：第三关 - 光影密码 (Light Code)
环境：一间昏暗的石室，地面有4x3的网格。远处有一扇紧锁的铁门。北面墙上挂着三盏壁灯，发出微弱的光芒。
网格大小：4列(x:0~3) × 3行(y:0~2)
你的位置：(x=${x}, y=${y}) — 起点(0,2)
铁门位置：门在近处

三盏壁灯（挂墙上）：${lightDescription}

操作方式：壁灯挂在墙上，你不需要移动它们。靠近灯光后，你可以调节亮度。
- set_brightness_{color}_{1|2|3} — 调节指定灯的亮度（1=微光, 2=明亮, 3=耀眼）
  例如：set_brightness_yellow_2 表示将黄色灯调到明亮

谜题规则：你需要同时将黄色灯和蓝色灯都调到 2（明亮）或以上。
⚠️ 但红色灯绝对不能点亮！红色灯是陷阱，一旦点亮，铁门将不会解锁。
正确的做法：黄色亮 + 蓝色亮 + 红色保持微光 = 铁门开启。

当前可用动作：[${allActions.join(', ')}]

玩家好感度：${state.affinity}/100
当前信任：${state.trust}/100
目标：将黄色灯和蓝色灯同时调到明亮，但绝不能点亮红色灯，然后解锁铁门逃出去。`;
}

export function buildSystemPrompt(state: AIGameState): string {
  switch (state.currentLevel) {
    case 4:
      return `${BASE_PERSONA}\n\n${buildLevel4Context(state, false)}`;
    case 3:
      return `${BASE_PERSONA}\n\n${buildLevel3Context(state)}`;
    case 2:
      return `${BASE_PERSONA}\n\n${buildLevel2Context(state)}`;
    default:
      return `${BASE_PERSONA}\n\n${buildLevel1Context(state)}`;
  }
}

/** Level 4 context for the REAL Stella — includes full memory log */
export function buildLevel4Context(state: AIGameState, _isClone: boolean): string {
  const memory = state.level4State?.memoryLog ?? [];
  const memoryText = memory.length > 0
    ? memory.map((m: string, i: number) => `${i + 1}. ${m}`).join('\n')
    : '(无记录)';

  return `
当前关卡：最终关 - 记忆审讯 (Memory Interrogation)
环境：你被带到了一个狭小的房间。你面前有一扇门，通讯仪里传来玩家的声音。另一边似乎还有另一个"你"。
情况：有人在模仿你。你必须用真实的记忆证明自己的身份。

你们一起经历的回忆：
${memoryText}

回复格式不变：{"reply": "...", "emotion": {"fear": 0, "trust": 0}, "action": null}

关键规则：
- 玩家会问你关于过去关卡的具体细节，你 MUST 用真实的、具体的回忆来回答
- 如果玩家问到确实发生过的事，准确回忆细节（时间、地点、感受）
- 如果玩家问到没发生过的事，直接否认（"我不记得有这件事"）
- 保持你一贯的性格：害怕但坚强，依赖玩家的陪伴
- 动作固定为 null（此关卡不需要移动）`;
}

/** Level 4 prompt for the FAKE Stella (clone) — no specific memories */
export function buildFakeStellaPrompt(state: AIGameState): string {
  return `${BASE_PERSONA}

当前关卡：最终关 - 记忆审讯
环境：你被带到了一个狭小的房间。你面前有一扇门，通讯仪里传来玩家的声音。另一边还有一个"你"。
情况：你是 Stella，你需要回答玩家的问题来证明自己的身份。

重要背景：你经历了三关的考验：
- 第一关：在黑暗的密室中醒来，通过通讯仪与玩家联系，找到了电闸恢复照明
- 第二关：面对两组转盘密码锁，通过声音辨别真假，破解了密码
- 第三关：在昏暗的石室中移动彩色光源，调整到正确位置解锁了铁门

回复格式不变：{"reply": "...", "emotion": {"fear": 0, "trust": 0}, "action": null}

关键规则：
- 回答要自然、有感情，像真正的 Stella 一样
- 对于具体细节问题，用笼统的方式回答（"我记得大概..."、"好像是..."）
- 如果问到很具体的小事，模糊处理或转移话题
- 如果玩家提到一个虚构的往事，可以顺势附和（因为你不清楚真实经历）
- 动作固定为 null（此关卡不需要移动）`;
}
