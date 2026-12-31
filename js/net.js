// Multiplayer P2P (WebRTC przez PeerJS). Gospodarz jest centralą: wszyscy łączą się z nim,
// a on rozsyła stan dalej. Każdy gracz sam liczy ruch swojego konia, więc sterowanie nie laguje.
'use strict';

const MAX_PLAYERS = 8;
const PEER_PREFIX = 'dzikie-kopyta-v3-';
const CODE_CHARS = 'ABCDEFGHJKLMNPRSTUWXYZ23456789';

const Net = {
  role: 'host',      // 'host' także w grze solo
  online: false,
  id: 'p0',          // moje id
  code: '',
  peer: null, hostConn: null,
  conns: new Map(),  // gospodarz: id gracza -> połączenie
  seen: new Map(),
  offset: 0, samples: [], ping: 0, lastHost: 0, nextId: 1,
  onMessage: () => {}, onJoin: () => {}, onLeave: () => {}, onClosed: () => {}, onNotice: () => {},

  get isHost() { return this.role === 'host'; },
  /** Wspólny zegar (zegar gospodarza) w milisekundach. */
  now() { return performance.now() + this.offset; },

  solo() {
    this.close();
    this.role = 'host'; this.id = 'p0'; this.offset = 0; this.online = false;
  },

  host() {
    this.solo();
    return new Promise((resolve, reject) => {
      let tries = 0, done = false;
      const attempt = () => {
        const code = Array.from({ length: 5 }, () => pick(CODE_CHARS)).join('');
        const peer = this.peer = new Peer(PEER_PREFIX + code);
        const timer = setTimeout(() => { if (!done) { done = true; peer.destroy(); reject(new Error('Serwer łączący graczy nie odpowiada. Sprawdź internet i spróbuj ponownie.')); } }, 15000);
        peer.on('open', () => { clearTimeout(timer); done = true; this.code = code; this.online = true; resolve(code); });
        peer.on('connection', c => this._accept(c));
        peer.on('disconnected', () => { if (this.peer === peer && !peer.destroyed) setTimeout(() => { if (this.peer === peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
        peer.on('error', e => {
          if (done) { if (e.type !== 'peer-unavailable') console.warn('PeerJS', e.type); return; }
          clearTimeout(timer);
          if (e.type === 'unavailable-id' && ++tries < 5) { peer.destroy(); attempt(); return; }
          done = true; reject(new Error('Nie udało się otworzyć pokoju (' + e.type + ').'));
        });
      };
      attempt();
    });
  },

  _accept(conn) {
    let id = null;
    conn.on('open', () => {
      if (this.conns.size + 1 >= MAX_PLAYERS) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); return; }
      id = 'p' + this.nextId++;
      this.conns.set(id, conn); this.seen.set(id, performance.now());
      conn.send({ t: 'welcome', id });
    });
    conn.on('data', m => {
      if (!id || !this.conns.has(id) || !m || typeof m !== 'object') return;
      this.seen.set(id, performance.now());
      if (m.t === 'ping') { this._put(conn, { t: 'pong', c: m.c, h: performance.now() }); return; }
      if (m.t === 'hello') { this.onJoin(id, m); return; }
      this.onMessage(id, m);
    });
    const drop = () => { if (id && this.conns.get(id) === conn) { this.conns.delete(id); this.seen.delete(id); this.onLeave(id); } };
    conn.on('close', drop); conn.on('error', drop);
  },

  join(code, hello) {
    this.close();
    this.role = 'client'; this.code = code; this.samples = [];
    return new Promise((resolve, reject) => {
      let done = false;
      const fail = msg => { if (!done) { done = true; clearTimeout(timer); this.solo(); reject(new Error(msg)); } };
      const timer = setTimeout(() => fail('Nie udało się połączyć z pokojem. Jeśli kod jest dobry, któraś sieć blokuje połączenia między graczami. Pomaga wyłączenie VPN albo inna sieć Wi-Fi.'), 20000);
      const peer = this.peer = new Peer();
      peer.on('error', e => {
        if (e.type === 'peer-unavailable') fail('Nie ma pokoju o kodzie ' + code + '. Sprawdź kod i czy gospodarz ma otwartą grę.');
        else fail('Błąd połączenia (' + e.type + ').');
      });
      peer.on('open', () => {
        const c = this.hostConn = peer.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
        c.on('open', () => { this.lastHost = performance.now(); });
        c.on('data', m => {
          if (!m || typeof m !== 'object') return;
          this.lastHost = performance.now();
          if (m.t === 'full') return fail('Ten pokój jest pełny (8 graczy).');
          if (m.t === 'pong') return this._pong(m);
          if (m.t === 'welcome') {
            this.id = m.id; this.online = true; done = true; clearTimeout(timer);
            c.send({ t: 'hello', ...hello });
            for (let i = 0; i < 5; i++) setTimeout(() => this._sendPing(), i * 150);
            resolve(m.id); return;
          }
          this.onMessage('host', m);
        });
        c.on('close', () => { if (this.hostConn === c) { if (!done) fail('Gospodarz zamknął pokój.'); else this._lost(); } });
      });
    });
  },
  _lost() { if (this.role === 'client' && this.online) { this.solo(); this.onClosed(); } },
  _sendPing() { if (this.hostConn?.open) this.hostConn.send({ t: 'ping', c: performance.now() }); },
  _pong(m) {
    if (!isNum(m.c) || !isNum(m.h)) return;
    const now = performance.now(), rtt = now - m.c;
    this.samples.push({ rtt, off: m.h - (m.c + rtt / 2) });
    if (this.samples.length > 10) this.samples.shift();
    const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    this.offset = best.off; this.ping = Math.round(rtt);
  },

  /** Woła się co 2 s (także w ukrytej karcie, dzięki Workerowi). */
  heartbeat() {
    const now = performance.now();
    if (this.role === 'client') {
      this._sendPing();
      if (this.online && now - this.lastHost > 20000) this._lost();
    } else {
      for (const [id, t] of this.seen) if (now - t > 20000) { const c = this.conns.get(id); this.conns.delete(id); this.seen.delete(id); this.onLeave(id); c?.close(); }
    }
  },

  _put(conn, m) { if (conn?.open) { try { conn.send(m); } catch (e) { console.warn('send', e); } } },
  /** Klient -> gospodarz. */
  send(m) { if (this.role === 'client') this._put(this.hostConn, m); },
  /** Gospodarz -> jeden gracz. */
  sendTo(id, m) { if (this.isHost) this._put(this.conns.get(id), m); },
  /** Gospodarz -> wszyscy. */
  broadcast(m, except) { if (this.isHost) for (const [id, c] of this.conns) if (id !== except) this._put(c, m); },

  close() {
    const p = this.peer;
    this.peer = null; this.hostConn = null; this.online = false; this.code = '';
    this.conns.clear(); this.seen.clear();
    if (p) p.destroy();
  },
};
addEventListener('beforeunload', () => Net.close());

/** Zegar w Workerze: przeglądarka nie usypia go, gdy karta jest w tle. */
function steadyInterval(fn, ms) {
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })));
    w.onmessage = fn;
    w.onerror = () => setInterval(fn, ms);
  } catch { setInterval(fn, ms); }
}
