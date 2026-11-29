// The chaos director's state machine.
// Every storm now runs warning → active → resolution. The warning is a real countdown with
// a sky flash, siren and a HUD "INCOMING" panel; only after it does the mechanic start.
// This file owns the phase rules so chaos.js can stay the mechanic dispatcher.

import { CHAOS_EVENTS, CHAOS_COMBOS } from './config.js';
import { combineChaosEvents } from './chaos-event-combo.js';

export const WARNING_SECONDS = 5;
export const PHASE = { WARNING: 'warning', ACTIVE: 'active', RESOLVING: 'resolving' };

export function eventDef(id) {
  return CHAOS_EVENTS.find((event) => event.id === id) ?? null;
}

/** A fresh state object, always starting in the warning phase. */
export function createChaosState(def, options = {}) {
  return {
    def,
    phase: options.phase ?? PHASE.WARNING,
    warn: options.warn ?? WARNING_SECONDS,
    timer: def.duration,
    progress: 0,
    data: {},
    startedAt: options.startedAt ?? 0,
    combo: options.combo ?? null,
    warned: false,
  };
}

/** Announce the incoming storm. Visual sky flash + siren, not just a toast. */
export function beginChaosWarning(chaos, state) {
  const game = chaos.game;
  const def = state.def;
  game.audio.sfx('warning');
  game.audio.setMood('chaos');
  game.renderer.warningPulse = 1;
  game.hud.announce(`⚠ ${def.name} INCOMING`, `${Math.ceil(state.warn)}s — ${def.blurb}`, def.color);
  game.hud.toast(`Incoming: ${def.name} · ${def.objective}`, 'chaos');
  game.shake(0.25);
}

/** Turn a warned state into a live mechanic, announcing the combo when one applies. */
export function activateChaosState(chaos, state) {
  const game = chaos.game;
  state.phase = PHASE.ACTIVE;
  state.timer = state.def.duration;
  const other = chaos.active.find((candidate) => candidate !== state && candidate.phase === PHASE.ACTIVE
    && CHAOS_COMBOS.some((combo) => combo.pair.includes(candidate.def.id) && combo.pair.includes(state.def.id)));
  if (other) {
    const combo = combineChaosEvents(other.def, state.def);
    if (combo) {
      state.combo = combo;
      other.combo = combo;
      chaos.comboName = combo.name;
      chaos.comboColor = combo.color;
      game.announceEvent(state.def, combo);
      combo.apply(game);
    }
  } else {
    game.announceEvent(state.def, null);
  }
  chaos.mechanicStart(state);
  game.hud.toast(`${state.def.name} — ${state.def.objective}`, 'chaos');
  game.shake(state.def.id === 'meteor' ? 0.7 : 0.4);
  return state;
}

/**
 * Advance one state by dt. Returns 'activated', 'finished' or null.
 * During warning the mechanic does not tick, which makes the countdown honest.
 */
export function tickChaosState(chaos, state, dt) {
  if (state.phase === PHASE.WARNING) {
    state.warn = Math.max(0, state.warn - dt);
    if (state.warn <= 0) {
      activateChaosState(chaos, state);
      return 'activated';
    }
    return null;
  }
  if (state.phase !== PHASE.ACTIVE) return null;
  state.timer -= dt;
  chaos.mechanicTick(state, dt);
  chaos.notify('tick', { dt });
  if (state.timer <= 0) {
    chaos.finish(state, state.progress >= state.def.goal);
    return 'finished';
  }
  return null;
}

/** The combined objective shown while a fusion is live. */
export function combinedObjective(states) {
  const combo = states.map((state) => state.combo).find(Boolean);
  if (combo) return combo.objective;
  return states[0]?.def.objective ?? 'Survive the chaos';
}

/** Ready-to-paint event status for the HUD. */
export function chaosStatus(chaos) {
  const now = chaos.current();
  if (!now) return null;
  return {
    id: now.def.id,
    name: now.def.name,
    color: now.def.color,
    phase: now.phase,
    warning: now.phase === PHASE.WARNING,
    warnSeconds: Math.max(0, Math.ceil(now.warn)),
    timer: Math.max(0, now.timer),
    objective: now.combo?.objective ?? now.def.objective,
    progress: Math.min(now.def.goal, Math.floor(now.progress)),
    goal: now.def.goal,
    reward: now.def.reward,
  };
}

/**
 * Stage a state directly in the active phase for screenshots.
 * `.start()` already does this via the quiet flag; this also lets the showcase set
 * the timer and progress in one call without faking the mechanic.
 */
export function stageChaosState(chaos, id, options = {}) {
  const def = eventDef(id);
  if (!def) return null;
  const state = createChaosState(def, {
    phase: PHASE.ACTIVE,
    warn: 0,
    startedAt: chaos.game.elapsed,
  });
  chaos.active.push(state);
  chaos.mechanicStart(state);
  state.timer = options.timer ?? Math.max(10, def.duration - 6);
  state.progress = options.progress ?? 0;
  if (options.combo) {
    state.combo = options.combo;
    chaos.comboName = options.combo.name;
    chaos.comboColor = options.combo.color;
  }
  return state;
}

/** A combo partner that should arrive while an event is still running. */
export function partnerFor(def, active) {
  for (const combo of CHAOS_COMBOS) {
    if (!combo.pair.includes(def.id)) continue;
    const otherId = combo.pair.find((id) => id !== def.id);
    if (!active.some((state) => state.def.id === otherId)) return eventDef(otherId);
  }
  return null;
}
