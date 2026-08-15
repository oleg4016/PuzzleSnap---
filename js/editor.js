'use strict';

/* Редактор узоров: рисуем контур одной детали, сохраняем как .psn. */
(function () {

    const canvas = document.getElementById('drawCanvas');
    const ctx = canvas.getContext('2d');
    const nameInput = document.getElementById('patternName');
    const statusEl = document.getElementById('status');

    const SIZE = 600;
    canvas.width = SIZE;
    canvas.height = SIZE;

    let points = [];
    let drawing = false;
    let last = { x: 0, y: 0 };

    function draw() {
        ctx.clearRect(0, 0, SIZE, SIZE);

        // Сетка-подсказка
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, SIZE, SIZE);
        ctx.beginPath();
        ctx.moveTo(SIZE / 2, 0); ctx.lineTo(SIZE / 2, SIZE);
        ctx.moveTo(0, SIZE / 2); ctx.lineTo(SIZE, SIZE / 2);
        ctx.stroke();

        if (points.length < 2) {
            ctx.fillStyle = '#64748b';
            ctx.font = '16px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Обведите контур детали (в квадрате)', SIZE / 2, SIZE / 2);
            return;
        }

        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(99, 102, 241, 0.35)';
        ctx.fill();
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#f59e0b';
        points.forEach(p => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    function getPos(e) {
        const rect = canvas.getBoundingClientRect();
        const scale = SIZE / rect.width;
        const clientX = e.clientX !== undefined ? e.clientX : e.touches[0].clientX;
        const clientY = e.clientY !== undefined ? e.clientY : e.touches[0].clientY;
        return { x: (clientX - rect.left) * scale, y: (clientY - rect.top) * scale };
    }

    function onDown(e) {
        drawing = true;
        points = [];
        last = getPos(e);
        points.push(last);
        draw();
        e.preventDefault();
    }

    function onMove(e) {
        if (!drawing) return;
        const p = getPos(e);
        const d = Math.hypot(p.x - last.x, p.y - last.y);
        if (d > 3) {
            points.push(p);
            last = p;
            draw();
        }
        e.preventDefault();
    }

    function onUp() {
        drawing = false;
    }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointerleave', onUp);

    // --- Утилиты ---
    function downsample(arr, maxLen) {
        if (arr.length <= maxLen) return arr.slice();
        const step = arr.length / maxLen;
        const out = [];
        for (let i = 0; i < maxLen; i++) out.push(arr[Math.floor(i * step)]);
        return out;
    }

    function buildPattern() {
        const name = nameInput.value.trim() || 'Мой узор';
        const down = downsample(points, 80);
        const norm = down.map(p => [
            Math.round((p.x / SIZE) * 1000) / 1000,
            Math.round((p.y / SIZE) * 1000) / 1000
        ]);
        return {
            id: 'u' + Date.now().toString(36),
            name: name,
            type: 'stamp',
            points: norm
        };
    }

    function isValidDrawing() {
        return points.length >= 3;
    }

    document.getElementById('btnClear').addEventListener('click', () => {
        points = [];
        draw();
    });

    document.getElementById('btnUndo').addEventListener('click', () => {
        points.pop();
        draw();
    });

    document.getElementById('btnDownload').addEventListener('click', () => {
        if (!isValidDrawing()) { statusEl.textContent = 'Сначала нарисуйте контур'; return; }
        const p = buildPattern();
        const blob = new Blob([PatternLib.serialize(p)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = p.name.replace(/[^\wа-яё-]+/gi, '_') + '.psn';
        a.click();
        URL.revokeObjectURL(url);
        statusEl.textContent = 'Файл "' + p.name + '.psn" сохранён. Положите его в папку узоров.';
    });

    document.getElementById('btnUse').addEventListener('click', () => {
        if (!isValidDrawing()) { statusEl.textContent = 'Сначала нарисуйте контур'; return; }
        const p = buildPattern();
        p.user = true;
        PatternLib.addUserPattern(p);
        PatternLib.setActive(p.id);
        window.location.href = 'index.html';
    });

    document.getElementById('btnBack').addEventListener('click', () => {
        window.location.href = 'index.html';
    });

    draw();
})();
