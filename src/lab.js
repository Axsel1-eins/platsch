/* =====================================================================
   MISCHLABOR  –  Auftragsleiste und Rezepttafel
   ===================================================================== */
const Lab = {
  key: '', chips: [], short: { 4: 'Blau', 14: 'Hellblau' },
  name(c) { return this.short[c] || COLOR_NAMES[c]; },
  dot(c) { const e = document.createElement('i'); e.className = 'dot'; e.style.background = COLORS[c]; return e; },
  sync() {                                                // zeigt, welche Farben gesucht und welche schon fertig sind
    const T = Game.tubes, on = !!T.mix, box = $('orders'), key = on ? T.orders.join() : '';
    if (box.hidden === on) box.hidden = !on;
    if (key !== this.key) {
      this.key = key;
      for (const e of this.chips) e.remove();
      this.chips = !on ? [] : T.orders.map(c => { const e = this.dot(c); e.style.color = inkOn(COLORS[c]); e.className = 'order'; e.setAttribute('role', 'img'); $('orderList').appendChild(e); return e; });
    }
    if (!on) return;
    const have = {};
    for (const t of T) if (Logic.done(t)) have[t[0]] = (have[t[0]] || 0) + 1;
    T.orders.forEach((c, i) => {
      const ok = have[c] > 0; if (ok) have[c]--;
      this.chips[i].textContent = ok ? '✓' : ''; this.chips[i].classList.toggle('ok', ok);
      this.chips[i].setAttribute('aria-label', this.name(c) + (ok ? ', fertig' : ', gesucht')); this.chips[i].title = this.name(c);
    });
  },
  why(T, a, b) {
    if (!T.mix || !T[a].length || !T[b].length) return '';
    const x = T[a][T[a].length - 1], y = T[b][T[b].length - 1];
    if (x === y || mixOf(x, y) >= 0) return '';
    return this.name(x) + ' und ' + this.name(y) + ' lassen sich nicht mischen.';
  },
  recipes() {
    const box = $('rList');
    box.textContent = '';
    for (const [a, b, c] of RECIPES) {
      const row = document.createElement('div'), t = s => { const e = document.createElement('span'); e.textContent = s; return e; };
      row.className = 'recipe' + (Game.tubes.mix && Game.tubes.orders.includes(c) ? ' need' : '');
      for (const e of [this.dot(a), t(this.name(a) + ' +'), this.dot(b), t(this.name(b) + ' ='), this.dot(c), t(this.name(c))]) row.appendChild(e);
      box.appendChild(row);
    }
    $('vRecipes').classList.add('on'); $('bRecipesOk').focus({ preventScroll: true });
  },
  introduce() {
    if (Screens.seen !== 'game' || Game.free !== 'mix' || Store.data.known.includes('M')) return false;
    Store.data.known.push('M'); Store.flush(); this.recipes();
    return true;
  }
};
