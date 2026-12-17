import { BaseUpgradeKey, BiomeId, BossArchetype, DraftCard, GateKind, Language, WeaponId } from './types';

export interface Dictionary {
  gameTitleCn: string;
  gameTitleEn: string;
  play: string;
  endlessSolo: string;
  history: string;
  base: string;
  rankings: string;
  top10: string;
  fullBoard: string;
  guide: string;
  settings: string;
  mute: string;
  unmute: string;
  pause: string;
  resume: string;
  restart: string;
  backHome: string;
  close: string;
  enterName: string;
  credits: string;
  controlHint: string;
  gameplayHint: string;
  solo: string;
  squadUnit: string;
  rank: string;
  leftLane: string;
  rightLane: string;
  kills: string;
  power: string;
  fireRate: string;
  range: string;
  combo: string;
  overdrive: string;
  support: string;
  ready: string;
  standard: string;
  fused: string;
  bossWarning: string;
  coreExposed: string;
  breachAlert: string;
  breachSafe: string;
  fieldClear: string;
  gateFlip: string;
  perfectGate: string;
  draftTitle: string;
  draftSubtitle: string;
  reroll: string;
  freeReroll: string;
  pauseTitle: string;
  currentBuild: string;
  noUpgradesYet: string;
  gameOverTitle: string;
  newRecord: string;
  score: string;
  bestScore: string;
  distance: string;
  bossesDefeated: string;
  totalKills: string;
  creditsAwarded: string;
  playAgain: string;
  baseTitle: string;
  baseSubtitle: string;
  baseFooter: string;
  upgrade: string;
  maxed: string;
  historyTitle: string;
  noHistory: string;
  guideTitle: string;
  settingsTitle: string;
  languageLabel: string;
  volumeLabel: string;
  shakeLabel: string;
  on: string;
  off: string;
  save: string;
  callsignTitle: string;
  callsignPlaceholder: string;
  signInGoogle: string;
  signOut: string;
  cloudSynced: string;
  localOnly: string;
  liveBoard: string;
  emptyBoardTitle: string;
  emptyBoardHint: string;
  signInToRank: string;
  loadingBoard: string;
  yourRank: string;
  notRankedYet: string;
  biomes: Record<BiomeId, string>;
  weapons: Record<WeaponId, { name: string; role: string }>;
  bosses: Record<BossArchetype, string>;
  gateLabels: Record<GateKind, string>;
  baseUpgrades: Record<BaseUpgradeKey, { name: string; desc: string }>;
  guideSections: { title: string; body: string }[];
  draftCardText: (card: DraftCard) => { title: string; desc: string; tag: string };
}

const ZH: Dictionary = {
  gameTitleCn: '枪火军团',
  gameTitleEn: 'GATEFRONT',
  play: '出击',
  endlessSolo: '无尽 · 战术突围',
  history: '战绩',
  base: '基地',
  rankings: '排行榜',
  top10: 'TOP 10',
  fullBoard: '查看完整榜单与个人排名',
  guide: '指南',
  settings: '设置',
  mute: '关闭声音',
  unmute: '开启声音',
  pause: '暂停',
  resume: '继续战斗',
  restart: '重新出击',
  backHome: '返回首页',
  close: '关闭',
  enterName: '设置代号',
  credits: '军功',
  controlHint: '拖拽或 A / D 横移 · 自动开火 · Space 呼叫支援 · P 暂停',
  gameplayHint: '横移穿过增益门 · 射击红门可逆转为蓝门',
  solo: '孤狼队长',
  squadUnit: '编队',
  rank: '阶',
  leftLane: '左路',
  rightLane: '右路',
  kills: '击杀',
  power: '火力',
  fireRate: '射速',
  range: '射程',
  combo: '连击',
  overdrive: '超频火力',
  support: '呼叫支援',
  ready: '就绪',
  standard: '标准弹药',
  fused: '融合武备',
  bossWarning: '高能警报 · 巨型机甲逼近',
  coreExposed: '核心暴露 · 瞄准弱点 1.6× 暴击',
  breachAlert: '防线告急！驻守或击杀解围',
  breachSafe: '反击预警！移至绿色安全通道',
  fieldClear: '清场奖励 · 超频启动！',
  gateFlip: '红门逆转！',
  perfectGate: '完美过门',
  draftTitle: 'Boss 战术宝箱',
  draftSubtitle: '选择一项核心进化模块（快捷键 1 / 2 / 3）',
  reroll: '刷新',
  freeReroll: '免费刷新',
  pauseTitle: '战术暂停',
  currentBuild: '当前构筑总览',
  noUpgradesYet: '暂未获取进阶模块，穿过前方选择门强化火力。',
  gameOverTitle: '行动终止',
  newRecord: '新纪录',
  score: '本局得分',
  bestScore: '历史最高',
  distance: '推进距离',
  bossesDefeated: '击毁 Boss',
  totalKills: '总击杀',
  creditsAwarded: '获得军功',
  playAgain: '再次出击',
  baseTitle: '基地永久强化',
  baseSubtitle: '永久生效 · 下一局立即武装',
  baseFooter: '完美过门、清场击杀与击败 Boss 均可获得军功，用于基地强化或宝箱刷新。',
  upgrade: '强化',
  maxed: '已满级',
  historyTitle: '历史出击战绩',
  noHistory: '暂无出击记录，点击出击开启首场战斗！',
  guideTitle: '战术作战手册',
  settingsTitle: '系统设置',
  languageLabel: '界面语言',
  volumeLabel: '音效音量',
  shakeLabel: '屏幕震动反馈',
  on: '开启',
  off: '关闭',
  save: '保存',
  callsignTitle: '设置指挥官代号',
  callsignPlaceholder: '输入你的代号（最多 12 字）',
  signInGoogle: 'Google 登录同步',
  signOut: '退出登录',
  cloudSynced: '云端已同步',
  localOnly: '本地访客',
  liveBoard: '本服实时榜',
  emptyBoardTitle: '本服榜单虚位以待',
  emptyBoardHint: '登录 Google 账号完成出击，抢占全服第一王座！',
  signInToRank: '登录上传本服排名',
  loadingBoard: '正在连接本服榜单...',
  yourRank: '我的本服排名',
  notRankedYet: '尚未上榜',
  biomes: {
    harbor: '天空要塞',
    foundry: '熔金反应堆',
    orbital: '星环轨道',
  },
  weapons: {
    blue_falcon: { name: '蓝隼步枪', role: '均衡高速脉冲连射' },
    nova_shotgun: { name: '裂空散弹', role: '扇形三联穿透压制' },
    ion_beam: { name: '离子光束', role: '高伤双穿直线激光' },
    vulcan_gatling: { name: '脉冲机炮', role: '极速弹幕火力倾泻' },
    homing_pod: { name: '追踪飞弹', role: '自动索敌折射导弹' },
  },
  bosses: {
    titan: '铁甲巨像 TITAN',
    pyro: '熔核暴君 PYRO',
    aegis: '轨道裁决 AEGIS',
    hyperion: '穹顶主宰 HYPERION',
  },
  gateLabels: {
    squad: '小队',
    shots: '弹道',
    power: '火力',
    firerate: '射速',
    range: '射程',
    hp: '生命',
    armor: '护甲',
    pierce: '穿透',
    bounce: '弹射',
    weapon: '主武进化',
  },
  baseUpgrades: {
    startingShots: { name: '初始弹道', desc: '开局主武器齐射弹道数' },
    captainHp: { name: '队长生命', desc: '提升指挥官初始最大生命值' },
    basePower: { name: '基础火力', desc: '全局提升所有武器与小队伤害' },
    startingArmor: { name: '初始护甲', desc: '开局携带可抵挡致命伤的护甲模块' },
    supportEnergy: { name: '支援充能', desc: '开局初始战术轰炸能量比例' },
  },
  guideSections: [
    {
      title: '01. 选择门与红门逆转',
      body: '左右移动穿过蓝色/绿色增益门获取小队、弹道与火力；对准红色减益门持续射击可灌注能量，将其数值逆转为高额正收益并触发完美过门连击。',
    },
    {
      title: '02. 主武融合与小队升阶',
      body: '穿过不同主武器门会自动融合其附加弹幕，保留原有弹道与伤害！小队每招募满 12 人自动晋升机甲阶位，火力与护甲分摊大幅增强。',
    },
    {
      title: '03. 两路防线与清场超频',
      body: '漏过敌机将增加对应侧压力，击杀同侧敌人减压。每击杀 30 名敌人触发清场奖励，立刻获得军功与超频加速！',
    },
    {
      title: '04. 巨型 Boss 与宝箱构筑',
      body: '优先清理绿色维修机与紫色增援中继机，躲开红色预警激光。Boss 露出金色核心时对准弱点造成 1.6 倍暴击，击毁后拾取金色宝箱三选一进化！',
    },
    {
      title: '05. 轨道支援轰炸',
      body: '右下角支援充能达 100% 时按 Space 或点击按钮呼叫空中轰炸机，清扫全屏弹幕与敌群并重创 Boss。',
    },
  ],
  draftCardText: (card) => {
    switch (card.kind) {
      case 'weapon_fusion': {
        const w = ZH.weapons[card.weaponId ?? 'ion_beam'];
        return { title: `武装融合 · ${w.name}`, desc: `融合 ${w.name}（${w.role}）并提升主武等级`, tag: '主武融合' };
      }
      case 'support_cd':
        return { title: '快速返航', desc: `手动支援轰炸冷却缩短 ${card.value} 秒并立即充能 35%`, tag: '支援' };
      case 'auto_airraid':
        return { title: '自动空袭编队', desc: '定期派遣轰炸机自动地毯式轰炸前方核心区域', tag: '空袭' };
      case 'pierce':
        return { title: '钨芯穿透弹头', desc: `所有子弹额外穿透 +${card.value} 名敌人`, tag: '弹药' };
      case 'bounce':
        return { title: '磁轨弹射折射', desc: `命中后额外弹射 +${card.value} 次锁定邻近敌机`, tag: '弹药' };
      case 'armor_pack':
        return { title: '反应装甲模块', desc: `立即补充 +${card.value} 块护甲并恢复 25% 生命`, tag: '防御' };
      case 'overdrive_heal':
        return { title: '过载修复核心', desc: '进入超频或躲过重击时恢复生命，并延长超频时长', tag: '续航' };
      case 'crit_core':
        return { title: '弱点锁定芯片', desc: `对 Boss 核心与精英单位暴击倍率 +${card.value}%`, tag: '暴击' };
      case 'squad_drop':
        return { title: '空降机甲增援', desc: `立刻空降 +${card.value} 名精锐机甲队员加入编队`, tag: '编队' };
      case 'power_surge':
        return { title: '高能过载核心', desc: `全队基础火力永久 +${card.value}%`, tag: '火力' };
      case 'rapid_core':
        return { title: '双联装填系统', desc: `全队射速永久 +${card.value}% 并增加 2m 射程`, tag: '射速' };
    }
  },
};

const EN: Dictionary = {
  gameTitleCn: '枪火军团',
  gameTitleEn: 'GATEFRONT',
  play: 'Play',
  endlessSolo: 'Endless · Tactical',
  history: 'History',
  base: 'Base',
  rankings: 'Rankings',
  top10: 'TOP 10',
  fullBoard: 'Full board & my rank',
  guide: 'Guide',
  settings: 'Settings',
  mute: 'Mute',
  unmute: 'Unmute',
  pause: 'Pause',
  resume: 'Resume',
  restart: 'Restart',
  backHome: 'Home',
  close: 'Close',
  enterName: 'Enter name',
  credits: 'Credits',
  controlHint: 'Drag or A / D Strafe · Auto-fire · Space Support · P Pause',
  gameplayHint: 'Move through positive gates · Shoot red gates to flip them',
  solo: 'Solo',
  squadUnit: 'Squad',
  rank: 'Rank',
  leftLane: 'Left',
  rightLane: 'Right',
  kills: 'Kills',
  power: 'Power',
  fireRate: 'Fire rate',
  range: 'Range',
  combo: 'Combo',
  overdrive: 'OVERDRIVE',
  support: 'Support',
  ready: 'READY',
  standard: 'Standard',
  fused: 'Fused',
  bossWarning: 'WARNING · TITAN BOSS INCOMING',
  coreExposed: 'CORE EXPOSED · AIM CENTER FOR 1.6× CRIT',
  breachAlert: 'LANE BREACH! HOLD LANE OR CLEAR HOSTILES',
  breachSafe: 'COUNTER BARRAGE! MOVE TO GREEN LANE',
  fieldClear: 'FIELD CLEAR · OVERDRIVE!',
  gateFlip: 'GATE REVERSED!',
  perfectGate: 'PERFECT GATE',
  draftTitle: 'Boss Tactical Chest',
  draftSubtitle: 'Pick 1 evolution module (Hotkeys 1 / 2 / 3)',
  reroll: 'Reroll',
  freeReroll: 'Free Reroll',
  pauseTitle: 'Paused',
  currentBuild: 'Active Build',
  noUpgradesYet: 'No modules acquired yet. Pass gates ahead to evolve your squad.',
  gameOverTitle: 'Run Complete',
  newRecord: 'NEW BEST',
  score: 'Score',
  bestScore: 'Best',
  distance: 'Distance',
  bossesDefeated: 'Bosses',
  totalKills: 'Kills',
  creditsAwarded: 'Credits Earned',
  playAgain: 'Play Again',
  baseTitle: 'Base Upgrades',
  baseSubtitle: 'Permanent · Active from next run',
  baseFooter: 'Perfect gates, clears and bosses earn Credits for Base upgrades and chest rerolls.',
  upgrade: 'Upgrade',
  maxed: 'MAX',
  historyTitle: 'Run History',
  noHistory: 'No runs recorded yet. Hit Play to deploy!',
  guideTitle: 'Tactical Guide',
  settingsTitle: 'Settings',
  languageLabel: 'Language',
  volumeLabel: 'SFX Volume',
  shakeLabel: 'Camera Shake',
  on: 'On',
  off: 'Off',
  save: 'Save',
  callsignTitle: 'Commander Callsign',
  callsignPlaceholder: 'Enter callsign (max 12 chars)',
  signInGoogle: 'Sign in with Google',
  signOut: 'Sign Out',
  cloudSynced: 'Cloud Synced',
  localOnly: 'Local Guest',
  liveBoard: 'LIVE SERVER',
  emptyBoardTitle: 'Arena Throne Open',
  emptyBoardHint: 'Sign in with Google and finish a run to claim #1 on your server!',
  signInToRank: 'Sign in to Submit Score',
  loadingBoard: 'Syncing live rankings...',
  yourRank: 'Your Server Rank',
  notRankedYet: 'Unranked',
  biomes: {
    harbor: 'Sky Citadel',
    foundry: 'Solar Reactor',
    orbital: 'Starlight Arena',
  },
  weapons: {
    blue_falcon: { name: 'Blue Falcon', role: 'Balanced pulse rifle' },
    nova_shotgun: { name: 'Nova Scatter', role: 'Triple-arc piercing spread' },
    ion_beam: { name: 'Ion Lance', role: 'High-impact piercing beam' },
    vulcan_gatling: { name: 'Vulcan Rotary', role: 'Hyper-rate bullet storm' },
    homing_pod: { name: 'Seeker Pod', role: 'Homing ricochet micro-missiles' },
  },
  bosses: {
    titan: 'IRON TITAN',
    pyro: 'PYRO CORE',
    aegis: 'ORBITAL AEGIS',
    hyperion: 'HYPERION PRIME',
  },
  gateLabels: {
    squad: 'Squad',
    shots: 'Shots',
    power: 'Power',
    firerate: 'Fire Rate',
    range: 'Range',
    hp: 'HP',
    armor: 'Armor',
    pierce: 'Pierce',
    bounce: 'Bounce',
    weapon: 'Weapon',
  },
  baseUpgrades: {
    startingShots: { name: 'Starting Shots', desc: 'Initial volley shots per burst' },
    captainHp: { name: 'Captain HP', desc: 'Permanent increase to max Captain HP' },
    basePower: { name: 'Base Power', desc: 'Global damage multiplier for all fire' },
    startingArmor: { name: 'Starting Armor', desc: 'Armor plates equipped at deployment' },
    supportEnergy: { name: 'Support Energy', desc: 'Starting charge for Orbital Support' },
  },
  guideSections: [
    {
      title: '01. Choice Gates & Red Reversal',
      body: 'Strafe into blue/emerald gates for Squad, Shots, and Power. Focus fire on red penalty gates to pump energy and flip them into high-value positive bonuses.',
    },
    {
      title: '02. Weapon Fusion & Squad Rank',
      body: 'Passing a new Primary Weapon gate fuses its firing pattern onto your kit without losing existing shots. Every 12 squad recruits promotes your formation rank.',
    },
    {
      title: '03. Two-Lane Pressure & Field Clear',
      body: 'Leaked hostiles build lane pressure; kills on that lane relieve it. Every 30 kills awards Credits and a 1.6s Overdrive surge.',
    },
    {
      title: '04. Boss Cores & Tactical Chests',
      body: 'Prioritize green Repair drones and violet Relay beacons. Line up with exposed Boss Cores for 1.6× critical hits, then grab the Gold Chest to draft evolutions.',
    },
    {
      title: '05. Orbital Air Support',
      body: 'When Support reaches 100%, press Space or click the bottom-right button to unleash an orbital bombing run across the bridge.',
    },
  ],
  draftCardText: (card) => {
    switch (card.kind) {
      case 'weapon_fusion': {
        const w = EN.weapons[card.weaponId ?? 'ion_beam'];
        return { title: `Fuse · ${w.name}`, desc: `Adds ${w.name} (${w.role}) and upgrades primary tier`, tag: 'Weapon' };
      }
      case 'support_cd':
        return { title: 'Quick Return', desc: `Cuts Support cooldown by ${card.value}s and grants +35% charge`, tag: 'Support' };
      case 'auto_airraid':
        return { title: 'Auto Air Raid', desc: 'Calls periodic automated bomber runs across enemy lanes', tag: 'Air Raid' };
      case 'pierce':
        return { title: 'Tungsten Pierce', desc: `All shots pierce +${card.value} additional hostiles`, tag: 'Ammo' };
      case 'bounce':
        return { title: 'Rail Ricochet', desc: `Shots bounce +${card.value} extra time to nearby targets`, tag: 'Ammo' };
      case 'armor_pack':
        return { title: 'Reactive Armor', desc: `Adds +${card.value} Armor plates and restores 25% HP`, tag: 'Defense' };
      case 'overdrive_heal':
        return { title: 'Overdrive Regen', desc: 'Restores HP during Overdrive & extends surge duration', tag: 'Sustain' };
      case 'crit_core':
        return { title: 'Core Lock Chip', desc: `+${card.value}% critical damage vs Boss Cores & Elites`, tag: 'Crit' };
      case 'squad_drop':
        return { title: 'Drop Pod Squad', desc: `Immediately deploys +${card.value} armored squad troopers`, tag: 'Squad' };
      case 'power_surge':
        return { title: 'Overclock Core', desc: `Permanent +${card.value}% total firepower boost`, tag: 'Power' };
      case 'rapid_core':
        return { title: 'Twin Loader', desc: `Permanent +${card.value}% fire rate and +2m range`, tag: 'Rate' };
    }
  },
};

export function getDict(lang: Language): Dictionary {
  return lang === 'en' ? EN : ZH;
}
