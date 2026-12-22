/* =====================================================================
   MÜNZEN, BONI, TÄGLICHE BELOHNUNG, SHOP
   Kein Echtgeld. Boni kosten nur, wenn sie wirklich gewirkt haben.
   ===================================================================== */
const BONUS = {
  undo: { name: 'Rückgängig', many: 'Rückgängig', price: 15, start: 5, text: 'Nimmt deinen letzten Zug zurück.' },
  hint: { name: 'Tipp', many: 'Tipps', price: 40, start: 3, text: 'Zeigt dir den nächsten guten Zug.' },
  restart: { name: 'Neustart', many: 'Neustarts', price: 20, start: 3, text: 'Beginnt das Level neu, ohne deine Siegesserie zu verlieren.' },
  extra: { name: 'Extra-Glas', many: 'Extra-Gläser', price: 80, start: 1, text: 'Ein zusätzliches leeres Glas für dieses Level.' }
};
const DAILY = [{ coins: 30 }, { coins: 30, hint: 1 }, { coins: 40, undo: 3 }, { coins: 60, restart: 1 }, { coins: 60, extra: 1 }, { coins: 100, hint: 2 }, { skin: true }];
const MAX_COINS = 9999999, REPEATS = 10;
const coinText = n => n.toLocaleString('de-DE') + (n === 1 ? ' Münze' : ' Münzen');

const Wallet = {
  fresh() { return { coins: 0, bag: Object.fromEntries(Object.keys(BONUS).map(k => [k, BONUS[k].start])), day: '', step: 0, repeatDay: '', repeats: 0, streak: 0 }; },
  clean(s, results) {
    const w = this.fresh(), n = (v, max) => Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0, day = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';
    if (!s || typeof s !== 'object') {                    // Spielstand von vor den Münzen: bisherige Level werden nachbezahlt
      for (const k of Object.keys(results)) if (!results[k].engine) w.coins += 20 + 10 * results[k].stars;
      w.coins = Math.min(w.coins, MAX_COINS);
      return w;
    }
    w.coins = n(s.coins, MAX_COINS);
    for (const k of Object.keys(BONUS)) w.bag[k] = n((s.bag || {})[k], 9999);
    w.day = day(s.day); w.step = n(s.step, 6); w.repeatDay = day(s.repeatDay); w.repeats = n(s.repeats, REPEATS); w.streak = n(s.streak, 1e6);
    return w;
  },
  get data() { return Store.data.wallet; },
  get free() { return ['level', 'position', 'own'].includes(Game.free); },          // eigene und frei geladene Level kosten nichts
  gratis(k) { return this.free || Modes.gratis(Game.free, k); },
  today() { const d = new Date(), p = v => String(v).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); },
  days(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); },
  has(k) { if (Game.free === 'duel') return k === 'undo' && Duel.on && !Duel.waiting && Duel.undos > 0; return !Modes.barred(Game.free, k) && (this.gratis(k) || this.data.bag[k] > 0); },
  use(k) { if (Game.free === 'duel') { Duel.undos--; this.show(); } else if (!this.gratis(k) && this.data.bag[k] > 0) { this.data.bag[k]--; Store.flush(); this.show(); } },
  earn(n) { this.data.coins = Math.min(MAX_COINS, this.data.coins + n); Store.flush(); this.show(); },
  pay(n) {
    if (this.data.coins < n) return false;
    this.data.coins -= n; Store.flush(); this.show();
    return true;
  },

  // Belohnung für ein gelöstes Level. old: bisheriges Ergebnis, now: neues Ergebnis
  reward(old, now, boss) {
    if (now.engine) return { coins: 0, why: 'Mit Engine gelöst gibt es keine Münzen.' };
    const w = this.data;
    let coins = 0, why = '';
    w.streak++;
    if (!old || old.engine) {
      coins = (20 + 10 * now.stars) * (boss ? 2 : 1);
      if (w.streak > 1) { const more = 2 * Math.min(5, w.streak - 1); coins += more; why = 'Siegesserie ' + w.streak + ': ' + more + ' extra'; }
    } else if (now.stars > old.stars) { coins = 10 * (now.stars - old.stars); why = 'Mehr Sterne als vorher'; }
    else {
      const t = this.today();
      if (t > w.repeatDay) { w.repeatDay = t; w.repeats = 0; }
      if (w.repeats < REPEATS) { w.repeats++; coins = 5; why = 'Wiederholt (' + w.repeats + ' von ' + REPEATS + ' heute)'; } else why = 'Wiederholungen bringen heute keine Münzen mehr.';
    }
    this.earn(coins);
    return { coins, why };
  },

  // Knopf gedrückt: hat man den Bonus nicht, wird er angeboten
  async press(k, act) {
    if (this.has(k)) { act(); return; }
    if (Game.free === 'duel') { if (Duel.on && !Duel.waiting) toast('Im Duell hat jeder genau ' + Runs.UNDOS + ' Rückgängig und sonst keine Boni.'); return; }
    if (Modes.barred(Game.free, k)) { toast('Im Zeitrennen gibt es keine Tipps und keine Extra-Gläser.'); return; }
    const b = BONUS[k], have = this.data.coins, title = 'Kein ' + b.name + ' mehr';
    if (have < b.price) { await Ask.open(title, 'Einmal ' + b.name + ' kostet ' + coinText(b.price) + ', du hast ' + have.toLocaleString('de-DE') + '. Münzen bekommst du für gelöste Level und jeden Tag als Geschenk.', 'Alles klar', null); return; }
    if (!await Ask.open(title, b.text + ' Du hast ' + coinText(have) + '.', 'Für ' + b.price + ' kaufen')) return;
    if (this.buy(k)) act();
  },
  buy(k) {
    if (!this.pay(BONUS[k].price)) { Sound.bad(); return false; }
    this.data.bag[k]++; Store.flush(); Sound.cling(); this.show();
    return true;
  },

  gift() { return this.today() > this.data.day; },        // eine zurückgestellte Uhr bringt nichts
  step() {                                                // Tag der 7-Tage-Reihe, der heute dran ist; Verpasstes kostet nur einen Tag
    const w = this.data;
    if (!w.day || !this.gift()) return w.step;
    return this.days(w.day, this.today()) > 1 ? Math.max(0, w.step - 1) : w.step;
  },
  parts(d) { return (d.coins ? [coinText(d.coins)] : []).concat(Object.keys(BONUS).filter(k => d[k]).map(k => d[k] + ' ' + (d[k] === 1 ? BONUS[k].name : BONUS[k].many))); },
  take() {
    if (!this.gift()) return '';
    const w = this.data, i = this.step(), d = DAILY[i];
    let text;
    if (d.skin) {
      const p = Look.gift();
      if (p) { Store.data.own.push(p.id); text = 'Skin „' + p.name + '“'; } else { this.earn(300); text = coinText(300); }
    } else {
      if (d.coins) this.earn(d.coins);
      for (const k of Object.keys(BONUS)) if (d[k]) w.bag[k] += d[k];
      text = this.parts(d).join(' und ');
    }
    w.day = this.today(); w.step = (i + 1) % DAILY.length;
    Store.flush(); this.show();
    return text;
  },
  openDaily() {
    const box = $('dList'), can = this.gift(), now = !can && this.data.step === 0 && this.data.day ? DAILY.length : this.step();
    box.textContent = '';
    DAILY.forEach((d, i) => {
      const e = document.createElement('div'), t = (tag, s) => { const x = document.createElement(tag); x.textContent = s; e.appendChild(x); };
      const done = i < now;
      e.className = 'day' + (done ? ' done' : i === now && can ? ' now' : '');
      t('b', 'Tag ' + (i + 1)); t('span', d.skin ? 'Ein Skin' : this.parts(d).map(s => s.replace(' Münzen', ' ●')).join(' + ')); if (done) t('i', '✓');
      box.appendChild(e);
    });
    $('dText').textContent = can ? 'Tag ' + (now + 1) + ' wartet auf dich.' : 'Heute hast du schon alles abgeholt. Morgen geht es weiter.';
    $('bDaily').textContent = can ? 'Abholen' : 'Schließen';
    $('bDaily').onclick = () => {
      if (!this.gift()) { $('vDaily').classList.remove('on'); return; }
      const got = this.take(); this.openDaily(); $('dText').textContent = 'Du hast bekommen: ' + got + '.';
      Sound.win(); burstConfetti();
    };
    $('vDaily').classList.add('on'); $('bDaily').focus({ preventScroll: true });
  },

  show() {                                                // alle Anzeigen von Münzen und Vorräten
    const n = this.data.coins.toLocaleString('de-DE');
    for (const id of ['tCoins', 'shCoins', 'lkCoins']) $(id).textContent = n;
    $('bGift').classList.toggle('ready', this.gift()); $('bGift').hidden = !this.gift();      // nur da, wenn es etwas abzuholen gibt
    for (const [k, id] of [['undo', 'nUndo'], ['restart', 'nRestart'], ['hint', 'nHint'], ['extra', 'nExtra']]) {
      const e = $(id), duel = Game.free === 'duel', v = duel ? Duel.undos : this.data.bag[k]; e.hidden = this.gratis(k) || Modes.barred(Game.free, k) || duel && k !== 'undo'; e.textContent = v > 99 ? '99+' : v ? String(v) : '+'; e.classList.toggle('none', !v);
    }
    if (Screens.seen === 'shop') this.shop();
  },
  rows: null, skins: '',
  async want(id) {                                        // Skin im Shop angetippt
    const p = PARTS[id], have = this.data.coins, put = () => { Store.data.look[p.slot] = p.key; Store.flush(); Look.apply(); this.shop(); };
    if (Look.owns(id)) { put(); Sound.pick(); toast('„' + p.name + '“ ist angelegt.'); return; }
    if (have < p.price) { await Ask.open('„' + p.name + '“', 'Kostet ' + coinText(p.price) + '. Dir fehlen noch ' + coinText(p.price - have) + '.', 'Alles klar', null, id); return; }
    if (!await Ask.open('„' + p.name + '“ kaufen?', SLOTS[p.slot].name + ' für ' + coinText(p.price) + '. Du hast ' + have.toLocaleString('de-DE') + '.', 'Kaufen', '', id)) return;
    if (Look.owns(id) || !this.pay(p.price)) return;
    Store.data.own.push(id); put(); Sound.cling(); toast('„' + p.name + '“ gehört dir und ist angelegt.');
  },
  shelf() {                                               // Regale mit Bildern, nur bei einer Änderung neu gebaut
    const d = Store.data, key = [d.own.join(), JSON.stringify(d.look)].join('/'), box = $('shSkins');
    if (key === this.skins) return;
    this.skins = key; box.textContent = '';
    for (const slot of Object.keys(SLOTS)) {
      box.appendChild(make('h3', '', SLOTS[slot].name));
      const row = make('div', 'shelf');
      for (const [k, name, price] of SLOTS[slot].parts) {
        const id = slot + '.' + k, on = d.look[slot] === k, b = make('button', 'part' + (on ? ' on' : ''));
        b.appendChild(Pics.make(id, 88, 74)); b.appendChild(make('b', '', name)); b.appendChild(make('small', '', on ? 'Angelegt' : Look.owns(id) ? 'Gehört dir' : price + ' ●'));
        b.onclick = () => this.want(id); row.appendChild(b);
      }
      box.appendChild(row);
    }
  },
  shop() {
    this.shelf();
    if (!this.rows) {
      this.rows = {};
      for (const k of Object.keys(BONUS)) {
        const make = tag => document.createElement(tag), row = make('div'), left = make('div'), b = make('b'), t = make('small'), n = make('span'), buy = make('button');
        row.className = 'ware'; b.textContent = BONUS[k].name; t.textContent = BONUS[k].text; n.className = 'have'; buy.type = 'button'; buy.className = 'buy';
        buy.setAttribute('aria-label', BONUS[k].name + ' für ' + coinText(BONUS[k].price) + ' kaufen'); buy.textContent = BONUS[k].price + ' ●';
        buy.onclick = () => this.buy(k);
        for (const e of [b, t, n]) left.appendChild(e);
        left.className = 'grow'; row.appendChild(Pics.make('bonus.' + k, 64, 64)); row.appendChild(left); row.appendChild(buy); $('shList').appendChild(row);
        this.rows[k] = { n, buy };
      }
    }
    for (const k of Object.keys(BONUS)) { this.rows[k].n.textContent = 'Vorrat: ' + this.data.bag[k]; this.rows[k].buy.disabled = this.data.coins < BONUS[k].price; }
  }
};
