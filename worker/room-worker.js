// Real-time multiplayer room engine powered by Cloudflare Durable Objects (WebSockets).
// Zero signup, zero database cost, instant room sync for 2-12 office friends.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const DRAW_WORDS = [
  'Laptop', 'Coffee', 'Router', 'Keyboard', 'Headphones', 'Printer', 'Sandwich', 'Guitar',
  'Mountain', 'Bicycle', 'Camera', 'Rocket', 'Pizza', 'Umbrella', 'Sunglasses', 'Clock',
  'Book', 'Cactus', 'Bridge', 'Lighthouse', 'Trophy', 'Balloon', 'Backpack', 'Microscope',
  'Hammer', 'Key', 'Candle', 'Dolphin', 'Volcano', 'Snowman', 'Compass', 'Telescope',
  'Momo', 'Temple', 'Teapot', 'Notebook', 'Drone', 'Submarine', 'Castle', 'Anchor',
];

const TRIVIA_BANK = [
  { q: 'Which HTTP status code means "Too Many Requests"?', opts: ['403', '429', '502', '408'], a: 1 },
  { q: 'What is the highest mountain in the world above sea level?', opts: ['K2', 'Kangchenjunga', 'Mount Everest', 'Lhotse'], a: 2 },
  { q: 'Which data structure operates in LIFO order?', opts: ['Queue', 'Stack', 'Heap', 'Graph'], a: 1 },
  { q: 'Which language runs natively inside every web browser?', opts: ['Python', 'Rust', 'JavaScript', 'Go'], a: 2 },
  { q: 'Which planet is known as the Red Planet?', opts: ['Venus', 'Jupiter', 'Mars', 'Mercury'], a: 2 },
  { q: 'What does DNS stand for?', opts: ['Data Network Service', 'Domain Name System', 'Digital Node Switch', 'Direct Name Server'], a: 1 },
  { q: 'Which country has the only non-rectangular national flag?', opts: ['Switzerland', 'Nepal', 'Bhutan', 'Vatican City'], a: 1 },
  { q: 'What is the time complexity of binary search?', opts: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], a: 1 },
  { q: 'Which port does HTTPS use by default?', opts: ['80', '22', '443', '8080'], a: 2 },
  { q: 'How many bits are in 1 byte?', opts: ['4', '8', '16', '32'], a: 1 },
  { q: 'Which ocean is the largest on Earth?', opts: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], a: 3 },
  { q: 'What does Git command "git stash" do?', opts: ['Deletes untracked files', 'Saves uncommitted work temporarily', 'Pushes to remote', 'Merges branches'], a: 1 },
  { q: 'Which SQL clause filters grouped rows?', opts: ['WHERE', 'ORDER BY', 'HAVING', 'LIMIT'], a: 2 },
  { q: 'What is the chemical symbol for Gold?', opts: ['Gd', 'Au', 'Ag', 'Go'], a: 1 },
  { q: 'Which company originally created TypeScript?', opts: ['Google', 'Meta', 'Microsoft', 'Apple'], a: 2 },
  { q: 'What is the capital of Australia?', opts: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], a: 2 },
  { q: 'Which shortcut usually opens DevTools in Chrome?', opts: ['Ctrl+P', 'F12', 'Ctrl+L', 'F5'], a: 1 },
  { q: 'Which timezone is Nepal Standard Time (NPT)?', opts: ['UTC+5:30', 'UTC+5:45', 'UTC+6:00', 'UTC+5:00'], a: 1 },
];

const randFrom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function checkTttWinner(b) {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a, c, d] of lines) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { winner: b[a], line: [a, c, d] };
  if (b.every(Boolean)) return { winner: 'draw', line: [] };
  return null;
}

export class GameRoom {
  constructor(state) {
    this.state = state;
    this.sessions = new Map(); // ws -> playerId
    this.players = new Map();  // playerId -> { id, name, avatar, score, wins, connected }
    this.hostId = null;
    this.game = 'lobby'; // lobby | draw | ttt | reaction | trivia | rps
    this.chat = [];
    this.gameState = {};
    this.timers = [];
  }

  clearTimers() {
    while (this.timers.length) clearTimeout(this.timers.pop());
  }

  publicState() {
    const players = [...this.players.values()].map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, score: p.score, wins: p.wins, connected: p.connected,
    }));
    const gs = { ...this.gameState };
    // Never leak secret answers to non-authorized players
    if (this.game === 'draw' && gs.word) {
      gs.wordHint = gs.word.replace(/[A-Za-z]/g, '_ ').trim();
      gs.wordLen = gs.word.length;
      delete gs.word;
    }
    if (this.game === 'trivia' && gs.phase === 'question') {
      delete gs.correctIndex;
    }
    if (this.game === 'rps' && gs.phase === 'picking') {
      gs.pickedIds = Object.keys(gs.picks || {});
      delete gs.picks;
    }
    return {
      hostId: this.hostId,
      game: this.game,
      players,
      chat: this.chat.slice(-25),
      gameState: gs,
    };
  }

  send(ws, obj) {
    try { ws.send(JSON.stringify(obj)); } catch { /* closed */ }
  }

  broadcast(obj) {
    const raw = JSON.stringify(obj);
    for (const ws of this.sessions.keys()) {
      try { ws.send(raw); } catch { /* ignore */ }
    }
  }

  broadcastState() {
    const base = this.publicState();
    for (const [ws, pid] of this.sessions.entries()) {
      const payload = { type: 'state', ...base };
      if (this.game === 'draw' && this.gameState.drawerId === pid && this.gameState.word) {
        payload.secretWord = this.gameState.word;
      }
      this.send(ws, payload);
    }
  }

  addSystemMsg(text) {
    this.chat.push({ id: `${Date.now()}-${Math.random()}`, system: true, text, at: Date.now() });
    if (this.chat.length > 40) this.chat.shift();
  }

  connectedPlayers() {
    return [...this.players.values()].filter((p) => p.connected);
  }

  startGame(game) {
    this.clearTimers();
    this.game = game;
    const online = this.connectedPlayers();

    if (game === 'lobby') {
      this.gameState = {};
      this.broadcastState();
      return;
    }

    if (game === 'ttt') {
      const xId = online[0]?.id || null;
      const oId = online[1]?.id || null;
      this.gameState = { board: Array(9).fill(null), xId, oId, turn: 'X', winner: null, winLine: [] };
      this.broadcastState();
      return;
    }

    if (game === 'reaction') {
      this.startReactionRound(1);
      return;
    }

    if (game === 'rps') {
      this.gameState = { phase: 'picking', round: 1, picks: {}, lastResult: '' };
      this.broadcastState();
      return;
    }

    if (game === 'trivia') {
      const deck = shuffle(TRIVIA_BANK).slice(0, 6);
      this.gameState = { deck, idx: 0, phase: 'question', answers: {}, ...this.formatTriviaQ(deck[0], 0, 6) };
      this.broadcastState();
      return;
    }

    if (game === 'draw') {
      const drawerId = online[0]?.id || null;
      const word = randFrom(DRAW_WORDS);
      this.gameState = { drawerId, word, strokes: [], guessedIds: [], phase: 'drawing', endsAt: Date.now() + 65000, lastWord: '' };
      this.addSystemMsg(`${this.players.get(drawerId)?.name || 'Player'} is drawing!`);
      this.broadcastState();
      const t = setTimeout(() => {
        if (this.game === 'draw' && this.gameState.phase === 'drawing') {
          this.gameState.lastWord = this.gameState.word;
          this.gameState.phase = 'reveal';
          this.broadcastState();
        }
      }, 65000);
      this.timers.push(t);
    }
  }

  formatTriviaQ(q, idx, total) {
    return { q: q.q, opts: q.opts, correctIndex: q.a, qNum: idx + 1, totalQ: total, askedAt: Date.now() };
  }

  startReactionRound(round) {
    this.clearTimers();
    this.gameState = { phase: 'waiting', round, times: {}, falseStarts: [], goAt: null };
    this.broadcastState();
    const delay = 1800 + Math.floor(Math.random() * 2800);
    const t = setTimeout(() => {
      if (this.game !== 'reaction') return;
      this.gameState.phase = 'go';
      this.gameState.goAt = Date.now();
      this.broadcastState();
    }, delay);
    this.timers.push(t);
  }

  handleMessage(ws, pid, msg) {
    const p = this.players.get(pid);
    if (!p) return;

    if (msg.type === 'ping') { this.send(ws, { type: 'pong' }); return; }

    if (msg.type === 'update_profile') {
      const cleanName = String(msg.name || '').trim().slice(0, 20);
      if (cleanName) p.name = cleanName;
      if (msg.avatar) p.avatar = String(msg.avatar).slice(0, 4);
      this.broadcastState();
      return;
    }

    if (msg.type === 'chat') {
      const text = String(msg.text || '').trim().slice(0, 120);
      if (!text) return;
      // Check Draw & Guess secret word!
      if (this.game === 'draw' && this.gameState.phase === 'drawing' && pid !== this.gameState.drawerId && !this.gameState.guessedIds.includes(pid)) {
        if (text.toLowerCase() === String(this.gameState.word || '').toLowerCase()) {
          const bonus = Math.max(50, Math.round((this.gameState.endsAt - Date.now()) / 500));
          p.score += bonus;
          const drawer = this.players.get(this.gameState.drawerId);
          if (drawer) drawer.score += 35;
          this.gameState.guessedIds.push(pid);
          this.addSystemMsg(`🎉 ${p.name} guessed it! (+${bonus})`);
          const guessersNeeded = Math.max(1, this.connectedPlayers().filter((x) => x.id !== this.gameState.drawerId).length);
          if (this.gameState.guessedIds.length >= guessersNeeded) {
            this.clearTimers();
            this.gameState.lastWord = this.gameState.word;
            this.gameState.phase = 'reveal';
          }
          this.broadcastState();
          return;
        }
      }
      this.chat.push({ id: `${Date.now()}-${Math.random()}`, playerId: pid, name: p.name, avatar: p.avatar, text, at: Date.now() });
      if (this.chat.length > 40) this.chat.shift();
      this.broadcastState();
      return;
    }

    if (msg.type === 'react') {
      const emoji = String(msg.emoji || '').slice(0, 4);
      if (emoji) this.broadcast({ type: 'burst', name: p.name, emoji });
      return;
    }

    if (msg.type === 'select_game' && pid === this.hostId) {
      if (['lobby', 'draw', 'ttt', 'reaction', 'trivia', 'rps'].includes(msg.game)) this.startGame(msg.game);
      return;
    }

    if (msg.type === 'reset_scores' && pid === this.hostId) {
      for (const pl of this.players.values()) { pl.score = 0; pl.wins = 0; }
      this.broadcastState();
      return;
    }

    // --- DRAW & GUESS ---
    if (this.game === 'draw') {
      if (msg.type === 'draw_stroke' && pid === this.gameState.drawerId && this.gameState.phase === 'drawing') {
        const st = msg.stroke;
        if (st && Array.isArray(st.pts) && st.pts.length <= 200) {
          this.gameState.strokes.push(st);
          if (this.gameState.strokes.length > 250) this.gameState.strokes.shift();
          this.broadcast({ type: 'draw_stroke', stroke: st });
        }
        return;
      }
      if (msg.type === 'draw_clear' && pid === this.gameState.drawerId) {
        this.gameState.strokes = [];
        this.broadcast({ type: 'draw_clear' });
        return;
      }
      if (msg.type === 'draw_next') {
        const online = this.connectedPlayers();
        if (!online.length) return;
        const currIdx = online.findIndex((x) => x.id === this.gameState.drawerId);
        const nextDrawer = online[(currIdx + 1) % online.length];
        this.clearTimers();
        const word = randFrom(DRAW_WORDS.filter((w) => w !== this.gameState.lastWord));
        this.gameState = { drawerId: nextDrawer.id, word, strokes: [], guessedIds: [], phase: 'drawing', endsAt: Date.now() + 65000, lastWord: '' };
        this.addSystemMsg(`${nextDrawer.name} is drawing next!`);
        this.broadcastState();
        const t = setTimeout(() => {
          if (this.game === 'draw' && this.gameState.phase === 'drawing') {
            this.gameState.lastWord = this.gameState.word;
            this.gameState.phase = 'reveal';
            this.broadcastState();
          }
        }, 65000);
        this.timers.push(t);
        return;
      }
    }

    // --- TIC-TAC-TOE ---
    if (this.game === 'ttt') {
      if (msg.type === 'ttt_join') {
        if (!this.gameState.xId || this.gameState.xId === pid) this.gameState.xId = pid;
        else if (!this.gameState.oId && this.gameState.xId !== pid) this.gameState.oId = pid;
        this.broadcastState();
        return;
      }
      if (msg.type === 'ttt_move') {
        const idx = Number(msg.idx);
        const gs = this.gameState;
        if (gs.winner || idx < 0 || idx > 8 || gs.board[idx]) return;
        const expected = gs.turn === 'X' ? gs.xId : gs.oId;
        if (pid !== expected) return;
        gs.board[idx] = gs.turn;
        const res = checkTttWinner(gs.board);
        if (res) {
          gs.winner = res.winner;
          gs.winLine = res.line;
          if (res.winner === 'X' || res.winner === 'O') {
            const winId = res.winner === 'X' ? gs.xId : gs.oId;
            const wp = this.players.get(winId);
            if (wp) { wp.score += 100; wp.wins += 1; }
          }
        } else {
          gs.turn = gs.turn === 'X' ? 'O' : 'X';
        }
        this.broadcastState();
        return;
      }
      if (msg.type === 'ttt_rematch') {
        const online = this.connectedPlayers();
        const prevX = this.gameState.xId;
        const prevO = this.gameState.oId;
        this.gameState = {
          board: Array(9).fill(null),
          xId: prevO || online[0]?.id || null,
          oId: prevX || online[1]?.id || null,
          turn: 'X',
          winner: null,
          winLine: [],
        };
        this.broadcastState();
        return;
      }
    }

    // --- REACTION DUEL ---
    if (this.game === 'reaction') {
      if (msg.type === 'reaction_tap') {
        const gs = this.gameState;
        if (gs.phase === 'waiting') {
          if (!gs.falseStarts.includes(pid)) {
            gs.falseStarts.push(pid);
            p.score = Math.max(0, p.score - 20);
            this.broadcastState();
          }
          return;
        }
        if (gs.phase === 'go' && gs.times[pid] === undefined && !gs.falseStarts.includes(pid)) {
          const ms = Math.max(1, Date.now() - gs.goAt);
          gs.times[pid] = ms;
          const rank = Object.keys(gs.times).length;
          if (rank === 1) { p.score += 100; p.wins += 1; }
          else if (rank === 2) p.score += 60;
          else p.score += 30;
          const active = this.connectedPlayers().filter((x) => !gs.falseStarts.includes(x.id));
          if (Object.keys(gs.times).length >= active.length) {
            gs.phase = 'result';
          }
          this.broadcastState();
        }
        return;
      }
      if (msg.type === 'reaction_next') {
        this.startReactionRound((this.gameState.round || 1) + 1);
        return;
      }
    }

    // --- TRIVIA SPRINT ---
    if (this.game === 'trivia') {
      if (msg.type === 'trivia_answer' && this.gameState.phase === 'question') {
        const gs = this.gameState;
        if (gs.answers[pid] !== undefined) return;
        const choice = Number(msg.idx);
        const correct = choice === gs.correctIndex;
        gs.answers[pid] = choice;
        if (correct) {
          const secs = (Date.now() - gs.askedAt) / 1000;
          p.score += Math.max(40, Math.round(120 - secs * 5));
        }
        const onlineCount = Math.max(1, this.connectedPlayers().length);
        if (Object.keys(gs.answers).length >= onlineCount) gs.phase = 'reveal';
        this.broadcastState();
        return;
      }
      if (msg.type === 'trivia_reveal') {
        this.gameState.phase = 'reveal';
        this.broadcastState();
        return;
      }
      if (msg.type === 'trivia_next') {
        const gs = this.gameState;
        const nextIdx = gs.idx + 1;
        if (nextIdx >= gs.deck.length) {
          const deck = shuffle(TRIVIA_BANK).slice(0, 6);
          this.gameState = { deck, idx: 0, phase: 'question', answers: {}, ...this.formatTriviaQ(deck[0], 0, 6) };
        } else {
          this.gameState = { ...gs, idx: nextIdx, phase: 'question', answers: {}, ...this.formatTriviaQ(gs.deck[nextIdx], nextIdx, gs.deck.length) };
        }
        this.broadcastState();
        return;
      }
    }

    // --- ROCK PAPER SCISSORS ---
    if (this.game === 'rps') {
      if (msg.type === 'rps_pick' && this.gameState.phase === 'picking') {
        if (!['rock', 'paper', 'scissors'].includes(msg.choice)) return;
        this.gameState.picks[pid] = msg.choice;
        const online = this.connectedPlayers();
        if (Object.keys(this.gameState.picks).length >= Math.max(2, online.length)) {
          const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
          const entries = Object.entries(this.gameState.picks);
          const unique = [...new Set(entries.map(([, c]) => c))];
          if (unique.length === 2) {
            const winChoice = beats[unique[0]] === unique[1] ? unique[0] : unique[1];
            const winners = entries.filter(([, c]) => c === winChoice).map(([id]) => {
              const wp = this.players.get(id);
              if (wp) { wp.score += 50; wp.wins += 1; }
              return wp?.name || 'Player';
            });
            this.gameState.lastResult = `${winners.join(' & ')} won with ${winChoice}!`;
          } else {
            this.gameState.lastResult = 'Draw — everyone matched or split 3 ways!';
          }
          this.gameState.phase = 'reveal';
        }
        this.broadcastState();
        return;
      }
      if (msg.type === 'rps_next') {
        this.gameState = { phase: 'picking', round: (this.gameState.round || 1) + 1, picks: {}, lastResult: '' };
        this.broadcastState();
      }
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response(JSON.stringify({ ok: true, players: this.connectedPlayers().length, game: this.game }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    const pid = String(url.searchParams.get('pid') || crypto.randomUUID()).slice(0, 36);
    const name = String(url.searchParams.get('name') || 'Guest').trim().slice(0, 20) || 'Guest';
    const avatar = String(url.searchParams.get('avatar') || '🎮').slice(0, 4);

    if (!this.players.has(pid)) {
      this.players.set(pid, { id: pid, name, avatar, score: 0, wins: 0, connected: true });
      this.addSystemMsg(`${avatar} ${name} joined the room.`);
    } else {
      const existing = this.players.get(pid);
      existing.name = name;
      existing.avatar = avatar;
      existing.connected = true;
    }

    if (!this.hostId || !this.players.get(this.hostId)?.connected) {
      this.hostId = pid;
    }

    this.sessions.set(server, pid);
    this.broadcastState();

    server.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        this.handleMessage(server, pid, msg);
      } catch { /* ignore malformed */ }
    });

    const onLeave = () => {
      this.sessions.delete(server);
      const stillHere = [...this.sessions.values()].includes(pid);
      if (!stillHere && this.players.has(pid)) {
        this.players.get(pid).connected = false;
        if (this.hostId === pid) {
          const next = this.connectedPlayers()[0];
          this.hostId = next ? next.id : null;
        }
        this.broadcastState();
      }
    };
    server.addEventListener('close', onLeave);
    server.addEventListener('error', onLeave);

    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return new Response(JSON.stringify({ ok: true, service: 'play-arcade-api', durableObjects: Boolean(env.ROOMS) }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }

    const m = url.pathname.match(/^\/api\/room\/([A-Za-z0-9]{3,8})(\/ws)?$/);
    if (m) {
      const code = m[1].toUpperCase();
      const id = env.ROOMS.idFromName(code);
      const stub = env.ROOMS.get(id);
      return stub.fetch(request);
    }

    return new Response(JSON.stringify({ ok: false, message: 'Not found' }), {
      status: 404,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  },
};
