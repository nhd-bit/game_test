// 游戏配置
const CONFIG = {
    MAX_SLOTS: 7, // 底部槽位最大数量
    LAYERS: 4, // 层数
    CARDS_PER_TYPE: 3, // 每种卡片类型的数量（需要3个相同才能消除）
    CARD_TYPES: ['🐑', '🐶', '🐱', '🐰', '🐼', '🐨', '🐯', '🦁', '🐸', '🐷', '🐮', '🐴', '🦄', '🐝', '🦋'], // 卡片类型
};

// 游戏状态
let gameState = {
    cards: [], // 所有卡片
    bottomSlots: [], // 底部槽位
    moves: 0, // 步数
    level: 1, // 关卡
    history: [], // 历史记录（用于撤销）
    gameOver: false,
};

// 初始化游戏
function initGame() {
    gameState = {
        cards: [],
        bottomSlots: [],
        moves: 0,
        level: 1,
        history: [],
        gameOver: false,
    };
    
    // 创建底部槽位
    createBottomSlots();
    
    // 生成卡片
    generateCards();
    
    // 渲染游戏
    renderGame();
    
    // 更新UI
    updateUI();
    
    // 隐藏弹窗
    document.getElementById('gameOverModal').classList.remove('show');
}

// 创建底部槽位
function createBottomSlots() {
    const bottomSlotsContainer = document.getElementById('bottomSlots');
    bottomSlotsContainer.innerHTML = '';
    gameState.bottomSlots = [];
    
    for (let i = 0; i < CONFIG.MAX_SLOTS; i++) {
        const slot = document.createElement('div');
        slot.className = 'slot';
        slot.dataset.index = i;
        bottomSlotsContainer.appendChild(slot);
        gameState.bottomSlots.push(null);
    }
}

// 生成卡片
function generateCards() {
    const totalCards = CONFIG.CARD_TYPES.length * CONFIG.CARDS_PER_TYPE;
    const cardTypes = [];
    
    // 为每种类型生成3张卡片
    CONFIG.CARD_TYPES.forEach(type => {
        for (let i = 0; i < CONFIG.CARDS_PER_TYPE; i++) {
            cardTypes.push(type);
        }
    });
    
    // 打乱顺序
    shuffleArray(cardTypes);
    
    // 创建卡片对象，使用更随机的布局
    gameState.cards = cardTypes.map((type, index) => {
        const layer = Math.floor(Math.random() * CONFIG.LAYERS);
        const cardsInLayer = Math.floor(totalCards / CONFIG.LAYERS);
        const positionInLayer = index % cardsInLayer;
        
        // 更随机的x, y位置，但保持在合理范围内
        const cols = 8;
        const rows = Math.ceil(cardsInLayer / cols);
        const col = positionInLayer % cols;
        const row = Math.floor(positionInLayer / cols);
        
        // 添加一些随机偏移，让卡片有重叠效果
        const offsetX = (Math.random() - 0.5) * 20;
        const offsetY = (Math.random() - 0.5) * 20;
        
        return {
            id: index,
            type: type,
            layer: layer,
            x: col * 70 + 30 + offsetX,
            y: row * 70 + 30 + offsetY + layer * 5, // 层级越高，稍微下移
            visible: true,
            blocked: false,
        };
    });
    
    // 计算哪些卡片被遮挡
    updateCardVisibility();
}

// 更新卡片可见性（检查是否被遮挡）
function updateCardVisibility() {
    gameState.cards.forEach(card => {
        if (!card.visible) {
            card.blocked = true;
            return;
        }
        
        // 检查是否有其他卡片在同一位置但层级更高
        const blocking = gameState.cards.some(other => {
            if (other.id === card.id || !other.visible) return false;
            if (other.layer <= card.layer) return false;
            
            // 更精确的重叠检测
            const distance = Math.sqrt(
                Math.pow(other.x - card.x, 2) + Math.pow(other.y - card.y, 2)
            );
            // 如果距离小于卡片大小的一半，认为被遮挡
            return distance < 35;
        });
        
        card.blocked = blocking;
    });
}

// 渲染游戏
function renderGame() {
    const gameArea = document.getElementById('gameArea');
    gameArea.innerHTML = '';
    
    // 按层级排序，先渲染底层
    const sortedCards = [...gameState.cards]
        .filter(card => card.visible)
        .sort((a, b) => a.layer - b.layer);
    
    sortedCards.forEach(card => {
        const cardElement = document.createElement('div');
        cardElement.className = 'card';
        if (card.blocked) cardElement.classList.add('blocked');
        cardElement.textContent = card.type;
        cardElement.dataset.id = card.id;
        cardElement.style.left = card.x + 'px';
        cardElement.style.top = card.y + 'px';
        cardElement.style.position = 'absolute';
        cardElement.style.zIndex = card.layer;
        
        if (!card.blocked) {
            cardElement.addEventListener('click', () => handleCardClick(card.id));
        }
        
        gameArea.appendChild(cardElement);
    });
    
    // 渲染底部槽位
    renderBottomSlots();
}

// 渲染底部槽位
function renderBottomSlots() {
    const slots = document.querySelectorAll('.slot');
    slots.forEach((slot, index) => {
        slot.className = 'slot';
        if (gameState.bottomSlots[index]) {
            slot.textContent = gameState.bottomSlots[index];
            slot.classList.add('filled');
            if (index === CONFIG.MAX_SLOTS - 1 && gameState.bottomSlots[index]) {
                slot.classList.add('full');
            }
            // 添加点击事件，可以点击槽位来移除卡片（如果底部有3个相同的）
            slot.style.cursor = 'pointer';
            slot.onclick = () => handleSlotClick(index);
        } else {
            slot.textContent = '';
            slot.style.cursor = 'default';
            slot.onclick = null;
        }
    });
}

// 处理槽位点击（手动触发消除，如果底部有3个相同的）
function handleSlotClick(slotIndex) {
    if (gameState.gameOver) return;
    
    const slotValue = gameState.bottomSlots[slotIndex];
    if (!slotValue) return;
    
    // 找到所有相同类型的槽位
    const sameTypeSlots = [];
    gameState.bottomSlots.forEach((value, index) => {
        if (value === slotValue) {
            sameTypeSlots.push(index);
        }
    });
    
    // 如果有3个或以上相同的，消除它们
    if (sameTypeSlots.length >= 3) {
        saveHistory();
        
        // 移除前3个
        sameTypeSlots.slice(0, 3).forEach(index => {
            gameState.bottomSlots[index] = null;
        });
        
        // 将后面的卡片前移
        compactBottomSlots();
        
        // 检查游戏是否结束
        checkGameOver();
        
        renderGame();
        gameState.moves++;
        updateUI();
    }
}

// 压缩底部槽位（移除空位）
function compactBottomSlots() {
    const filled = gameState.bottomSlots.filter(slot => slot !== null);
    const empty = CONFIG.MAX_SLOTS - filled.length;
    gameState.bottomSlots = [...filled, ...Array(empty).fill(null)];
}

// 处理卡片点击
function handleCardClick(cardId) {
    if (gameState.gameOver) return;
    
    const card = gameState.cards.find(c => c.id === cardId);
    if (!card || !card.visible || card.blocked) return;
    
    // 保存历史记录
    saveHistory();
    
    // 直接移动到底部槽位（羊了个羊的玩法：点击卡片直接移到底部）
    moveCardToBottom(card);
    
    // 更新可见性（移除卡片后，被遮挡的卡片可能可以显示了）
    updateCardVisibility();
    
    // 检查底部槽位是否有3个相同的可以消除
    checkBottomSlotsForMatch();
    
    // 检查游戏是否结束
    checkGameOver();
    
    // 重新渲染
    renderGame();
    
    gameState.moves++;
    updateUI();
}

// 移动卡片到底部槽位
function moveCardToBottom(card) {
    // 找到第一个空槽位
    const emptySlotIndex = gameState.bottomSlots.findIndex(slot => slot === null);
    
    // 如果槽位已满，游戏失败
    if (emptySlotIndex === -1) {
        gameState.gameOver = true;
        showGameOver(false, '槽位已满，游戏失败！');
        return;
    }
    
    // 将卡片移到底部槽位
    gameState.bottomSlots[emptySlotIndex] = card.type;
    card.visible = false;
}

// 检查底部槽位是否有匹配（3个相同的）
function checkBottomSlotsForMatch() {
    // 按类型分组
    const slotsByType = {};
    gameState.bottomSlots.forEach((value, index) => {
        if (value) {
            if (!slotsByType[value]) {
                slotsByType[value] = [];
            }
            slotsByType[value].push(index);
        }
    });
    
    // 检查是否有3个或以上相同的
    for (const type in slotsByType) {
        if (slotsByType[type].length >= 3) {
            // 自动消除前3个
            slotsByType[type].slice(0, 3).forEach(index => {
                gameState.bottomSlots[index] = null;
            });
            
            // 压缩槽位
            compactBottomSlots();
            
            // 继续检查（可能有多个匹配）
            checkBottomSlotsForMatch();
            return;
        }
    }
}


// 检查游戏是否结束
function checkGameOver() {
    const visibleCards = gameState.cards.filter(c => c.visible);
    
    // 如果所有卡片都消除了，游戏胜利
    if (visibleCards.length === 0) {
        gameState.gameOver = true;
        showGameOver(true, `恭喜通关！步数: ${gameState.moves}`);
        return;
    }
    
    // 检查是否还有可点击的卡片
    const clickableCards = visibleCards.filter(c => !c.blocked);
    if (clickableCards.length === 0) {
        // 检查底部槽位是否还有空间
        const emptySlots = gameState.bottomSlots.filter(slot => slot === null).length;
        if (emptySlots === 0) {
            gameState.gameOver = true;
            showGameOver(false, '没有可移动的卡片，游戏失败！');
        }
    }
}

// 显示游戏结束弹窗
function showGameOver(won, message) {
    const modal = document.getElementById('gameOverModal');
    const title = document.getElementById('gameOverTitle');
    const msg = document.getElementById('gameOverMessage');
    
    title.textContent = won ? '🎉 恭喜通关！' : '😢 游戏失败';
    msg.textContent = message;
    modal.classList.add('show');
}

// 保存历史记录（用于撤销）
function saveHistory() {
    gameState.history.push({
        cards: JSON.parse(JSON.stringify(gameState.cards)),
        bottomSlots: [...gameState.bottomSlots],
        moves: gameState.moves,
    });
    
    // 只保留最近10条历史记录
    if (gameState.history.length > 10) {
        gameState.history.shift();
    }
}

// 撤销操作
function undo() {
    if (gameState.history.length === 0 || gameState.gameOver) return;
    
    const lastState = gameState.history.pop();
    gameState.cards = lastState.cards;
    gameState.bottomSlots = lastState.bottomSlots;
    gameState.moves = lastState.moves;
    
    updateCardVisibility();
    renderGame();
    updateUI();
}

// 提示功能
function showHint() {
    const visibleCards = gameState.cards.filter(c => c.visible && !c.blocked);
    
    // 按类型分组
    const cardsByType = {};
    visibleCards.forEach(card => {
        if (!cardsByType[card.type]) {
            cardsByType[card.type] = [];
        }
        cardsByType[card.type].push(card);
    });
    
    // 找到有3个或以上的类型
    const availableTypes = Object.keys(cardsByType).filter(
        type => cardsByType[type].length >= 3
    );
    
    if (availableTypes.length > 0) {
        const hintType = availableTypes[0];
        const hintCards = cardsByType[hintType].slice(0, 3);
        
        // 高亮提示卡片
        hintCards.forEach(card => {
            const cardElement = document.querySelector(`[data-id="${card.id}"]`);
            if (cardElement) {
                cardElement.style.animation = 'hintPulse 1s ease-in-out 3';
            }
        });
        
        // 添加提示动画
        if (!document.getElementById('hintStyle')) {
            const style = document.createElement('style');
            style.id = 'hintStyle';
            style.textContent = `
                @keyframes hintPulse {
                    0%, 100% { transform: scale(1); box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2); }
                    50% { transform: scale(1.2); box-shadow: 0 8px 20px rgba(245, 87, 108, 0.8); }
                }
            `;
            document.head.appendChild(style);
        }
    } else {
        alert('没有可消除的组合！');
    }
}

// 更新UI
function updateUI() {
    document.getElementById('moves').textContent = gameState.moves;
    document.getElementById('level').textContent = gameState.level;
}

// 工具函数：打乱数组
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

// 事件监听
document.getElementById('newGameBtn').addEventListener('click', initGame);
document.getElementById('restartBtn').addEventListener('click', initGame);
document.getElementById('undoBtn').addEventListener('click', undo);
document.getElementById('hintBtn').addEventListener('click', showHint);

// 初始化游戏
initGame();