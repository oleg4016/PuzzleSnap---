'use strict';

/* Библиотека узоров: превью и выбор. */
(function () {

    const grid = document.getElementById('cardGrid');
    const statusEl = document.getElementById('status');

    function renderPreview(canvas, pattern) {
        const w = canvas.clientWidth || 180;
        const h = canvas.clientHeight || 120;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        const g = canvas.getContext('2d');
        g.scale(dpr, dpr);

        g.clearRect(0, 0, w, h);

        const size = Math.min(w, h) * 0.5;
        const x = (w - size) / 2;
        const y = (h - size) / 2;

        PatternLib.tracePath(g, pattern, x, y, size, size);
        g.fillStyle = 'rgba(99, 102, 241, 0.4)';
        g.fill();
        g.strokeStyle = '#f8fafc';
        g.lineWidth = 2;
        g.stroke();
    }

    function render() {
        grid.innerHTML = '';
        const active = PatternLib.getActive();

        PatternLib.getAll().forEach(pattern => {
            const card = document.createElement('div');
            card.className = 'card' + (pattern.id === active ? ' selected' : '');

            const preview = document.createElement('canvas');
            preview.className = 'preview';
            card.appendChild(preview);

            const name = document.createElement('div');
            name.className = 'name';
            name.textContent = pattern.name;
            card.appendChild(name);

            const badge = document.createElement('div');
            badge.className = 'badge';
            badge.textContent = (pattern.user ? '📁 пользовательский · ' : 'встроенный · ') +
                (pattern.type === 'jigsaw' ? 'классика' : 'контур');
            card.appendChild(badge);

            const actions = document.createElement('div');
            actions.className = 'card-actions';

            const useBtn = document.createElement('button');
            useBtn.textContent = pattern.id === active ? '✓ Выбран' : 'Использовать';
            useBtn.className = 'btn-primary';
            useBtn.addEventListener('click', () => {
                PatternLib.setActive(pattern.id);
                render();
            });
            actions.appendChild(useBtn);

            if (pattern.user) {
                const delBtn = document.createElement('button');
                delBtn.textContent = '🗑️';
                delBtn.addEventListener('click', () => {
                    PatternLib.removeUserPattern(pattern.id);
                    render();
                });
                actions.appendChild(delBtn);
            }

            card.appendChild(actions);
            grid.appendChild(card);

            requestAnimationFrame(() => renderPreview(preview, pattern));
        });
    }

    document.getElementById('btnBack').addEventListener('click', () => {
        window.location.href = 'index.html';
    });

    document.getElementById('btnEditor').addEventListener('click', () => {
        window.location.href = 'editor.html';
    });

    document.getElementById('btnFolder').addEventListener('click', async () => {
        try {
            const added = await PatternLib.scanDirectory();
            render();
            statusEl.textContent = 'Загружено узоров: ' + added.length;
        } catch (err) {
            statusEl.textContent = err.message || 'Не удалось прочитать папку';
        }
    });

    document.getElementById('importInput').addEventListener('change', async e => {
        const files = e.target.files;
        if (!files.length) return;
        const added = await PatternLib.importFiles(files);
        render();
        statusEl.textContent = 'Загружено узоров: ' + added.length;
        e.target.value = '';
    });

    render();
})();
