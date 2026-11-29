// The DOM heads-up display: vitals, region, chaos event panel with countdown, boss bar,
// score, level, hotbar, missions, trial strip and toasts. This file only paints; it never
// decides game rules.

import { BLOCKS, CLASSES, MISSIONS, PLAYER } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      hearts: $('hearts'),
      stamina: $('stamina-fill'),
      hunger: $('hunger-fill'),
      region: $('region-name'),
      clock: $('clock'),
      weather: $('weather-line'),
      chaosBox: $('chaos-box'),
      chaosLabel: $('chaos-label'),
      chaosTimer: $('chaos-timer'),
      chaosTitle: $('chaos-title'),
      chaosObjective: $('chaos-objective'),
      chaosReward: $('chaos-reward'),
      chaosFill: $('chaos-fill'),
      bossBar: $('boss-bar'),
      bossName: $('boss-name'),
      bossFill: $('boss-fill'),
      bossNote: $('boss-note'),
      compass: $('compass-needle'),
      classChip: $('class-chip'),
      xpFill: $('xp-fill'),
      xpText: $('xp-text'),
      hotbar: $('hotbar'),
      slotName: $('slot-name'),
      toasts: $('toasts'),
      mission: $('mission-text'),
      missionProgress: $('mission-progress'),
      score: $('score-value'),
      banner: $('event-banner'),
      trial: $('minigame-hud'),
      trialName: $('trial-name'),
      trialInfo: $('trial-info'),
      trialTimer: $('trial-timer'),
      objective: $('objective-chip'),
      hurt: $('overlay-hurt'),
      dark: $('overlay-dark'),
      frost: $('overlay-frost'),
      lava: $('overlay-lava'),
    };
    this.toastTimes = [];
    this.lastHotbar = '';
    this.bannerTimer = null;
    this.hearts = [];
    for (let i = 0; i < 10; i += 1) {
      const heart = document.createElement('i');
      heart.className = 'heart';
      this.el.hearts?.appendChild(heart);
      this.hearts.push(heart);
    }
  }

  /** Paint the whole HUD for one frame. */
  update(game) {
    const p = game.player;
    const prog = game.progress;
    const heartsFull = Math.ceil((p.health / PLAYER.maxHealth) * 10);
    for (let i = 0; i < this.hearts.length; i += 1) this.hearts[i].classList.toggle('empty', i >= heartsFull);
    if (this.el.stamina) this.el.stamina.style.width = `${(p.stamina / PLAYER.maxStamina) * 100}%`;
    if (this.el.hunger) this.el.hunger.style.width = `${(p.hunger / PLAYER.maxHunger) * 100}%`;
    if (this.el.region) this.el.region.textContent = game.world.regionName(p.pos.x, p.pos.z);
    if (this.el.clock) this.el.clock.textContent = `DAY ${game.day} · ${game.clockText()}`;
    if (this.el.weather) this.el.weather.textContent = game.weatherLine();

    const chaos = game.chaos.snapshot();
    if (this.el.chaosTitle) this.el.chaosTitle.textContent = chaos.name;
    if (this.el.chaosLabel) {
      this.el.chaosLabel.textContent = chaos.combo ? 'CHAOS COMBO' : chaos.event ? 'CHAOS EVENT' : 'CHAOS DIMENSION';
    }
    if (this.el.chaosTimer) {
      this.el.chaosTimer.textContent = chaos.event ? `${Math.ceil(chaos.timer)}s` : chaos.upcoming ? `in ${chaos.upcoming}s` : '—';
    }
    if (this.el.chaosObjective) {
      this.el.chaosObjective.textContent = chaos.event
        ? `${chaos.objective}  (${chaos.progress}/${chaos.goal})`
        : chaos.upcoming ? 'The dimension is holding its breath' : 'Calm between storms';
    }
    if (this.el.chaosReward) {
      const ev = chaos.event;
      this.el.chaosReward.textContent = ev ? `REWARD +${ev.reward.xp} XP · +${ev.reward.score} score` : '';
    }
    if (this.el.chaosFill) {
      const fill = chaos.event ? Math.min(1, chaos.progress / Math.max(1, chaos.goal)) : 0;
      this.el.chaosFill.style.width = `${fill * 100}%`;
      this.el.chaosFill.style.background = chaos.color;
    }
    this.el.chaosBox?.style.setProperty('--chaos', chaos.color);
    this.el.chaosBox?.classList.toggle('live', Boolean(chaos.event));

    const boss = game.bossEntity();
    if (this.el.bossBar) {
      this.el.bossBar.classList.toggle('hidden', !boss);
      if (boss) {
        if (this.el.bossName) this.el.bossName.textContent = boss.boss?.name ?? boss.name.toUpperCase();
        if (this.el.bossFill) this.el.bossFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
        if (this.el.bossNote) this.el.bossNote.textContent = boss.boss?.note ?? 'It is awake.';
      }
    }

    const klass = CLASSES.find((c) => c.id === prog.classId) ?? CLASSES[0];
    if (this.el.classChip) this.el.classChip.textContent = `${klass.name.toUpperCase()} · Lv ${prog.level}`;
    if (this.el.xpFill) this.el.xpFill.style.width = `${Math.min(100, (prog.xp / prog.xpNeeded()) * 100)}%`;
    if (this.el.xpText) this.el.xpText.textContent = `${prog.xp} / ${prog.xpNeeded()} XP`;
    if (this.el.score) this.el.score.textContent = prog.score.toLocaleString('en-US');

    const mission = game.activeMission();
    if (this.el.mission && mission) {
      const def = MISSIONS.find((m) => m.id === mission.id);
      this.el.mission.textContent = def?.text ?? 'Explore the verse';
      this.el.missionProgress.textContent = `${mission.progress}/${def?.goal ?? 1}`;
    }

    this.paintHotbar(prog);
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round((((p.yaw * 180) / Math.PI) % 360 + 360) % 360 / 45) % 8;
    if (this.el.compass) this.el.compass.textContent = dirs[index];

    if (this.el.objective) {
      this.el.objective.textContent = boss
        ? `BOSS: ${boss.boss?.name ?? boss.name}`
        : chaos.event ? `${chaos.event.name} — ${chaos.objective}` : `TODAY: ${game.activeMissionText()}`;
    }

    this.el.hurt?.style.setProperty('--hurt', p.hurtTimer > 0 ? '0.55' : '0');
    if (this.el.dark) this.el.dark.style.opacity = String(game.darkness * 0.82);
    if (this.el.frost) this.el.frost.style.opacity = String(game.frozen ? 0.3 : 0);
    if (this.el.lava) this.el.lava.style.opacity = String(p.inLava ? 0.5 : game.tide > -100 && p.pos.y < game.tide ? 0.45 : 0);

    const trial = game.trials.info();
    if (this.el.trial) {
      this.el.trial.classList.toggle('hidden', !trial);
      if (trial) {
        this.el.trialName.textContent = trial.name;
        this.el.trialInfo.textContent = trial.lives !== undefined ? `${trial.progress}/${trial.goal} · ${trial.lives ?? 3} lives` : `${trial.progress}/${trial.goal} · ${trial.objective}`;
        this.el.trialTimer.textContent = trial.timer.toFixed(1);
      }
    }
  }

  paintHotbar(prog) {
    const key = `${prog.hotbar.join(',')}|${prog.selected}|${prog.hotbar.map((id) => prog.count(id)).join(',')}`;
    if (key === this.lastHotbar) return;
    this.lastHotbar = key;
    if (!this.el.hotbar) return;
    this.el.hotbar.innerHTML = '';
    prog.hotbar.forEach((id, i) => {
      const block = BLOCKS[id];
      if (!block) return;
      const slot = document.createElement('div');
      slot.className = `slot${i === prog.selected ? ' active' : ''}`;
      slot.innerHTML = `<span class="swatch" style="--c:${block.color}"></span><b>${i + 1}</b><i>${prog.count(id)}</i>`;
      this.el.hotbar.appendChild(slot);
    });
    const selected = BLOCKS[prog.selectedBlock()];
    if (this.el.slotName) this.el.slotName.textContent = selected && selected.name !== 'Air' ? selected.name : 'Empty hand';
  }

  /** A transient message; kind is '', 'good', 'warn', 'chaos', 'rift' or 'trial'. */
  toast(text, kind = '') {
    if (!this.el.toasts) return;
    const node = document.createElement('div');
    node.className = `toast ${kind}`;
    node.textContent = text;
    this.el.toasts.prepend(node);
    setTimeout(() => node.classList.add('leaving'), 4200);
    setTimeout(() => node.remove(), 5000);
    while (this.el.toasts.children.length > 5) this.el.toasts.lastChild.remove();
  }

  /** The big centred announcement when an event begins. */
  announce(title, subtitle, color = '#57e6d8') {
    if (!this.el.banner) return;
    this.el.banner.style.setProperty('--banner', color);
    this.el.banner.innerHTML = `<b>${title}</b><span>${subtitle}</span>`;
    this.el.banner.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.el.banner.classList.remove('show'), 3800);
  }

  /** Reset the transient DOM when a new world starts. */
  clear() {
    if (this.el.toasts) this.el.toasts.innerHTML = '';
    this.el.banner?.classList.remove('show');
    this.el.bossBar?.classList.add('hidden');
    this.lastHotbar = '';
  }
}
