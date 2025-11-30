// --- CONFIGURACIÓN ---
const CONFIG = {
    dayDuration: 180,
    baseSpawnRate: 5000, // Faster base spawn
    tileSize: 64,
    mapWidth: 14,
    mapHeight: 10,
    stockPrices: {
        coffee: 2,
        milk: 1,
        sugar: 1,
        pastry: 3
    },
    ingredients: {
        coffee: { name: 'Café', icon: '☕' },
        milk: { name: 'Leche', icon: '🥛' },
        sugar: { name: 'Azúcar', icon: '🍬' },
        pastry: { name: 'Croissant', icon: '🥐' }
    },
    recipes: [
        { id: 'coffee', name: 'Café Solo', price: 5, req: { coffee: 1 }, icon: '☕' },
        { id: 'latte', name: 'Café con Leche', price: 7, req: { coffee: 1, milk: 1 }, icon: '🥛☕' },
        { id: 'sweet', name: 'Café Dulce', price: 6, req: { coffee: 1, sugar: 1 }, icon: '🍬☕' },
        { id: 'breakfast', name: 'Desayuno', price: 15, req: { coffee: 1, milk: 1, pastry: 1 }, icon: '🥐☕' }
    ],
    upgrades: [
        { id: 'capacity', name: 'Aforo', desc: 'Más clientes simultáneos', baseCost: 50, costMult: 1.5, max: 5 },
        { id: 'speed', name: 'Velocidad', desc: 'Más paciencia de clientes', baseCost: 100, costMult: 1.5, max: 5 },
        { id: 'quality', name: 'Calidad', desc: 'Precios más altos', baseCost: 150, costMult: 2.0, max: 3 }
    ]
};

// --- MAPA ---
const MAP = [
    [1, 1, 10, 11, 12, 13, 1, 14, 1, 1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 3, 0, 0, 3, 0, 0, 3, 0, 0, 3, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 3, 0, 0, 3, 0, 0, 3, 0, 0, 3, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
];

// --- ESTADO ---
let state = loadGame();
let gameMode = 'single'; // 'single' or 'multi'
let dayTimeRemaining = 0;
let isDayActive = false;
let gameLoopId = null;
let lastTime = 0;

// Entidades
let players = [];
let customers = [];

let nextSpawnTime = 0;
let currentDayEarnings = 0;
let currentDayCustomers = 0;

// Input
const keys = {};

// --- INICIALIZACIÓN ---
function init() {
    setupInput();
    // Show mode selection modal
    document.getElementById('mode-modal').classList.add('active');
}

function startGame(mode) {
    gameMode = mode;
    document.getElementById('mode-modal').classList.remove('active');

    renderMap();
    updateUI();

    // Setup Players
    players = [];
    // P1
    players.push({ id: 1, x: 5, y: 5, holding: null, el: createEntity('player', 5, 5) });

    if (gameMode === 'multi') {
        // P2
        players.push({ id: 2, x: 8, y: 5, holding: null, el: createEntity('player-2', 8, 5) });
    }

    updateHoldingIcons();
}

function setupInput() {
    window.addEventListener('keydown', e => {
        keys[e.key.toLowerCase()] = true;

        // P1 Interaction
        if (e.key.toLowerCase() === 'e') interact(players[0]);
        // P2 Interaction
        if (gameMode === 'multi' && e.key === ' ') interact(players[1]);
    });
    window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
}

// --- BUCLE DE JUEGO ---
function startDay() {
    if (isDayActive) return;
    isDayActive = true;
    dayTimeRemaining = CONFIG.dayDuration;
    currentDayEarnings = 0;
    currentDayCustomers = 0;
    customers.forEach(c => c.el.remove());
    customers = [];
    nextSpawnTime = 0;

    // Reset Players
    players[0].x = 5; players[0].y = 5; players[0].holding = null;
    if (players[1]) { players[1].x = 8; players[1].y = 5; players[1].holding = null; }

    players.forEach(p => updateEntityPosition(p));
    updateHoldingIcons();

    document.getElementById('start-day-btn').disabled = true;
    lastTime = performance.now();
    gameLoopId = requestAnimationFrame(gameLoop);
}

function gameLoop(timestamp) {
    if (!isDayActive) return;
    const dt = timestamp - lastTime;
    lastTime = timestamp;

    update(dt);

    gameLoopId = requestAnimationFrame(gameLoop);
}

function update(dt) {
    dayTimeRemaining -= dt / 1000;
    if (dayTimeRemaining <= 0) endDay();

    handlePlayerMovement(dt);

    nextSpawnTime -= dt;
    if (nextSpawnTime <= 0) {
        spawnCustomer();
        // Difficulty: Faster in multi, faster with reputation
        let rate = CONFIG.baseSpawnRate - (state.reputation * 40);
        if (gameMode === 'multi') rate *= 0.6; // 40% faster in multiplayer
        nextSpawnTime = Math.max(1500, rate);
    }

    updateCustomers(dt);

    document.getElementById('stat-day').innerText = `Día: ${state.day} (${Math.ceil(dayTimeRemaining)}s)`;
}

// --- MOVIMIENTO E INTERACCIÓN ---
function handlePlayerMovement(dt) {
    const speed = 0.006 * dt;

    // P1 (WASD)
    let dx1 = 0, dy1 = 0;
    if (keys['w']) dy1 -= speed;
    if (keys['s']) dy1 += speed;
    if (keys['a']) dx1 -= speed;
    if (keys['d']) dx1 += speed;
    movePlayer(players[0], dx1, dy1);

    // P2 (Arrows)
    if (gameMode === 'multi') {
        let dx2 = 0, dy2 = 0;
        if (keys['arrowup']) dy2 -= speed;
        if (keys['arrowdown']) dy2 += speed;
        if (keys['arrowleft']) dx2 -= speed;
        if (keys['arrowright']) dx2 += speed;
        movePlayer(players[1], dx2, dy2);
    }
}

function movePlayer(p, dx, dy) {
    if (dx !== 0 || dy !== 0) {
        const newX = p.x + dx;
        const newY = p.y + dy;

        if (!checkCollision(newX, p.y)) p.x = newX;
        if (!checkCollision(p.x, newY)) p.y = newY;

        updateEntityPosition(p);
    }
}

function checkCollision(x, y) {
    if (x < 0 || x >= CONFIG.mapWidth - 1 || y < 0 || y >= CONFIG.mapHeight - 1) return true;

    const tileX = Math.round(x);
    const tileY = Math.round(y);
    const tile = MAP[tileY][tileX];

    return tile !== 0;
}

function interact(p) {
    if (!isDayActive) return;

    const tileX = Math.round(p.x);
    const tileY = Math.round(p.y - 0.5);

    if (tileY >= 0 && tileY < CONFIG.mapHeight) {
        const tile = MAP[tileY][tileX];

        if (tile === 10) craftItem(p, 'coffee', { coffee: 1 });
        else if (tile === 11) craftItem(p, 'latte', { milk: 1 }, 'coffee');
        else if (tile === 12) craftItem(p, 'sweet', { sugar: 1 }, 'coffee');
        else if (tile === 13) {
            if (p.holding && p.holding.id === 'latte') {
                craftItem(p, 'breakfast', { pastry: 1 }, 'latte');
            } else {
                craftItem(p, 'pastry', { pastry: 1 });
            }
        }
        else if (tile === 14) { p.holding = null; updateHoldingIcons(); showFeedback(p, 'Basura', 'neutral'); }
    }

    const customer = customers.find(c => c.state === 'ordering' && distance(p.x, p.y, c.x, c.y) < 1.5);
    if (customer) {
        serveCustomer(p, customer);
    }
}

function craftItem(p, resultId, cost, requiredHolding = null) {
    if (requiredHolding) {
        if (!p.holding || p.holding.id !== requiredHolding) {
            showFeedback(p, 'Necesitas ' + requiredHolding, 'error');
            return;
        }
    } else {
        if (p.holding) {
            showFeedback(p, 'Manos ocupadas', 'error');
            return;
        }
    }

    for (let ing in cost) {
        if (state.stock[ing] < cost[ing]) {
            showFeedback(p, 'Falta ' + ing, 'error');
            return;
        }
    }

    for (let ing in cost) {
        state.stock[ing] -= cost[ing];
    }

    p.holding = { id: resultId };
    updateHoldingIcons();
    renderStock();
    showFeedback(p, '¡' + resultId + '!', 'success');
}

function serveCustomer(p, customer) {
    if (!p.holding) return;

    if (customer.recipe.id === p.holding.id) {
        completeOrder(p, customer);
    } else {
        showFeedback(p, 'Pedido incorrecto', 'error');
    }
}

function completeOrder(p, customer) {
    const qualityMult = 1 + (state.upgrades.quality * 0.2);
    const price = Math.floor(customer.recipe.price * qualityMult);

    state.money += price;
    currentDayEarnings += price;
    currentDayCustomers++;
    state.reputation = Math.min(100, state.reputation + 1);
    state.totalSales = (state.totalSales || 0) + 1;

    p.holding = null;
    updateHoldingIcons();
    updateStatsUI();
    showFeedback(p, `+${price} monedas`, 'success');

    customer.state = 'leaving';
    customer.el.querySelector('.bubble').remove();

    checkAchievements(state, { type: 'sale' });
    saveGame(state);
}

// --- IA CLIENTES ---
function spawnCustomer() {
    const maxCustomers = 2 + state.upgrades.capacity + (gameMode === 'multi' ? 2 : 0);
    if (customers.length >= maxCustomers) return;

    const freeTable = findFreeTable();
    if (!freeTable) {
        showFeedback(players[0], "¡Sin sitio!", "error"); // Feedback to P1 default
        state.reputation = Math.max(0, state.reputation - 1);
        updateStatsUI();
        return;
    }

    const recipe = CONFIG.recipes[Math.floor(Math.random() * CONFIG.recipes.length)];
    const variant = Math.floor(Math.random() * 4) + 1;
    const patience = 40 + (state.upgrades.speed * 5);

    const customer = {
        id: Date.now(),
        x: 0,
        y: 8,
        targetX: freeTable.x,
        targetY: freeTable.y,
        tableX: freeTable.x,
        tableY: freeTable.y,
        recipe: recipe,
        patience: patience,
        maxPatience: patience,
        state: 'entering',
        el: createEntity(`customer customer-${variant}`, 0, 8)
    };

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerText = '...';
    customer.el.appendChild(bubble);

    customers.push(customer);
}

function findFreeTable() {
    const tables = [];
    for (let y = 0; y < CONFIG.mapHeight; y++) {
        for (let x = 0; x < CONFIG.mapWidth; x++) {
            if (MAP[y][x] === 3) {
                const occupied = customers.some(c => c.tableX === x && c.tableY === y);
                if (!occupied) tables.push({ x, y });
            }
        }
    }
    if (tables.length === 0) return null;
    return tables[Math.floor(Math.random() * tables.length)];
}

function updateCustomers(dt) {
    customers.forEach((c, idx) => {
        let targetX = c.targetX;
        let targetY = c.targetY;

        if (c.state === 'entering') {
            if (distance(c.x, c.y, targetX, targetY) < 0.1) {
                c.state = 'ordering';
                c.el.querySelector('.bubble').innerText = c.recipe.icon;
            }
        } else if (c.state === 'leaving') {
            targetX = 0; targetY = 9;
            if (distance(c.x, c.y, targetX, targetY) < 0.5) {
                c.el.remove();
                customers.splice(idx, 1);
                return;
            }
        }

        const dx = targetX - c.x;
        const dy = targetY - c.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 0.05) {
            const moveSpeed = 0.003 * dt;
            c.x += (dx / dist) * moveSpeed;
            c.y += (dy / dist) * moveSpeed;
        }

        updateEntityPosition(c);

        if (c.state === 'ordering') {
            c.patience -= dt / 1000;
            if (c.patience <= 0) {
                c.state = 'leaving';
                c.el.querySelector('.bubble').innerText = '😡';
                state.reputation = Math.max(0, state.reputation - 3);
                updateStatsUI();
                showFeedback(players[0], 'Cliente se fue', 'error');
            }
        }
    });
}

function distance(x1, y1, x2, y2) {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

// --- RENDERIZADO ---
function renderMap() {
    const world = document.getElementById('game-world');
    world.innerHTML = '';

    for (let y = 0; y < CONFIG.mapHeight; y++) {
        for (let x = 0; x < CONFIG.mapWidth; x++) {
            const tile = MAP[y][x];
            if (tile === 0) continue;

            const el = document.createElement('div');
            el.style.left = `${x * CONFIG.tileSize}px`;
            el.style.top = `${y * CONFIG.tileSize}px`;

            if (tile === 1) el.className = 'wall-tile';
            else if (tile === 2) el.className = 'counter-tile';
            else if (tile === 3) el.className = 'table-tile';
            else if (tile === 10) el.className = 'machine machine-coffee';
            else if (tile === 11) el.className = 'machine machine-milk';
            else if (tile === 12) el.className = 'machine machine-sugar';
            else if (tile === 13) el.className = 'machine machine-pastry';
            else if (tile === 14) el.className = 'machine machine-trash';

            world.appendChild(el);
        }
    }
}

function createEntity(className, x, y) {
    const el = document.createElement('div');
    el.className = `entity ${className}`;
    document.getElementById('game-world').appendChild(el);
    updateEntityPosition({ x, y, el });
    return el;
}

function updateEntityPosition(entity) {
    if (entity.el) {
        entity.el.style.left = `${entity.x * CONFIG.tileSize}px`;
        entity.el.style.top = `${entity.y * CONFIG.tileSize}px`;
        entity.el.style.zIndex = Math.floor(entity.y * 10);
    }
}

function updateHoldingIcons() {
    players.forEach(p => {
        let icon = p.el.querySelector('.holding-icon');
        if (!p.holding) {
            if (icon) icon.remove();
            return;
        }

        if (!icon) {
            icon = document.createElement('div');
            icon.className = 'holding-icon';
            p.el.appendChild(icon);
        }

        let itemIcon = '?';
        const recipe = CONFIG.recipes.find(r => r.id === p.holding.id);
        if (recipe) {
            itemIcon = recipe.icon;
        } else {
            const ing = CONFIG.ingredients[p.holding.id];
            if (ing) itemIcon = ing.icon;
        }

        icon.innerText = itemIcon;
    });
}

function showFeedback(p, text, type) {
    const el = document.createElement('div');
    el.className = 'feedback-msg';
    el.innerText = text;
    el.style.color = type === 'error' ? '#f44336' : type === 'success' ? '#4caf50' : '#fff';
    el.style.left = `${p.x * CONFIG.tileSize}px`;
    el.style.top = `${p.y * CONFIG.tileSize}px`;
    document.getElementById('game-world').appendChild(el);
    setTimeout(() => el.remove(), 1000);
}

// --- UI & MODALS ---
function updateUI() {
    updateStatsUI();
    renderStock();
    renderUpgrades();
    updateSaveCodeDisplay(state);
}

function updateStatsUI() {
    document.getElementById('stat-money').innerText = `💰 ${state.money}`;
    document.getElementById('stat-reputation').innerText = `⭐ ${state.reputation}`;
    document.getElementById('stat-day').innerText = `Día: ${state.day}`;
}

function renderStock() {
    const list = document.getElementById('stock-list');
    list.innerHTML = '';
    for (let [item, price] of Object.entries(CONFIG.stockPrices)) {
        const qty = state.stock[item];
        const div = document.createElement('div');
        div.className = 'stock-item';
        const name = CONFIG.ingredients[item] ? CONFIG.ingredients[item].name : capitalize(item);
        div.innerHTML = `
            <div class="stock-info"><span class="item-name">${name}: ${qty}</span><span class="item-cost">Coste: ${price}</span></div>
            <button class="buy-btn" onclick="buyStock('${item}')" ${state.money < price ? 'disabled' : ''}>+1</button>
        `;
        list.appendChild(div);
    }
}

function buyStock(item) {
    const price = CONFIG.stockPrices[item];
    if (state.money >= price) {
        state.money -= price;
        state.stock[item]++;
        updateStatsUI();
        renderStock();
        saveGame(state);
    }
}

function renderUpgrades() {
    const list = document.getElementById('upgrades-list');
    list.innerHTML = '';
    CONFIG.upgrades.forEach(upg => {
        const currentLevel = state.upgrades[upg.id];
        if (currentLevel >= upg.max) return;
        const cost = Math.floor(upg.baseCost * Math.pow(upg.costMult, currentLevel - 1));
        const div = document.createElement('div');
        div.className = 'upgrade-item';
        div.innerHTML = `
            <div class="upgrade-info"><span class="item-name">${upg.name} (Nvl ${currentLevel})</span><span class="item-cost">${upg.desc}</span><span class="item-cost">Precio: ${cost}</span></div>
            <button class="buy-btn" onclick="buyUpgrade('${upg.id}', ${cost})" ${state.money < cost ? 'disabled' : ''}>Mejorar</button>
        `;
        list.appendChild(div);
    });
}

function buyUpgrade(id, cost) {
    if (state.money >= cost) {
        state.money -= cost;
        state.upgrades[id]++;
        updateStatsUI();
        renderUpgrades();
        saveGame(state);
        showFeedback(players[0], "¡Mejora comprada!", "success");
    }
}

// --- RESTORED FUNCTIONS ---
function renderHistory() {
    const chart = document.getElementById('history-chart');
    if (!chart) return;
    chart.innerHTML = '';

    if (state.history.length === 0) {
        chart.innerHTML = '<p style="margin:auto; color:#666;">Sin datos aún</p>';
        return;
    }

    const maxEarnings = Math.max(...state.history.map(h => h.earnings), 10);

    state.history.forEach(h => {
        const bar = document.createElement('div');
        bar.className = 'chart-bar';
        const height = (h.earnings / maxEarnings) * 100;
        bar.style.height = `${height}%`;
        bar.setAttribute('data-value', `Día ${h.day}: $${h.earnings}`);
        chart.appendChild(bar);
    });
}

function renderAchievements() {
    const list = document.getElementById('achievements-list');
    if (!list) return;
    list.innerHTML = '';

    ACHIEVEMENTS.forEach(ach => {
        const unlocked = state.achievements.includes(ach.id);
        const div = document.createElement('div');
        div.className = `achievement-item ${unlocked ? 'unlocked' : 'locked'}`;
        div.style.padding = '10px';
        div.style.marginBottom = '5px';
        div.style.border = '1px solid #ddd';
        div.style.borderRadius = '5px';
        div.style.opacity = unlocked ? '1' : '0.5';
        div.style.backgroundColor = unlocked ? '#e8f5e9' : '#f5f5f5';

        div.innerHTML = `
            <div style="font-weight:bold;">${ach.title} ${unlocked ? '✅' : '🔒'}</div>
            <div style="font-size:0.9rem;">${ach.desc}</div>
        `;
        list.appendChild(div);
    });
}

function endDay() {
    isDayActive = false;
    cancelAnimationFrame(gameLoopId);
    state.history.push({ day: state.day, earnings: currentDayEarnings });
    state.day++;
    saveGame(state);
    document.getElementById('day-earnings').innerText = currentDayEarnings;
    document.getElementById('day-customers').innerText = currentDayCustomers;
    showModal('end-day-modal');
    document.getElementById('start-day-btn').disabled = false;
    renderHistory();
    checkAchievements(state);
}

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// Make globally available for HTML onclick
window.showModal = function (id) {
    document.getElementById(id).classList.add('active');
    if (id === 'history-modal') renderHistory();
    if (id === 'achievements-modal') renderAchievements();
};
window.closeModal = function (id) { document.getElementById(id).classList.remove('active'); };
window.startDay = startDay;
window.buyStock = buyStock;
window.buyUpgrade = buyUpgrade;
window.resetGame = resetGame;
window.startGame = startGame;
window.loadFromCode = loadFromCode;

init();
