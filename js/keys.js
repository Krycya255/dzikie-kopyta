// Klawisze: domyślne przypisania, zmiana przez gracza i obsługa klawiatury z myszą.
// Każda czynność ma dwa miejsca. Kody: event.code klawisza, 'Mouse0'..'Mouse4' albo 'Wheel'.
'use strict';

const ACTIONS = {
  up: ['Jazda', ['KeyW', 'ArrowUp']], down: ['Hamulec i cofanie', ['KeyS', 'ArrowDown']], left: ['Skręt w lewo', ['KeyA', 'ArrowLeft']], right: ['Skręt w prawo', ['KeyD', 'ArrowRight']],
  jump: ['Skok, drift, szybowanie', ['Space', '']], hus: ['HUS w rytm', ['KeyF', '']], dodge: ['Unik i salto', ['KeyC', 'Mouse2']], attack: ['Atak', ['Mouse0', 'KeyX']], ability: ['Umiejętność klasy', ['KeyR', '']],
  swap: ['Zmiana broni', ['KeyG', 'Wheel']], item: ['Przedmiot, zakup w sklepie', ['KeyE', 'Enter']], back: ['Spójrz za siebie', ['KeyQ', '']], horn: ['Klakson', ['KeyH', '']], mute: ['Dźwięk', ['KeyM', '']],
};
const HOLD = ['up', 'down', 'left', 'right', 'jump', 'back', 'attack'], FIXED_KEYS = ['Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'F5', 'F11', 'F12', 'Tab'];

const Keys = {
  held: new Set(), map: {}, wait: null,
  of(a) { const p = Profile.keys[a]; return p ? [p[0] || '', p[1] || ''] : ACTIONS[a][1].slice(); },
  rebuild() { this.map = {}; for (const a in ACTIONS) for (const c of this.of(a)) if (c) this.map[c] = a; },
  label(c) {
    if (!c) return 'brak'; const n = { Space: 'Spacja', Mouse0: 'Lewy przycisk myszy', Mouse1: 'Środkowy przycisk myszy', Mouse2: 'Prawy przycisk myszy', Mouse3: 'Mysz: wstecz', Mouse4: 'Mysz: dalej', Wheel: 'Kółko myszy', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Lewy Shift', ShiftRight: 'Prawy Shift', ControlLeft: 'Lewy Ctrl', ControlRight: 'Prawy Ctrl', AltLeft: 'Lewy Alt', AltRight: 'Prawy Alt', CapsLock: 'Caps Lock', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backquote: '`', Minus: '-', Equal: '=', Backslash: '\\' };
    return n[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
  },
  /** Krótki napis na ekran gry. */
  short(a) { const c = this.of(a).find(k => k) || ''; return { Mouse0: 'LPM', Mouse1: 'ŚPM', Mouse2: 'PPM', Wheel: 'Kółko' }[c] || this.label(c); },
  /** Przypisuje klawisz; jeśli był zajęty, tamta czynność go traci. Zwraca nazwę tamtej czynności. */
  bind(a, slot, code) {
    let lost = ''; for (const b in ACTIONS) { const k = this.of(b); for (const i of [0, 1]) if (code && k[i] === code && !(b === a && i === slot)) { k[i] = ''; if (b !== a) lost = ACTIONS[b][0]; Profile.keys[b] = k; } } const k = this.of(a); k[slot] = code; Profile.keys[a] = k; Profile.save(); this.rebuild(); return lost;
  },
  reset() { Profile.keys = {}; Profile.save(); this.rebuild(); },
  /** Czeka na następny klawisz dla ekranu zmiany klawiszy. */
  capture(fn) { this.wait = fn; },

  down(code, repeat) {
    if (this.wait) { const f = this.wait; this.wait = null; f(code === 'Escape' ? null : code); return true; } const a = this.map[code]; if (/^Digit[1-4]$/.test(code) && !repeat) input.buy = +code[5]; if (!a) return false;
    if (a === 'jump' && !repeat) input.jumpHit = true; if (a === 'attack' && !repeat) input.attackHit = true;
    if (HOLD.includes(a)) { this.held.add(code); this.apply(a); } else if (!repeat) { if (a === 'hus') input.hus++; else if (a === 'mute') toggleSound(); else input[a] = true; } return true;
  },
  up(code) { this.held.delete(code); const a = this.map[code]; if (HOLD.includes(a)) this.apply(a); },
  apply(a) { const v = this.of(a).some(c => this.held.has(c)) ? 1 : 0; if (a === 'attack') { input.atkKey = !!v; if (v) input.attack = 1; } else input[a] = v; },
  clear() { this.held.clear(); for (const a of HOLD) this.apply(a); input.attack = 0; },
  init() {
    this.rebuild(); const busy = () => G.state === 'menu' || !$('#overlay').hidden;
    addEventListener('keydown', e => { Sfx.init(); if (this.wait) { e.preventDefault(); this.down(e.code); return; } if (e.target.matches?.('input,select,textarea') || G.state === 'menu') return; if (e.code === 'Escape') { UI.pause(); return; } if (busy() || ((e.ctrlKey || e.metaKey) && !this.map[e.code]?.length)) return; if (e.code === 'KeyT' && G.set.test && Net.isHost && !this.map.KeyT) { UI.testMenu(); return; } if (this.down(e.code, e.repeat)) e.preventDefault(); });
    addEventListener('keyup', e => this.up(e.code)); addEventListener('blur', () => this.clear());
    addEventListener('pointerdown', e => { Sfx.init(); if (e.pointerType === 'touch') return; if (this.wait) { if (e.target.closest?.('[data-cancel]')) { this.wait(null); this.wait = null; return; } e.preventDefault(); e.stopPropagation(); this.eat = true; this.down('Mouse' + e.button); return; } if (!busy() && e.target.id === 'view') this.down('Mouse' + e.button); }, true);
    addEventListener('click', e => { if (this.eat) { this.eat = false; e.preventDefault(); e.stopPropagation(); } }, true);
    addEventListener('pointerup', e => { this.up('Mouse' + e.button); }); addEventListener('contextmenu', e => { if (G.state !== 'menu' || this.eat) { e.preventDefault(); this.eat = false; } });
    addEventListener('wheel', () => { if (this.wait) { this.down('Wheel'); return; } const n = performance.now(); if (!busy() && !(this.wheelT > n)) { this.wheelT = n + 220; this.down('Wheel'); this.up('Wheel'); } }, { passive: true });
  },
};
