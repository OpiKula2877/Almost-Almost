import { play, setMusic, setVolume, unlockAudio } from '../audio';
import { PERKS } from '../engine/perks';
import { GOAL, MOODS, canPay, debtOf, goEndless, newRun, payDebt, pick, pickPerk, removeSymbol, reroll, skip, spin } from '../engine/game';
import { SYMBOLS, sym } from '../engine/symbols';
import type { CellReport, Inst, Run, SpinResult, SymbolDef } from '../engine/types';
import { DEFAULT_META, clearRun, loadMeta, loadRun, saveMeta, saveRun, type Meta } from '../storage';
import { HOW_TO, INTRO, ORDER, RUDY, RUDY_ENDLESS } from '../texts';
import { Board, short } from './board';
import { CoinRain } from './coins';
import { h, icon, nameOf, rich } from './dom';

type Modal = null | 'deck' | 'options' | 'almanac' | 'help' | 'cell' | 'mood';
interface Notice { text: string; extra?: Node[]; button: string }

const TAG_NAMES = { L: 'Living', D: 'Drug', W: 'Weapon', O: 'Occult', I: 'Indestructible' } as const;
const store = (() => {
  try { return window.localStorage; } catch { return { getItem: () => null, setItem() {}, removeItem() {} }; }
})();

export class App {
  private meta: Meta = loadMeta(store);
  private run: Run | null = loadRun(store);
  private screen: 'gate' | 'menu' | 'game' = this.meta.adult ? 'menu' : 'gate';
  private modal: Modal = null;
  private notice: Notice | null = null;
  private peek = false;
  private confirm = '';
  private cell = 0;
  private detail: string | null = null;
  private tab: 'symbols' | 'perks' = 'symbols';
  private mood = this.meta.mood;
  private lastSpin: SpinResult | null = null;
  private shown = 0;
  private view = '';

  private board = new Board({
    coins: (amount, cell) => this.earn(amount, this.board.point(cell)),
    perk: (id, amount) => {
      const el = this.root.querySelector<HTMLElement>(`[data-perk="${id}"]`);
      el?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 300);
      const r = (el ?? this.board.canvas).getBoundingClientRect();
      this.earn(amount, [r.left + r.width / 2, r.top + r.height / 2]);
    },
    added: () => {
      this.hud.deck.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], 260);
    },
  });
  private rain = new CoinRain(() => {
    this.hud.coins.animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 120);
  });

  private hud = {
    coins: h('b.count', null), gain: h('span.gain', null), debt: h('b.debt-sum', null), left: h('span.left', null),
    pips: h('div.pips', null), perks: h('div.perks', { 'aria-label': 'Your perks' }),
    spin: h('button.spin', { onclick: () => this.pressSpin() }, 'SPIN'),
    deck: h('button.side.blue', { onclick: () => this.open('deck') }, 'Deck'),
  };
  private stage = h('div.stage', null, this.board.canvas);
  private game = h('div.game', null,
    h('header.hud', null,
      h('div.purse', null, icon('coin', 2), this.hud.coins, this.hud.gain),
      h('div.owed', null, h('div', null, 'Debt ', icon('coin'), ' ', this.hud.debt, ' ', this.hud.left), this.hud.pips)),
    this.hud.perks, this.stage,
    h('footer', null, h('button.side.grey', { onclick: () => this.open('options') }, 'Options'), this.hud.spin, this.hud.deck));
  private layer = h('div.layer', null);
  private live = h('div.sr', { 'aria-live': 'polite' });

  constructor(private root: HTMLElement) {
    this.applyMeta();
    root.append(h('div.wall', { 'aria-hidden': 'true' }), this.game, this.layer, this.rain.canvas, this.live);
    this.board.canvas.addEventListener('click', (e) => {
      if (this.board.busy) return this.board.rush();
      const cell = this.board.cellAt(e.clientX, e.clientY);
      if (cell !== null && this.run?.board[cell]) { this.cell = cell; this.open('cell'); }
    });
    new ResizeObserver(() => this.board.resize(this.stage.clientWidth, this.stage.clientHeight)).observe(this.stage);
    addEventListener('keydown', (e) => this.key(e));
    addEventListener('pointerdown', unlockAudio);
    // Without this a mouse click leaves focus on a button and Space would press it again.
    addEventListener('click', (e) => { if (e.detail > 0) (document.activeElement as HTMLElement | null)?.blur?.(); });
    this.render();
  }

  // Actions --------------------------------------------------------------------
  private applyMeta() {
    this.board.speed = this.meta.speed;
    this.board.shake = this.meta.shake && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    setVolume(this.meta.sound, this.meta.music);
  }

  private keep(change: Partial<Meta>) {
    Object.assign(this.meta, change);
    saveMeta(store, this.meta);
    this.applyMeta();
  }

  private earn(amount: number, from: [number, number]) {
    this.shown += amount;
    this.hud.coins.textContent = short(this.shown);
    if (this.meta.speed === 0) return;
    const r = this.hud.coins.getBoundingClientRect();
    this.rain.fly(from, [r.left - 16, r.top + r.height / 2], amount, this.meta.speed);
  }

  /** Stores the new state first and shows it afterwards, so a reload never pays twice. */
  private commit(next: Run | null): next is Run {
    if (!next) return false;
    const before = this.run;
    this.run = next;
    if (next.phase !== before?.phase && (next.phase === 'lost' || next.phase === 'won')) {
      const won = next.phase === 'won';
      this.keep({
        wins: this.meta.wins + (won ? 1 : 0),
        mood: won ? Math.max(this.meta.mood, Math.min(MOODS.length - 1, next.mood + 1)) : this.meta.mood,
        bestSpin: Math.max(this.meta.bestSpin, next.stats.bestSpin),
      });
    }
    const fresh = [...next.offer, ...next.perkOffer, ...next.deck.map((d) => d.id), ...next.board.filter((b) => b !== null)]
      .filter((id) => !(id in this.meta.seen));
    if (fresh.length) this.keep({ seen: { ...this.meta.seen, ...Object.fromEntries(fresh.map((id) => [id, 0])) } });
    saveRun(store, next);
    return true;
  }

  private took(id: string) {
    this.keep({ seen: { ...this.meta.seen, [id]: (this.meta.seen[id] ?? 0) + 1 } });
  }

  private start() {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    this.run = null;
    this.lastSpin = null;
    this.commit(newRun(seed, this.mood));
    this.keep({ runs: this.meta.runs + 1 });
    this.notice = { text: INTRO, button: 'Fine' };
    this.enter();
    play.message();
  }

  private enter() {
    this.screen = 'game';
    this.modal = null;
    this.peek = false;
    this.shown = this.run!.coins;
    this.board.set(this.run!.board);
    this.render();
  }

  private toMenu() {
    this.screen = 'menu';
    this.modal = null;
    this.notice = null;
    this.mood = Math.min(this.mood, this.meta.mood);
    if (this.run?.phase === 'lost') { clearRun(store); this.run = null; }
    this.render();
  }

  private pressSpin() {
    if (this.board.busy) return this.board.rush();
    void this.spin();
  }

  private async spin() {
    if (!this.run || this.notice || this.modal || this.board.busy) return;
    const pool = this.run.deck.map((d) => d.id);
    const out = spin(this.run);
    if (!out) return;
    this.shown = this.run.coins;
    this.commit(out.run);
    this.lastSpin = out.result;
    this.hud.gain.textContent = '';
    this.hud.spin.textContent = 'SKIP';
    this.hud.spin.classList.add('busy');
    this.hud.left.textContent = this.leftText(out.run);
    await this.board.playSpin(out.result, pool);
    this.shown = this.run.coins;
    this.live.textContent = `The spin paid ${out.result.total} coins. You have ${this.run.coins}.`;
    if (this.run.phase === 'lost') play.lose();
    else if (this.run.phase === 'debt') play.message();
    this.render();
  }

  private choose(i: number) {
    const run = this.run;
    if (!run || this.blocked()) return;
    const id = run.phase === 'offer' ? run.offer[i] : run.perkOffer[i];
    if (id && this.commit(run.phase === 'offer' ? pick(run, i) : pickPerk(run, i))) {
      this.took(id);
      play.pick();
      this.render();
    }
  }

  private pass() {
    if (this.run && !this.blocked() && this.commit(skip(this.run))) { play.skip(); this.render(); }
  }

  private again() {
    if (this.run && !this.blocked() && this.commit(reroll(this.run))) { play.roll(); this.render(); }
  }

  private pay() {
    const run = this.run;
    if (!run) return;
    const debt = debtOf(run);
    const left = run.coins - debt;
    const next = payDebt(run);
    if (!this.commit(next)) return;
    const texts = RUDY[run.paid] ?? RUDY_ENDLESS;
    this.notice = {
      text: left < debt * 0.15 ? texts.tight : texts.comfy,
      button: next.phase === 'won' ? 'Goodbye, Rudy' : 'Whatever',
      ...(next.phase === 'won' ? {} : { extra: [h('p.next', null, 'Next debt ', icon('coin'), ` ${short(debtOf(next))} in ${next.spinsLeft} spins`)] }),
    };
    if (next.phase === 'won') play.win(); else play.paid();
    this.render();
  }

  private open(modal: Modal) {
    if (this.board.busy) return this.board.rush();
    play.click();
    this.modal = modal;
    this.detail = null;
    this.confirm = '';
    this.render();
  }

  private blocked() {
    return this.board.busy || !!this.notice || !!this.modal || this.peek;
  }

  private key(e: KeyboardEvent) {
    unlockAudio();
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.screen !== 'game' || !this.run) {
      if (e.key === 'Escape' && this.modal) this.open(null);
      return;
    }
    const focused = document.activeElement instanceof HTMLButtonElement;
    const k = e.key.toLowerCase();
    if (k === 'escape') return this.modal || !this.board.busy ? this.open(this.modal ? null : 'options') : undefined;
    if (this.modal) return;
    if (k === ' ') {
      if (focused) return;
      e.preventDefault();
      if (this.board.busy) this.board.rush();
      else if (this.notice) this.dismiss();
      else if (this.peek) { this.peek = false; this.render(); }
      else if (this.run.phase === 'debt') this.pay();
      else if (this.run.phase === 'spin') void this.spin();
    } else if (/^[1-4]$/.test(k)) this.choose(Number(k) - 1);
    else if (k === 's') this.pass();
    else if (k === 'r') this.again();
    else if (k === 'd') this.open('deck');
  }

  private dismiss() {
    this.notice = null;
    play.click();
    this.render();
  }

  // Screens --------------------------------------------------------------------
  private leftText(run: Run) {
    return run.spinsLeft === 0 ? 'now' : `in ${run.spinsLeft} spin${run.spinsLeft === 1 ? '' : 's'}`;
  }

  private render() {
    const { run, hud } = this;
    this.game.hidden = this.screen !== 'game' || !run;
    setMusic(this.screen === 'game' ? 'game' : 'menu');
    if (run && this.screen === 'game') {
      this.shown = run.coins;
      hud.coins.textContent = short(run.coins);
      hud.gain.textContent = this.lastSpin ? `+${short(this.lastSpin.total)}` : '';
      hud.debt.textContent = short(debtOf(run));
      hud.left.textContent = this.leftText(run);
      hud.left.classList.toggle('hot', run.spinsLeft <= 1);
      hud.pips.replaceChildren(...Array.from({ length: GOAL }, (_, i) => h(i < run.paid ? 'i.on' : 'i', null)));
      hud.pips.setAttribute('aria-label', `${run.paid} of ${GOAL} debts paid`);
      hud.perks.replaceChildren(...run.perks.map((p) => h('button.perk', {
        'data-perk': p, title: nameOf(p), 'aria-label': nameOf(p),
        onclick: () => { this.open('deck'); this.detail = p; this.render(); },
      }, icon(p, 3))));
      hud.spin.textContent = 'SPIN';
      hud.spin.classList.remove('busy');
      hud.spin.toggleAttribute('disabled', run.phase !== 'spin');
      hud.deck.textContent = `Deck ${run.deck.length}`;
    }
    const views: (Node | null)[] = [];
    if (this.screen === 'gate') views.push(this.gate());
    else if (this.screen === 'menu') views.push(this.menu());
    else if (run) views.push(this.phase(run));
    if (this.modal) views.push(this.modalView());
    // The same window redrawn after a click keeps its scroll position and does not slide in again.
    const key = [this.screen, this.modal, run?.phase, run?.stats.spins, !!this.notice, this.peek].join();
    const scroll = this.layer.querySelector('.scroll')?.scrollTop ?? 0;
    this.layer.replaceChildren(...views.filter((v) => v !== null));
    this.layer.classList.toggle('still', key === this.view);
    const scroller = this.layer.querySelector('.scroll');
    if (scroller && key === this.view) scroller.scrollTop = scroll;
    this.view = key;
    this.layer.classList.toggle('open', views.some((v) => v !== null));
  }

  private gate() {
    return h('section.screen.gate', { role: 'dialog', 'aria-label': 'Age check' },
      h('div.big18', null, '18+'),
      h('p', null, 'This game is full of drugs, weapons, blood and bad decisions. It is a joke, not advice.'),
      h('div.row', null,
        h('button.big.green', { onclick: () => { this.keep({ adult: true }); this.screen = 'menu'; play.pick(); this.render(); } }, "I'm 18 or older"),
        h('button.grey', { onclick: (e: Event) => { (e.currentTarget as HTMLElement).closest('section')!.replaceChildren(h('p', null, 'Good call. Go outside. Come back when you are old and tired.')); } }, "I'm not")));
  }

  private menu() {
    const saved = this.run && this.run.phase !== 'lost' ? this.run : null;
    const ids = ['weed_nug', 'dealer', 'joint', 'granny', 'chainsaw', 'cocaine_hippo', 'altar', 'loan_shark', 'laughing_gas', 'reaper'];
    return h('section.screen.menu', null,
      h('h1.logo', { 'aria-label': 'Almost Almost' }, h('span', null, 'ALMOST'), h('span', null, 'ALMOST')),
      h('div.parade', { 'aria-hidden': 'true' }, ids.map((id, i) => h('span', { style: `animation-delay:${-i * 0.23}s` }, icon(id, 3)))),
      h('div.stack', null,
        saved && h('button.big.green', { onclick: () => { play.click(); this.enter(); } }, saved.endless ? 'Continue (endless)' : `Continue (debt ${Math.min(GOAL, saved.paid + 1)}/${GOAL})`),
        h(saved ? 'button.pink' : 'button.big.green', { onclick: () => {
          if (saved && this.confirm !== 'new') { this.confirm = 'new'; play.click(); this.render(); return; }
          this.confirm = '';
          this.start();
        } }, this.confirm === 'new' ? 'Really? Your run will be lost' : 'New run'),
        h('button.violet', { onclick: () => this.open('mood') }, `Rudy's mood: ${MOODS[this.mood]!.name}`),
        h('div.row', null,
          h('button.blue', { onclick: () => this.open('almanac') }, 'Almanac'),
          h('button.blue', { onclick: () => this.open('help') }, 'How to play'),
          h('button.grey', { onclick: () => this.open('options') }, 'Options'))),
      h('p.record', null, this.meta.runs
        ? `Runs ${this.meta.runs}  ·  Wins ${this.meta.wins}  ·  Best spin ${short(this.meta.bestSpin)}`
        : 'Spin the slots. Pay your uncle. Keep your knees.'));
  }

  private phase(run: Run): Node | null {
    if (this.notice) {
      const n = this.notice;
      return this.message(n.text, [...(n.extra ?? []), h('button.big.green', { onclick: () => this.dismiss() }, n.button)]);
    }
    if (this.peek) return h('button.back.green', { onclick: () => { this.peek = false; play.click(); this.render(); } }, 'Back to the offer');
    switch (run.phase) {
      case 'spin': return null;
      case 'debt': {
        const debt = debtOf(run);
        return this.message(`Time's up, kid. That's ${debt} coins. Slowly, where I can see your hands.`, [
          run.coins < debt && canPay(run) && h('p.next', null, 'Your Emergency Fund covers the rest.'),
          h('button.big.green', { onclick: () => this.pay() }, 'Pay ', icon('coin'), ` ${short(debt)}`),
        ]);
      }
      case 'offer': return this.offer(run);
      case 'perk': return this.perks(run);
      case 'won':
      case 'lost': return this.end(run);
    }
  }

  private message(text: string, rest: (Node | false)[]) {
    return h('section.panel.sms', { role: 'dialog', 'aria-label': 'Message from Uncle Rudy' },
      h('div.from', null, icon('uncle_rudy', 5), h('div', null, h('b', null, 'Uncle Rudy'), h('small', null, 'online, unfortunately'))),
      h('p.bubble', null, text), h('div.stack', null, rest));
  }

  private card(id: string, i: number, body: (Node | string)[], rarity: string) {
    return h(`button.card.${rarity}`, { onclick: () => this.choose(i), 'aria-label': nameOf(id) },
      h('div.art', null, icon(id, 4)), h('div.words', null, h('b.name', null, nameOf(id)), ...body));
  }

  private offer(run: Run) {
    const debt = run.offerKind === 'debt';
    return h('section.panel.offer', { role: 'dialog', 'aria-label': 'Add a symbol' },
      h('h2', null, debt ? 'Rudy was paid. Take something nice.' : 'Add a symbol'),
      h('div.cards', { style: `--n:${run.offer.length}` }, run.offer.map((id, i) => {
        const s = sym(id);
        return this.card(id, i, [this.facts(s), h('p', null, rich(s.text))], s.rarity);
      })),
      h('div.row', null,
        h('button.grey', { onclick: () => this.pass() }, run.perks.includes('loyalty_card') ? 'Skip +3' : 'Skip'),
        h('button.violet', { onclick: () => this.again(), disabled: run.rerolls < 1 }, `Reroll (${run.rerolls})`),
        h('button.blue', { onclick: () => { this.peek = true; play.click(); this.render(); } }, 'Look at the board')));
  }

  private perks(run: Run) {
    return h('section.panel.offer', { role: 'dialog', 'aria-label': 'Choose a perk' },
      h('h2', null, 'Choose a perk'),
      h('div.cards', { style: `--n:${run.perkOffer.length}` }, run.perkOffer.map((id, i) =>
        this.card(id, i, [h('div.facts', null, h('span.tag', null, 'Perk')), h('p', null, rich(PERKS[id]!.text))], 'perkcard'))),
      h('div.row', null, h('button.grey', { onclick: () => this.pass() }, 'Skip')));
  }

  private facts(s: SymbolDef) {
    return h('div.facts', null, h(`span.rarity.${s.rarity}`, null, s.rarity), h('span', null, 'Pays ', icon('coin'), ` ${s.value}`),
      s.tags.map((t) => h('span.tag', null, TAG_NAMES[t])), s.lasts && h('span.tag', null, `Lasts ${s.lasts}`));
  }

  private end(run: Run) {
    const won = run.phase === 'won';
    const missing = debtOf(run) - run.coins;
    const top = Object.entries(run.stats.earned).sort((a, b) => b[1] - a[1])[0];
    const title = won ? 'You are free' : missing <= debtOf(run) * 0.1 ? 'Almost.' : missing <= debtOf(run) * 0.3 ? 'Almost almost.' : 'Not even almost.';
    const texts = RUDY[run.paid] ?? RUDY_ENDLESS;
    const row = (label: string, ...value: (Node | string)[]) => h('div', null, h('dt', null, label), h('dd', null, ...value));
    return h(`section.panel.end${won ? '.won' : ''}`, { role: 'dialog', 'aria-label': title },
      h('h2', null, title),
      won ? h('p', null, 'Twelve debts, zero broken knees. Rudy does not know what to do with himself.')
        : h('div.from', null, icon('uncle_rudy', 4), h('p.bubble', null, texts.lost)),
      h('dl', null,
        row('Debts paid', `${run.paid}`), !won && row('Missing', icon('coin'), ` ${short(missing)}`),
        row('Best spin', icon('coin'), ` ${short(run.stats.bestSpin)}`),
        top && row('Top earner', icon(top[0]), ` ${nameOf(top[0])}, ${short(top[1])}`),
        row('Victims', `${run.stats.victims}`)),
      won && run.mood + 1 < MOODS.length && h('p.next', null, `New mood unlocked: ${MOODS[run.mood + 1]!.name}`),
      h('div.row', null,
        won && h('button.big.green', { onclick: () => { if (this.commit(goEndless(run))) { play.pick(); this.render(); } } }, 'Keep going'),
        h(won ? 'button.pink' : 'button.big.green', { onclick: () => { this.mood = run.mood; this.start(); } }, 'New run'),
        h('button.blue', { onclick: () => this.open('deck') }, 'Deck'),
        h('button.grey', { onclick: () => { play.click(); this.toMenu(); } }, 'Menu')));
  }

  // Windows over the game ------------------------------------------------------
  private modalView(): Node | null {
    const views = { deck: () => this.deckView(), options: () => this.options(), almanac: () => this.almanac(), help: () => this.help(), cell: () => this.cellView(), mood: () => this.moods() };
    const body = this.modal ? views[this.modal]() : null;
    if (!body) return null;
    return h('div.shade', { onclick: (e: Event) => { if (e.target === e.currentTarget) this.open(null); } },
      h('section.panel.window', { role: 'dialog', 'aria-modal': 'true', 'aria-label': body.title },
        h('div.bar', null, h('h2', null, body.title), h('button.close.red', { onclick: () => this.open(null), 'aria-label': 'Close' }, 'X')),
        h('div.scroll', null, body.nodes)));
  }

  private about(id: string, extra: (Node | false)[] = []) {
    const s = SYMBOLS[id];
    return h('div.about', null, h('div.art', null, icon(id, 4)), h('div.words', null, h('b.name', null, nameOf(id)),
      s ? this.facts(s) : h('div.facts', null, h('span.tag', null, 'Perk')), h('p', null, rich((s ?? PERKS[id])!.text)), extra));
  }

  private deckView() {
    const run = this.run!;
    const groups = new Map<string, Inst[]>();
    for (const d of run.deck) groups.set(d.id, [...(groups.get(d.id) ?? []), d]);
    const picked = this.detail;
    const list = picked ? groups.get(picked) ?? [] : [];
    // The weakest copy goes first, so a grown symbol is never removed by accident.
    const weakest = [...list].sort((a, b) => a.perm + a.store - b.perm - b.store)[0];
    const grown = list.filter((d) => d.perm).map((d) => `+${d.perm}`).join(', ');
    const canRemove = weakest && run.removals > 0 && ['spin', 'offer', 'perk'].includes(run.phase);
    const cellOf = (id: string, count: string) => h(`button.slot${id === picked ? '.on' : ''}`, {
      'aria-label': `${nameOf(id)} ${count}`, title: nameOf(id), onclick: () => { this.detail = id; play.click(); this.render(); },
    }, icon(id, 3), count && h('i', null, count));
    return { title: `Your deck (${run.deck.length})`, nodes: [
      picked ? this.about(picked, [
        !!grown && h('p.next', null, `Grown for good: ${grown}`),
        picked === 'gambler' && !!list.length && h('p.next', null, `Saved: ${list.map((d) => d.store).join(', ')}`),
        !!canRemove && h('button.red', { onclick: () => {
          if (this.commit(removeSymbol(run, weakest.uid))) { play.clean(); if (list.length === 1) this.detail = null; this.render(); }
        } }, `Remove 1 (${run.removals} left)`)])
        : h('p.hint', null, `Tap a symbol to read about it. Removals: ${run.removals}. Rerolls: ${run.rerolls}.`),
      h('div.grid', null, [...groups].sort((a, b) => b[1].length - a[1].length).map(([id, l]) => cellOf(id, `x${l.length}`))),
      h('h3', null, `Perks (${run.perks.length})`),
      run.perks.length ? h('div.grid', null, run.perks.map((p) => cellOf(p, run.usedPerks.includes(p) ? 'used' : ''))) : h('p.hint', null, 'None yet. Pay a debt to get one.'),
    ] };
  }

  private cellView() {
    const id = this.run!.board[this.cell]!;
    const r: CellReport | null = this.lastSpin?.cells[this.cell] ?? null;
    const line = (label: string, value: string, cls = '') => h(`div${cls}`, null, h('dt', null, label), h('dd', null, value));
    const extras = r?.extras ?? [];
    return { title: 'Why did it pay that?', nodes: [
      this.about(id),
      r && r.id === id ? h('dl', null,
        line('Base value', String(r.base)),
        r.perm > 0 && line('Grown for good', `+${r.perm}`),
        r.adds.map((p) => line(p.label, `+${p.amount}`)),
        r.mults.map((p) => line(p.label, `x${p.amount}`)),
        line('Paid', short(r.pay), '.sum'),
        extras.map((p) => line(p.label, `+${p.amount}`)),
        extras.length > 0 && line('Together', short(r.pay + extras.reduce((s, p) => s + p.amount, 0)), '.sum'))
        : h('p.hint', null, r ? 'It was something else when it paid.' : 'Spin first, then ask.'),
    ] };
  }

  private almanac() {
    const symbols = this.tab === 'symbols';
    const all = Object.keys(symbols ? SYMBOLS : PERKS);
    const seen = all.filter((id) => id in this.meta.seen);
    const id = this.detail;
    return { title: 'Almanac', nodes: [
      h('div.row.tabs', null, (['symbols', 'perks'] as const).map((t) =>
        h(this.tab === t ? 'button.green' : 'button.grey', { onclick: () => { this.tab = t; this.detail = null; play.click(); this.render(); } }, t === 'symbols' ? 'Symbols' : 'Perks'))),
      id ? this.about(id, [h('p.hint', null, `Taken ${this.meta.seen[id] ?? 0} times`)]) : h('p.hint', null, `Found ${seen.length} of ${all.length}`),
      h('div.grid', null, all.map((x) => (x in this.meta.seen
        ? h(`button.slot.${symbols ? SYMBOLS[x]!.rarity : 'perkcard'}${x === id ? '.on' : ''}`, { 'aria-label': nameOf(x), title: nameOf(x), onclick: () => { this.detail = x; play.click(); this.render(); } }, icon(x, 3))
        : h('span.slot.hiddenone', { title: 'Not found yet' }, icon(x, 3))))),
    ] };
  }

  private help() {
    return { title: 'How to play', nodes: [
      h('ol', null, HOW_TO.map((t) => h('li', null, t))), h('p.hint', null, ORDER),
      h('p.hint', null, 'Keys: Space spins or skips the animation, 1 to 4 choose, S skips an offer, R rerolls, D opens your deck.')] };
  }

  private moods() {
    return { title: "Rudy's mood", nodes: [
      h('p.hint', null, 'Win a run to unlock the next mood. Every mood keeps the trouble of the previous ones.'),
      h('div.stack', null, MOODS.map((m, i) => h(`button.mood${i === this.mood ? '.green' : '.grey'}`, {
        disabled: i > this.meta.mood, onclick: () => { this.mood = i; this.open(null); },
      }, h('b', null, i > this.meta.mood ? `${i + 1}. Locked` : `${i + 1}. ${m.name}`), h('span', null, i > this.meta.mood ? 'Win on the previous mood first.' : rich(m.text)))))] };
  }

  private options() {
    const level = (key: 'sound' | 'music', label: string) => h('div.opt', null, h('span', null, label),
      h('input', { type: 'range', min: 0, max: 1, step: 0.1, value: this.meta[key], 'aria-label': label,
        oninput: (e: Event) => this.keep({ [key]: Number((e.target as HTMLInputElement).value) }), onchange: () => play.coin(5) }));
    const choice = <T>(label: string, now: T, options: [T, string][], set: (v: T) => void) => h('div.opt', null, h('span', null, label),
      h('div.row', null, options.map(([v, text]) => h(v === now ? 'button.green' : 'button.grey', { 'aria-pressed': String(v === now), onclick: () => { set(v); play.click(); this.render(); } }, text))));
    const sure = (key: string, label: string, act: () => void) => h('button.red', { onclick: () => {
      if (this.confirm !== key) { this.confirm = key; play.click(); this.render(); } else { this.confirm = ''; act(); }
    } }, this.confirm === key ? 'Are you sure?' : label);
    return { title: 'Options', nodes: [
      level('sound', 'Sound'), level('music', 'Music'),
      choice<Meta['speed']>('Animations', this.meta.speed, [[1, '1x'], [2, '2x'], [0, 'Off']], (speed) => this.keep({ speed })),
      choice('Screen shake', this.meta.shake, [[true, 'On'], [false, 'Off']], (shake) => this.keep({ shake })),
      h('div.stack', null,
        h('button.blue', { onclick: () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => {}); } }, 'Full screen'),
        this.screen === 'game' && h('button.blue', { onclick: () => this.open('help') }, 'How to play'),
        this.screen === 'game' && h('button.violet', { onclick: () => { play.click(); this.toMenu(); } }, 'Save and go to menu'),
        this.screen === 'menu' && sure('erase', 'Erase all progress', () => {
          clearRun(store);
          this.run = null;
          this.meta = { ...DEFAULT_META, adult: true, seen: {} };
          this.mood = 0;
          this.keep({});
          this.open(null);
        })),
    ] };
  }
}
