const STORAGE_KEY = 'coffee_tycoon_save_v1';

const defaultState = {
    money: 50,
    day: 1,
    reputation: 10,
    stock: {
        coffee: 10,
        milk: 10,
        sugar: 10,
        pastry: 5
    },
    upgrades: {
        capacity: 1,
        speed: 1,
        quality: 1
    },
    history: [],
    achievements: [],
    totalSales: 0
};

function saveGame(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    updateSaveCodeDisplay(state);
}

function loadGame() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        return { ...defaultState, ...JSON.parse(saved) };
    }
    return JSON.parse(JSON.stringify(defaultState));
}

function resetGame() {
    if (confirm("¿Estás seguro de que quieres borrar todo el progreso?")) {
        localStorage.removeItem(STORAGE_KEY);
        location.reload();
    }
}

// Save Code System
function generateSaveCode(state) {
    // Compress essential state
    const data = {
        m: state.money,
        d: state.day,
        r: state.reputation,
        s: Object.values(state.stock),
        u: Object.values(state.upgrades),
        ts: state.totalSales,
        a: state.achievements
    };
    return btoa(JSON.stringify(data));
}

function loadFromCode(code) {
    try {
        const decoded = JSON.parse(atob(code));
        const newState = JSON.parse(JSON.stringify(defaultState));

        newState.money = decoded.m;
        newState.day = decoded.d;
        newState.reputation = decoded.r;

        // Restore stock
        const stockKeys = Object.keys(newState.stock);
        decoded.s.forEach((val, i) => newState.stock[stockKeys[i]] = val);

        // Restore upgrades
        const upgradeKeys = Object.keys(newState.upgrades);
        decoded.u.forEach((val, i) => newState.upgrades[upgradeKeys[i]] = val);

        newState.totalSales = decoded.ts;
        newState.achievements = decoded.a || [];

        saveGame(newState);
        location.reload();
        return true;
    } catch (e) {
        alert("Código inválido");
        return false;
    }
}

function updateSaveCodeDisplay(state) {
    const code = generateSaveCode(state);
    const el = document.getElementById('save-code-display');
    if (el) el.value = code;
}
