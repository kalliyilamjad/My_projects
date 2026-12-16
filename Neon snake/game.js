(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const highScoreEl = document.getElementById("high-score");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayMessage = document.getElementById("overlay-message");
  const startBtn = document.getElementById("start-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const soundBtn = document.getElementById("sound-btn");
  const speedSelect = document.getElementById("speed-select");
  const wrapToggle = document.getElementById("wrap-toggle");
  const padButtons = document.querySelectorAll(".pad-btn");

  const GRID_SIZE = 20;
  const CELL_SIZE = canvas.width / GRID_SIZE;
  const HIGH_SCORE_KEY = "neon_snake_high_score";

  const DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };

  const KEY_TO_DIR = {
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
  };

  let snake = [];
  let direction = DIRS.right;
  let inputQueue = [];
  let food = { x: 14, y: 10 };
  let bonusFood = null;
  let bonusTimer = 0;
  let particles = [];
  let score = 0;
  let highScore = loadHighScore();
  let state = "idle"; // idle | running | paused | gameover
  let soundEnabled = true;
  let lastTick = 0;
  let animFrameId = null;
  let audioCtx = null;

  highScoreEl.textContent = String(highScore);

  function loadHighScore() {
    try {
      return Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  function saveHighScore(value) {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(value));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function playTone(freq, duration, type = "sine", volume = 0.08) {
    if (!soundEnabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  function resetGame() {
    snake = [
      { x: 9, y: 10 },
      { x: 8, y: 10 },
      { x: 7, y: 10 },
    ];
    direction = DIRS.right;
    inputQueue = [];
    score = 0;
    bonusFood = null;
    bonusTimer = 0;
    particles = [];
    scoreEl.textContent = "0";
    food = spawnFood();
    state = "running";
    lastTick = performance.now();
    pauseBtn.textContent = "Pause";
    hideOverlay();
  }

  function spawnFood() {
    const occupied = new Set(snake.map((seg) => `${seg.x},${seg.y}`));
    if (bonusFood) {
      occupied.add(`${bonusFood.x},${bonusFood.y}`);
    }

    const freeCells = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (!occupied.has(`${x},${y}`)) {
          freeCells.push({ x, y });
        }
      }
    }

    if (freeCells.length === 0) return null;
    return freeCells[Math.floor(Math.random() * freeCells.length)];
  }

  function maybeSpawnBonusFood() {
    if (bonusFood || Math.random() > 0.22) return;
    const cell = spawnFood();
    if (cell) {
      bonusFood = cell;
      bonusTimer = 50; // ticks before disappearing
    }
  }

  function spawnParticles(gridX, gridY, color, count = 12) {
    const cx = (gridX + 0.5) * CELL_SIZE;
    const cy = (gridY + 0.5) * CELL_SIZE;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.2 + Math.random() * 2.8;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color,
      });
    }
  }

  function showOverlay(title, message, buttonLabel) {
    overlayTitle.textContent = title;
    overlayMessage.textContent = message;
    startBtn.textContent = buttonLabel;
    overlay.classList.remove("hidden");
  }

  function hideOverlay() {
    overlay.classList.add("hidden");
  }

  function queueDirection(dirName) {
    const next = DIRS[dirName];
    if (!next) return;

    const reference = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : direction;
    if (next.x === -reference.x && next.y === -reference.y) return;
    if (next.x === reference.x && next.y === reference.y) return;

    if (inputQueue.length < 2) {
      inputQueue.push(next);
    }
  }

  function togglePause() {
    if (state === "running") {
      state = "paused";
      pauseBtn.textContent = "Resume";
      showOverlay("Paused", "Take a breather. Press Space or click below to continue.", "Resume");
    } else if (state === "paused") {
      state = "running";
      lastTick = performance.now();
      pauseBtn.textContent = "Pause";
      hideOverlay();
    }
  }

  function endGame(won = false) {
    state = "gameover";
    playTone(won ? 660 : 180, 0.25, won ? "triangle" : "sawtooth", 0.1);
    if (score > highScore) {
      highScore = score;
      highScoreEl.textContent = String(highScore);
      saveHighScore(highScore);
    }

    const title = won ? "You Win!" : "Game Over";
    const msg = won
      ? `You filled the entire board with ${score} points!`
      : `Final score: ${score}. Best: ${highScore}.`;
    showOverlay(title, msg, "Play Again");
  }

  function step() {
    if (inputQueue.length > 0) {
      direction = inputQueue.shift();
    }

    let nextX = snake[0].x + direction.x;
    let nextY = snake[0].y + direction.y;

    if (wrapToggle.checked) {
      nextX = (nextX + GRID_SIZE) % GRID_SIZE;
      nextY = (nextY + GRID_SIZE) % GRID_SIZE;
    } else if (nextX < 0 || nextX >= GRID_SIZE || nextY < 0 || nextY >= GRID_SIZE) {
      endGame(false);
      return;
    }

    const ateFood = food && nextX === food.x && nextY === food.y;
    const ateBonus = bonusFood && nextX === bonusFood.x && nextY === bonusFood.y;
    const bodyToCheck = ateFood || ateBonus ? snake : snake.slice(0, -1);

    if (bodyToCheck.some((seg) => seg.x === nextX && seg.y === nextY)) {
      endGame(false);
      return;
    }

    snake.unshift({ x: nextX, y: nextY });

    if (ateFood) {
      score += 10;
      scoreEl.textContent = String(score);
      spawnParticles(food.x, food.y, "#38f2af", 14);
      playTone(520, 0.09, "sine", 0.08);
      food = spawnFood();
      if (!food) {
        endGame(true);
        return;
      }
      maybeSpawnBonusFood();
    } else if (ateBonus) {
      score += 30;
      scoreEl.textContent = String(score);
      spawnParticles(bonusFood.x, bonusFood.y, "#ffd166", 18);
      playTone(760, 0.14, "triangle", 0.09);
      bonusFood = null;
      bonusTimer = 0;
    } else {
      snake.pop();
    }

    if (bonusFood) {
      bonusTimer -= 1;
      if (bonusTimer <= 0) {
        bonusFood = null;
      }
    }
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= 0.04;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function drawGrid() {
    ctx.fillStyle = "#090e1c";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(89, 180, 255, 0.07)";
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID_SIZE; i++) {
      const pos = i * CELL_SIZE;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, canvas.height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(canvas.width, pos);
      ctx.stroke();
    }
  }

  function drawOrb(cell, color, pulseScale = 1) {
    if (!cell) return;
    const cx = (cell.x + 0.5) * CELL_SIZE;
    const cy = (cell.y + 0.5) * CELL_SIZE;
    const radius = CELL_SIZE * 0.34 * pulseScale;

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSnake() {
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const isHead = i === 0;
      const pad = isHead ? 2 : 3;
      const x = seg.x * CELL_SIZE + pad;
      const y = seg.y * CELL_SIZE + pad;
      const size = CELL_SIZE - pad * 2;
      const ratio = 1 - i / Math.max(snake.length, 1);

      ctx.save();
      if (isHead) {
        ctx.shadowColor = "#38f2af";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#38f2af";
      } else {
        ctx.fillStyle = `rgba(56, 242, 175, ${0.35 + ratio * 0.5})`;
      }

      ctx.beginPath();
      ctx.roundRect(x, y, size, size, 6);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function render(now) {
    drawGrid();

    const pulse = 1 + Math.sin(now * 0.008) * 0.1;
    drawOrb(food, "#ff5c7c", pulse);

    if (bonusFood) {
      const bonusPulse = 1 + Math.sin(now * 0.014) * 0.16;
      drawOrb(bonusFood, "#ffd166", bonusPulse);
    }

    drawSnake();
    drawParticles();
  }

  function getStepInterval() {
    const base = Number(speedSelect.value) || 105;
    const speedup = Math.min(Math.floor(score / 50) * 4, 30);
    return Math.max(55, base - speedup);
  }

  function loop(now) {
    if (state === "running") {
      const interval = getStepInterval();
      if (now - lastTick >= interval) {
        lastTick = now;
        step();
      }
    }
    updateParticles();
    render(now);
    animFrameId = requestAnimationFrame(loop);
  }

  document.addEventListener("keydown", (event) => {
    if (event.code === "Space") {
      event.preventDefault();
      if (state === "idle" || state === "gameover") {
        resetGame();
      } else {
        togglePause();
      }
      return;
    }

    const dirName = KEY_TO_DIR[event.code];
    if (!dirName) return;

    event.preventDefault();
    if (state === "idle") {
      resetGame();
    }
    if (state === "running") {
      queueDirection(dirName);
    }
  });

  padButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const dirName = btn.dataset.dir;
      if (state === "idle") {
        resetGame();
      }
      if (state === "running") {
        queueDirection(dirName);
      }
    });
  });

  startBtn.addEventListener("click", () => {
    if (state === "paused") {
      togglePause();
    } else {
      resetGame();
    }
  });

  pauseBtn.addEventListener("click", togglePause);

  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? "Sound: ON" : "Sound: OFF";
  });

  // Initial preview state
  snake = [
    { x: 9, y: 10 },
    { x: 8, y: 10 },
    { x: 7, y: 10 },
  ];
  animFrameId = requestAnimationFrame(loop);
})();
