/* Static campaign content shared by every web screen. */
window.MG = window.MG || {};

MG.RULES = {
  HINT_FREE: 0x01,
  HALF_NONCRIT: 0x02,
  FAST_GAUGE: 0x04,
  GUARD_QTE: 0x08,
  ARMOR_BREAK: 0x10,
  ENRAGE: 0x20,
};

MG.HEROES = [
  { key: 'zero', name: '赛罗奥特曼', short: '赛罗', perkText: '必杀槽 +25%', accent: '#4c9dff', perk: 'gauge' },
  { key: 'taro', name: '泰罗奥特曼', short: '泰罗', perkText: '暴击伤害 +1', accent: '#ff5a5a', perk: 'critDamage' },
  { key: 'mebius', name: '梦比优斯奥特曼', short: '梦比优斯', perkText: '答题时间 +0.8秒', accent: '#f2c14e', perk: 'time' },
  { key: 'z', name: '泽塔奥特曼', short: '泽塔', perkText: '暴击区 +30%', accent: '#7be3ff', perk: 'critZone' },
  { key: 'tiga', name: '迪迦奥特曼', short: '迪迦', perkText: '每关首次受伤免疫', accent: '#b07cff', perk: 'shield' },
  { key: 'belial', name: '贝利亚奥特曼', short: '贝利亚', perkText: '暴击伤害 +1', accent: '#ff3b6b', perk: 'critDamage' },
  { key: 'royal', name: '捷德奥特曼·尊皇', short: '捷德·尊皇', perkText: '每关首次受伤免疫', accent: '#5f8cff', perk: 'shield' },
  { key: 'seven', name: '赛文奥特曼', short: '赛文', perkText: '暴击区 +30%', accent: '#ff8a3d', perk: 'critZone' },
  { key: 'ginga', name: '银河奥特曼', short: '银河', perkText: '必杀槽 +25%', accent: '#8fd3ff', perk: 'gauge' },
  { key: 'orb', name: '欧布奥特曼·斯派修姆', short: '欧布·斯派修姆', perkText: '暴击伤害 +1', accent: '#ff6f91', perk: 'critDamage' },
  { key: 'orb_thunder', name: '欧布奥特曼·雷霆胸章', short: '欧布·雷霆', perkText: '必杀槽 +25%', accent: '#ff3b3b', perk: 'gauge' },
  { key: 'galaxy', name: '捷德奥特曼·银河崛起', short: '捷德·银河', perkText: '暴击区 +30%', accent: '#4ce0c8', perk: 'critZone' },
  { key: 'trigger', name: '特利迦奥特曼', short: '特利迦', perkText: '答题时间 +0.8秒', accent: '#c08cff', perk: 'time' },
  { key: 'decker', name: '德凯奥特曼', short: '德凯', perkText: '暴击区 +30%', accent: '#5ad1ff', perk: 'critZone' },
  { key: 'blazar', name: '布莱泽奥特曼', short: '布莱泽', perkText: '每关首次受伤免疫', accent: '#6fa8ff', perk: 'shield' },
  { key: 'ultimate_zero', name: '究极赛罗', short: '究极赛罗', perkText: '必杀槽 +25%', accent: '#ffd166', perk: 'gauge' },
  { key: 'x', name: '艾克斯奥特曼', short: '艾克斯', perkText: '暴击区 +30%', accent: '#38d6ff', perk: 'critZone' },
  { key: 'zoffy', name: '佐菲奥特曼', short: '佐菲', perkText: '必杀槽 +25%', accent: '#ffb347', perk: 'gauge' },
];

MG.STAGES = [
  { name: '街区警报', monsterKey: 'baltan', monsterName: '巴尔坦星人', domain: '20以内加减 · 2~5乘法', mathStage: 1, questionMs: 8000, monsterHp: 4, rules: MG.RULES.HINT_FREE, boss: false },
  { name: '荒原突袭', monsterKey: 'bemular', monsterName: '贝姆拉', domain: '20以内加减 · 2~5乘法', mathStage: 1, questionMs: 7800, monsterHp: 4, rules: 0, boss: false },
  { name: '深海来袭', monsterKey: 'eleking', monsterName: '艾雷王', domain: '100以内加减 · 6~9乘法', mathStage: 2, questionMs: 7000, monsterHp: 5, rules: MG.RULES.HALF_NONCRIT, boss: false },
  { name: '岩层震动', monsterKey: 'golza', monsterName: '哥尔赞', domain: '100以内加减 · 6~9乘法', mathStage: 2, questionMs: 6800, monsterHp: 5, rules: MG.RULES.FAST_GAUGE, boss: false },
  { name: '地底霸主', monsterKey: 'gomora', monsterName: '哥莫拉', domain: '退位减 · 乘除 · 填空', mathStage: 3, questionMs: 6200, monsterHp: 6, rules: 0, boss: false },
  { name: '钢铁猎手', monsterKey: 'kingjoe', monsterName: '金古桥', domain: '退位减 · 乘除 · 填空', mathStage: 3, questionMs: 6000, monsterHp: 6, rules: MG.RULES.GUARD_QTE, boss: false },
  { name: '赤色暴君', monsterKey: 'redking', monsterName: '雷德王', domain: '混合两步 · 100以内加减', mathStage: 4, questionMs: 5600, monsterHp: 7, rules: MG.RULES.ARMOR_BREAK, boss: false },
  { name: '冰火合体', monsterKey: 'tyrant', monsterName: '泰兰特', domain: '混合两步 · 100以内加减', mathStage: 4, questionMs: 5400, monsterHp: 7, rules: MG.RULES.HALF_NONCRIT, boss: false },
  { name: '宇宙恐龙', monsterKey: 'zetton', monsterName: '杰顿', domain: '混合两步 · 乘除 · 填空', mathStage: 4, questionMs: 5200, monsterHp: 8, rules: MG.RULES.ENRAGE, boss: true },
];

MG.MONSTERS = [
  { key: 'baltan', name: '巴尔坦星人', domain: '20以内加减 · 2~5乘法' },
  { key: 'bemular', name: '贝姆拉', domain: '20以内加减 · 2~5乘法' },
  { key: 'eleking', name: '艾雷王', domain: '100以内加减 · 6~9乘法' },
  { key: 'golza', name: '哥尔赞', domain: '100以内加减 · 6~9乘法' },
  { key: 'gomora', name: '哥莫拉', domain: '退位减 · 乘除 · 填空' },
  { key: 'kingjoe', name: '金古桥', domain: '退位减 · 乘除 · 填空' },
  { key: 'redking', name: '雷德王', domain: '混合两步 · 100以内加减' },
  { key: 'tyrant', name: '泰兰特', domain: '混合两步 · 100以内加减' },
  { key: 'zetton', name: '杰顿', domain: '混合两步 · 乘除 · 填空' },
  { key: 'blackking', name: '布莱克王', domain: '混合两步 · 100以内加减' },
  { key: 'twintail', name: '双尾怪', domain: '退位减 · 乘除 · 填空' },
];

MG.DIFFICULTIES = [
  { name: '星光', short: '轻松', detail: '时间 +31.5s · 5颗心 · 数学 -1档', timeBonus: 31500, hp: 5, monsterDelta: -1, mathDelta: -1, critWindow: 50 },
  { name: '烈焰', short: '标准', detail: '标准节奏 · 4颗心', timeBonus: 0, hp: 4, monsterDelta: 0, mathDelta: 0, critWindow: 40 },
  { name: '究极', short: '硬核', detail: '时间 -1s · 3颗心 · 怪兽 +1', timeBonus: -1000, hp: 3, monsterDelta: 1, mathDelta: 0, critWindow: 32 },
];

MG.MODES = [
  { id: 'campaign', name: '闯关', desc: '9 关战役 · 最终光线对拼' },
  { id: 'endless', name: '无尽', desc: '连续作战 · 波间加成', },
  { id: 'gauntlet', name: '三连战', desc: '第 7~9 关连续三场' },
  { id: 'time', name: '限时', desc: '60 秒 · 连击越高干扰越强' },
  { id: 'hundred', name: '百减', desc: '100 减法专项练习' },
];

MG.HERO_POSES = ['idle', 'fight', 'fly', 'beam', 'charge', 'kick', 'guard', 'victory'];
MG.MONSTER_POSES = ['idle', 'attack', 'roar', 'charge', 'hurt'];

MG.heroSprite = function (heroIndex, pose) {
  const hero = MG.HEROES[heroIndex] || MG.HEROES[0];
  return 'assets/sprites/heroes/' + hero.key + '-' + pose + '.webp';
};

MG.monsterSprite = function (monsterIndex, pose) {
  const monster = MG.MONSTERS[monsterIndex] || MG.MONSTERS[0];
  return 'assets/sprites/monsters/' + monster.key + '-' + pose + '.webp';
};

MG.monsterIndexByKey = function (key) {
  for (let i = 0; i < MG.MONSTERS.length; i++) {
    if (MG.MONSTERS[i].key === key) return i;
  }
  return 0;
};
