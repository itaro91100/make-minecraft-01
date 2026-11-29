// The shell around the world: title screen, pause, death, victory, the CODEX panels
// (crafting, pack, missions, achievements, classes) and the TRIALS picker.

import { BLOCKS, CLASSES, TRIALS, CHAOS_EVENTS, ACHIEVEMENTS, MISSIONS } from './config.js';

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
    this.hud = $('hud');
    document.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => this.act(button.dataset.action, button.dataset));
    });
    document.querySelectorAll('[data-trial]').forEach((button) => {
      button.addEventListener('click', () => this.startTrial(button.dataset.trial));
    });
    $('panel-codex')?.addEventListener('click', (event) => {
      const craft = event.target.closest('[data-recipe]');
      if (craft) {
        this.game.craft(craft.dataset.recipe);
        this.refreshCodex();
      }
      const klass = event.target.closest('[data-class]');
      if (klass) {
        this.game.setClass(klass.dataset.class);
        this.refreshCodex();
      }
    });
    this.buildTrials();
    this.refreshTitle();
    this.sync();
  }

  /** Dispatch a shell action. */
  act(action, data = {}) {
    const game = this.game;
    game.audio.init();
    game.audio.sfx('click');
    switch (action) {
      case 'play': game.start(); break;
      case 'resume': game.resume(); break;
      case 'pause': game.pause(); break;
      case 'codex': game.showCodex(); break;
      case 'trials': game.showTrials(); break;
      case 'close': game.closePanels(); break;
      case 'newgame': game.newGame(); break;
      case 'respawn': game.respawn(); break;
      case 'title': game.goTitle(); break;
      case 'class': this.showCodexTab('classes'); break;
      case 'mute': {
        const muted = game.audio.toggleMute();
        game.hud.toast(muted ? 'Sound muted.' : 'Sound on.');
        break;
      }
      default:
        if (data.trial) this.startTrial(data.trial);
    }
  }

  startTrial(id) {
    this.game.audio.init();
    this.game.trials.start(id);
    this.sync();
  }

  buildTrials() {
    const list = $('trial-list');
    if (!list) return;
    list.innerHTML = '';
    TRIALS.forEach((trial) => {
      const card = document.createElement('button');
      card.className = 'trial-card';
      card.style.setProperty('--trial', trial.color);
      card.innerHTML = `<span class="trial-tag">${trial.tag} · ${trial.time}s</span>
        <b>${trial.name}</b><p>${trial.blurb}</p><i>+${trial.rewardXp} XP</i>`;
      card.addEventListener('click', () => this.startTrial(trial.id));
      list.appendChild(card);
    });
  }

  /** Show the screen that matches the current mode, hide the rest. */
  sync() {
    const mode = this.game.mode;
    const show = {
      title: mode === 'title',
      pause: mode === 'paused',
      dead: mode === 'dead',
      victory: mode === 'victory',
      codex: mode === 'codex',
      trials: mode === 'trials',
    };
    for (const [name, screen] of Object.entries(this.screens)) {
      if (!screen) continue;
      screen.classList.toggle('hidden', !show[name]);
    }
    this.hud?.classList.toggle('hidden', mode === 'title' || mode === 'trials');
    document.body.dataset.mode = mode;
    if (mode === 'title') this.refreshTitle();
    if (mode === 'codex') this.refreshCodex();
  }

  refreshTitle() {
    const game = this.game;
    const save = game.saveSummary();
    const line = $('title-save');
    if (line) {
      line.textContent = save
        ? `Save found: Lv ${save.level} · ${save.score.toLocaleString('en-US')} score · ${save.bosses} boss${save.bosses === 1 ? '' : 'es'} felled`
        : 'No save yet — a fresh dimension will grow.';
    }
    const roll = $('event-roll');
    if (roll) {
      const picks = [];
      const pool = CHAOS_EVENTS.slice();
      for (let i = 0; i < 6; i += 1) picks.push(pool[(i * 7 + game.seed) % pool.length].name);
      roll.innerHTML = picks.map((name, i) => `<span style="--i:${i}">${name}</span>`).join('');
    }
    const build = $('title-build');
    if (build) build.textContent = `world seed ${game.seed} · ${game.world.isles.length} sky isles · ${CHAOS_EVENTS.length} chaos events · 6 bosses`;
  }

  refreshCodex() {
    const game = this.game;
    const prog = game.progress;
    const recipeList = $('recipe-list');
    if (recipeList) {
      recipeList.innerHTML = '';
      for (const recipe of game.progress.recipes()) {
        const row = document.createElement('button');
        row.className = 'recipe';
        const needs = recipe.need.map(([id, n]) => `${BLOCKS[id].name} ${prog.count(id)}/${n}`).join(' + ');
        row.innerHTML = `<b>${recipe.name}</b><span>${needs}</span>`;
        row.disabled = !prog.canCraft(recipe);
        row.dataset.recipe = recipe.id;
        recipeList.appendChild(row);
      }
    }
    const pack = $('pack-list');
    if (pack) pack.innerHTML = prog.packLine() || '<span class="small">Empty pack. Mine something.</span>';
    const missions = $('mission-list');
    if (missions) {
      missions.innerHTML = prog.missions.map((m) => {
        const def = MISSIONS.find((d) => d.id === m.id);
        return `<div class="row ${m.done ? 'done' : ''}"><span>${def?.text ?? m.id}</span><i>${m.progress}/${def?.goal ?? 1}${m.done ? ' ✓' : ''}</i></div>`;
      }).join('');
    }
    const achievements = $('achievement-list');
    if (achievements) {
      achievements.innerHTML = ACHIEVEMENTS.map((a) =>
        `<div class="row ${prog.achievements.has(a.id) ? 'done' : ''}"><span>${a.name}</span><i>${prog.achievements.has(a.id) ? '✓' : '—'}</i></div>`).join('');
    }
    const classes = $('class-list');
    if (classes) {
      classes.innerHTML = '';
      for (const klass of CLASSES) {
        const row = document.createElement('button');
        row.className = `class-row ${prog.classId === klass.id ? 'active' : ''}`;
        row.dataset.class = klass.id;
        row.style.setProperty('--class', klass.color);
        row.innerHTML = `<b>${klass.name}</b><span>${klass.ability} · ${klass.cost} stamina</span><p>${klass.blurb}</p>`;
        classes.appendChild(row);
      }
    }
    const stats = $('codex-stats');
    if (stats) {
      stats.textContent = `Lv ${prog.level} · ${prog.score} score · ${prog.stats.mined} mined · ${prog.stats.placed} placed · ${prog.stats.kills} banished · ${game.chaos.finished} events survived`;
    }
  }

  showCodexTab() {
    this.refreshCodex();
  }

  /** Fill the death screen's run summary. */
  deathSummary(summary) {
    const set = (id, value) => {
      const el = $(id);
      if (el) el.textContent = String(value);
    };
    set('death-line', summary.line ?? 'The dimension got the better of you.');
    set('death-events', summary.events ?? 0);
    set('death-mined', summary.mined ?? 0);
    set('death-bosses', summary.bosses ?? 0);
    set('death-score', (summary.score ?? 0).toLocaleString('en-US'));
  }

  /** Fill the victory screen's summary. */
  victorySummary(summary) {
    const set = (id, value) => {
      const el = $(id);
      if (el) el.textContent = String(value);
    };
    set('victory-score', (summary.score ?? 0).toLocaleString('en-US'));
    set('victory-line', summary.line ?? 'The Chaos King falls. The verse settles. For now.');
  }
}
