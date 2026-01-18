const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');

// Game Constants
const TILE_SIZE = 20;
const TILE_COUNT = canvas.width / TILE_SIZE; // Assuming square canvas
const GAME_SPEED = 100; // ms per frame (lower is faster)

// Colors
const COLOR_SNAKE_HEAD = '#00f3ff';
const COLOR_SNAKE_BODY = '#00f3ff'; // Will add opacity or shading
const COLOR_FOOD = '#bc13fe';

// State
let score = 0;
let highScore = localStorage.getItem('neon-snake-highscore') || 0;
highScoreElement.textContent = highScore.toString().padStart(3, '0');

let gameRunning = false;
let gameLoopId;
let lastTime = 0;

// Inputs
let velocity = { x: 0, y: 0 };
let inputQueue = [];

// Classes
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        // Random velocity
        this.vx = (Math.random() - 0.5) * 8;
        this.vy = (Math.random() - 0.5) * 8;
        this.alpha = 1;
        this.life = 1.0; // Life duration
        this.decay = Math.random() * 0.05 + 0.02;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= this.decay;
        this.alpha = Math.max(0, this.life);
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, Math.random() * 2 + 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class Snake {
    constructor() {
        this.reset();
    }

    reset() {
        this.body = [
            { x: 10, y: 10 },
            { x: 10, y: 11 },
            { x: 10, y: 12 }
        ];
        this.growPending = 0;
        velocity = { x: 0, y: -1 }; // Start moving up
        inputQueue = [];
    }

    update() {
        // Process Input
        if (inputQueue.length > 0) {
            const nextDir = inputQueue.shift();
            // Prevent 180 turns
            if (nextDir.x !== -velocity.x && nextDir.y !== -velocity.y) {
                velocity = nextDir;
            }
        }

        const head = { ...this.body[0] };
        head.x += velocity.x;
        head.y += velocity.y;

        // Wall Collision
        if (head.x < 0 || head.x >= TILE_COUNT || head.y < 0 || head.y >= TILE_COUNT) {
            gameOver();
            return;
        }

        // Self Collision
        for (let segment of this.body) {
            if (head.x === segment.x && head.y === segment.y) {
                gameOver();
                return;
            }
        }

        this.body.unshift(head);

        if (this.growPending > 0) {
            this.growPending--;
        } else {
            this.body.pop();
        }
    }

    draw() {
        this.body.forEach((segment, index) => {
            // Neon Glow Effect
            ctx.shadowBlur = 15;
            ctx.shadowColor = COLOR_SNAKE_BODY;
            ctx.fillStyle = index === 0 ? COLOR_SNAKE_HEAD : COLOR_SNAKE_BODY;

            // Draw slightly smaller rects for segment effect
            ctx.fillRect(
                segment.x * TILE_SIZE + 1,
                segment.y * TILE_SIZE + 1,
                TILE_SIZE - 2,
                TILE_SIZE - 2
            );

            // Draw Eyes on Head
            if (index === 0) {
                ctx.fillStyle = '#000'; // Eye color
                const headX = segment.x * TILE_SIZE;
                const headY = segment.y * TILE_SIZE;
                const eyeSize = 4;

                // Determine eye position based on velocity
                let eyeOffsetX1, eyeOffsetY1, eyeOffsetX2, eyeOffsetY2;

                if (velocity.x === 1) { // Right
                    eyeOffsetX1 = TILE_SIZE - 6; eyeOffsetY1 = 4;
                    eyeOffsetX2 = TILE_SIZE - 6; eyeOffsetY2 = TILE_SIZE - 8;
                } else if (velocity.x === -1) { // Left
                    eyeOffsetX1 = 2; eyeOffsetY1 = 4;
                    eyeOffsetX2 = 2; eyeOffsetY2 = TILE_SIZE - 8;
                } else if (velocity.y === 1) { // Down
                    eyeOffsetX1 = 4; eyeOffsetY1 = TILE_SIZE - 6;
                    eyeOffsetX2 = TILE_SIZE - 8; eyeOffsetY2 = TILE_SIZE - 6;
                } else { // Up (default)
                    eyeOffsetX1 = 4; eyeOffsetY1 = 2;
                    eyeOffsetX2 = TILE_SIZE - 8; eyeOffsetY2 = 2;
                }

                ctx.fillRect(headX + eyeOffsetX1, headY + eyeOffsetY1, eyeSize, eyeSize);
                ctx.fillRect(headX + eyeOffsetX2, headY + eyeOffsetY2, eyeSize, eyeSize);
            }

            ctx.shadowBlur = 0; // Reset
        });
    }

    grow() {
        this.growPending++;
    }
}

class Food {
    constructor() {
        this.spawn();
        this.pulseSize = 0;
        this.pulseDir = 1;
    }

    spawn() {
        let valid = false;
        while (!valid) {
            this.x = Math.floor(Math.random() * TILE_COUNT);
            this.y = Math.floor(Math.random() * TILE_COUNT);

            valid = true;
            for (let segment of snake.body) {
                if (segment.x === this.x && segment.y === this.y) {
                    valid = false;
                    break;
                }
            }
        }
    }

    draw() {
        // Pulse Logic
        this.pulseSize += 0.05 * this.pulseDir;
        if (this.pulseSize > 2) this.pulseDir = -1;
        if (this.pulseSize < -1) this.pulseDir = 1;

        ctx.shadowBlur = 20 + this.pulseSize * 2;
        ctx.shadowColor = COLOR_FOOD;
        ctx.fillStyle = COLOR_FOOD;

        const centerX = this.x * TILE_SIZE + TILE_SIZE / 2;
        const centerY = this.y * TILE_SIZE + TILE_SIZE / 2;
        const radius = (TILE_SIZE / 3) + this.pulseSize;

        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.max(2, radius), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

// Instances
const snake = new Snake();
const food = new Food();
let particles = [];

function createExplosion(x, y, color) {
    for (let i = 0; i < 20; i++) {
        // Center particles on tile
        const px = x * TILE_SIZE + TILE_SIZE / 2;
        const py = y * TILE_SIZE + TILE_SIZE / 2;
        particles.push(new Particle(px, py, color));
    }
}

// Input Handling
document.addEventListener('keydown', (e) => {
    // Prevent default scrolling for arrow keys
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) > -1) {
        e.preventDefault();
    }

    const nextMove = { x: 0, y: 0 };

    switch (e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
            nextMove.x = 0; nextMove.y = -1;
            break;
        case 's':
        case 'arrowdown':
            nextMove.x = 0; nextMove.y = 1;
            break;
        case 'a':
        case 'arrowleft':
            nextMove.x = -1; nextMove.y = 0;
            break;
        case 'd':
        case 'arrowright':
            nextMove.x = 1; nextMove.y = 0;
            break;
        case ' ': // Restart on space if game over
            if (!gameRunning) startGame();
            return;
        default:
            return;
    }

    // Add to input queue
    inputQueue.push(nextMove);
});

// Game Loop
function startGame() {
    snake.reset();
    food.spawn();
    particles = [];
    score = 0;
    updateScore();
    gameRunning = true;
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function gameOver() {
    gameRunning = false;

    // Create detailed explosion at head
    createExplosion(snake.body[0].x, snake.body[0].y, COLOR_SNAKE_HEAD);

    // Save Highscore
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('neon-snake-highscore', highScore);
        highScoreElement.textContent = highScore.toString().padStart(3, '0');
    }

    // One last draw to show the explosion frame?
    // Actually, we want to keep animating particles even in Game Over?
    // Let's modify the loop structure slightly to allow particle animation while game is over.
    // For now, simpler: Just draw the overlay.

    // Draw Game Over Text
    setTimeout(() => {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.font = '40px Orbitron';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);

        ctx.font = '20px Orbitron';
        ctx.fillStyle = '#aaa';
        ctx.fillText('Press SPACE to Restart', canvas.width / 2, canvas.height / 2 + 40);
    }, 100); // Slight delay to see the death frame
}

function updateScore() {
    scoreElement.textContent = score.toString().padStart(3, '0');
    // Add pulse class
    scoreElement.classList.remove('score-pulse');
    void scoreElement.offsetWidth; // trigger reflow
    scoreElement.classList.add('score-pulse');
}

function gameLoop(currentTime) {
    window.requestAnimationFrame(gameLoop);

    const secondsSinceLastRender = (currentTime - lastTime) / 1000;

    // Always clear and draw basic structure
    ctx.fillStyle = 'rgba(0, 0, 0, 1)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawGrid();

    // Update & Draw Particles (independent of game speed)
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].draw();
        if (particles[i].life <= 0) {
            particles.splice(i, 1);
        }
    }

    // If game is running, process logic based on speed
    if (gameRunning) {
        if (secondsSinceLastRender >= GAME_SPEED / 1000) {
            lastTime = currentTime;

            // Logic
            snake.update();

            // Check Collision with Food
            const head = snake.body[0];
            if (head.x === food.x && head.y === food.y) {
                score += 10;
                updateScore();
                snake.grow();
                // Explosion Effect
                createExplosion(food.x, food.y, COLOR_FOOD);
                food.spawn();
            }
        }
    } else {
        // If game over, maybe we still want to see the last frame?
        // We already drew the overlay in gameOver(), but this loop clears it...
        // Bug fix: We should handle "GameOver State" better in the loop.
        // For MVP, if not running, we effectively pause logic.
        // But we want to see the Game Over text.

        // Re-draw text every frame if game is over?
        if (!gameRunning) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.font = '40px Orbitron';
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);

            ctx.font = '20px Orbitron';
            ctx.fillStyle = '#aaa';
            ctx.fillText('Press SPACE to Restart', canvas.width / 2, canvas.height / 2 + 40);
        }
    }

    // Always draw game objects so they don't disappear under overlay (or do they?)
    // Actually, drawing them underneath is better.
    if (gameRunning || particles.length > 0) {
        food.draw();
        snake.draw();
    }
}

function drawGrid() {
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 1;

    for (let x = 0; x <= canvas.width; x += TILE_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += TILE_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

// Init
// Wait for font? Just start logic
startGame();
