#!/usr/bin/env node
// Multiplayer smoke test against a running server, local or deployed.
// Plays like N browsers: create a room, join, chat, start, finish the setup phase,
// roll once, then drop one player and reconnect them with their token.
//
//   node scripts/smoke-multiplayer.mjs https://your-app.onrender.com [players=3]
//
// Needs Node 22+ (global WebSocket). Exits 0 on success, 1 on the first failure.

const base = process.argv[2] || 'http://localhost:8080';
const players = Number(process.argv[3] || 3);
const wsUrl = base.replace(/^http/, 'ws').replace(/\/+$/, '') + '/ws';
const TIMEOUT_MS = 20000;

class Client {
  constructor(name) {
    this.name = name;
    this.state = null;
    this.token = null;
    this.code = null;
    this.waiters = [];
  }

  open() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = () => reject(new Error(`${this.name}: cannot connect to ${wsUrl}`));
      this.ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.t === 'joined') {
          this.code = msg.code;
          this.token = msg.token;
        } else if (msg.t === 'state') {
          this.state = msg;
        } else if (msg.t === 'error') {
          console.log(`  ! ${this.name} got error: ${msg.code}`);
        }
        this.waiters = this.waiters.filter((w) => !w(msg));
      };
    });
  }

  send(msg) {
    this.ws.send(JSON.stringify(msg));
  }

  /** Resolves once a message makes pred true (checked against the latest state too). */
  until(pred, what) {
    if (this.state && pred(this.state)) return Promise.resolve(this.state);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${this.name}: timed out waiting for ${what}`)), TIMEOUT_MS);
      this.waiters.push((msg) => {
        const ok = msg.t === 'state' && pred(msg);
        if (ok) {
          clearTimeout(timer);
          resolve(msg);
        }
        return ok;
      });
    });
  }

  async ping() {
    const t0 = performance.now();
    await new Promise((resolve) => {
      this.waiters.push((msg) => msg.t === 'pong' && (resolve(), true));
      this.send({ t: 'ping' });
    });
    return performance.now() - t0;
  }
}

function step(label) {
  console.log(`- ${label}`);
}

async function main() {
  console.log(`Server: ${wsUrl}, players: ${players}`);
  const t0 = performance.now();
  const clients = Array.from({ length: players }, (_, i) => new Client(`Smoke${i + 1}`));
  await Promise.all(clients.map((c) => c.open()));
  const [host, ...guests] = clients;

  step('create room');
  host.send({ t: 'create', name: host.name });
  await host.until((s) => s.room?.code, 'room code');
  const code = host.state.room.code;
  console.log(`  room ${code}  (invite link: ${base.replace(/\/+$/, '')}/?room=${code})`);

  step(`${guests.length} guests join`);
  for (const g of guests) g.send({ t: 'join', code, name: g.name });
  await Promise.all(clients.map((c) => c.until((s) => s.room.seats.length === players, `${players} seats`)));

  step('chat reaches everyone');
  host.send({ t: 'chat', text: 'hello from smoke test' });
  await Promise.all(clients.map((c) => c.until((s) => s.chat.some((m) => m.text === 'hello from smoke test'), 'chat')));

  step('host starts the game');
  host.send({ t: 'start' });
  await Promise.all(clients.map((c) => c.until((s) => s.game, 'game start')));

  const bySeat = (seat) => clients.find((c) => c.state.you === seat);
  step('play the whole setup phase');
  for (let moves = 0; ; moves++) {
    if (moves > players * 8) throw new Error('setup did not finish');
    const turn = host.state.game.turn;
    if (turn.phase !== 'setup') break;
    const me = bySeat(turn.current);
    const before = JSON.stringify(me.state.game.turn);
    const legal = me.state.game.legal;
    if (turn.setupStep === 'settlement') {
      me.send({ t: 'act', a: { type: 'build', what: turn.setupKind, vertex: legal.setupVertices[0] } });
    } else {
      const road = legal.roads?.[0];
      me.send({ t: 'act', a: road !== undefined ? { type: 'build', what: 'road', edge: road } : { type: 'build', what: 'ship', edge: legal.ships[0] } });
    }
    await Promise.all(clients.map((c) => c.until((s) => JSON.stringify(s.game.turn) !== before, 'setup move')));
  }

  step('current player rolls; everyone sees the same dice');
  const roller = bySeat(host.state.game.turn.current);
  roller.send({ t: 'act', a: { type: 'roll' } });
  const seen = await Promise.all(clients.map((c) => c.until((s) => s.game.turn.dice?.length, 'dice')));
  const dice = seen.map((s) => JSON.stringify(s.game.turn.dice));
  if (new Set(dice).size !== 1) throw new Error(`clients disagree on dice: ${dice.join(' ')}`);
  console.log(`  dice ${dice[0]}`);

  step('a guest drops and reconnects with their token');
  const g = guests[0];
  const seat = g.state.you;
  g.ws.close();
  await host.until((s) => s.room.seats[seat].online === false, 'offline mark');
  g.state = null;
  await g.open();
  g.send({ t: 'join', code, token: g.token });
  await g.until((s) => s.game && s.you === seat, 'rejoin into the same seat');
  await host.until((s) => s.room.seats[seat].online === true, 'online mark');

  const rtts = await Promise.all(clients.map((c) => c.ping()));
  console.log(`  round trip ms: ${rtts.map((r) => r.toFixed(0)).join(', ')}`);

  clients.forEach((c) => c.ws.close());
  console.log(`PASS in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}

main().catch((e) => {
  console.error(`FAIL: ${e.message}`);
  process.exit(1);
});
