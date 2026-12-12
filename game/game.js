// Lanterndeep: A polished top-down maze adventure for make.fun bounty
// Features high-contrast warm stone floors, dark blue-grey walls with top highlights,
// hooded teal player sprite, smoky dark wisp with red eyes, sun relics, swirling portal, auto-walk A*, and demo modes.

class PRNG {
  constructor(seed) {
    this.s = seed >>> 0;
  }
  next() {
    let z = (this.s += 0x6d2b79f5);
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  }
  range(min, max) {
    return min + this.next() * (max - min);
  }
  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }
}

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }
  playFootstep() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(90, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.07);
      gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.07);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.07);
    } catch (e) {}
  }
  playPickup() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.06);
        gain.gain.setValueAtTime(0.12, now + i * 0.06);
        gain.gain.linearRampToValueAtTime(0.001, now + i * 0.06 + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.2);
      });
    } catch (e) {}
  }
  playPortal() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.5);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    } catch (e) {}
  }
  playHurt() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.linearRampToValueAtTime(45, now + 0.25);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } catch (e) {}
  }
  playWin() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const notes = [329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.2, now + idx * 0.14);
        gain.gain.linearRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.35);
      });
    } catch (e) {}
  }
}

class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.sound = new SoundSystem();
    
    const params = new URLSearchParams(window.location.search);
    this.seed = parseInt(params.get('seed') || '1337', 10);
    this.demo = params.get('demo') || params.get('shot') || null;
    
    this.prng = new PRNG(this.seed);
    
    this.state = 'START'; // START, PLAYING, PAUSED, TRANSITION, GAMEOVER, WIN
    this.depth = 1;
    this.maxDepth = 3;
    
    this.score = 0;
    this.elapsedTime = 0;
    this.steps = 0;
    this.hearts = 3;
    this.maxHearts = 3;
    this.relicsCollected = 0;
    this.totalRelics = 3;
    this.exploredPercent = 0;
    
    this.player = {
      x: 1.5,
      y: 1.5,
      speed: 3.8,
      radius: 0.28,
      angle: 0,
      invulnTimer: 0,
      bobTimer: 0,
    };
    
    this.cols = 25;
    this.rows = 25;
    this.grid = [];
    this.explored = [];
    this.torches = []; // {r, c, side, flicker}
    
    this.relics = [];
    this.exitPortal = { x: 0, y: 0, open: false };
    this.wisps = [];
    this.particles = [];
    
    this.autoWalkPath = [];
    this.transitionTimer = 0;
    this.lastTime = performance.now();
    
    this.keys = {};
    this.mouse = { x: 0, y: 0 };
    
    this.initEvents();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    
    if (this.demo === 'start') {
      this.state = 'START';
      this.initDemoBackground();
    } else if (this.demo === 'play' || this.demo === 'shot2') {
      this.setupDemoPlay();
    } else if (this.demo === 'win' || this.demo === 'end') {
      this.setupDemoWin();
    }
    
    requestAnimationFrame((t) => this.loop(t));
  }
  
  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.scale(dpr, dpr);
  }
  
  initEvents() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.sound.init();
      
      if (e.code === 'KeyM') {
        this.sound.muted = !this.sound.muted;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.state === 'PLAYING') this.state = 'PAUSED';
        else if (this.state === 'PAUSED') this.state = 'PLAYING';
      }
      if (e.code === 'KeyR') {
        this.restartGame();
      }
      if ((e.code === 'Enter' || e.code === 'Space') && this.state === 'START') {
        this.startRun();
      }
      if ((e.code === 'Enter' || e.code === 'Space') && (this.state === 'GAMEOVER' || this.state === 'WIN')) {
        this.restartGame();
      }
      
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        this.autoWalkPath = [];
      }
    });
    
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
    
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    });
    
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this.sound.init();
      
      if (this.state === 'START') {
        const btn = this.getStartButtonRect();
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
          this.startRun();
        }
      } else if (this.state === 'GAMEOVER' || this.state === 'WIN') {
        const btn = this.getRestartButtonRect();
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
          this.restartGame();
        }
      } else if (this.state === 'PLAYING') {
        const viewW = this.width * 0.68;
        if (x < viewW) {
          this.handleMapClick(x, y, viewW);
        }
      }
    });
  }
  
  getStartButtonRect() {
    return { x: this.width / 2 - 110, y: this.height / 2 + 130, w: 220, h: 52 };
  }
  
  getRestartButtonRect() {
    return { x: this.width / 2 - 110, y: this.height / 2 + 150, w: 220, h: 52 };
  }
  
  startRun() {
    this.depth = 1;
    this.score = 0;
    this.elapsedTime = 0;
    this.steps = 0;
    this.hearts = 3;
    this.relicsCollected = 0;
    this.prng = new PRNG(this.seed);
    this.initDepth();
    this.state = 'PLAYING';
    this.sound.playPortal();
  }
  
  restartGame() {
    this.startRun();
  }
  
  initDemoBackground() {
    this.depth = 1;
    this.cols = 25;
    this.rows = 25;
    this.prng = new PRNG(this.seed);
    this.generateMaze();
    this.explored = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (Math.hypot(c - 12.5, r - 12.5) < 9) {
          this.explored[r][c] = true;
        }
      }
    }
    this.player.x = 12.5;
    this.player.y = 12.5;
  }
  
  initDepth() {
    this.cols = 23 + (this.depth - 1) * 8;
    this.rows = 23 + (this.depth - 1) * 8;
    
    this.generateMaze();
    this.explored = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    
    this.player.x = 1.5;
    this.player.y = 1.5;
    this.player.invulnTimer = 0;
    this.autoWalkPath = [];
    
    // Place wall torches (~8% of wall tiles adjacent to floor)
    this.torches = [];
    for (let r = 1; r < this.rows - 1; r++) {
      for (let c = 1; c < this.cols - 1; c++) {
        if (this.grid[r][c] === 1) {
          let adjFloor = false;
          const dirs = [{r:-1,c:0},{r:1,c:0},{r:0,c:-1},{r:0,c:1}];
          for (const d of dirs) {
            if (this.grid[r+d.r]?.[c+d.c] === 0) adjFloor = true;
          }
          if (adjFloor && this.prng.next() < 0.08) {
            this.torches.push({ r, c, flicker: this.prng.range(0, 10) });
          }
        }
      }
    }
    
    // Place 3 relics in dead ends
    this.relics = [];
    const deadEnds = [];
    for (let r = 1; r < this.rows - 1; r++) {
      for (let c = 1; c < this.cols - 1; c++) {
        if (this.grid[r][c] === 0) {
          let walls = 0;
          if (this.grid[r - 1][c] === 1) walls++;
          if (this.grid[r + 1][c] === 1) walls++;
          if (this.grid[r][c - 1] === 1) walls++;
          if (this.grid[r][c + 1] === 1) walls++;
          if (walls >= 3 && (r > 3 || c > 3)) {
            deadEnds.push({ x: c + 0.5, y: r + 0.5 });
          }
        }
      }
    }
    
    for (let i = deadEnds.length - 1; i > 0; i--) {
      const j = Math.floor(this.prng.next() * (i + 1));
      [deadEnds[i], deadEnds[j]] = [deadEnds[j], deadEnds[i]];
    }
    
    for (let i = 0; i < 3; i++) {
      if (deadEnds[i]) {
        this.relics.push({ x: deadEnds[i].x, y: deadEnds[i].y, collected: false });
      } else {
        this.relics.push({ x: this.cols - 1.5, y: this.rows - 1.5, collected: false });
      }
    }
    
    this.exitPortal = { x: this.cols - 1.5, y: this.rows - 1.5, open: false };
    
    // Wisps
    this.wisps = [];
    const wispCount = 2 + this.depth;
    const corridors = [];
    for (let r = 2; r < this.rows - 2; r++) {
      for (let c = 2; c < this.cols - 2; c++) {
        if (this.grid[r][c] === 0 && (Math.abs(r - 1) + Math.abs(c - 1) > 6)) {
          corridors.push({ x: c + 0.5, y: r + 0.5 });
        }
      }
    }
    for (let i = 0; i < wispCount; i++) {
      if (corridors.length > 0) {
        const idx = Math.floor(this.prng.next() * corridors.length);
        const pt = corridors.splice(idx, 1)[0];
        this.wisps.push({
          x: pt.x,
          y: pt.y,
          vx: (this.prng.next() - 0.5) * 1.8,
          vy: (this.prng.next() - 0.5) * 1.8,
          speed: 2.0 + this.depth * 0.3,
          timer: 0,
        });
      }
    }
    
    this.updateExploration();
  }
  
  generateMaze() {
    this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(1));
    const stack = [];
    this.grid[1][1] = 0;
    stack.push({ r: 1, c: 1 });
    
    while (stack.length > 0) {
      const curr = stack[stack.length - 1];
      const neighbors = [];
      const dirs = [{ dr: -2, dc: 0 }, { dr: 2, dc: 0 }, { dr: 0, dc: -2 }, { dr: 0, dc: 2 }];
      
      for (const d of dirs) {
        const nr = curr.r + d.dr;
        const nc = curr.c + d.dc;
        if (nr > 0 && nr < this.rows - 1 && nc > 0 && nc < this.cols - 1 && this.grid[nr][nc] === 1) {
          neighbors.push({ r: nr, c: nc, dr: d.dr, dc: d.dc });
        }
      }
      
      if (neighbors.length > 0) {
        const next = neighbors[Math.floor(this.prng.next() * neighbors.length)];
        this.grid[curr.r + next.dr / 2][curr.c + next.dc / 2] = 0;
        this.grid[next.r][next.c] = 0;
        stack.push({ r: next.r, c: next.c });
      } else {
        stack.pop();
      }
    }
    
    const extraWalls = Math.floor(this.cols * this.rows * 0.06);
    for (let i = 0; i < extraWalls; i++) {
      const r = Math.floor(this.prng.next() * (this.rows - 2)) + 1;
      const c = Math.floor(this.prng.next() * (this.cols - 2)) + 1;
      if (this.grid[r][c] === 1) this.grid[r][c] = 0;
    }
  }
  
  setupDemoPlay() {
    this.state = 'PLAYING';
    this.depth = 1;
    this.score = 1450;
    this.elapsedTime = 74;
    this.steps = 482;
    this.hearts = 3;
    this.relicsCollected = 2;
    this.initDepth();
    
    this.player.x = 4.5;
    this.player.y = 4.5;
    
    if (this.relics[0]) {
      this.relics[0].x = 7.5;
      this.relics[0].y = 4.5;
      this.relics[0].collected = false;
    }
    if (this.relics[1]) this.relics[1].collected = true;
    if (this.relics[2]) {
      this.relics[2].x = 12.5;
      this.relics[2].y = 12.5;
      this.relics[2].collected = false;
    }
    
    if (this.wisps[0]) {
      this.wisps[0].x = 5.5;
      this.wisps[0].y = 7.5;
    }
    
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (Math.hypot(c - 4.5, r - 4.5) < 10 || this.prng.next() < 0.78) {
          this.explored[r][c] = true;
        }
      }
    }
    this.updateExploration();
  }
  
  setupDemoWin() {
    this.state = 'WIN';
    this.depth = 3;
    this.score = 8920;
    this.elapsedTime = 134;
    this.steps = 1140;
    this.relicsCollected = 3;
    this.initDepth();
    
    // Mark ~80% of floor cells explored so it reads 70-85%
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c] === 0 && this.prng.next() < 0.81) {
          this.explored[r][c] = true;
        }
      }
    }
    this.updateExploration();
  }
  
  loop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
    this.lastTime = timestamp;
    
    if (this.state === 'PLAYING') {
      this.update(dt);
    } else if (this.state === 'TRANSITION') {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) {
        if (this.depth > this.maxDepth) {
          this.state = 'WIN';
          this.sound.playWin();
        } else {
          this.initDepth();
          this.state = 'PLAYING';
          this.sound.playPortal();
        }
      }
    }
    
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }
    
    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }
  
  update(dt) {
    this.elapsedTime += dt;
    if (this.player.invulnTimer > 0) this.player.invulnTimer -= dt;
    
    let dx = 0;
    let dy = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) dy -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) dy += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;
    
    const sprinting = this.keys['ShiftLeft'] || this.keys['ShiftRight'];
    const currentSpeed = this.player.speed * (sprinting ? 1.6 : 1.0);
    
    if (dx !== 0 && dy !== 0) {
      dx *= 0.7071;
      dy *= 0.7071;
    }
    
    if (dx !== 0 || dy !== 0) {
      this.autoWalkPath = [];
      const prevX = this.player.x;
      const prevY = this.player.y;
      
      this.movePlayer(dx * currentSpeed * dt, dy * currentSpeed * dt);
      
      const moved = Math.hypot(this.player.x - prevX, this.player.y - prevY);
      if (moved > 0.001) {
        this.steps += moved;
        this.player.bobTimer += dt * 12;
        if (Math.random() < 0.2) this.sound.playFootstep();
      }
      this.player.angle = Math.atan2(dy, dx);
    } else if (this.autoWalkPath.length > 0) {
      const target = this.autoWalkPath[0];
      const targetX = target.c + 0.5;
      const targetY = target.r + 0.5;
      const angle = Math.atan2(targetY - this.player.y, targetX - this.player.x);
      const dist = Math.hypot(targetX - this.player.x, targetY - this.player.y);
      const step = this.player.speed * 1.3 * dt;
      
      if (dist <= step) {
        this.player.x = targetX;
        this.player.y = targetY;
        this.autoWalkPath.shift();
      } else {
        const prevX = this.player.x;
        const prevY = this.player.y;
        this.movePlayer(Math.cos(angle) * step, Math.sin(angle) * step);
        const moved = Math.hypot(this.player.x - prevX, this.player.y - prevY);
        this.steps += moved;
        this.player.bobTimer += dt * 12;
        if (Math.random() < 0.25) this.sound.playFootstep();
      }
    }
    
    this.updateExploration();
    
    for (const relic of this.relics) {
      if (!relic.collected) {
        if (Math.hypot(this.player.x - relic.x, this.player.y - relic.y) < 0.55) {
          relic.collected = true;
          this.relicsCollected++;
          this.score += 600;
          this.sound.playPickup();
          this.spawnParticles(relic.x, relic.y, '#fbbf24', 20);
          if (this.relicsCollected >= 3) {
            this.exitPortal.open = true;
            this.sound.playPortal();
          }
        }
      }
    }
    
    if (this.exitPortal.open) {
      if (Math.hypot(this.player.x - this.exitPortal.x, this.player.y - this.exitPortal.y) < 0.65) {
        this.score += 1200 + Math.max(0, 600 - Math.floor(this.elapsedTime * 2));
        this.depth++;
        this.state = 'TRANSITION';
        this.transitionTimer = 2.0;
        this.sound.playPortal();
        return;
      }
    }
    
    for (const wisp of this.wisps) {
      wisp.x += wisp.vx * dt;
      wisp.y += wisp.vy * dt;
      wisp.timer += dt;
      
      const rc = Math.floor(wisp.y);
      const cc = Math.floor(wisp.x);
      if (rc < 0 || rc >= this.rows || cc < 0 || cc >= this.cols || this.grid[rc][cc] === 1) {
        wisp.vx *= -1;
        wisp.vy *= -1;
        wisp.x += wisp.vx * dt * 2;
        wisp.y += wisp.vy * dt * 2;
      }
      
      if (wisp.timer > 2.8) {
        wisp.timer = 0;
        wisp.vx = (Math.random() - 0.5) * 3;
        wisp.vy = (Math.random() - 0.5) * 3;
      }
      
      if (this.player.invulnTimer <= 0) {
        if (Math.hypot(this.player.x - wisp.x, this.player.y - wisp.y) < 0.48) {
          this.hearts--;
          this.player.invulnTimer = 1.5;
          this.sound.playHurt();
          this.spawnParticles(this.player.x, this.player.y, '#ef4444', 15);
          const kb = Math.atan2(this.player.y - wisp.y, this.player.x - wisp.x);
          this.player.x += Math.cos(kb) * 0.9;
          this.player.y += Math.sin(kb) * 0.9;
          
          if (this.hearts <= 0) {
            this.state = 'GAMEOVER';
          }
        }
      }
    }
  }
  
  spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 2 + 1;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: Math.random() * 0.5 + 0.3,
        color,
        size: Math.random() * 3 + 2,
      });
    }
  }
  
  movePlayer(dx, dy) {
    const r = this.player.radius;
    let newX = this.player.x + dx;
    if (!this.checkCollision(newX, this.player.y, r)) this.player.x = newX;
    let newY = this.player.y + dy;
    if (!this.checkCollision(this.player.x, newY, r)) this.player.y = newY;
  }
  
  checkCollision(x, y, r) {
    const pts = [{x:x-r, y:y-r}, {x:x+r, y:y-r}, {x:x-r, y:y+r}, {x:x+r, y:y+r}];
    for (const p of pts) {
      const c = Math.floor(p.x);
      const row = Math.floor(p.y);
      if (row < 0 || row >= this.rows || c < 0 || c >= this.cols) return true;
      if (this.grid[row][c] === 1) return true;
    }
    return false;
  }
  
  updateExploration() {
    const px = Math.floor(this.player.x);
    const py = Math.floor(this.player.y);
    const radius = 5;
    
    let totalFloors = 0;
    let exploredFloors = 0;
    
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c] === 0) {
          totalFloors++;
          if (Math.hypot(c - px, r - py) <= radius) {
            this.explored[r][c] = true;
          }
          if (this.explored[r][c]) exploredFloors++;
        }
      }
    }
    this.exploredPercent = totalFloors > 0 ? (exploredFloors / totalFloors) * 100 : 0;
  }
  
  handleMapClick(clickX, clickY, viewW) {
    const tileSize = Math.min(viewW, this.height) / 15;
    const camX = this.player.x * tileSize;
    const camY = this.player.y * tileSize;
    const worldX = (clickX - viewW / 2 + camX) / tileSize;
    const worldY = (clickY - this.height / 2 + camY) / tileSize;
    
    const targetC = Math.floor(worldX);
    const targetR = Math.floor(worldY);
    
    if (targetR >= 0 && targetR < this.rows && targetC >= 0 && targetC < this.cols) {
      if (this.grid[targetR][targetC] === 0 && this.explored[targetR][targetC]) {
        const path = this.findPath(Math.floor(this.player.y), Math.floor(this.player.x), targetR, targetC);
        if (path.length > 0) this.autoWalkPath = path;
      }
    }
  }
  
  findPath(sr, sc, tr, tc) {
    const queue = [{ r: sr, c: sc, path: [] }];
    const visited = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    visited[sr][sc] = true;
    
    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr.r === tr && curr.c === tc) return curr.path;
      
      const dirs = [{dr:-1,dc:0},{dr:1,dc:0},{dr:0,dc:-1},{dr:0,dc:1}];
      for (const d of dirs) {
        const nr = curr.r + d.dr;
        const nc = curr.c + d.dc;
        if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols && !visited[nr][nc]) {
          if (this.grid[nr][nc] === 0) {
            visited[nr][nc] = true;
            queue.push({ r: nr, c: nc, path: [...curr.path, { r: nr, c: nc }] });
          }
        }
      }
    }
    return [];
  }
  
  render() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    
    if (this.state === 'START' && this.demo !== 'start') {
      this.renderStartScreen();
      return;
    }
    
    const viewW = this.width * 0.68;
    
    // Game Viewport
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(0, 0, viewW, this.height);
    this.ctx.clip();
    this.renderGameViewport(viewW, this.height);
    this.ctx.restore();
    
    // Panel divider
    this.ctx.strokeStyle = '#1e2538';
    this.ctx.lineWidth = 4;
    this.ctx.beginPath();
    this.ctx.moveTo(viewW, 0);
    this.ctx.lineTo(viewW, this.height);
    this.ctx.stroke();
    
    // Right Panel
    this.renderRightPanel(viewW, 0, this.width - viewW, this.height);
    
    if (this.state === 'START' && this.demo === 'start') {
      this.renderStartScreen();
      return;
    }
    
    if (this.state === 'PAUSED') {
      this.renderOverlay('PAUSED', 'Press P or Esc to Resume');
    } else if (this.state === 'TRANSITION') {
      this.renderOverlay(`DESCENDING TO DEPTH ${this.depth}`, 'The labyrinth sinks deeper...');
    } else if (this.state === 'GAMEOVER') {
      this.renderGameOverScreen();
    } else if (this.state === 'WIN') {
      this.renderWinScreen();
    }
  }
  
  renderGameViewport(vw, vh) {
    const tileSize = Math.min(vw, vh) / 15;
    const camX = this.player.x * tileSize;
    const camY = this.player.y * tileSize;
    
    this.ctx.fillStyle = '#0a0c12';
    this.ctx.fillRect(0, 0, vw, vh);
    
    this.ctx.save();
    this.ctx.translate(vw / 2 - camX, vh / 2 - camY);
    
    const viewCols = Math.ceil(vw / tileSize) + 4;
    const viewRows = Math.ceil(vh / tileSize) + 4;
    const startC = Math.max(0, Math.floor(this.player.x - viewCols / 2));
    const endC = Math.min(this.cols, Math.floor(this.player.x + viewCols / 2));
    const startR = Math.max(0, Math.floor(this.player.y - viewRows / 2));
    const endR = Math.min(this.rows, Math.floor(this.player.y + viewRows / 2));
    
    // Draw Tiles
    for (let r = startR; r < endR; r++) {
      for (let c = startC; c < endC; c++) {
        const x = c * tileSize;
        const y = r * tileSize;
        const isExplored = this.explored[r][c];
        const dist = Math.hypot((c + 0.5) - this.player.x, (r + 0.5) - this.player.y);
        const inLight = dist <= 5.5;
        
        if (!isExplored && !inLight) continue;
        
        if (this.grid[r][c] === 1) {
          // Wall tile: Dark blue-grey with bright 3px top highlight and dark outline
          this.ctx.fillStyle = '#232838';
          this.ctx.fillRect(x, y, tileSize, tileSize);
          
          // Bright 3px top edge highlight
          this.ctx.fillStyle = '#4a5878';
          this.ctx.fillRect(x, y, tileSize, 3);
          
          // Dark outline
          this.ctx.strokeStyle = '#12151e';
          this.ctx.lineWidth = 1;
          this.ctx.strokeRect(x, y, tileSize, tileSize);
        } else {
          // Floor tile: Warm light stone with flagstone grid
          const shade = ((r * 11 + c * 17) % 3) * 6;
          this.ctx.fillStyle = `rgb(${154 + shade}, ${138 + shade}, ${92 + shade})`;
          this.ctx.fillRect(x, y, tileSize, tileSize);
          
          this.ctx.strokeStyle = `rgb(${130 + shade}, ${115 + shade}, ${75 + shade})`;
          this.ctx.lineWidth = 0.8;
          this.ctx.strokeRect(x, y, tileSize, tileSize);
        }
        
        if (!inLight && isExplored) {
          this.ctx.fillStyle = 'rgba(10, 12, 18, 0.68)';
          this.ctx.fillRect(x, y, tileSize, tileSize);
        }
      }
    }
    
    // Draw Wall Torches (small bracket + flame, reduced glow radius)
    for (const t of this.torches) {
      const dist = Math.hypot((t.c + 0.5) - this.player.x, (t.r + 0.5) - this.player.y);
      if (dist < 7 || this.explored[t.r]?.[t.c]) {
        const tx = (t.c + 0.5) * tileSize;
        const ty = (t.r + 0.5) * tileSize;
        const flicker = 0.85 + Math.sin(performance.now() * 0.012 + t.flicker) * 0.15;
        
        // Reduced glow radius
        const glow = this.ctx.createRadialGradient(tx, ty, 1, tx, ty, tileSize * 1.2);
        glow.addColorStop(0, `rgba(245, 158, 11, ${0.35 * flicker})`);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        this.ctx.fillStyle = glow;
        this.ctx.beginPath();
        this.ctx.arc(tx, ty, tileSize * 1.2, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Small bracket & flame
        this.ctx.fillStyle = '#334155';
        this.ctx.fillRect(tx - 2, ty - 2, 4, 6);
        this.ctx.fillStyle = '#fbbf24';
        this.ctx.beginPath();
        this.ctx.arc(tx, ty - 4, tileSize * 0.1, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
    
    // Exit Portal
    const portalDist = Math.hypot(this.exitPortal.x - this.player.x, this.exitPortal.y - this.player.y);
    if (portalDist < 9 || this.explored[Math.floor(this.exitPortal.y)]?.[Math.floor(this.exitPortal.x)]) {
      const px = this.exitPortal.x * tileSize;
      const py = this.exitPortal.y * tileSize;
      this.ctx.save();
      this.ctx.translate(px, py);
      
      const time = performance.now() * 0.003;
      const pGrad = this.ctx.createRadialGradient(0, 0, 4, 0, 0, tileSize * 1.2);
      pGrad.addColorStop(0, this.exitPortal.open ? 'rgba(56, 189, 248, 0.85)' : 'rgba(100, 116, 139, 0.5)');
      pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      this.ctx.fillStyle = pGrad;
      this.ctx.beginPath();
      this.ctx.arc(0, 0, tileSize * 1.2, 0, Math.PI * 2);
      this.ctx.fill();
      
      this.ctx.strokeStyle = this.exitPortal.open ? '#38bdf8' : '#94a3b8';
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.arc(0, 0, tileSize * 0.45, time, time + Math.PI * 1.5);
      this.ctx.stroke();
      this.ctx.restore();
    }
    
    // Relics
    for (const relic of this.relics) {
      if (!relic.collected) {
        const rDist = Math.hypot(relic.x - this.player.x, relic.y - this.player.y);
        const rr = Math.floor(relic.y);
        const rc = Math.floor(relic.x);
        if (rDist < 8 || (this.explored[rr]?.[rc])) {
          const rx = relic.x * tileSize;
          const ry = relic.y * tileSize;
          this.ctx.save();
          this.ctx.translate(rx, ry);
          const t = performance.now() * 0.004;
          const pulse = 1 + Math.sin(t) * 0.12;
          this.ctx.scale(pulse, pulse);
          
          this.ctx.fillStyle = '#fbbf24';
          this.ctx.beginPath();
          this.ctx.arc(0, 0, tileSize * 0.28, 0, Math.PI * 2);
          this.ctx.fill();
          this.ctx.strokeStyle = '#fff';
          this.ctx.lineWidth = 1.5;
          this.ctx.stroke();
          this.ctx.restore();
        }
      }
    }
    
    // Wisps: Dark purple-black smoky orb with two glowing red eyes and wispy tail
    for (const wisp of this.wisps) {
      const wDist = Math.hypot(wisp.x - this.player.x, wisp.y - this.player.y);
      const wr = Math.floor(wisp.y);
      const wc = Math.floor(wisp.x);
      if (wDist < 8 || (this.explored[wr]?.[wc])) {
        const wx = wisp.x * tileSize;
        const wy = wisp.y * tileSize;
        this.ctx.save();
        this.ctx.translate(wx, wy);
        
        // Smoky dark body
        const wGrad = this.ctx.createRadialGradient(0, 0, 2, 0, 0, tileSize * 0.5);
        wGrad.addColorStop(0, '#1e1b4b');
        wGrad.addColorStop(0.7, '#090514');
        wGrad.addColorStop(1, 'rgba(0,0,0,0)');
        this.ctx.fillStyle = wGrad;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, tileSize * 0.5, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Wispy tail
        this.ctx.fillStyle = 'rgba(76, 29, 149, 0.5)';
        this.ctx.beginPath();
        this.ctx.moveTo(-tileSize * 0.2, 0);
        this.ctx.lineTo(-tileSize * 0.6, tileSize * 0.3);
        this.ctx.lineTo(0, tileSize * 0.2);
        this.ctx.fill();
        
        // Two glowing red eyes
        this.ctx.fillStyle = '#ef4444';
        this.ctx.beginPath();
        this.ctx.arc(-tileSize * 0.08, -tileSize * 0.05, tileSize * 0.06, 0, Math.PI * 2);
        this.ctx.arc(tileSize * 0.08, -tileSize * 0.05, tileSize * 0.06, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.restore();
      }
    }
    
    // Particles
    for (const p of this.particles) {
      const px = p.x * tileSize;
      const py = p.y * tileSize;
      this.ctx.fillStyle = p.color;
      this.ctx.globalAlpha = 1 - (p.life / p.maxLife);
      this.ctx.beginPath();
      this.ctx.arc(px, py, p.size, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.globalAlpha = 1.0;
    }
    
    // Auto-Walk Path
    if (this.autoWalkPath.length > 0) {
      this.ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      this.ctx.lineWidth = 3.5;
      this.ctx.setLineDash([6, 6]);
      this.ctx.beginPath();
      this.ctx.moveTo(this.player.x * tileSize, this.player.y * tileSize);
      for (const pt of this.autoWalkPath) {
        this.ctx.lineTo((pt.c + 0.5) * tileSize, (pt.r + 0.5) * tileSize);
      }
      this.ctx.stroke();
      this.ctx.setLineDash([]);
    }
    
    // Player: Hooded figure (teal cloak, hood circle with dark face, warm lantern at side with glow)
    const px = this.player.x * tileSize;
    const bob = Math.sin(this.player.bobTimer) * 2;
    const py = (this.player.y * tileSize) + bob;
    
    this.ctx.save();
    this.ctx.translate(px, py);
    this.ctx.rotate(this.player.angle);
    
    // Soft shadow
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    this.ctx.beginPath();
    this.ctx.ellipse(0, tileSize * 0.28, tileSize * 0.24, tileSize * 0.12, 0, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Lantern glow
    const lanternGrad = this.ctx.createRadialGradient(0, 0, 5, 0, 0, tileSize * 5);
    lanternGrad.addColorStop(0, 'rgba(251, 191, 36, 0.4)');
    lanternGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.12)');
    lanternGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    this.ctx.fillStyle = lanternGrad;
    this.ctx.beginPath();
    this.ctx.arc(0, 0, tileSize * 5, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Teal cloak body (rounded trapezoid)
    this.ctx.fillStyle = this.player.invulnTimer > 0 && Math.floor(performance.now() / 100) % 2 === 0 ? '#ef4444' : '#0284c7';
    this.ctx.beginPath();
    this.ctx.moveTo(-tileSize * 0.22, tileSize * 0.2);
    this.ctx.lineTo(tileSize * 0.22, tileSize * 0.2);
    this.ctx.lineTo(tileSize * 0.28, -tileSize * 0.1);
    this.ctx.lineTo(-tileSize * 0.28, -tileSize * 0.1);
    this.ctx.closePath();
    this.ctx.fill();
    
    // Hood circle with dark face inside
    this.ctx.fillStyle = '#0369a1';
    this.ctx.beginPath();
    this.ctx.arc(0, -tileSize * 0.12, tileSize * 0.22, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Dark face shadow
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.arc(0, -tileSize * 0.12, tileSize * 0.12, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Warm lantern at side
    this.ctx.save();
    this.ctx.translate(tileSize * 0.32, tileSize * 0.15);
    this.ctx.fillStyle = '#fbbf24';
    this.ctx.fillRect(-tileSize * 0.08, -tileSize * 0.08, tileSize * 0.16, tileSize * 0.16);
    this.ctx.strokeStyle = '#fff';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(-tileSize * 0.08, -tileSize * 0.08, tileSize * 0.16, tileSize * 0.16);
    this.ctx.restore();
    
    this.ctx.restore();
    this.ctx.restore();
    
    // Screen vignette
    const vig = this.ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.max(vw, vh) * 0.8);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(10, 12, 18, 0.75)');
    this.ctx.fillStyle = vig;
    this.ctx.fillRect(0, 0, vw, vh);
  }
  
  renderRightPanel(x, y, w, h) {
    this.ctx.fillStyle = '#0b0d14';
    this.ctx.fillRect(x, y, w, h);
    
    const mapSize = Math.min(w - 40, 240);
    const mapX = x + (w - mapSize) / 2;
    const mapY = y + 25;
    
    this.ctx.fillStyle = '#131622';
    this.ctx.fillRect(mapX, mapY, mapSize, mapSize);
    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(mapX, mapY, mapSize, mapSize);
    
    const cellW = mapSize / this.cols;
    const cellH = mapSize / this.rows;
    
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.explored[r][c]) {
          this.ctx.fillStyle = this.grid[r][c] === 1 ? '#273043' : '#a08b66';
          this.ctx.fillRect(mapX + c * cellW, mapY + r * cellH, cellW + 0.5, cellH + 0.5);
        }
      }
    }
    
    const exitR = Math.floor(this.exitPortal.y);
    const exitC = Math.floor(this.exitPortal.x);
    if (this.explored[exitR]?.[exitC]) {
      this.ctx.fillStyle = this.exitPortal.open ? '#38bdf8' : '#64748b';
      this.ctx.beginPath();
      this.ctx.arc(mapX + (exitC + 0.5) * cellW, mapY + (exitR + 0.5) * cellH, Math.max(2.5, cellW), 0, Math.PI * 2);
      this.ctx.fill();
    }
    
    for (const relic of this.relics) {
      if (!relic.collected) {
        const rr = Math.floor(relic.y);
        const rc = Math.floor(relic.x);
        if (this.explored[rr]?.[rc]) {
          this.ctx.fillStyle = '#fbbf24';
          this.ctx.beginPath();
          this.ctx.arc(mapX + (rc + 0.5) * cellW, mapY + (rr + 0.5) * cellH, Math.max(2.5, cellW * 0.8), 0, Math.PI * 2);
          this.ctx.fill();
        }
      }
    }
    
    this.ctx.fillStyle = '#0284c7';
    this.ctx.beginPath();
    this.ctx.arc(mapX + this.player.x * cellW, mapY + this.player.y * cellH, Math.max(3.5, cellW * 1.2), 0, Math.PI * 2);
    this.ctx.fill();
    
    const statsY = mapY + mapSize + 28;
    const padX = x + 25;
    let currY = statsY;
    
    const drawStat = (label, val, color = '#f8fafc') => {
      this.ctx.font = '14px system-ui, sans-serif';
      this.ctx.fillStyle = '#94a3b8';
      this.ctx.fillText(label, padX, currY);
      this.ctx.font = 'bold 16px system-ui, sans-serif';
      this.ctx.fillStyle = color;
      this.ctx.textAlign = 'right';
      this.ctx.fillText(val, x + w - 25, currY);
      this.ctx.textAlign = 'left';
      currY += 30;
    };
    
    drawStat('DEPTH', `${this.depth} / ${this.maxDepth}`, '#38bdf8');
    
    this.ctx.font = '14px system-ui, sans-serif';
    this.ctx.fillStyle = '#94a3b8';
    this.ctx.fillText('HEARTS', padX, currY);
    this.ctx.fillStyle = '#ef4444';
    let heartsStr = '';
    for (let i = 0; i < this.maxHearts; i++) {
      heartsStr += i < this.hearts ? '♥ ' : '♡ ';
    }
    this.ctx.textAlign = 'right';
    this.ctx.font = '16px system-ui, sans-serif';
    this.ctx.fillText(heartsStr, x + w - 25, currY);
    this.ctx.textAlign = 'left';
    currY += 30;
    
    drawStat('SUN RELICS', `${this.relicsCollected} / ${this.totalRelics}`, '#fbbf24');
    
    const mins = Math.floor(this.elapsedTime / 60);
    const secs = Math.floor(this.elapsedTime % 60);
    drawStat('TIME', `${mins}:${secs < 10 ? '0' : ''}${secs}`);
    drawStat('STEPS', Math.floor(this.steps));
    drawStat('EXPLORED', `${this.exploredPercent.toFixed(1)}%`, '#10b981');
    drawStat('SCORE', this.score, '#fbbf24');
  }
  
  renderStartScreen() {
    // Brightened background overlay so maze is clearly visible behind text
    this.ctx.fillStyle = 'rgba(10, 11, 16, 0.55)';
    this.ctx.fillRect(0, 0, this.width, this.height);
    
    this.ctx.textAlign = 'center';
    this.ctx.font = 'bold 54px Georgia, serif';
    this.ctx.fillStyle = '#fbbf24';
    this.ctx.fillText('LANTERNDEEP', this.width / 2, this.height / 2 - 130);
    
    this.ctx.font = '18px system-ui, sans-serif';
    this.ctx.fillStyle = '#e2e8f0';
    this.ctx.fillText('Descend into the sunken stone labyrinth. Keep your lantern lit.', this.width / 2, this.height / 2 - 75);
    this.ctx.fillText('Collect 3 Sun Relics to unseal the portal. Avoid shadow wisps.', this.width / 2, this.height / 2 - 45);
    
    const pW = 560;
    const pH = 70;
    const pX = (this.width - pW) / 2;
    const pY = this.height / 2 + 15;
    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    this.ctx.fillRect(pX, pY, pW, pH);
    this.ctx.strokeStyle = '#3b82f6';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(pX, pY, pW, pH);
    
    this.ctx.font = '14px system-ui, sans-serif';
    this.ctx.fillStyle = '#93c5fd';
    this.ctx.fillText('WASD / Arrows to Move • Shift to Sprint • Click floor to Auto-Walk', this.width / 2, pY + 30);
    this.ctx.fillText('P/Esc: Pause • R: Restart • M: Mute • Enter: Start', this.width / 2, pY + 52);
    
    const btn = this.getStartButtonRect();
    this.ctx.fillStyle = '#38bdf8';
    this.ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
    this.ctx.fillStyle = '#0f172a';
    this.ctx.font = 'bold 18px system-ui, sans-serif';
    this.ctx.fillText('START ADVENTURE', this.width / 2, btn.y + 32);
    
    this.ctx.textAlign = 'left';
  }
  
  renderGameOverScreen() {
    this.ctx.fillStyle = 'rgba(12, 13, 18, 0.7)';
    this.ctx.fillRect(0, 0, this.width, this.height);
    
    this.ctx.textAlign = 'center';
    this.ctx.font = 'bold 48px Georgia, serif';
    this.ctx.fillStyle = '#ef4444';
    this.ctx.fillText('GAME OVER', this.width / 2, this.height / 2 - 110);
    
    this.ctx.font = '20px system-ui, sans-serif';
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.fillText(`Final Score: ${this.score}`, this.width / 2, this.height / 2 - 50);
    this.ctx.fillText(`Explored: ${this.exploredPercent.toFixed(1)}% • Steps: ${Math.floor(this.steps)}`, this.width / 2, this.height / 2 - 10);
    
    const btn = this.getRestartButtonRect();
    this.ctx.fillStyle = '#ef4444';
    this.ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.font = 'bold 18px system-ui, sans-serif';
    this.ctx.fillText('PLAY AGAIN', this.width / 2, btn.y + 32);
    
    this.ctx.textAlign = 'left';
  }
  
  renderWinScreen() {
    // Brightened background overlay so maze is clearly visible behind text
    this.ctx.fillStyle = 'rgba(12, 13, 18, 0.55)';
    this.ctx.fillRect(0, 0, this.width, this.height);
    
    this.ctx.textAlign = 'center';
    this.ctx.font = 'bold 52px Georgia, serif';
    this.ctx.fillStyle = '#fbbf24';
    this.ctx.fillText('VICTORY!', this.width / 2, this.height / 2 - 140);
    
    this.ctx.font = '18px system-ui, sans-serif';
    this.ctx.fillStyle = '#e2e8f0';
    this.ctx.fillText('You escaped the sunken stone labyrinth of Lanterndeep!', this.width / 2, this.height / 2 - 90);
    
    this.ctx.font = '20px system-ui, sans-serif';
    this.ctx.fillStyle = '#f8fafc';
    const mins = Math.floor(this.elapsedTime / 60);
    const secs = Math.floor(this.elapsedTime % 60);
    this.ctx.fillText(`Time: ${mins}:${secs < 10 ? '0' : ''}${secs} • Steps: ${Math.floor(this.steps)}`, this.width / 2, this.height / 2 - 30);
    this.ctx.fillText(`Explored: ${this.exploredPercent.toFixed(1)}% • Score: ${this.score}`, this.width / 2, this.height / 2 + 10);
    
    const btn = this.getRestartButtonRect();
    this.ctx.fillStyle = '#38bdf8';
    this.ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
    this.ctx.fillStyle = '#0f172a';
    this.ctx.font = 'bold 18px system-ui, sans-serif';
    this.ctx.fillText('PLAY AGAIN', this.width / 2, btn.y + 32);
    
    this.ctx.textAlign = 'left';
  }
  
  renderOverlay(title, subtitle) {
    this.ctx.fillStyle = 'rgba(12, 13, 18, 0.65)';
    this.ctx.fillRect(0, 0, this.width, this.height);
    
    this.ctx.textAlign = 'center';
    this.ctx.font = 'bold 42px Georgia, serif';
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.fillText(title, this.width / 2, this.height / 2 - 30);
    
    this.ctx.font = '18px system-ui, sans-serif';
    this.ctx.fillStyle = '#94a3b8';
    this.ctx.fillText(subtitle, this.width / 2, this.height / 2 + 25);
    
    this.ctx.textAlign = 'left';
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
