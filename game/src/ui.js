// The screens and panels: title, pause, death, victory, the codex (crafting, pack, missions,
// achievements, classes) and the trial picker. Buttons are bound once; everything else re-renders
// from the current progress, so the codex never goes stale.
import { ACHIEVEMENTS, BLOCKS, CHAOS, CLASSES, RECIPES, TRIALS } from './config.js';

const $ = (id) => document.getElementById(id);

export class Ui {
  constructor(game) {
    this.game = game;
    this.screens = {
      title: $('screen-title'),
      pause: $('screen-pause'),
      dead: $('screen-dead'),
      victory: $('screen-victory'),
      codex: $('panel-codex'),
      trials: $('panel-trials'),
    };
    this.bind();
    this.filledTitle = false;
  }

  bind() {
    document.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        this.game.audio.play('ui');
        this.act(button.dataset.action);
      });
    });
    const close = document.createElement('button');
    close.textContent = '✕ CLOSE';
    close.className = 'menu-close';
    close.style.cssText = 'font:inherit;font-size:11px;letter-spacing:2px;padding:8px 14px;background:#1b2635;color:#dfeaff;border:1px solid #33465f;cursor:pointer;';
    close.addEventListener('click', () => {
      if (this.game.mode === 'codex') this.game.hideCodex();
      if (this.game.mode === 'trials') this.game.hideTrials();
    });
    const codex = $('panel-codex');
    if (codex) codex.appendChild(close);
  }

  act(action) {
    const game = this.game;
    switch (action) {
      case 'play':
        this.hidePanels();
        game.startPlay();
        break;
      case 'trials':
        game.showTrials();
        break;
      case 'codex':
        game.showCodex();
        break;
      case 'resume':
        this.hidePanels();
        if (game.mode === 'victory') game.setMode('play');
        else game.resume();
        break;
      case 'class':
        game.showCodex();
        break;
      case 'newgame':
        game.newWorld();
        game.startPlay();
        this.hidePanels();
        break;
      case 'respawn':
        this.hidePanels();
        game.respawn();
        break;
      case 'title':
        game.save();
        game.setMode('title');
        this.hidePanels();
        this.sync();
        break;
      default:
        break;
    }
  }

  hidePanels() {
    this.screens.codex.classList.add('hidden');
    this.screens.trials.classList.add('hidden');
    this.screens.pause.classList.add('hidden');
    this.screens.dead.classList.add('hidden');
    this.screens.victory.classList.add('hidden');
  }

  sync() {
    const mode = this.game.mode;
    this.screens.title.classList.toggle('hidden', mode !== 'title');
    this.screens.pause.classList.toggle('hidden', mode !== 'paused');
    this.screens.dead.classList.toggle('hidden', mode !== 'dead');
    this.screens.victory.classList.toggle('hidden', mode !== 'victory');
    this.screens.codex.classList.toggle('hidden', mode !== 'codex');
    this.screens.trials.classList.toggle('hidden', mode !== 'trials');
    if (mode === 'title') this.fillTitle();
    if (mode === 'codex') this.renderCodex();
    if (mode === 'trials') this.renderTrials();
  }

  fillTitle() {
    // A staged screenshot is a fresh world by design, never somebody's save.
    const save = this.game.ignoreSave ? null : this.game.readSave();
    const el = $('title-save');
    if (el) {
      if (save) {
        const mined = save.progress?.stats?.mined ?? 0;
        el.textContent = `SAVE FOUND — Day ${save.day ?? 1}, level ${save.progress?.level ?? 1}, ${mined} block${mined === 1 ? '' : 's'} mined. ENTER THE VERSE continues it.`;
      } else {
        el.textContent = 'A fresh world is waiting — four regions, crystal caves and floating isles.';
      }
    }
    if (this.filledTitle) return;
    this.filledTitle = true;
    const roll = $('event-roll-1');
    if (!roll) return;
    const list = CHAOS.events.map((e) => e.name);
    for (let i = 0; i < list.length; i += 1) {
      const el2 = $(`event-roll-${i + 1}`);
      if (el2) el2.textContent = list[i];
    }
  }

  showCodex() {
    this.renderCodex();
  }

  renderCodex() {
    const game = this.game;
    const progress = game.progress;
    const recipes = $('recipe-list');
    recipes.innerHTML = '';
    for (const recipe of RECIPES) {
      const button = document.createElement('button');
      const need = Object.entries(recipe.need).map(([id, n]) => `${BLOCKS[id].name} ×${n}`).join(' + ');
      const can = Object.entries(recipe.need).every(([id, n]) => progress.count(Number(id)) >= n);
      button.innerHTML = `${recipe.name}<span class="cost">${need}</span>`;
      if (!can) button.classList.add('cant');
      button.addEventListener('click', () => {
        game.craft(recipe.id);
        this.renderCodex();
      });
      recipes.appendChild(button);
    }

    const pack = $('pack-list');
    pack.innerHTML = '';
    const items = progress.packList();
    if (!items.length) pack.innerHTML = '<div class="pack-row"><span>Empty pack — go mine.</span></div>';
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'pack-row';
      row.style.cursor = 'pointer';
      row.title = 'Click to put this block in the selected hotbar slot';
      row.innerHTML = `<span>${item.name}</span><b>×${item.n}</b>`;
      row.addEventListener('click', () => {
        const slot = progress.assignToHotbar(item.id);
        if (slot >= 0) {
          game.hud.showSlotName(item.name);
          game.updateHud();
          this.renderCodex();
        }
      });
      pack.appendChild(row);
    }

    const missions = $('mission-list');
    missions.innerHTML = '';
    for (const mission of progress.missions) {
      const row = document.createElement('div');
      row.className = `mission-row${mission.done ? ' done' : ''}`;
      const pct = Math.min(100, (mission.progress / mission.goal) * 100);
      row.innerHTML = `<span>${mission.text}</span><span class="bar"><i style="width:${pct}%"></i></span><b>${Math.floor(mission.progress)}/${mission.goal}</b>`;
      missions.appendChild(row);
    }

    const achievements = $('achievement-list');
    achievements.innerHTML = '';
    for (const achievement of ACHIEVEMENTS) {
      const row = document.createElement('div');
      row.className = `mission-row${progress.achievements.has(achievement.id) ? ' done' : ''}`;
      row.innerHTML = `<span>${achievement.name}</span><b>${progress.achievements.has(achievement.id) ? '✔' : '—'}</b>`;
      achievements.appendChild(row);
    }

    const classes = $('class-list');
    classes.innerHTML = '';
    for (const cls of CLASSES) {
      const row = document.createElement('div');
      row.className = `class-row${progress.classId === cls.id ? ' active' : ''}`;
      row.style.cursor = 'pointer';
      row.innerHTML = `<span>${cls.icon} ${cls.name}</span><b>${cls.ability}</b>`;
      row.title = cls.blurb;
      row.addEventListener('click', () => {
        progress.classId = cls.id;
        game.audio.play('ui');
        game.hud.toast(`${cls.name} — ${cls.ability}`, 'gold');
        this.renderCodex();
        game.updateHud();
      });
      classes.appendChild(row);
    }
    const blurb = document.createElement('p');
    blurb.className = 'small';
    blurb.textContent = progress.classDef().blurb;
    classes.appendChild(blurb);

    const stats = $('codex-stats');
    if (stats) {
      stats.textContent = `Lv ${progress.level} · ${progress.stats.mined} mined · ${progress.stats.placed} placed · ${progress.stats.kills} banished · ${progress.stats.events} chaos survived`;
    }
  }

  showTrials() {
    this.renderTrials();
  }

  renderTrials() {
    const list = $('trial-list');
    if (!list) return;
    list.innerHTML = '';
    for (const trial of TRIALS) {
      const card = document.createElement('div');
      card.className = 'trial-card';
      card.innerHTML = `<div class="tag">${trial.tag}</div><h3>${trial.name}</h3><p>${trial.blurb}</p>`;
      const button = document.createElement('button');
      button.textContent = `START · +${trial.rewardXp} XP`;
      button.style.cssText = 'font:inherit;font-size:12px;font-weight:800;letter-spacing:1px;padding:10px;background:#1b2635;color:#eaf4ff;border:1px solid #33465f;cursor:pointer;';
      button.addEventListener('click', () => {
        this.game.audio.play('ui');
        this.hidePanels();
        this.game.trials.start(trial.id);
      });
      card.appendChild(button);
      list.appendChild(card);
    }
  }

  showDead(progress) {
    $('death-line').textContent = progress.stats.deaths > 1 ? 'The verse keeps its dead. Rise again.' : 'The world got the better of you.';
    $('death-events').textContent = `${progress.stats.events} events`;
    $('death-mined').textContent = String(progress.stats.mined);
    $('death-bosses').textContent = String(progress.stats.bosses);
  }

  showVictory() {
    this.sync();
  }
}
