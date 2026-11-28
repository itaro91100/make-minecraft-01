// What the player carries and has become: the pack, the hotbar, XP and levels, the chosen class,
// lifetime stats, the three daily missions, achievements and the once-a-day login reward.
import { ACHIEVEMENTS, BLOCK, BLOCKS, CLASSES, DAILY_POOL, START_PACK, xpForLevel } from './config.js';

export class Progress {
  constructor() {
    this.pack = new Map();
    this.hotbar = [BLOCK.PLANK, BLOCK.BRICK, BLOCK.GLOWSTONE, BLOCK.STONE, null, null, null, null, null];
    this.slot = 0;
    this.xp = 0;
    this.level = 1;
    this.classId = 'warrior';
    this.cooldown = 0;
    this.stats = { mined: 0, placed: 0, kills: 0, events: 0, trials: 0, crystals: 0, gold: 0, bosses: 0, deaths: 0 };
    this.visited = new Set(['forest']);
    this.achievements = new Set();
    this.missions = [];
    this.missionDay = '';
    this.loginDay = '';
    this.abilityTimer = 0;
    this.resetPack();
  }

  resetPack() {
    for (const [id, n] of Object.entries(START_PACK)) this.pack.set(Number(id), n);
  }

  classDef() {
    return CLASSES.find((c) => c.id === this.classId) ?? CLASSES[0];
  }

  xpNeeded() {
    return xpForLevel(this.level);
  }

  addItem(id, n = 1) {
    if (!id) return;
    const count = (this.pack.get(id) ?? 0) + n;
    if (count <= 0) {
      this.pack.delete(id);
      const idx = this.hotbar.indexOf(id);
      if (idx >= 0) this.hotbar[idx] = null;
      if (this.hotbar[this.slot] === null) this.slot = Math.max(0, this.hotbar.findIndex((b) => b !== null));
      return;
    }
    this.pack.set(id, count);
    if (!this.hotbar.includes(id) && n > 0) {
      const empty = this.hotbar.indexOf(null);
      if (empty >= 0) {
        this.hotbar[empty] = id;
      }
      // A full hotbar just keeps the block in the pack; it can be swapped in from the codex.
    }
  }

  takeItem(id, n = 1) {
    const have = this.pack.get(id) ?? 0;
    if (have < n) return false;
    this.addItem(id, -n);
    return true;
  }

  count(id) {
    return this.pack.get(id) ?? 0;
  }

  /** Put a block in the selected hotbar slot (or select it where it already sits). Returns the slot. */
  assignToHotbar(id) {
    if (!id) return -1;
    const existing = this.hotbar.indexOf(id);
    if (existing >= 0) {
      this.slot = existing;
      return existing;
    }
    this.hotbar[this.slot] = id;
    return this.slot;
  }

  selectedBlock() {
    return this.hotbar[this.slot] ?? null;
  }

  /** Gain XP; returns how many levels were reached. */
  addXp(amount) {
    if (amount <= 0) return 0;
    this.xp += amount;
    let levels = 0;
    while (this.xp >= this.xpNeeded()) {
      this.xp -= this.xpNeeded();
      this.level += 1;
      levels += 1;
    }
    return levels;
  }

  /** One-time achievements earned by the stored stats. Returns the new ones. */
  checkAchievements() {
    const earned = [];
    const add = (id) => {
      if (!this.achievements.has(id)) {
        this.achievements.add(id);
        earned.push(ACHIEVEMENTS.find((a) => a.id === id));
      }
    };
    if (this.stats.mined >= 1) add('first_blood');
    if (this.stats.placed >= 50) add('architect');
    if (this.stats.kills >= 25) add('slayer');
    if (this.stats.events >= 5) add('survivor');
    if (this.stats.trials >= 1) add('champion');
    if (this.stats.bosses >= 1) add('king');
    if (this.level >= 5) add('level5');
    if (this.visited.size >= 4) add('explorer');
    if (this.stats.gold >= 10) add('treasure');
    return earned;
  }

  bump(stat, n = 1) {
    this.stats[stat] = (this.stats[stat] ?? 0) + n;
    for (const mission of this.missions) {
      if (mission.stat === stat && !mission.done) {
        mission.progress = Math.min(mission.goal, mission.progress + n);
        if (mission.progress >= mission.goal) mission.done = true;
      }
    }
  }

  visitRegion(id) {
    if (id === 'hollow' || id === 'forest' || id === 'desert' || id === 'frost' || id === 'ember') this.visited.add(id);
  }

  /** Pick the day's three missions from the pool (stable for that date). */
  rollDaily(dateStr) {
    if (this.missionDay === dateStr) return [];
    this.missionDay = dateStr;
    let h = 0;
    for (let i = 0; i < dateStr.length; i += 1) h = (h * 31 + dateStr.charCodeAt(i)) >>> 0;
    const pool = DAILY_POOL.slice();
    const picked = [];
    for (let i = 0; i < 3; i += 1) {
      h = (h * 1664525 + 1013904223) >>> 0;
      const idx = h % pool.length;
      picked.push(pool.splice(idx, 1)[0]);
    }
    this.missions = picked.map((m) => ({ ...m, progress: 0, done: false }));
    return this.missions;
  }

  /** Award the daily login bonus once per calendar day. Returns the XP or 0. */
  claimLogin(dateStr) {
    if (this.loginDay === dateStr) return 0;
    this.loginDay = dateStr;
    const amount = 40 + this.level * 10;
    this.addXp(amount);
    return amount;
  }

  serialize() {
    return {
      pack: Array.from(this.pack.entries()),
      hotbar: this.hotbar,
      slot: this.slot,
      xp: this.xp,
      level: this.level,
      classId: this.classId,
      stats: this.stats,
      visited: Array.from(this.visited),
      achievements: Array.from(this.achievements),
      missions: this.missions,
      missionDay: this.missionDay,
      loginDay: this.loginDay,
    };
  }

  load(data) {
    if (!data) return;
    this.pack = new Map((data.pack ?? []).map(([k, v]) => [Number(k), v]));
    this.hotbar = data.hotbar ?? this.hotbar;
    this.slot = data.slot ?? 0;
    this.xp = data.xp ?? 0;
    this.level = data.level ?? 1;
    this.classId = CLASSES.some((c) => c.id === data.classId) ? data.classId : 'warrior';
    this.stats = { ...this.stats, ...(data.stats ?? {}) };
    this.visited = new Set(data.visited ?? ['forest']);
    this.achievements = new Set(data.achievements ?? []);
    this.missions = data.missions ?? [];
    this.missionDay = data.missionDay ?? '';
    this.loginDay = data.loginDay ?? '';
  }

  /** Human-readable mission progress line. */
  missionLine() {
    const m = this.missions.find((x) => !x.done) ?? this.missions[0];
    if (!m) return null;
    return { text: m.text, progress: `${Math.floor(m.progress)}/${m.goal}`, done: m.done };
  }

  packList() {
    return Array.from(this.pack.entries())
      .filter(([id, n]) => n > 0 && BLOCKS[id])
      .sort((a, b) => a[0] - b[0])
      .map(([id, n]) => ({ id, n, name: BLOCKS[id].name, color: BLOCKS[id].color }));
  }

}
