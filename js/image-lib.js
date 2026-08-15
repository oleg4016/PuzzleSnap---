'use strict';

/* Библиотека картинок PuzzleSnap (отдельная от библиотеки узоров).
   Источники картинок:
   - предустановленные (из img/manifest.js, глобал window.PUZZLE_IMAGES);
   - пользовательские (data-URL, хранятся в localStorage).
*/
const ImageLib = (function () {

    const USER_KEY = 'puzzlesnap.userImages';
    const ACTIVE_KEY = 'puzzlesnap.activeImage';
    const IMAGE_RE = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i;

    function getPresets() {
        return (window.PUZZLE_IMAGES || []).map(p => Object.assign({}, p));
    }

    function getUserImages() {
        try {
            const list = JSON.parse(localStorage.getItem(USER_KEY));
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function saveUserImages(list) {
        try { localStorage.setItem(USER_KEY, JSON.stringify(list)); } catch (e) { /* квота/доступ */ }
    }

    function addUserImage(image) {
        const list = getUserImages();
        const idx = list.findIndex(x => x.id === image.id);
        if (idx > -1) list[idx] = image;
        else list.push(image);
        saveUserImages(list);
        return image;
    }

    function removeUserImage(id) {
        saveUserImages(getUserImages().filter(x => x.id !== id));
    }

    function getAll() {
        return getPresets().concat(getUserImages().map(x => Object.assign({ user: true }, x)));
    }

    function getActive() {
        try { return JSON.parse(localStorage.getItem(ACTIVE_KEY)); } catch (e) { return null; }
    }

    function setActive(image) {
        try {
            localStorage.setItem(ACTIVE_KEY, image ? JSON.stringify(image) : 'null');
        } catch (e) { /* нет доступа */ }
    }

    function readAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    function makeId() {
        return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

    async function importFile(file) {
        const src = await readAsDataURL(file);
        const image = {
            id: makeId(),
            name: file.name.replace(/\.[^.]+$/, ''),
            file: file.name,
            src: src,
            user: true
        };
        addUserImage(image);
        return image;
    }

    async function importFiles(fileList) {
        const added = [];
        for (const file of fileList) {
            try { added.push(await importFile(file)); } catch (e) { /* пропускаем */ }
        }
        return added;
    }

    async function scanDirectory() {
        if (!window.showDirectoryPicker) {
            throw new Error('Этот браузер не поддерживает выбор папки. Используйте импорт файлов.');
        }
        const dir = await window.showDirectoryPicker({ mode: 'read' });
        const added = [];
        for await (const [name, handle] of dir.entries()) {
            if (handle.kind !== 'file' || !IMAGE_RE.test(name)) continue;
            try {
                const file = await handle.getFile();
                added.push(await importFile(file));
            } catch (e) { /* пропускаем */ }
        }
        return added;
    }

    return {
        getPresets,
        getUserImages,
        addUserImage,
        removeUserImage,
        getAll,
        getActive,
        setActive,
        importFile,
        importFiles,
        scanDirectory
    };
})();
