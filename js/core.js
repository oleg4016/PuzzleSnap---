'use strict';

/* Игровой движок PuzzleSnap.
   Детали объединяются в кластеры; каждый кластер кэшируется в offscreen-canvas,
   поэтому отрисовка большого числа деталей — это серия drawImage без пересборки клипов. */
const Puzzle = (function () {

    const MIN_SIZE = 2;
    const MAX_SIZE = 60;
    const BOARD_PADDING = 20;
    const GHOST_ALPHA = 0.3;
    const GHOST_BLUR = 8;
    const TRAY_BG = '#162032';
    const TRAY_TEXT = '#334155';

    let canvas, ctx, gameContainer;
    const ui = {};

    const state = {
        pieces: [],
        img: null,
        rows: 5,
        cols: 5,
        puzzleWidth: 0,
        puzzleHeight: 0,
        pieceWidth: 0,
        pieceHeight: 0,
        pad: 0,
        origin: { x: 0, y: 0 },
        pattern: null,
        isDragging: false,
        selectedPiece: null,
        offsetX: 0,
        offsetY: 0,
        dragStartX: 0,
        dragStartY: 0,
        startTime: 0,
        timerInterval: null,
        isTimerEnabled: true,
        isGameComplete: false,
        isGhostVisible: false,
        isGhostBlurred: true,
        isMagnetEnabled: true,
        isGlueEnabled: true,
        isRotationEnabled: false,
        layout: {
            boardX: 0, boardY: 0, boardW: 0, boardH: 0,
            trayX: 0, trayY: 0, trayW: 0, trayH: 0,
            totalW: 0, totalH: 0,
            isVertical: false
        }
    };

    const supportsCtxFilter = (() => {
        try {
            const test = document.createElement('canvas').getContext('2d');
            test.filter = 'blur(1px)';
            const ok = test.filter === 'blur(1px)';
            test.filter = 'none';
            return ok;
        } catch (e) {
            return false;
        }
    })();

    // --- Управление состоянием (вызывается из main.js) ---
    function mount(refs) {
        canvas = refs.canvas;
        ctx = canvas.getContext('2d');
        gameContainer = refs.container;
        ui.timerDisplay = refs.timerDisplay;
        ui.victoryModal = refs.victoryModal;
        ui.finalTime = refs.finalTime;
        state.pattern = PatternLib.getById(PatternLib.getActive()) || PatternLib.getById('jigsaw');
        attachEvents();
    }

    function setImage(img) {
        state.img = img;
    }

    function setPattern(id) {
        const p = PatternLib.getById(id);
        if (!p) return;
        state.pattern = p;
        PatternLib.setActive(id);
        if (state.img) initGame();
    }

    function setTimerEnabled(enabled) {
        state.isTimerEnabled = enabled;
        if (!enabled) clearInterval(state.timerInterval);
        else if (!state.isGameComplete) startTimer();
    }

    function toggleGhost() {
        state.isGhostVisible = !state.isGhostVisible;
        draw();
        return state.isGhostVisible;
    }

    function toggleBlur() {
        state.isGhostBlurred = !state.isGhostBlurred;
        if (state.isGhostVisible) draw();
        return state.isGhostBlurred;
    }

    function toggleMagnet() {
        state.isMagnetEnabled = !state.isMagnetEnabled;
        return state.isMagnetEnabled;
    }

    function toggleGlue() {
        state.isGlueEnabled = !state.isGlueEnabled;
        return state.isGlueEnabled;
    }

    function toggleRotation() {
        state.isRotationEnabled = !state.isRotationEnabled;
        if (!state.isRotationEnabled) {
            state.pieces.forEach(p => { p.rotation = 0; });
            draw();
        }
        return state.isRotationEnabled;
    }

    function getPatternId() {
        return state.pattern ? state.pattern.id : 'jigsaw';
    }

    // --- Изображение-заглушка (офлайн) ---
    function generatePlaceholder() {
        const c = document.createElement('canvas');
        c.width = 800;
        c.height = 600;
        const g = c.getContext('2d');
        const grad = g.createLinearGradient(0, 0, 800, 600);
        grad.addColorStop(0, '#6366f1');
        grad.addColorStop(0.5, '#8b5cf6');
        grad.addColorStop(1, '#f59e0b');
        g.fillStyle = grad;
        g.fillRect(0, 0, 800, 600);

        g.globalAlpha = 0.15;
        g.fillStyle = '#ffffff';
        for (let i = 0; i < 24; i++) {
            g.beginPath();
            g.arc(Math.random() * 800, Math.random() * 600, 20 + Math.random() * 60, 0, Math.PI * 2);
            g.fill();
        }
        g.globalAlpha = 1;

        g.fillStyle = 'rgba(255,255,255,0.95)';
        g.font = 'bold 52px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('PuzzleSnap', 400, 270);
        g.font = '22px sans-serif';
        g.fillText('Загрузите своё фото — кнопка 📁', 400, 330);
        return c;
    }

    // --- Чтение сложности ---
    function start(options) {
        const opts = options || {};
        state.rows = clampInt(opts.rows, MIN_SIZE, MAX_SIZE);
        state.cols = opts.cols ? clampInt(opts.cols, MIN_SIZE, MAX_SIZE) : 0;
        initGame();
    }

    function clampInt(value, min, max) {
        const n = parseInt(value, 10);
        if (isNaN(n)) return min;
        return Math.min(max, Math.max(min, n));
    }

    // --- Геометрия поля ---
    function calculateLayout() {
        const w = gameContainer.clientWidth;
        const h = gameContainer.clientHeight;
        const layout = state.layout;

        layout.totalW = w;
        layout.totalH = h;
        layout.isVertical = w < h;

        if (layout.isVertical) {
            layout.boardX = 0; layout.boardY = 0;
            layout.boardW = w; layout.boardH = h * 0.70;
            layout.trayX = 0; layout.trayY = h * 0.70;
            layout.trayW = w; layout.trayH = h * 0.30;
        } else {
            const traySize = Math.max(200, w * 0.25);
            layout.boardX = 0; layout.boardY = 0;
            layout.boardW = w - traySize; layout.boardH = h;
            layout.trayX = w - traySize; layout.trayY = 0;
            layout.trayW = traySize; layout.trayH = h;
        }
    }

    function getPuzzleOrigin() {
        return {
            x: state.layout.boardX + (state.layout.boardW - state.puzzleWidth) / 2,
            y: state.layout.boardY + (state.layout.boardH - state.puzzleHeight) / 2
        };
    }

    // --- Инициализация ---
    function initGame() {
        if (!state.img || !state.pattern) return;

        calculateLayout();
        canvas.width = state.layout.totalW;
        canvas.height = state.layout.totalH;

        const availW = state.layout.boardW - BOARD_PADDING * 2;
        const availH = state.layout.boardH - BOARD_PADDING * 2;
        const aspectRatio = state.img.width / state.img.height;

        if (state.cols === 0) {
            state.cols = Math.max(1, Math.round(state.rows * aspectRatio));
        }

        const scale = Math.min(availW / state.img.width, availH / state.img.height);
        state.puzzleWidth = state.img.width * scale;
        state.puzzleHeight = state.img.height * scale;

        state.pieceWidth = state.puzzleWidth / state.cols;
        state.pieceHeight = state.puzzleHeight / state.rows;
        state.pad = PatternLib.getPad(state.pattern, state.pieceWidth, state.pieceHeight);
        state.origin = getPuzzleOrigin();

        createClusters();
        scrambleClusters();

        state.isGameComplete = false;
        ui.victoryModal.classList.remove('visible');
        resetTimer();
        draw();
    }

    function createClusters() {
        // Генерируем сетку ячеек с замочками (для jigsaw).
        const cells = [];
        for (let y = 0; y < state.rows; y++) {
            for (let x = 0; x < state.cols; x++) {
                const idx = cells.length;
                const leftTab = x === 0 ? 0 : -cells[idx - 1].rightTab;
                const topTab = y === 0 ? 0 : -cells[idx - state.cols].bottomTab;
                cells.push({
                    col: x,
                    row: y,
                    rightTab: x === state.cols - 1 ? 0 : (Math.random() > 0.5 ? 1 : -1),
                    bottomTab: y === state.rows - 1 ? 0 : (Math.random() > 0.5 ? 1 : -1),
                    leftTab,
                    topTab
                });
            }
        }

        state.pieces = cells.map(cell => makeCluster([cell]));
    }

    function makeCluster(cells) {
        const cluster = {
            cells: cells,
            minCol: 0, minRow: 0, maxCol: 0, maxRow: 0,
            x: 0, y: 0,
            currentX: 0, currentY: 0,
            width: 0, height: 0,
            isLocked: false,
            rotation: 0,
            canvas: null
        };
        computeBounds(cluster);
        return cluster;
    }

    function computeBounds(cluster) {
        let minCol = Infinity, minRow = Infinity, maxCol = -Infinity, maxRow = -Infinity;
        cluster.cells.forEach(cell => {
            minCol = Math.min(minCol, cell.col);
            minRow = Math.min(minRow, cell.row);
            maxCol = Math.max(maxCol, cell.col);
            maxRow = Math.max(maxRow, cell.row);
        });
        cluster.minCol = minCol;
        cluster.minRow = minRow;
        cluster.maxCol = maxCol;
        cluster.maxRow = maxRow;
        cluster.width = (maxCol - minCol + 1) * state.pieceWidth;
        cluster.height = (maxRow - minRow + 1) * state.pieceHeight;
        cluster.x = state.origin.x + minCol * state.pieceWidth;
        cluster.y = state.origin.y + minRow * state.pieceHeight;
    }

    function scrambleClusters() {
        const { trayX, trayY, trayW, trayH, isVertical } = state.layout;
        const angles = [0, 90, 180, 270];
        state.pieces.forEach(p => {
            // Если вращение включено — разбрасываем детали в разные стороны (случайный угол).
            p.rotation = state.isRotationEnabled ? angles[Math.floor(Math.random() * angles.length)] : 0;
            const b = getBounds(p);
            p.currentX = trayX + Math.random() * Math.max(0, trayW - b.w);
            p.currentY = trayY + Math.random() * Math.max(0, trayH - b.h);
            if (!isVertical) p.currentX += 10;
            buildClusterCache(p);
        });
    }

    function rescuePieces() {
        if (state.isGameComplete) return;
        const { trayX, trayY, trayW, trayH } = state.layout;
        state.pieces.filter(p => !p.isLocked).forEach(p => {
            const b = getBounds(p);
            p.currentX = trayX + 20 + Math.random() * Math.max(0, trayW - b.w - 40);
            p.currentY = trayY + 20 + Math.random() * Math.max(0, trayH - b.h - 40);
        });
        draw();
    }

    // --- Кэш кластера (offscreen canvas) ---
    function buildClusterCache(cluster) {
        const pad = state.pad;
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(cluster.width + pad * 2));
        cv.height = Math.max(1, Math.round(cluster.height + pad * 2));
        const g = cv.getContext('2d');

        cluster.cells.forEach(cell => {
            const lx = pad + (cell.col - cluster.minCol) * state.pieceWidth;
            const ly = pad + (cell.row - cluster.minRow) * state.pieceHeight;
            g.save();
            addCellPath(g, cell, lx, ly);
            g.clip();
            drawCellImage(g, cell, lx, ly, pad);
            g.restore();
        });

        if (state.pattern.type === 'jigsaw') {
            cluster.cells.forEach(cell => {
                const lx = pad + (cell.col - cluster.minCol) * state.pieceWidth;
                const ly = pad + (cell.row - cluster.minRow) * state.pieceHeight;
                strokeExternalEdges(g, cluster, cell, lx, ly);
            });
        } else {
            cluster.cells.forEach(cell => {
                const lx = pad + (cell.col - cluster.minCol) * state.pieceWidth;
                const ly = pad + (cell.row - cluster.minRow) * state.pieceHeight;
                g.save();
                PatternLib.tracePath(g, state.pattern, lx, ly, state.pieceWidth, state.pieceHeight);
                g.strokeStyle = 'rgba(255,255,255,0.3)';
                g.lineWidth = 1;
                g.stroke();
                g.restore();
            });
        }

        cluster.canvas = cv;
    }

    function addCellPath(g, cell, x, y) {
        g.beginPath();
        if (state.pattern.type === 'jigsaw') {
            PatternLib.jigsawPath(g, x, y, state.pieceWidth, state.pieceHeight,
                cell.topTab, cell.rightTab, cell.bottomTab, cell.leftTab);
        } else {
            const pts = state.pattern.points;
            g.moveTo(x + pts[0][0] * state.pieceWidth, y + pts[0][1] * state.pieceHeight);
            for (let i = 1; i < pts.length; i++) {
                g.lineTo(x + pts[i][0] * state.pieceWidth, y + pts[i][1] * state.pieceHeight);
            }
            g.closePath();
        }
    }

    function drawCellImage(g, cell, lx, ly, pad) {
        const img = state.img;
        const sx = img.width / state.puzzleWidth;
        const sy = img.height / state.puzzleHeight;
        const logicX = cell.col * state.pieceWidth;
        const logicY = cell.row * state.pieceHeight;
        g.drawImage(
            img,
            logicX * sx - pad * sx,
            logicY * sy - pad * sy,
            (state.pieceWidth + pad * 2) * sx,
            (state.pieceHeight + pad * 2) * sy,
            lx - pad,
            ly - pad,
            state.pieceWidth + pad * 2,
            state.pieceHeight + pad * 2
        );
    }

    function strokeExternalEdges(g, cluster, cell, x, y) {
        const w = state.pieceWidth;
        const h = state.pieceHeight;
        const hasNeighbor = (dc, dr) =>
            cluster.cells.some(o => o.col === cell.col + dc && o.row === cell.row + dr);

        const edges = [];
        if (!hasNeighbor(0, -1)) edges.push(['top', cell.topTab]);
        if (!hasNeighbor(1, 0)) edges.push(['right', cell.rightTab]);
        if (!hasNeighbor(0, 1)) edges.push(['bottom', cell.bottomTab]);
        if (!hasNeighbor(-1, 0)) edges.push(['left', cell.leftTab]);

        const styles = ['rgba(0,0,0,0.3)', 'rgba(255,255,255,0.4)'];
        styles.forEach(style => {
            edges.forEach(pair => {
                g.beginPath();
                PatternLib.edgePath(g, x, y, w, h, pair[0], pair[1]);
                g.strokeStyle = style;
                g.lineWidth = 1;
                g.stroke();
            });
        });
    }

    // --- Отрисовка ---
    let rafId = null;
    function scheduleDraw() {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
            rafId = null;
            draw();
        });
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawTray();

        // После победы показываем только чистую картинку без линий пазла.
        if (state.isGameComplete) {
            ctx.drawImage(state.img, state.origin.x, state.origin.y, state.puzzleWidth, state.puzzleHeight);
            return;
        }

        drawBoardFrameAndGhost();
        drawClusters();
    }

    function drawTray() {
        const { trayX, trayY, trayW, trayH } = state.layout;
        ctx.fillStyle = TRAY_BG;
        ctx.fillRect(trayX, trayY, trayW, trayH);
        ctx.save();
        ctx.fillStyle = TRAY_TEXT;
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('КАРМАН', trayX + trayW / 2, trayY + trayH / 2);
        ctx.restore();
    }

    function drawBoardFrameAndGhost() {
        const origin = state.origin;
        ctx.save();
        ctx.strokeStyle = TRAY_TEXT;
        ctx.lineWidth = 2;
        ctx.strokeRect(origin.x, origin.y, state.puzzleWidth, state.puzzleHeight);

        if (state.isGhostVisible) {
            ctx.globalAlpha = GHOST_ALPHA;
            if (state.isGhostBlurred && supportsCtxFilter) {
                ctx.filter = 'blur(' + GHOST_BLUR + 'px)';
            }
            ctx.drawImage(state.img, origin.x, origin.y, state.puzzleWidth, state.puzzleHeight);
        }
        ctx.restore();
    }

    function drawClusters() {
        for (const cluster of state.pieces) {
            if (cluster !== state.selectedPiece) drawCluster(cluster);
        }

        if (state.selectedPiece) {
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = 15;
            ctx.shadowOffsetX = 5;
            ctx.shadowOffsetY = 5;
            drawCluster(state.selectedPiece);
            ctx.restore();
        }
    }

    function drawCluster(cluster) {
        if (!cluster.canvas) buildClusterCache(cluster);
        const pad = state.pad;
        if (!cluster.rotation) {
            ctx.drawImage(cluster.canvas, cluster.currentX - pad, cluster.currentY - pad);
            return;
        }
        const cx = cluster.currentX + cluster.width / 2;
        const cy = cluster.currentY + cluster.height / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(cluster.rotation * Math.PI / 180);
        ctx.drawImage(cluster.canvas, -(cluster.width / 2) - pad, -(cluster.height / 2) - pad);
        ctx.restore();
    }

    // Ограничивающий прямоугольник с учётом поворота (для попадания).
    function getBounds(cluster) {
        const r = ((cluster.rotation % 360) + 360) % 360;
        if (r === 90 || r === 270) {
            return {
                x: cluster.currentX + (cluster.width - cluster.height) / 2,
                y: cluster.currentY + (cluster.height - cluster.width) / 2,
                w: cluster.height,
                h: cluster.width
            };
        }
        return { x: cluster.currentX, y: cluster.currentY, w: cluster.width, h: cluster.height };
    }

    // --- Ввод ---
    function getMousePos(evt) {
        const rect = canvas.getBoundingClientRect();
        const touch = evt.touches && evt.touches[0];
        const clientX = touch ? touch.clientX : evt.clientX;
        const clientY = touch ? touch.clientY : evt.clientY;
        return { x: clientX - rect.left, y: clientY - rect.top };
    }

    function onDown(e) {
        if (state.isGameComplete) return;
        if (e.target === canvas) e.preventDefault();
        const pos = getMousePos(e);

        for (let i = state.pieces.length - 1; i >= 0; i--) {
            const p = state.pieces[i];
            if (p.isLocked) continue;
            const b = getBounds(p);
            if (pos.x > b.x && pos.x < b.x + b.w &&
                pos.y > b.y && pos.y < b.y + b.h) {
                state.selectedPiece = p;
                state.isDragging = true;
                state.offsetX = pos.x - (p.currentX + p.width / 2);
                state.offsetY = pos.y - (p.currentY + p.height / 2);
                state.dragStartX = p.currentX;
                state.dragStartY = p.currentY;
                state.pieces.splice(i, 1);
                state.pieces.push(p);
                draw();
                return;
            }
        }
    }

    function onMove(e) {
        if (!state.isDragging || !state.selectedPiece) return;
        e.preventDefault();
        const pos = getMousePos(e);
        const piece = state.selectedPiece;
        piece.currentX = pos.x - state.offsetX - piece.width / 2;
        piece.currentY = pos.y - state.offsetY - piece.height / 2;
        scheduleDraw();
    }

    function onUp() {
        if (!state.isDragging || !state.selectedPiece) return;
        state.isDragging = false;
        const piece = state.selectedPiece;

        const moved = Math.hypot(piece.currentX - state.dragStartX, piece.currentY - state.dragStartY);

        // Быстрый клик без движения — поворот (если вращение включено).
        if (state.isRotationEnabled && moved < 6) {
            state.selectedPiece = null;
            rotateCluster(piece);
            return;
        }

        const lockSnap = state.isMagnetEnabled ? state.pieceWidth * 0.3 : state.pieceWidth * 0.05;
        const inTray = isInTray(piece);

        // Повёрнутая деталь не может зафиксироваться — сначала верните её в исходное положение.
        if (!inTray && piece.rotation === 0) {
            if (state.isGlueEnabled) tryMerge(piece);

            const dist = Math.hypot(piece.currentX - piece.x, piece.currentY - piece.y);
            if (dist < lockSnap && !piece.isLocked) lockCluster(piece);
        }

        state.selectedPiece = null;
        draw();
    }

    function rotateCluster(cluster) {
        cluster.rotation = (cluster.rotation + 90) % 360;
        draw();
    }

    function isInTray(piece) {
        const cx = piece.currentX + piece.width / 2;
        const cy = piece.currentY + piece.height / 2;
        return (
            cx > state.layout.trayX &&
            cx < state.layout.trayX + state.layout.trayW &&
            cy > state.layout.trayY &&
            cy < state.layout.trayY + state.layout.trayH
        );
    }

    function areAdjacent(a, b) {
        for (const ca of a.cells) {
            for (const cb of b.cells) {
                if (Math.abs(ca.col - cb.col) + Math.abs(ca.row - cb.row) === 1) return true;
            }
        }
        return false;
    }

    function tryMerge(piece) {
        const snap = state.pieceWidth * 0.4;
        for (const other of state.pieces) {
            if (other === piece) continue;
            if (!areAdjacent(piece, other)) continue;
            const dx = (other.minCol - piece.minCol) * state.pieceWidth;
            const dy = (other.minRow - piece.minRow) * state.pieceHeight;
            if (Math.abs((other.currentX - piece.currentX) - dx) < snap &&
                Math.abs((other.currentY - piece.currentY) - dy) < snap) {
                mergeClusters(piece, other);
                return;
            }
        }
    }

    function mergeClusters(a, b) {
        const wasLocked = a.isLocked || b.isLocked;
        const oldMinCol = a.minCol;
        const oldMinRow = a.minRow;

        a.cells = a.cells.concat(b.cells);
        const bi = state.pieces.indexOf(b);
        if (bi > -1) state.pieces.splice(bi, 1);

        computeBounds(a);
        a.currentX -= (oldMinCol - a.minCol) * state.pieceWidth;
        a.currentY -= (oldMinRow - a.minRow) * state.pieceHeight;

        if (wasLocked) {
            a.isLocked = true;
            a.currentX = a.x;
            a.currentY = a.y;
        }
        buildClusterCache(a);

        if (a.isLocked) checkVictory();
    }

    function lockCluster(piece) {
        if (piece.isLocked) return;
        piece.isLocked = true;
        piece.currentX = piece.x;
        piece.currentY = piece.y;
        checkVictory();
    }

    // --- Таймер ---
    function startTimer() {
        if (!state.isTimerEnabled) return;
        state.startTime = Date.now();
        clearInterval(state.timerInterval);
        state.timerInterval = setInterval(() => {
            const delta = Math.floor((Date.now() - state.startTime) / 1000);
            const m = Math.floor(delta / 60).toString().padStart(2, '0');
            const s = (delta % 60).toString().padStart(2, '0');
            ui.timerDisplay.textContent = m + ':' + s;
        }, 1000);
    }

    function resetTimer() {
        clearInterval(state.timerInterval);
        ui.timerDisplay.textContent = '00:00';
        if (state.isTimerEnabled) startTimer();
    }

    // --- Победа / скриншот ---
    function checkVictory() {
        if (state.isGameComplete) return;
        if (!state.pieces.every(p => p.isLocked)) return;

        state.isGameComplete = true;
        clearInterval(state.timerInterval);
        draw();

        ui.finalTime.textContent = ui.timerDisplay.textContent;
        setTimeout(() => ui.victoryModal.classList.add('visible'), 500);
    }

    function restart() {
        initGame();
    }

    function closeModal() {
        ui.victoryModal.classList.remove('visible');
    }

    function downloadScreenshot() {
        const wasVisible = ui.victoryModal.classList.contains('visible');
        ui.victoryModal.classList.remove('visible');

        if (state.isGameComplete) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(state.img, state.origin.x, state.origin.y, state.puzzleWidth, state.puzzleHeight);
        } else {
            draw();
        }

        const link = document.createElement('a');
        link.download = 'puzzle-snap-' + Date.now() + '.png';
        link.href = canvas.toDataURL();
        link.click();

        if (wasVisible) {
            draw();
            setTimeout(() => ui.victoryModal.classList.add('visible'), 500);
        }
    }

    // --- События ---
    function attachEvents() {
        canvas.addEventListener('mousedown', onDown);
        canvas.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);

        canvas.addEventListener('touchstart', onDown, { passive: false });
        canvas.addEventListener('touchmove', onMove, { passive: false });
        window.addEventListener('touchend', onUp);

        canvas.addEventListener('contextmenu', e => {
            e.preventDefault();
            if (state.isRotationEnabled && state.selectedPiece) rotateCluster(state.selectedPiece);
        });

        window.addEventListener('keydown', e => {
            const key = (e.key || '').toLowerCase();
            if ((key === 'r' || key === 'к') && state.isRotationEnabled && state.selectedPiece) {
                rotateCluster(state.selectedPiece);
            }
        });

        let resizeTimeout = null;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(() => {
                if (state.img) initGame();
            }, 200);
        });
    }

    return {
        mount,
        setImage,
        setPattern,
        setTimerEnabled,
        toggleGhost,
        toggleBlur,
        toggleMagnet,
        toggleGlue,
        toggleRotation,
        getPatternId,
        generatePlaceholder,
        start,
        rescuePieces,
        restart,
        closeModal,
        downloadScreenshot
    };
})();
