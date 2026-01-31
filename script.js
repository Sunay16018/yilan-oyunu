const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const box = 20;

// Sesleri Tanimla
const bgMusic = document.getElementById("bgMusic");
const deathSound = document.getElementById("deathSound");
const reviveSound = document.getElementById("reviveSound");
const eatSound = document.getElementById("eatSound");
bgMusic.volume = 0.15;

let currentUser = JSON.parse(localStorage.getItem("activeUser")) || null;
let allUsers = JSON.parse(localStorage.getItem("allUsers")) || {}; 
let globalScores = JSON.parse(localStorage.getItem("globalScores")) || [];
let snake, food, direction, score, gameLoop;
let mouseGrid = { x: 200, y: 200 };

const SKINS = {
    'classic': { name: 'Klasik', cost: 0, color: '#0f0', pattern: '#080' },
    'tiger': { name: 'Kaplan', cost: 150, color: '#ff8c00', pattern: '#000' },
    'nebula': { name: 'Nebula', cost: 500, color: 'rainbow' }
};

// --- Akilli Ses Fonksiyonu ---
function playEffect(sound, stopBg = false) {
    if (stopBg) bgMusic.pause();
    sound.currentTime = 0;
    sound.play().catch(() => {});
    
    if (stopBg) {
        sound.onended = () => { if (gameLoop) bgMusic.play().catch(() => {}); };
    }
}

// Mouse/Dokunmatik Kontrolü
function updateMouse(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    mouseGrid.x = Math.floor((clientX - rect.left) / box) * box;
    mouseGrid.y = Math.floor((clientY - rect.top) / box) * box;
}
canvas.addEventListener('mousemove', updateMouse);
canvas.addEventListener('touchmove', (e) => { e.preventDefault(); updateMouse(e); }, {passive: false});

function decideDirection() {
    const head = snake[0];
    const diffX = mouseGrid.x - head.x;
    const diffY = mouseGrid.y - head.y;
    if (Math.abs(diffX) > Math.abs(diffY)) {
        if (diffX > 0 && direction !== "LEFT") direction = "RIGHT";
        else if (diffX < 0 && direction !== "RIGHT") direction = "LEFT";
    } else {
        if (diffY > 0 && direction !== "UP") direction = "DOWN";
        else if (diffY < 0 && direction !== "DOWN") direction = "UP";
    }
}

function startGame() {
    showScreen('none');
    bgMusic.play().catch(() => {});
    // Yilani her zaman ortada ve kisa baslatiyoruz (Çarpmayi önler)
    snake = [{x: 10*box, y: 10*box}, {x: 9*box, y: 10*box}];
    direction = "RIGHT"; 
    score = 0; 
    spawnFood();
    if(gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(draw, 100);
}

function draw() {
    decideDirection();
    ctx.fillStyle = "#080808"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    const s = SKINS[currentUser?.skin || 'classic'];
    snake.forEach((p, i) => {
        ctx.fillStyle = (s.color === 'rainbow') ? `hsl(${Date.now()/10 + i*20}, 100%, 50%)` : (i === 0 ? s.color : s.pattern);
        ctx.fillRect(p.x, p.y, box-1, box-1); // Izgara görünümü için -1
    });

    ctx.fillStyle = "#ff0044"; ctx.fillRect(food.x, food.y, box-1, box-1);

    let hX = snake[0].x; let hY = snake[0].y;
    if(direction === "UP") hY -= box; if(direction === "DOWN") hY += box;
    if(direction === "LEFT") hX -= box; if(direction === "RIGHT") hX += box;

    // PORTAL (Duvar geçisi)
    if (hX < 0) hX = canvas.width - box; else if (hX >= canvas.width) hX = 0;
    if (hY < 0) hY = canvas.height - box; else if (hY >= canvas.height) hY = 0;

    // Kendi Kuyruguna Çarpma
    if(collision(hX, hY, snake)) { gameOver(); return; }

    if(hX === food.x && hY === food.y) {
        score++; currentUser.points += 10;
        playEffect(eatSound);
        if(score > currentUser.highScore) currentUser.highScore = score;
        saveAll(); spawnFood();
    } else { snake.pop(); }
    snake.unshift({x: hX, y: hY});
}

function gameOver() {
    clearInterval(gameLoop); gameLoop = null;
    playEffect(deathSound, true);
    updateGlobalLeaderboard();
    document.getElementById("final-score").innerHTML = `
        <p>SKOR: ${score}</p>
        <button class="menu-btn" style="background:#ffd700;color:#000" onclick="revive()">50 P ILE CANLAN</button>
        <button class="menu-btn" onclick="startGame()">YENIDEN BASLA</button>`;
    showScreen('death-screen');
}

function revive() {
    if(currentUser.points >= 50) {
        currentUser.points -= 50;
        playEffect(reviveSound, true);
        
        // Öldügü yerde degil, güvenli alanda dogmasi için:
        snake = [{x: 10*box, y: 10*box}, {x: 9*box, y: 10*box}];
        direction = "RIGHT";
        
        saveAll(); showScreen('none');
        setTimeout(() => { 
            bgMusic.play().catch(() => {});
            gameLoop = setInterval(draw, 100); 
        }, 800);
    } else showToast("Puan Yetersiz!");
}

function collision(x,y,arr) { return arr.some(p => p.x === x && p.y === y); }
function spawnFood() { food = { x: Math.floor(Math.random()*19)*box, y: Math.floor(Math.random()*19)*box }; }
function showToast(m) { const t=document.getElementById("toast"); t.innerText=m; t.classList.remove("hidden"); setTimeout(()=>t.classList.add("hidden"),2000); }

function login() {
    const user = document.getElementById("username-input").value.trim();
    const pass = document.getElementById("password-input").value.trim();
    if(!user) return showToast("Ad girin!");
    if(allUsers[user] && allUsers[user].pass !== pass) return showToast("Hatali sifre!");
    if(!allUsers[user]) allUsers[user] = { name: user, pass: pass, points: 0, skin: 'classic', highScore: 0 };
    currentUser = allUsers[user];
    saveAll(); showScreen('main-menu');
    bgMusic.play().catch(() => {});
}

function saveAll() {
    if(currentUser) allUsers[currentUser.name] = currentUser;
    localStorage.setItem("allUsers", JSON.stringify(allUsers));
    localStorage.setItem("activeUser", JSON.stringify(currentUser));
    localStorage.setItem("globalScores", JSON.stringify(globalScores));
    updateStats();
}

function updateGlobalLeaderboard() {
    let idx = globalScores.findIndex(s => s.name === currentUser.name);
    if(idx > -1) globalScores[idx].score = Math.max(globalScores[idx].score, currentUser.highScore);
    else globalScores.push({name: currentUser.name, score: currentUser.highScore});
    globalScores.sort((a,b) => b.score - a.score);
    saveAll();
}

function showScreen(id) {
    document.querySelectorAll('.menu-screen').forEach(s => s.classList.add('hidden'));
    if(id !== 'none') document.getElementById(id).classList.remove('hidden');
    if(id === 'leaderboard-menu') renderLeaderboard();
    if(id === 'market-menu') renderMarket();
    updateStats();
}

function renderLeaderboard() {
    const list = document.getElementById("leaderboard-list");
    list.innerHTML = globalScores.slice(0, 5).map((s, i) => `<div class="rank-item ${s.name === currentUser.name ? 'highlight' : ''}"><span>${i+1}. ${s.name}</span><span>${s.score}</span></div>`).join('');
}

function renderMarket() {
    const grid = document.getElementById("market-list");
    grid.innerHTML = Object.keys(SKINS).map(k => `<div class="rank-item" onclick="buySkin('${k}', ${SKINS[k].cost})">${SKINS[k].name} - ${SKINS[k].cost} P</div>`).join('');
}

function buySkin(id, cost) {
    if(currentUser.points >= cost) { currentUser.skin = id; saveAll(); showToast("Skin Degisti!"); }
    else showToast("Yetersiz Puan!");
}

function updateStats() { if(currentUser) { document.getElementById("player-name").innerText = currentUser.name; document.getElementById("total-gold").innerText = currentUser.points; } }
function handleStart() { if(!currentUser) return showScreen('login-screen'); startGame(); }
function changeAccount() { showScreen('login-screen'); }
updateStats();