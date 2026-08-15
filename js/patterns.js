'use strict';

/* Библиотека узоров PuzzleSnap.
   Узор описывает, как вырезается каждая деталь пазла.

   Формат файла (.psn — JSON):
   {
     "id": "heart",           // уникальный id
     "name": "Сердце",        // отображаемое имя
     "type": "stamp",         // "stamp" (контур) или "jigsaw" (классика)
     "points": [[x,y], ...]   // только для "stamp": замкнутый контур, координаты 0..1
   }

   Для "jigsaw" points не нужен — используется встроенная геометрия с замочками.
*/
const PatternLib = (function () {

    const BUILTIN = [
        { id: 'jigsaw', name: 'Классика', type: 'jigsaw' },
        { id: 'grid', name: 'Плитки', type: 'stamp', points: [[0, 0], [1, 0], [1, 1], [0, 1]] },
        { id: 'hexagon', name: 'Соты', type: 'stamp', points: [[0.2, 0], [0.8, 0], [1, 0.5], [0.8, 1], [0.2, 1], [0, 0.5]] },
        { id: 'diamond', name: 'Ромбы', type: 'stamp', points: [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]] },
        { id: 'star', name: 'Звезда', type: 'stamp', points: [[0.5, 0], [0.62, 0.38], [1, 0.5], [0.62, 0.62], [0.5, 1], [0.38, 0.62], [0, 0.5], [0.38, 0.38]] },
        { id: 'heart', name: 'Сердце', type: 'stamp', points: [[0.5, 1.0], [0.05, 0.6], [0.0, 0.35], [0.1, 0.1], [0.3, 0.0], [0.5, 0.1], [0.7, 0.0], [0.9, 0.1], [1.0, 0.35], [0.95, 0.6], [0.5, 1.0]] },
        { id: 'circle', name: 'Круг', type: 'stamp', points: circlePoints(0.5, 0.5, 0.5, 24) },
        { id: 'triangle', name: 'Треугольник', type: 'stamp', points: [[0.5, 0], [1, 1], [0, 1]] },
        { id: 'pentagon', name: 'Пятиугольник', type: 'stamp', points: [[0.5, 0], [1, 0.38], [0.81, 1], [0.19, 1], [0, 0.38]] },
        { id: 'cross', name: 'Крест', type: 'stamp', points: [[0.35, 0], [0.65, 0], [0.65, 0.35], [1, 0.35], [1, 0.65], [0.65, 0.65], [0.65, 1], [0.35, 1], [0.35, 0.65], [0, 0.65], [0, 0.35], [0.35, 0.35]] },
        { id: 'arrow', name: 'Стрелка', type: 'stamp', points: [[0, 0.3], [0.6, 0.3], [0.6, 0], [1, 0.5], [0.6, 1], [0.6, 0.7], [0, 0.7]] },
        { id: 'lightning', name: 'Молния', type: 'stamp', points: [[0.6, 0], [0.25, 0.55], [0.45, 0.55], [0.35, 1], [0.8, 0.4], [0.55, 0.4], [0.75, 0]] },
        { id: 'moon', name: 'Полумесяц', type: 'stamp', points: [[0.65, 0], [1, 0.3], [1, 0.5], [1, 0.7], [0.65, 1], [0.55, 0.85], [0.35, 0.65], [0.35, 0.35], [0.55, 0.15]] },
        { id: 'flower', name: 'Цветок', type: 'stamp', points: [[0.5, 0], [0.65, 0.22], [0.85, 0.15], [0.8, 0.37], [1, 0.5], [0.8, 0.63], [0.85, 0.85], [0.65, 0.78], [0.5, 1], [0.35, 0.78], [0.15, 0.85], [0.2, 0.63], [0, 0.5], [0.2, 0.37], [0.15, 0.15], [0.35, 0.22]] }
    ];

    const USER_KEY = 'puzzlesnap.patterns';
    const ACTIVE_KEY = 'puzzlesnap.activePattern';

    function circlePoints(cx, cy, r, n) {
        const pts = [];
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        }
        return pts;
    }

    // --- Хранилище пользовательских узоров (localStorage) ---
    function getUserPatterns() {
        try {
            const list = JSON.parse(localStorage.getItem(USER_KEY));
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function saveUserPatterns(list) {
        try { localStorage.setItem(USER_KEY, JSON.stringify(list)); } catch (e) { /* нет доступа */ }
    }

    function addUserPattern(pattern) {
        const list = getUserPatterns();
        const idx = list.findIndex(p => p.id === pattern.id);
        if (idx > -1) list[idx] = pattern;
        else list.push(pattern);
        saveUserPatterns(list);
        return pattern;
    }

    function removeUserPattern(id) {
        const list = getUserPatterns().filter(p => p.id !== id);
        saveUserPatterns(list);
    }

    function listBuiltin() {
        return BUILTIN.map(p => Object.assign({}, p));
    }

    function getAll() {
        return listBuiltin().concat(getUserPatterns());
    }

    function getById(id) {
        return getAll().find(p => p.id === id) || null;
    }

    function getActive() {
        try { return localStorage.getItem(ACTIVE_KEY) || 'jigsaw'; } catch (e) { return 'jigsaw'; }
    }

    function setActive(id) {
        try { localStorage.setItem(ACTIVE_KEY, id); } catch (e) { /* нет доступа */ }
    }

    // --- Валидация / сериализация ---
    function isValid(p) {
        if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') return false;
        if (p.type === 'jigsaw') return true;
        if (p.type === 'stamp') {
            return Array.isArray(p.points) && p.points.length >= 3 &&
                p.points.every(pt => Array.isArray(pt) && pt.length === 2 &&
                    isFinite(pt[0]) && isFinite(pt[1]));
        }
        return false;
    }

    function parse(text) {
        const p = JSON.parse(text);
        if (!isValid(p)) throw new Error('Неверный формат узора');
        return p;
    }

    function serialize(p) {
        return JSON.stringify(p, null, 2);
    }

    // --- Импорт из файла / папки ---
    function makeId(name) {
        return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

    function importText(text, sourceName) {
        const p = parse(text);
        if (!p.id) p.id = makeId(sourceName);
        p.user = true;
        addUserPattern(p);
        return p;
    }

    async function importFile(file) {
        const text = await file.text();
        return importText(text, file.name);
    }

    async function importFiles(fileList) {
        const added = [];
        for (const file of fileList) {
            try { added.push(await importFile(file)); } catch (e) { /* пропускаем битые */ }
        }
        return added;
    }

    // Сканирование папки (File System Access API, Chromium). Возвращает добавленные узоры.
    async function scanDirectory() {
        if (!window.showDirectoryPicker) {
            throw new Error('Этот браузер не поддерживает выбор папки. Используйте импорт файлов.');
        }
        const dir = await window.showDirectoryPicker({ mode: 'read' });
        const added = [];
        for await (const [name, handle] of dir.entries()) {
            if (handle.kind !== 'file' || !/\.(psn|json)$/i.test(name)) continue;
            try {
                const file = await handle.getFile();
                const text = await file.text();
                added.push(importText(text, name));
            } catch (e) { /* пропускаем битые */ }
        }
        return added;
    }

    // --- Геометрия узора ---
    function getPad(pattern, w, h) {
        if (!pattern || pattern.type === 'jigsaw') return Math.max(w, h) * 0.25;
        let minX = 0, minY = 0, maxX = 1, maxY = 1;
        pattern.points.forEach(pt => {
            minX = Math.min(minX, pt[0]);
            maxX = Math.max(maxX, pt[0]);
            minY = Math.min(minY, pt[1]);
            maxY = Math.max(maxY, pt[1]);
        });
        return Math.max(-minX * w, (maxX - 1) * w, -minY * h, (maxY - 1) * h, 0);
    }

    // Контур классической детали-пазла (замкнутый, непрерывный).
    function jigsawPath(ctx, x, y, w, h, top, right, bottom, left) {
        const sz = Math.min(w, h) * 0.25;
        ctx.moveTo(x, y);
        if (top !== 0) {
            ctx.lineTo(x + w * 0.35, y);
            ctx.bezierCurveTo(x + w * 0.35, y - sz * top, x + w * 0.65, y - sz * top, x + w * 0.65, y);
        }
        ctx.lineTo(x + w, y);
        if (right !== 0) {
            ctx.lineTo(x + w, y + h * 0.35);
            ctx.bezierCurveTo(x + w + sz * right, y + h * 0.35, x + w + sz * right, y + h * 0.65, x + w, y + h * 0.65);
        }
        ctx.lineTo(x + w, y + h);
        if (bottom !== 0) {
            ctx.lineTo(x + w * 0.65, y + h);
            ctx.bezierCurveTo(x + w * 0.65, y + h + sz * bottom, x + w * 0.35, y + h + sz * bottom, x + w * 0.35, y + h);
        }
        ctx.lineTo(x, y + h);
        if (left !== 0) {
            ctx.lineTo(x, y + h * 0.65);
            ctx.bezierCurveTo(x - sz * left, y + h * 0.65, x - sz * left, y + h * 0.35, x, y + h * 0.35);
        }
        ctx.lineTo(x, y);
    }

    // Одна сторона детали-пазла (для отдельной обводки). Предполагает, что beginPath уже вызван.
    function edgePath(ctx, x, y, w, h, side, tab) {
        const sz = Math.min(w, h) * 0.25;
        if (side === 'top') {
            ctx.moveTo(x, y);
            if (tab !== 0) {
                ctx.lineTo(x + w * 0.35, y);
                ctx.bezierCurveTo(x + w * 0.35, y - sz * tab, x + w * 0.65, y - sz * tab, x + w * 0.65, y);
            }
            ctx.lineTo(x + w, y);
        } else if (side === 'right') {
            ctx.moveTo(x + w, y);
            if (tab !== 0) {
                ctx.lineTo(x + w, y + h * 0.35);
                ctx.bezierCurveTo(x + w + sz * tab, y + h * 0.35, x + w + sz * tab, y + h * 0.65, x + w, y + h * 0.65);
            }
            ctx.lineTo(x + w, y + h);
        } else if (side === 'bottom') {
            ctx.moveTo(x + w, y + h);
            if (tab !== 0) {
                ctx.lineTo(x + w * 0.65, y + h);
                ctx.bezierCurveTo(x + w * 0.65, y + h + sz * tab, x + w * 0.35, y + h + sz * tab, x + w * 0.35, y + h);
            }
            ctx.lineTo(x, y + h);
        } else if (side === 'left') {
            ctx.moveTo(x, y + h);
            if (tab !== 0) {
                ctx.lineTo(x, y + h * 0.65);
                ctx.bezierCurveTo(x - sz * tab, y + h * 0.65, x - sz * tab, y + h * 0.35, x, y + h * 0.35);
            }
            ctx.lineTo(x, y);
        }
    }

    // Строит контур узора в прямоугольнике (для превью).
    function tracePath(ctx, pattern, x, y, w, h) {
        ctx.beginPath();
        if (!pattern || pattern.type === 'jigsaw') {
            jigsawPath(ctx, x, y, w, h, 1, 1, 1, 1);
        } else {
            const pts = pattern.points;
            ctx.moveTo(x + pts[0][0] * w, y + pts[0][1] * h);
            for (let i = 1; i < pts.length; i++) {
                ctx.lineTo(x + pts[i][0] * w, y + pts[i][1] * h);
            }
            ctx.closePath();
        }
    }

    return {
        BUILTIN,
        listBuiltin,
        getUserPatterns,
        saveUserPatterns,
        addUserPattern,
        removeUserPattern,
        getAll,
        getById,
        getActive,
        setActive,
        isValid,
        parse,
        serialize,
        importText,
        importFile,
        importFiles,
        scanDirectory,
        getPad,
        jigsawPath,
        edgePath,
        tracePath
    };
})();
