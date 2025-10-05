// Ping Block — simple Breakout clone

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
// Set larger canvas size for more play area
canvas.width = 1200;
canvas.height = 800;

const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const restartBtn = document.getElementById('restart');
const difficultySelect = document.getElementById('difficulty');

const W = canvas.width, H = canvas.height;

// Game state
let paddle = { w: 120, h: 14, x: (W - 120) / 2, y: H - 40, speed: 8 };
let ball = { x: W / 2, y: H / 2, r: 8, vx: 4 * (Math.random() > 0.5 ? 1 : -1), vy: -4 };
let balls = [ball]; // for multiball
let bricks = [];
// Increase number of rows for more bricks
let rows = 8, cols = 10, brickPadding = 8, brickTop = 60;
let score = 0, lives = 3;
let running = false, paused = true;
let keys = {};
let multiballActive = false;
let multiballTimer = 0;
let multiballFlashColors = ['#ff0', '#0ff', '#f0f', '#fff', '#f00', '#0f0', '#00f'];
let multiballFlashIdx = 0;
let difficulty = 'medium';
let speedMultiplier = 1.0; // 1.0 = 100%

// UI elements for speed
const speedRange = document.getElementById('speedRange');
const speedValueLabel = document.getElementById('speed-value');

function applySpeedUI() {
    if (!speedRange || !speedValueLabel) return;
    speedMultiplier = Number(speedRange.value) / 100;
    speedValueLabel.textContent = `${Math.round(speedMultiplier * 100)}%`;
}

if (speedRange) {
    speedRange.addEventListener('input', () => {
        applySpeedUI();
    });
}

function initBricks() {
    bricks = [];
    const brickW = (W - (cols + 1) * brickPadding) / cols;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const x = brickPadding + c * (brickW + brickPadding);
            const y = brickTop + r * (20 + brickPadding);
            bricks.push({ x, y, w: brickW, h: 20, alive: true, hits: 1 });
        }
    }
}

function resetBall() {
    ball.x = W / 2; ball.y = paddle.y - ball.r - 2;
    ball.vx = 4 * (Math.random() > 0.5 ? 1 : -1); ball.vy = -4;
    balls = [ball];
}

function resetGame() {
    score = 0; lives = 3; running = true; paused = false;
    multiballActive = false; multiballTimer = 0;
    setDifficulty(difficulty);
    initBricks(); resetBall(); paddle.x = (W - paddle.w) / 2; updateHUD();
}

function setDifficulty(diff) {
    if (diff === 'easy') {
        paddle.w = 140; paddle.speed = 7; ball.r = 10; rows = 4; cols = 8;
    } else if (diff === 'hard') {
        paddle.w = 90; paddle.speed = 10; ball.r = 7; rows = 6; cols = 12;
    } else {
        paddle.w = 120; paddle.speed = 8; ball.r = 8; rows = 5; cols = 10;
    }
}

function updateHUD() {
    scoreEl.textContent = `Score: ${score}`;
    livesEl.textContent = `Lives: ${lives}`;
}

function drawRoundedRect(x, y, w, h, r, fillStyle) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = fillStyle; ctx.fill();
}

let rowsCleared = 0; // Number of rows cleared since last special ball
const clearedRows = new Set(); // Track which row indices have been cleared
let specialBallActive = false; // Is the special ball currently active
let specialBallTimer = 0; // Frames remaining for special ball

function draw() {
    // clear
    ctx.clearRect(0, 0, W, H);

    // bricks
    for (const b of bricks) {
        if (!b.alive) continue;
        const hue = 200 - Math.floor((b.y - brickTop) / (rows * (20 + brickPadding)) * 120);
        drawRoundedRect(b.x, b.y, b.w, b.h, 6, `hsl(${hue}deg 70% 60% / 0.95)`);
    }

    // paddle
    drawRoundedRect(paddle.x, paddle.y, paddle.w, paddle.h, 8, '#cbd5e1');

    // balls
    for (let i = 0; i < balls.length; ++i) {
        ctx.beginPath();
        if (multiballActive && i > 0) {
            ctx.fillStyle = multiballFlashColors[multiballFlashIdx];
        } else if (balls[i].isSpecial) {
            // Random multi‑color effect for special ball
            ctx.fillStyle = `hsl(${Math.floor(Math.random() * 360)} 70% 60%)`;
        } else {
            ctx.fillStyle = '#fff';
        }
        ctx.arc(balls[i].x, balls[i].y, balls[i].r, 0, Math.PI * 2);
        ctx.fill();
    }

    // overlay if paused or game over
    if (paused || !running) {
        ctx.fillStyle = 'rgba(4,6,12,0.5)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#e6eef8'; ctx.textAlign = 'center'; ctx.font = '24px system-ui';
        ctx.fillText(!running ? 'Game Over — Press Restart' : (paused ? 'Paused — Space to resume' : ''), W / 2, H / 2);
    }

    // Display special ball timer if active
    if (specialBallActive) {
        ctx.fillStyle = '#fff';
        ctx.font = '20px system-ui';
        ctx.textAlign = 'left';
        ctx.fillText(`Special Ball: ${Math.ceil(specialBallTimer / 60)}s`, 10, 30);
    }
}

function step() {
    if (paused || !running) return;
    // input
    if (keys['ArrowLeft'] || keys['a']) paddle.x -= paddle.speed;
    if (keys['ArrowRight'] || keys['d']) paddle.x += paddle.speed;
    if (paddle.x < 0) paddle.x = 0;
    if (paddle.x + paddle.w > W) paddle.x = W - paddle.w;

    // multiball timer and color flash
    if (multiballActive) {
        multiballTimer -= 1;
        if (multiballTimer % 4 === 0) multiballFlashIdx = (multiballFlashIdx + 1) % multiballFlashColors.length;
        if (multiballTimer <= 0) {
            // Remove all but the main ball
            balls = [balls[0]];
            multiballActive = false;
        }
    }

    // special ball timer decrement
    if (specialBallActive) {
        specialBallTimer--;
        if (specialBallTimer <= 0) {
            specialBallActive = false;
            // Remove special balls from the balls array
            balls = balls.filter(b => !b.isSpecial);
        }
    }

    // ball physics for all balls
    for (let i = 0; i < balls.length; ++i) {
        let b = balls[i];
        b.x += b.vx * speedMultiplier; b.y += b.vy * speedMultiplier;

        // wall collisions
        if (b.x - b.r < 0) { b.x = b.r; b.vx *= -1; }
        if (b.x + b.r > W) { b.x = W - b.r; b.vx *= -1; }
        if (b.y - b.r < 0) { b.y = b.r; b.vy *= -1; }

        // paddle collision
        if (b.y + b.r > paddle.y && b.y + b.r < paddle.y + paddle.h && b.x > paddle.x && b.x < paddle.x + paddle.w) {
            const relative = (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
            b.vx = relative * 6;
            b.vy = -Math.abs(b.vy);
            b.y = paddle.y - b.r - 1;
        }

        // bottom (lose life)
        if (b.y - b.r > H) {
            if (i === 0) {
                lives -= 1; updateHUD();
                if (lives <= 0) { running = false; }
                else { resetBall(); }
                return;
            } else {
                balls.splice(i, 1); i--;
                continue;
            }
        }

        // bricks
        for (const brick of bricks) {
            if (!brick.alive) continue;
            if (b.x + b.r > brick.x && b.x - b.r < brick.x + brick.w && b.y + b.r > brick.y && b.y - b.r < brick.y + brick.h) {
                if (multiballActive && i > 0) {
                    brick.alive = false; score += 10; updateHUD();
                    // multiball destroys all bricks it touches
                } else {
                    brick.alive = false; score += 10; updateHUD();
                    b.vy *= -1;
                }
                break; // only one brick per step
            }
        }
    }

    // bricks collision handling with special ball logic
    for (const brick of bricks) {
        if (!brick.alive) continue;
        for (let i = 0; i < balls.length; ++i) {
            let b = balls[i];
            if (b.x + b.r > brick.x && b.x - b.r < brick.x + brick.w && b.y + b.r > brick.y && b.y - b.r < brick.y + brick.h) {
                if (b.isSpecial) {
                    // Destroy this brick and adjacent bricks in the same row
                    destroyMultipleBricks(brick);
                } else {
                    brick.alive = false;
                    score += 10;
                    updateHUD();
                    b.vy *= -1;
                }
                // After destroying a brick, check if its row is now completely cleared
                const rowIdx = Math.floor((brick.y - brickTop) / (20 + brickPadding));
                if (!clearedRows.has(rowIdx)) {
                    const rowAlive = bricks.some(br => Math.floor((br.y - brickTop) / (20 + brickPadding)) === rowIdx && br.alive);
                    if (!rowAlive) {
                        clearedRows.add(rowIdx);
                        rowsCleared++;
                        // Spawn special ball immediately when a row is fully cleared
                        if (!specialBallActive) {
                            spawnSpecialBall();
                        }
                    }
                }
                break; // only one brick per step per ball
            }
        }
    }
    // win condition
    if (bricks.every(b => !b.alive)) {
        paused = true; running = false;
        setTimeout(() => {
            alert('You win! Score: ' + score);
        }, 100);
    }
}

function loop() { step(); draw(); requestAnimationFrame(loop); }

// input handlers
window.addEventListener('keydown', e => {
    keys[e.key] = true;
    if (e.key === ' ') { paused = !paused; e.preventDefault(); }
    // Activate multiball with 'm' key for demo/testing
    if (e.key === 'm' && !multiballActive) {
        activateMultiball();
    }
});
window.addEventListener('keyup', e => { keys[e.key] = false; });
canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left; paddle.x = x - paddle.w / 2;
    if (paddle.x < 0) paddle.x = 0; if (paddle.x + paddle.w > W) paddle.x = W - paddle.w;
});

// touch for mobile
canvas.addEventListener('touchstart', e => { e.preventDefault(); const t = e.touches[0]; const rect = canvas.getBoundingClientRect(); const x = t.clientX - rect.left; if (x < W / 2) keys['ArrowLeft'] = true; else keys['ArrowRight'] = true; });
canvas.addEventListener('touchend', e => { keys['ArrowLeft'] = false; keys['ArrowRight'] = false; });
canvas.addEventListener('touchmove', e => { const t = e.touches[0]; const rect = canvas.getBoundingClientRect(); const x = t.clientX - rect.left; paddle.x = x - paddle.w / 2; if (paddle.x < 0) paddle.x = 0; if (paddle.x + paddle.w > W) paddle.x = W - paddle.w; });

restartBtn.addEventListener('click', () => { resetGame(); });

if (difficultySelect) {
    difficultySelect.addEventListener('change', e => {
        difficulty = difficultySelect.value;
        resetGame();
    });
}

function activateMultiball() {
    if (multiballActive) return;
    // Add 2 extra balls
    for (let i = 0; i < 2; ++i) {
        let main = balls[0];
        let angle = (Math.PI / 4) * (i === 0 ? 1 : -1);
        let speed = Math.sqrt(main.vx * main.vx + main.vy * main.vy);
        // base velocities for new balls (will be multiplied by speedMultiplier each frame)
        let vx = speed * Math.cos(angle);
        let vy = -Math.abs(speed * Math.sin(angle));
        balls.push({ x: main.x, y: main.y, r: main.r, vx, vy });
    }
    multiballActive = true;
    multiballTimer = 60 * 5; // 5 seconds at 60fps
    multiballFlashIdx = 0;
}

// New function to spawn a special ball
function spawnSpecialBall() {
    specialBallActive = true;
    specialBallTimer = 15 * 60; // 15 seconds at 60fps
    // Create a new ball with special flag and random initial direction
    const main = balls[0];
    const speed = Math.sqrt(main.vx * main.vx + main.vy * main.vy);
    const angle = Math.random() * Math.PI * 2;
    const vx = speed * Math.cos(angle);
    const vy = speed * Math.sin(angle);
    balls.push({ x: main.x, y: main.y, r: main.r, vx, vy, isSpecial: true });
}

// New function to destroy multiple bricks for special ball
function destroyMultipleBricks(centerBrick) {
    // Destroy the center brick and its immediate left/right neighbors in the same row
    const targetY = centerBrick.y;
    const neighborRange = centerBrick.w + brickPadding;
    bricks.forEach(br => {
        if (!br.alive) return;
        if (br.y === targetY && Math.abs(br.x - centerBrick.x) <= neighborRange) {
            br.alive = false;
            score += 10;
            updateHUD();
        }
    });
}

// initialization
setDifficulty(difficulty);
initBricks(); resetBall(); updateHUD(); loop();
applySpeedUI();
createTestButton();

function createTestButton() {
    const container = document.querySelector('.container');
    const btn = document.createElement('button');
    btn.id = 'test-button';
    btn.textContent = 'Test Functionality';
    btn.style.marginRight = '10px';
    btn.addEventListener('click', () => {
        // Activate multiball for testing
        if (!multiballActive) activateMultiball();
    });
    // Insert the button before the canvas element
    const canvasEl = document.getElementById('game');
    canvasEl.parentNode.insertBefore(btn, canvasEl);
}
