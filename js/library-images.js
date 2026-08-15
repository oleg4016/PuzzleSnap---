'use strict';

/* Библиотека картинок: превью и выбор изображения для пазла. */
(function () {

    const grid = document.getElementById('cardGrid');
    const statusEl = document.getElementById('status');

    function render() {
        grid.innerHTML = '';
        const active = ImageLib.getActive();

        ImageLib.getAll().forEach(image => {
            const card = document.createElement('div');
            card.className = 'card' + (active && active.id === image.id ? ' selected' : '');

            const preview = document.createElement('div');
            preview.className = 'preview';
            const im = document.createElement('img');
            im.src = image.src;
            im.style.width = '100%';
            im.style.height = '100%';
            im.style.objectFit = 'cover';
            im.style.borderRadius = '8px';
            im.draggable = false;
            preview.appendChild(im);
            card.appendChild(preview);

            const name = document.createElement('div');
            name.className = 'name';
            name.textContent = image.name;
            card.appendChild(name);

            const badge = document.createElement('div');
            badge.className = 'badge';
            badge.textContent = image.user ? '📁 пользовательская' : 'встроенная';
            card.appendChild(badge);

            const actions = document.createElement('div');
            actions.className = 'card-actions';

            const useBtn = document.createElement('button');
            useBtn.textContent = (active && active.id === image.id) ? '✓ Выбрана' : 'Использовать';
            useBtn.className = 'btn-primary';
            useBtn.addEventListener('click', () => {
                ImageLib.setActive(image);
                window.location.href = 'index.html';
            });
            actions.appendChild(useBtn);

            if (image.user) {
                const delBtn = document.createElement('button');
                delBtn.textContent = '🗑️';
                delBtn.addEventListener('click', () => {
                    ImageLib.removeUserImage(image.id);
                    render();
                });
                actions.appendChild(delBtn);
            }

            card.appendChild(actions);
            grid.appendChild(card);
        });
    }

    document.getElementById('btnBack').addEventListener('click', () => {
        window.location.href = 'index.html';
    });

    document.getElementById('btnFolder').addEventListener('click', async () => {
        try {
            const added = await ImageLib.scanDirectory();
            render();
            statusEl.textContent = 'Загружено картинок: ' + added.length;
        } catch (err) {
            statusEl.textContent = err.message || 'Не удалось прочитать папку';
        }
    });

    document.getElementById('importInput').addEventListener('change', async e => {
        const files = e.target.files;
        if (!files.length) return;
        const added = await ImageLib.importFiles(files);
        render();
        statusEl.textContent = 'Загружено картинок: ' + added.length;
        e.target.value = '';
    });

    render();
})();
