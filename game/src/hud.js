// The DOM heads-up display: hearts, stamina, hunger, region and clock, the chaos meter, the boss bar,
// the hotbar, XP, toasts and mission chip. It only reads game state and writes elements; no game logic.
import { BLOCKS, PLAYER, REGIONS, xpForLevel } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.elements = {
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
      missionText: $('mission-text'),
      missionProgress: $('mission-progress'),
      frost: $('overlay-frost'),
      lava: $('overlay-lava'),
      trialHud: $('minigame-hud'),
      trialName: $('trial-name'),
      trialInfo: $('trial-info'),
      trialTimer: $('trial-timer'),
    };
    this.hotbarSignature = '';
    this.heartsSignature = '';
    this.toastTimer = 0;
    this.lastHurt = 0;
    this.buildHearts(10);
  }

  buildHearts(max) {
    const { hearts } = this.elements;
    hearts.innerHTML = '';
    for (let i = 0; i < max; i += 1) {
      const heart = document.createElement('div');
      heart.className = 'heart';
      hearts.appendChild(heart);
    }
  }

  setVitals(player) {
    const hp = Math.ceil((player.health / PLAYER.maxHealth) * 10);
    if (this.heartsSignature !== hp) {
      this.heartsSignature = hp;
      const hearts = this.elements.hearts.children;
      for (let i = 0; i < hearts.length; i += 1) hearts[i].classList.toggle('empty', i >= hp);
    }
    this.elements.stamina.style.width = `${Math.max(0, player.stamina)}%`;
    this.elements.hunger.style.width = `${Math.max(0, player.hunger)}%`;
    document.getElementById('hud').style.display = '';
  }

  setWorld(regionId, timeOfDay, day, weather) {
    const region = REGIONS[regionId] ?? REGIONS.forest;
    if (this.elements.region.textContent !== region.name) this.elements.region.textContent = region.name;
    const hours = Math.floor(timeOfDay * 24);
    const minutes = Math.floor((timeOfDay * 24 - hours) * 60);
    this.elements.clock.textContent = `DAY ${day} · ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    this.elements.weather.textContent = weather ? weather[0].toUpperCase() + weather.slice(1) : 'Clear skies';
  }

  setChaos(state) {
    const box = this.elements.chaosBox;
    if (!state) {
      this.elements.chaosLabel.textContent = 'CHAOS';
      this.elements.chaosTimer.textContent = '--';
      this.elements.chaosTitle.textContent = 'Stable for now';
      this.elements.chaosObjective.textContent = 'Next chaos event soon';
      this.elements.chaosReward.textContent = '';
      this.elements.chaosFill.style.width = '0%';
      box.classList.remove('live');
      return;
    }
    this.elements.chaosLabel.textContent = state.live ? 'CHAOS EVENT' : 'CHAOS INCOMING';
    this.elements.chaosTimer.textContent = state.timerText ?? '';
    this.elements.chaosTitle.textContent = state.name;
    const tally = state.live && state.goal ? ` — ${Math.min(state.done ?? 0, state.goal)}/${state.goal}` : '';
    this.elements.chaosObjective.textContent = `${state.objective ?? ''}${tally}`;
    this.elements.chaosReward.textContent = state.reward ?? '';
    this.elements.chaosFill.style.width = `${Math.round((state.fill ?? 0) * 100)}%`;
    box.classList.toggle('live', Boolean(state.live));
    box.style.borderColor = state.color ?? '';
  }

  setBoss(boss) {
    const bar = this.elements.bossBar;
    if (!boss) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    this.elements.bossName.textContent = boss.name;
    this.elements.bossNote.textContent = boss.note ?? '';
    this.elements.bossFill.style.width = `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%`;
  }

  setCompass(yaw) {
    const deg = ((-yaw * 180) / Math.PI + 360 + 180) % 360;
    const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    this.elements.compass.textContent = points[Math.round(deg / 45) % 8];
  }

  setLevel(progress) {
    const def = progress.classDef();
    this.elements.classChip.textContent = `${def.name.toUpperCase()} ${def.icon} · Lv ${progress.level}`;
    const need = xpForLevel(progress.level);
    this.elements.xpFill.style.width = `${Math.min(100, (progress.xp / need) * 100)}%`;
    this.elements.xpText.textContent = `${progress.xp} / ${need} XP · ${progress.cooldown > 0 ? `ability ${progress.cooldown.toFixed(1)}s` : 'ability ready'}`;
  }

  setHotbar(progress) {
    const signature = `${progress.slot}|${progress.hotbar.join(',')}|${progress.hotbar.map((id) => (id ? progress.count(id) : 0)).join(',')}`;
    if (signature === this.hotbarSignature) return;
    this.hotbarSignature = signature;
    const bar = this.elements.hotbar;
    bar.innerHTML = '';
    progress.hotbar.forEach((id, index) => {
      const slot = document.createElement('div');
      slot.className = `slot${index === progress.slot ? ' sel' : ''}`;
      if (id) {
        const block = BLOCKS[id];
        slot.innerHTML = `<span class="key">${index + 1}</span><span class="swatch" style="background:${block.color}"></span><span class="count">${progress.count(id)}</span><span class="nametag">${block.name}</span>`;
      } else {
        slot.innerHTML = `<span class="key">${index + 1}</span>`;
      }
      bar.appendChild(slot);
    });
  }

  showSlotName(text) {
    const el = this.elements.slotName;
    el.textContent = text;
    el.classList.add('show');
    window.clearTimeout(this.slotTimer);
    this.slotTimer = window.setTimeout(() => el.classList.remove('show'), 1200);
  }

  setMission(line) {
    if (!line) return;
    this.elements.missionText.textContent = line.text;
    this.elements.missionProgress.textContent = line.done ? 'DONE' : line.progress;
  }

  toast(text, kind = '') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    this.elements.toasts.appendChild(el);
    while (this.elements.toasts.children.length > 5) this.elements.toasts.removeChild(this.elements.toasts.firstChild);
    window.setTimeout(() => el.remove(), 4200);
  }

  flash() {
    document.body.classList.add('hurt');
    window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => document.body.classList.remove('hurt'), 160);
  }

  setFrozen(on) {
    document.body.classList.toggle('frozen', on);
  }

  setLavaNear(on) {
    document.body.classList.toggle('lava-near', on);
  }

  setTrial(data) {
    const hud = this.elements.trialHud;
    if (!data) {
      hud.classList.add('hidden');
      return;
    }
    hud.classList.remove('hidden');
    this.elements.trialName.textContent = data.name;
    this.elements.trialInfo.textContent = data.info;
    this.elements.trialTimer.textContent = data.timer;
  }
}
