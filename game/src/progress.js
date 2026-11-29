// The RPG layer: XP and levels, score, the pack and hotbar, crafting, missions,
// achievements and the localStorage save (including the world's edits).

import { START_PACK, RECIPES, MISSIONS, ACHIEVEMENTS, BLOCKS, xpForLevel, SAVE_KEY } from './config.js';

const emptyStats = () => ({
  mined: 0, placed: 0, kills: 0, events: 0, crystals: 0, trials: 0, gold: 0, bosses: 0, deaths: 0,
  blooms: 0, bridged: 0,
});

export class Progress {
  constructor() {
    this.level = 1;
    this.xp = 0;
    this.score = 0;
    this.stats = emptyStats();
    this.inventory = { ...START_PACK };
    this.hotbar = Object.keys(START_PACK).map(Number).slice(0, 9);
    this.selected = 0;
    this.achievements = new Set();
    this.missions = MISSIONS.map((m) => ({ id: m.id, progress: 0, done: false }));
    this.bossesBeaten = [];
    this.biomesSeen = new Set();
    this.classId = 'warrior';
    this.playSeconds = 0;
    this.dirty = false;
  }

  /** Add XP, rolling levels over as the bar fills. Returns how many levels were gained. */
  addXp(amount) {
    this.xp += Math.max(0, Math.round(amount));
    let gained = 0;
    while (this.xp >= xpForLevel(this.level)) {
      this.xp -= xpForLevel(this.level);
      this.level += 1;
      gained += 1;
      this.score += 80;
    }
    this.dirty = true;
    return gained;
  }

  xpNeeded() {
    return xpForLevel(this.level);
  }

  addScore(points) {
    this.score += Math.max(0, Math.round(points));
    this.dirty = true;
  }

  /** Record a stat tick and advance matching missions. Returns missions just completed. */
  tick(stat, amount = 1) {
    this.stats[stat] = (this.stats[stat] ?? 0) + amount;
    const done = [];
    for (const mission of this.missions) {
      const def = MISSIONS.find((m) => m.id === mission.id);
      if (!def || def.stat !== stat || mission.done) continue;
      mission.progress = Math.min(def.goal, mission.progress + amount);
      if (mission.progress >= def.goal) {
        mission.done = true;
        done.push(def);
      }
    }
    this.dirty = true;
    return done;
  }

  /** Check every achievement condition; returns the newly unlocked ones. */
  checkAchievements() {
    const unlocked = [];
    const tryUnlock = (id) => {
      if (this.achievements.has(id)) return;
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (!def) return;
      this.achievements.add(id);
      unlocked.push(def);
      this.score += 100;
    };
    if (this.stats.mined >= 1) tryUnlock('first_cut');
    if (this.stats.placed >= 50) tryUnlock('architect');
    if (this.stats.kills >= 25) tryUnlock('slayer');
    if (this.stats.events >= 5) tryUnlock('survivor');
    if (this.stats.trials >= 1) tryUnlock('champion');
    if (this.stats.bosses >= 1 && this.bossesBeaten.includes('king')) tryUnlock('kingslayer');
    if (this.level >= 5) tryUnlock('seasoned');
    if (this.biomesSeen.size >= 5) tryUnlock('cartographer');
    if (this.stats.gold >= 10) tryUnlock('goldfinger');
    if (this.stats.bosses >= 3) tryUnlock('boss3');
    if (this.stats.blooms >= 3) tryUnlock('greenthumb');
    if (this.stats.bridged >= 10) tryUnlock('skybridge');
    this.dirty = true;
    return unlocked;
  }

  visitBiome(index) {
    this.biomesSeen.add(index);
  }

  count(id) {
    return this.inventory[id] ?? 0;
  }

  addBlock(id, amount = 1, silent = false) {
    if (amount === 0) return;
    this.inventory[id] = Math.max(0, (this.inventory[id] ?? 0) + amount);
    if (this.inventory[id] === 0) delete this.inventory[id];
    if (!this.hotbar.includes(id) && amount > 0 && this.hotbar.length < 9) this.hotbar.push(id);
    this.dirty = true;
    return silent;
  }

  takeBlock(id, amount = 1) {
    if (this.count(id) < amount) return false;
    this.addBlock(id, -amount);
    return true;
  }

  selectedBlock() {
    return this.hotbar[this.selected] ?? 0;
  }

  selectSlot(index) {
    if (index >= 0 && index < this.hotbar.length) this.selected = index;
  }

  /** Can this recipe be paid for from the pack? */
  canCraft(recipe) {
    return recipe.need.every(([id, n]) => this.count(id) >= n);
  }

  /** Spend the ingredients, receive the output. */
  craft(recipe) {
    if (!this.canCraft(recipe)) return false;
    for (const [id, n] of recipe.need) this.takeBlock(id, n);
    this.addBlock(recipe.out[0], recipe.out[1]);
    this.score += 10;
    return true;
  }

  recipes() {
    return RECIPES;
  }

  /** The save file: progress plus the world's edits. */
  toSave(extra = {}) {
    return {
      version: 2,
      level: this.level, xp: this.xp, score: this.score, stats: this.stats,
      inventory: this.inventory, hotbar: this.hotbar, selected: this.selected,
      achievements: [...this.achievements], missions: this.missions,
      bosses: this.bossesBeaten, biomes: [...this.biomesSeen], classId: this.classId,
      playSeconds: this.playSeconds, ...extra,
    };
  }

  applySave(data) {
    if (!data || data.version !== 2) return false;
    this.level = data.level ?? 1;
    this.xp = data.xp ?? 0;
    this.score = data.score ?? 0;
    this.stats = { ...emptyStats(), ...(data.stats ?? {}) };
    this.inventory = { ...data.inventory };
    this.hotbar = Array.isArray(data.hotbar) && data.hotbar.length ? data.hotbar : [14, 15, 19];
    this.selected = data.selected ?? 0;
    this.achievements = new Set(data.achievements ?? []);
    this.missions = Array.isArray(data.missions) ? data.missions : this.missions;
    this.bossesBeaten = data.bosses ?? [];
    this.biomesSeen = new Set(data.biomes ?? []);
    this.classId = data.classId ?? 'warrior';
    this.playSeconds = data.playSeconds ?? 0;
    return true;
  }

  /** Write to localStorage, tolerating a denied or full store. */
  save(edits) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.toSave({ edits, savedAt: Date.now() })));
      return true;
    } catch {
      return false;
    }
  }

  /** Read the save, or null. */
  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  static clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* storage may be off; a fresh world is fine */
    }
  }

  /** A compact, human-readable inventory line for the codex. */
  packLine() {
    return Object.entries(this.inventory)
      .filter(([, n]) => n > 0)
      .map(([id, n]) => `${BLOCKS[id].name} ×${n}`)
      .join(' · ');
  }
}
