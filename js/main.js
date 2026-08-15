'use strict';

(function () {

    const els = {
        startBtn: document.getElementById('startBtn'),
        imageInput: document.getElementById('imageInput'),
        patternSelect: document.getElementById('patternSelect'),
        difficultySelect: document.getElementById('difficultySelect'),
        customSizeGroup: document.getElementById('customSizeGroup'),
        customRows: document.getElementById('customRows'),
        customCols: document.getElementById('customCols'),
        timerToggle: document.getElementById('timerToggle'),
        timerDisplay: document.getElementById('timerDisplay'),
        btnGhost: document.getElementById('btnGhost'),
        btnBlur: document.getElementById('btnBlur'),
        btnMagnet: document.getElementById('btnMagnet'),
        btnGlue: document.getElementById('btnGlue'),
        btnRotate: document.getElementById('btnRotate'),
        btnHelp: document.getElementById('btnHelp'),
        btnLibrary: document.getElementById('btnLibrary'),
        btnEditor: document.getElementById('btnEditor'),
        btnImageLibrary: document.getElementById('btnImageLibrary'),
        victoryModal: document.getElementById('victoryModal'),
        finalTime: document.getElementById('finalTime')
    };

    Puzzle.mount({
        canvas: document.getElementById('puzzleCanvas'),
        container: document.getElementById('game-container'),
        timerDisplay: els.timerDisplay,
        victoryModal: els.victoryModal,
        finalTime: els.finalTime
    });

    // --- Выбор узора ---
    function refreshPatternSelect() {
        const sel = els.patternSelect;
        sel.innerHTML = '';
        PatternLib.getAll().forEach(p => {
            const o = document.createElement('option');
            o.value = p.id;
            o.textContent = (p.user ? '📁 ' : '') + p.name;
            sel.appendChild(o);
        });
        sel.value = Puzzle.getPatternId();
    }

    // --- Сложность ---
    function readDifficulty() {
        if (els.difficultySelect.value === 'custom') {
            return { rows: els.customRows.value, cols: els.customCols.value };
        }
        return { rows: els.difficultySelect.value, cols: 0 };
    }

    function startGame() {
        const d = readDifficulty();
        Puzzle.start({ rows: d.rows, cols: d.cols });
    }

    // --- Загрузка картинки ---
    function loadImageFromSrc(src) {
        const im = new Image();
        im.onload = () => {
            Puzzle.setImage(im);
            startGame();
        };
        im.onerror = () => {
            Puzzle.setImage(Puzzle.generatePlaceholder());
            startGame();
        };
        im.src = src;
    }

    function bootImage() {
        const active = ImageLib.getActive();
        if (active && active.src) loadImageFromSrc(active.src);
        else {
            Puzzle.setImage(Puzzle.generatePlaceholder());
            startGame();
        }
    }

    // --- События ---
    els.startBtn.addEventListener('click', startGame);

    els.patternSelect.addEventListener('change', () => {
        Puzzle.setPattern(els.patternSelect.value);
    });

    els.difficultySelect.addEventListener('change', () => {
        els.customSizeGroup.classList.toggle('visible', els.difficultySelect.value === 'custom');
    });

    els.imageInput.addEventListener('change', e => {
        const f = e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = ev => {
            const dataUrl = ev.target.result;
            ImageLib.setActive({ id: 'uploaded', name: f.name, src: dataUrl, user: true });
            loadImageFromSrc(dataUrl);
        };
        reader.readAsDataURL(f);
    });

    els.timerToggle.addEventListener('change', e => {
        Puzzle.setTimerEnabled(e.target.checked);
        els.timerDisplay.style.opacity = e.target.checked ? '1' : '0.3';
    });

    els.btnGhost.addEventListener('click', () => {
        els.btnGhost.classList.toggle('active', Puzzle.toggleGhost());
    });

    els.btnBlur.addEventListener('click', () => {
        const on = Puzzle.toggleBlur();
        els.btnBlur.classList.toggle('active', on);
        els.btnBlur.innerText = on ? '🌫️' : '🔍';
    });

    els.btnMagnet.addEventListener('click', () => {
        const on = Puzzle.toggleMagnet();
        els.btnMagnet.classList.toggle('active', on);
        els.btnMagnet.innerText = on ? '🧲' : '🚫';
    });

    els.btnGlue.addEventListener('click', () => {
        els.btnGlue.classList.toggle('active', Puzzle.toggleGlue());
    });

    els.btnRotate.addEventListener('click', () => {
        const on = Puzzle.toggleRotation();
        els.btnRotate.classList.toggle('active', on);
        els.btnRotate.innerText = on ? '🔄' : '🚫';
    });

    els.btnHelp.addEventListener('click', () => {
        document.getElementById('helpModal').classList.add('visible');
    });

    document.getElementById('helpModal').addEventListener('click', e => {
        if (e.target === e.currentTarget) e.currentTarget.classList.remove('visible');
    });

    // --- Переходы ---
    els.btnLibrary.addEventListener('click', () => { window.location.href = 'library.html'; });
    els.btnEditor.addEventListener('click', () => { window.location.href = 'editor.html'; });
    els.btnImageLibrary.addEventListener('click', () => { window.location.href = 'library-images.html'; });

    // --- Глобальные функции для модальных окон ---
    window.restartGame = () => Puzzle.restart();
    window.closeModal = () => Puzzle.closeModal();
    window.downloadScreenshot = () => Puzzle.downloadScreenshot();
    window.closeHelp = () => document.getElementById('helpModal').classList.remove('visible');

    // --- Старт ---
    refreshPatternSelect();
    bootImage();
})();
