const ACHIEVEMENTS = [
    { id: 'first_sale', title: 'Primer Café', desc: 'Sirve a tu primer cliente.', condition: (state, event) => event && event.type === 'sale' },
    { id: 'rich_100', title: 'Hucha Llena', desc: 'Acumula 100 monedas.', condition: (state) => state.money >= 100 },
    { id: 'rich_500', title: 'Magnate', desc: 'Acumula 500 monedas.', condition: (state) => state.money >= 500 },
    { id: 'day_5', title: 'Superviviente', desc: 'Llega al día 5.', condition: (state) => state.day >= 5 },
    { id: 'reputation_50', title: 'Local de Moda', desc: 'Alcanza 50 de reputación.', condition: (state) => state.reputation >= 50 },
    { id: 'sales_50', title: 'Barista Experto', desc: 'Sirve 50 pedidos en total.', condition: (state) => state.totalSales >= 50 }
];

function checkAchievements(state, event = null) {
    let changed = false;
    ACHIEVEMENTS.forEach(ach => {
        if (!state.achievements.includes(ach.id)) {
            if (ach.condition(state, event)) {
                state.achievements.push(ach.id);
                showAchievementNotification(ach.title);
                changed = true;
            }
        }
    });
    if (changed) saveGame(state);
}

function showAchievementNotification(title) {
    const container = document.getElementById('achievement-notifications');
    if (!container) return;

    const notif = document.createElement('div');
    notif.className = 'achievement-toast';
    notif.innerHTML = `<strong>¡Logro!</strong> ${title}`;
    container.appendChild(notif);

    setTimeout(() => {
        notif.style.opacity = '0';
        setTimeout(() => notif.remove(), 500);
    }, 3000);
}
