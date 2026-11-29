// CRAFTING — the pack economy with a real recipe engine.
// CraftingSystem owns the recipe book, checks stock, consumes ingredients, returns a
// machine-readable result and keeps a visible craft log for the codex/showcase. The UI and
// the game both call craft() through it, so there is one source of truth.

import { RECIPES, BLOCKS, BLOCK } from './config.js';

export class CraftingSystem {
  constructor(progress) {
    this.progress = progress;
    this.history = [];
    this.crafted = 0;
  }

  /** Every recipe with what the player has and can afford right now. */
  book() {
    return RECIPES.map((recipe) => {
      const needs = recipe.need.map(([id, amount]) => ({
        id,
        name: BLOCKS[id]?.name ?? String(id),
        need: amount,
        have: this.progress.count(id),
        ok: this.progress.count(id) >= amount,
      }));
      return {
        ...recipe,
        outName: BLOCKS[recipe.out[0]]?.name ?? String(recipe.out[0]),
        needs,
        canCraft: needs.every((entry) => entry.ok),
      };
    });
  }

  find(id) {
    return RECIPES.find((recipe) => recipe.id === id) ?? null;
  }

  /** What is missing for one recipe, as a human line. */
  missing(recipe) {
    if (!recipe) return ['unknown recipe'];
    return recipe.need
      .filter(([id, amount]) => this.progress.count(id) < amount)
      .map(([id, amount]) => `${BLOCKS[id]?.name ?? id} ${this.progress.count(id)}/${amount}`);
  }

  /** Craft one recipe. Returns { ok, recipe, count, missing }. */
  craft(id, times = 1) {
    const recipe = this.find(id);
    if (!recipe) return { ok: false, reason: 'No such recipe.', recipe: null };
    let made = 0;
    for (let i = 0; i < times; i += 1) {
      if (!this.progress.canCraft(recipe)) break;
      for (const [blockId, amount] of recipe.need) this.progress.takeBlock(blockId, amount);
      this.progress.addBlock(recipe.out[0], recipe.out[1]);
      this.progress.addXp(4);
      this.progress.addScore(10);
      made += 1;
      this.crafted += 1;
      this.history.push({ id: recipe.id, name: recipe.name, at: Date.now() });
      if (this.history.length > 12) this.history.shift();
    }
    if (!made) return { ok: false, reason: 'Missing ingredients.', recipe, missing: this.missing(recipe) };
    return { ok: true, recipe, count: made, output: recipe.out };
  }

  /** Craft everything affordable, one of each, in recipe order. */
  craftAll() {
    const results = [];
    for (const recipe of RECIPES) {
      const result = this.craft(recipe.id, 1);
      if (result.ok) results.push(result);
    }
    return results;
  }

  /** A compact pack line for the codex. */
  packLine() {
    return Object.entries(this.progress.inventory)
      .filter(([, count]) => count > 0)
      .map(([id, count]) => `${BLOCKS[id]?.name ?? id} ×${count}`)
      .join(' · ');
  }

  /** The three most recent crafts, newest first. */
  recent() {
    return [...this.history].reverse().slice(0, 3);
  }

  /** Starter kit helper used by new worlds and the showcase. */
  grantStarterPack() {
    this.progress.addBlock(BLOCK.PLANK, 24);
    this.progress.addBlock(BLOCK.BRICK, 12);
    this.progress.addBlock(BLOCK.GLOWSTONE, 6);
    return this.book();
  }
}

/** Convenience wrapper for callers that only have a game. */
export function craftItem(game, id, times = 1) {
  if (!game.crafting) game.crafting = new CraftingSystem(game.progress);
  return game.crafting.craft(id, times);
}
