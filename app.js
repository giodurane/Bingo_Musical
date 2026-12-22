(function () {
    "use strict";

    /* =========================================================
       CONSTANTES Y DATOS ORIGINALES
    ========================================================= */
    const DEFAULT_SPOTIFY_URL = "https://open.spotify.com/playlist/11nQ1ukSMGcMz7pSddt2SG?si=2f9b68ed88e34d3c&pt=26d4f62d995a1413f97bcb8ae071170";
    const DEFAULT_TITLE = "Bingo Musical Navideño";
    const PLAYLIST_STORAGE_KEY = "bingomusical_v2_playlist";

    const DEFAULT_SONGS = [
        "All I Want for Christmas Is You",
        "Last Christmas",
        "Jingle Bell Rock",
        "Feliz Navidad",
        "Blanca Navidad",
        "Palillos y panderos",
        "El Burrito Sabanero",
        "Rodolfo el Reno",
        "Let It Snow!",
        "La marimorena",
        "Campana sobre Campana",
        "Los Peces en el Río",
        "Rockin' Around the Christmas Tree",
        "Noche de Paz",
        "It's Beginning to Look Like Christmas",
        "Joy to the World",
        "Christmas (Baby Please Come Home)",
        "Santa Tell Me",
        "Sleigh Ride",
        "Canta, rie y bebe",
        "En un canasto",
        "Holly Jolly Christmas",
        "Arre borriquito",
        "Santa Claus llegó a la ciudad"
    ];

    const EXTRA_SUGGESTED_SONGS = [
        "Dime Niño de Quién Eres",
        "Ya Vienen los Reyes Magos",
        "25 de Diciembre (Fum, Fum, Fum)",
        "Navidad, Navidad (Jingle Bells)",
        "Mi Estrella Blanca",
        "Un Año Más (Mecano)",
        "Underneath the Tree",
        "Have Yourself a Merry Little Christmas",
        "Wonderful Christmastime",
        "Driving Home for Christmas",
        "Happy Xmas (War Is Over)",
        "Snowman (Sia)"
    ];

    const STORAGE_KEY = "bingonav_v4_songs";
    const THEME_STORAGE_KEY = "bingonav_color_scheme";
    const CARDS_NEED = 15; // Formato español 3×9

    /* Iconos vectoriales nítidos para los 12 huecos vacíos (decorativos) */
    const BLANK_SVGS = [
        // Copo de nieve
        `<svg class="blank-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="4.9" y1="4.9" x2="19.1" y2="19.1"/><line x1="19.1" y1="4.9" x2="4.9" y2="19.1"/><polyline points="9.5,4.5 12,7 14.5,4.5"/><polyline points="9.5,19.5 12,17 14.5,19.5"/><polyline points="4.5,9.5 7,12 4.5,14.5"/><polyline points="19.5,9.5 17,12 19.5,14.5"/></svg>`,
        // Estrella
        `<svg class="blank-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><polygon points="12,2.5 14.9,8.7 21.7,9.6 16.7,14.3 18,21 12,17.7 6,21 7.3,14.3 2.3,9.6 9.1,8.7"/></svg>`,
        // Árbol de Navidad
        `<svg class="blank-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><polygon points="12,2.5 6.5,10 9.5,10 5,16 19,16 14.5,10 17.5,10"/><rect x="10.2" y="16" width="3.6" height="4.5" rx="0.6"/></svg>`,
        // Bola de Navidad
        `<svg class="blank-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="14" r="6.8"/><rect x="9.8" y="4.8" width="4.4" height="2.4" rx="0.7"/><path d="M12 4.8V2.8"/><path d="M6.2 13.5c2 1.2 4-1.2 5.8 0s3.8-1.2 5.8 0"/></svg>`,
        // Regalo
        `<svg class="blank-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="4" y="9.5" width="16" height="11" rx="1"/><rect x="3" y="6.5" width="18" height="3" rx="0.8"/><line x1="12" y1="6.5" x2="12" y2="20.5"/><path d="M12 6.5C10.5 3.5 7 3.2 7.5 5.4c.3 1.1 2.4 1.1 4.5 1.1Z"/><path d="M12 6.5C13.5 3.5 17 3.2 16.5 5.4c-.3 1.1-2.4 1.1-4.5 1.1Z"/></svg>`,
        // Nota musical
        `<svg class="blank-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 17.5V6l10-2v11.5"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/></svg>`
    ];

    const HEADER_TREE_SVG = `<svg class="card-title-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12,1.5 6.2,9.8 9.4,9.8 4.2,17 19.8,17 14.6,9.8 17.8,9.8"/><rect x="10.2" y="17" width="3.6" height="4.8" rx="0.5"/></svg>`;

    /* =========================================================
       ESTADO EN MEMORIA
    ========================================================= */
    let songs = loadSavedSongs();
    let currentSpotifyUrl = loadSavedPlaylistUrl();
    let currentCards = [];
    let playCard = null;
    const toastTimers = new Map();
    const darkSchemeQuery = typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

    /* =========================================================
       UTILIDADES GENERALES Y ALMACENAMIENTO
    ========================================================= */
    function loadSavedSongs() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    const seen = new Set();
                    const cleaned = [];
                    parsed.forEach(item => {
                        const clean = item == null ? "" : String(item).trim();
                        if (!clean) return;
                        const key = clean.toLowerCase();
                        if (!seen.has(key)) {
                            seen.add(key);
                            cleaned.push(clean);
                        }
                    });
                    if (cleaned.length >= CARDS_NEED) {
                        return cleaned;
                    }
                }
            }
        } catch (e) {
            /* Almacenamiento bloqueado o no disponible */
        }
        return [...DEFAULT_SONGS];
    }

    function loadSavedPlaylistUrl() {
        try {
            const raw = localStorage.getItem(PLAYLIST_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.url) {
                    return String(parsed.url);
                }
            }
        } catch (e) { /* Ignorar */ }
        return DEFAULT_SPOTIFY_URL;
    }

    function savePlaylistMeta(url, title) {
        try {
            localStorage.setItem(PLAYLIST_STORAGE_KEY, JSON.stringify({ url, title }));
        } catch (e) { /* Ignorar */ }
    }

    function saveSongs(list) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch (e) {
            /* Ignorar si el navegador restringe localStorage */
        }
    }

    function parseSongsFromTextarea(text) {
        const seen = new Set();
        const result = [];
        String(text).split(/\r?\n/).forEach(line => {
            const clean = line.trim();
            if (!clean) return;
            const key = clean.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                result.push(clean);
            }
        });
        return result;
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function getCustomTitle() {
        const input = document.getElementById("custom-title");
        const raw = input ? input.value.trim() : "";
        return raw || DEFAULT_TITLE;
    }

    function shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function combinations(n, k) {
        if (k < 0 || k > n) return 0;
        if (k === 0 || k === n) return 1;
        let res = 1;
        const kk = Math.min(k, n - k);
        for (let i = 1; i <= kk; i++) {
            res = (res * (n - kk + i)) / i;
        }
        return Math.round(res);
    }

    function formatIntEs(n) {
        if (!Number.isFinite(n) || n > 1e12) return "más de 1 billón";
        return Math.round(n).toLocaleString("es-ES");
    }

    function getLengthClass(text) {
        if (text.length > 32) return "len-xl";
        if (text.length > 24) return "len-lg";
        if (text.length > 16) return "len-md";
        return "len-sm";
    }

    function padNum(n) {
        return String(n).padStart(2, "0");
    }

    function parseBoundedInt(inputEl, minVal, maxVal, fallbackVal) {
        const parsed = parseInt(inputEl.value, 10);
        const clamped = Number.isNaN(parsed)
            ? fallbackVal
            : Math.min(maxVal, Math.max(minVal, parsed));
        inputEl.value = String(clamped);
        return clamped;
    }

    /* =========================================================
       GENERACIÓN DE CÓDIGOS QR LOCALES (window.BingoQR)
    ========================================================= */
    function createQrSvgElement(className, ariaLabel) {
        if (!window.BingoQR || typeof window.BingoQR.toSvgElement !== "function") {
            return null;
        }
        return window.BingoQR.toSvgElement(currentSpotifyUrl, {
            eccLevel: "M",
            quietZone: 4,
            className: className || "",
            ariaLabel: ariaLabel || "Código QR de la playlist de Spotify"
        });
    }

    function getQrSvgMarkup(className, ariaLabel) {
        if (!window.BingoQR || typeof window.BingoQR.toSvgMarkup !== "function") {
            return "";
        }
        return window.BingoQR.toSvgMarkup(currentSpotifyUrl, {
            eccLevel: "M",
            quietZone: 4,
            className: className || "",
            ariaLabel: ariaLabel || "Código QR de la playlist de Spotify"
        });
    }

    function renderStaticQrContainers() {
        const targets = [
            { id: "panel-qr-thumb", ariaLabel: "Código QR de la playlist de Spotify" },
            { id: "play-qr-thumb", ariaLabel: "Código QR de la playlist de Spotify" },
            { id: "modal-qr-frame", ariaLabel: "Código QR ampliado de la playlist de Spotify" }
        ];

        targets.forEach(({ id, ariaLabel }) => {
            const container = document.getElementById(id);
            if (!container) return;
            const svgEl = createQrSvgElement("", ariaLabel);
            if (svgEl) {
                container.replaceChildren(svgEl);
            } else {
                container.replaceChildren();
            }
        });
    }

    /* =========================================================
       GESTOR DE TEMA VISUAL (System / Claro / Oscuro)
    ========================================================= */
    function readSavedThemeChoice() {
        try {
            const saved = localStorage.getItem(THEME_STORAGE_KEY);
            if (saved === "light" || saved === "dark") {
                return saved;
            }
        } catch (e) {
            /* Ignorar si localStorage no está disponible */
        }
        return "system";
    }

    function updateThemeButtons(choice) {
        const systemDesc = darkSchemeQuery && darkSchemeQuery.matches
            ? "Tema automático (actualmente oscuro según el sistema)"
            : "Tema automático (actualmente claro según el sistema)";

        document.querySelectorAll("[data-theme-choice]").forEach(btn => {
            const btnChoice = btn.getAttribute("data-theme-choice");
            const isSelected = btnChoice === choice;
            btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
            if (btnChoice === "system") {
                btn.title = systemDesc;
            }
        });
    }

    function applyThemeChoice(choice, persist) {
        const normalized = (choice === "light" || choice === "dark") ? choice : "system";
        const meta = document.querySelector('meta[name="color-scheme"]');
        if (meta) {
            meta.content = normalized === "system" ? "light dark" : normalized;
        }

        if (persist) {
            try {
                if (normalized === "system") {
                    localStorage.removeItem(THEME_STORAGE_KEY);
                } else {
                    localStorage.setItem(THEME_STORAGE_KEY, normalized);
                }
            } catch (e) {
                /* Ignorar errores de almacenamiento */
            }
        }

        updateThemeButtons(normalized);
    }

    function initThemeManager() {
        const initialChoice = readSavedThemeChoice();
        applyThemeChoice(initialChoice, false);

        document.querySelectorAll("[data-theme-choice]").forEach(btn => {
            btn.addEventListener("click", () => {
                const choice = btn.getAttribute("data-theme-choice") || "system";
                applyThemeChoice(choice, true);
            });
        });

        window.addEventListener("storage", event => {
            if (event.key === THEME_STORAGE_KEY || event.key === null) {
                applyThemeChoice(readSavedThemeChoice(), false);
            }
        });

        if (darkSchemeQuery && typeof darkSchemeQuery.addEventListener === "function") {
            darkSchemeQuery.addEventListener("change", () => {
                // Nunca borrar la preferencia guardada al cambiar el tema del sistema
                updateThemeButtons(readSavedThemeChoice());
            });
        }
    }

    /* =========================================================
       MODAL QR NATIVO (<dialog id="qr-modal">) Y PORTAPAPELES
    ========================================================= */
    function openQrModal() {
        const toast = document.getElementById("copy-toast-modal");
        if (toast) toast.textContent = "";

        const dialog = document.getElementById("qr-modal");
        if (!dialog) return;

        if (typeof dialog.showModal === "function") {
            if (!dialog.open) {
                dialog.showModal();
            }
        } else {
            dialog.setAttribute("open", "");
        }
    }

    function closeQrModal() {
        const dialog = document.getElementById("qr-modal");
        if (!dialog) return;

        if (typeof dialog.close === "function") {
            if (dialog.open) {
                dialog.close();
            }
        } else {
            dialog.removeAttribute("open");
        }
    }

    function setupDialogClosedByFallback() {
        if ("closedBy" in HTMLDialogElement.prototype) {
            return;
        }
        const outside = (event, dialog) => {
            const rect = dialog.getBoundingClientRect();
            return (
                event.clientX < rect.left ||
                event.clientX > rect.right ||
                event.clientY < rect.top ||
                event.clientY > rect.bottom
            );
        };

        document.querySelectorAll('dialog[closedby="any"]').forEach(dialog => {
            let pressedOutside = false;
            dialog.addEventListener("pointerdown", event => {
                pressedOutside = outside(event, dialog);
            });
            dialog.addEventListener("pointerup", event => {
                if (pressedOutside && outside(event, dialog)) {
                    dialog.close();
                }
                pressedOutside = false;
            });
        });
    }

    function setToastMessage(toastEl, text) {
        if (!toastEl) return;
        const prevTimer = toastTimers.get(toastEl);
        if (prevTimer) {
            clearTimeout(prevTimer);
        }
        toastEl.textContent = text;
        const timer = setTimeout(() => {
            toastEl.textContent = "";
            toastTimers.delete(toastEl);
        }, 2600);
        toastTimers.set(toastEl, timer);
    }

    function fallbackCopy(toastEl, okMsg) {
        const tmp = document.createElement("textarea");
        tmp.value = currentSpotifyUrl;
        tmp.setAttribute("readonly", "");
        tmp.style.position = "fixed";
        tmp.style.opacity = "0";
        tmp.style.pointerEvents = "none";
        document.body.appendChild(tmp);
        tmp.focus();
        tmp.select();
        try {
            const copied = document.execCommand("copy");
            if (copied) {
                setToastMessage(toastEl, okMsg);
            } else {
                setToastMessage(toastEl, "Copia el enlace con el botón derecho sobre «Abrir Spotify».");
            }
        } catch (e) {
            setToastMessage(toastEl, "Copia el enlace con el botón derecho sobre «Abrir Spotify».");
        }
        document.body.removeChild(tmp);
    }

    function copySpotifyUrl(toastId) {
        const toastEl = document.getElementById(toastId);
        const okMsg = "✅ ¡Enlace copiado al portapapeles!";

        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function" && window.isSecureContext) {
            navigator.clipboard.writeText(currentSpotifyUrl)
                .then(() => {
                    setToastMessage(toastEl, okMsg);
                })
                .catch(() => {
                    fallbackCopy(toastEl, okMsg);
                });
        } else {
            fallbackCopy(toastEl, okMsg);
        }
    }

    /* =========================================================
       GENERACIÓN AUTÉNTICA DE CARTONES 3×9 (FORMATO ESPAÑOL)
       - 3 filas × 9 columnas = 27 casillas
       - Exactamente 5 canciones por fila (15 total) + 4 huecos por fila (12 total)
       - Entre 1 y 3 canciones por columna (ninguna columna vacía)
       - Evita 4 huecos seguidos en la misma fila
    ========================================================= */
    function generate3x9Mask() {
        let bestMask = null;
        for (let attempt = 0; attempt < 40; attempt++) {
            const colCounts = [1, 1, 1, 1, 1, 1, 1, 1, 1];
            let remaining = 6; // 9 + 6 = 15
            while (remaining > 0) {
                const c = Math.floor(Math.random() * 9);
                if (colCounts[c] < 3) {
                    colCounts[c]++;
                    remaining--;
                }
            }

            const cols3 = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8].filter(c => colCounts[c] === 3));
            const cols2 = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8].filter(c => colCounts[c] === 2));
            const cols1 = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8].filter(c => colCounts[c] === 1));

            const mask = [
                Array(9).fill(false),
                Array(9).fill(false),
                Array(9).fill(false)
            ];
            const rowCounts = [0, 0, 0];

            for (const c of cols3) {
                mask[0][c] = true;
                mask[1][c] = true;
                mask[2][c] = true;
                rowCounts[0]++;
                rowCounts[1]++;
                rowCounts[2]++;
            }
            for (const c of cols2) {
                const rows = shuffle([0, 1, 2]).toSorted((a, b) => rowCounts[a] - rowCounts[b]);
                mask[rows[0]][c] = true;
                mask[rows[1]][c] = true;
                rowCounts[rows[0]]++;
                rowCounts[rows[1]]++;
            }
            for (const c of cols1) {
                const rows = shuffle([0, 1, 2]).toSorted((a, b) => rowCounts[a] - rowCounts[b]);
                mask[rows[0]][c] = true;
                rowCounts[rows[0]]++;
            }

            bestMask = mask;
            const hasLongGap = mask.some(row => row.map(v => (v ? "1" : "0")).join("").includes("0000"));
            if (!hasLongGap) {
                return mask;
            }
        }
        return bestMask;
    }

    function generateSingle3x9Card(pool, sortByCols) {
        const mask = generate3x9Mask();
        const shuffled = shuffle(pool).slice(0, CARDS_NEED);
        const picked = sortByCols
            ? shuffled.toSorted((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }))
            : shuffled;

        const grid = [
            Array(9).fill(null),
            Array(9).fill(null),
            Array(9).fill(null)
        ];

        let idx = 0;
        for (let c = 0; c < 9; c++) {
            for (let r = 0; r < 3; r++) {
                if (mask[r][c]) {
                    grid[r][c] = picked[idx++];
                }
            }
        }

        const songSetSig = picked.toSorted((a, b) => a.localeCompare(b, "es")).join("||");
        const layoutSig = grid.map(row => row.map(x => x || "_").join("|")).join("//");
        const rowSigs = grid.map(row =>
            row.filter(Boolean).toSorted((a, b) => a.localeCompare(b, "es")).join("|")
        );

        return { grid, songSetSig, layoutSig, rowSigs };
    }

    function generateUniqueCards(count, pool, sortByCols) {
        const safePool = [...pool];
        while (safePool.length < CARDS_NEED) {
            safePool.push("♫ Villancico " + (safePool.length + 1));
        }

        const maxSongSets = combinations(safePool.length, CARDS_NEED);
        const enforceDistinctSongSets = maxSongSets >= count;

        const cards = [];
        const usedSongSets = new Set();
        const usedLayouts = new Set();
        const usedRows = new Set();

        for (let i = 0; i < count; i++) {
            let chosen = null;
            let fallback = null;

            for (let attempt = 0; attempt < 260; attempt++) {
                const cand = generateSingle3x9Card(safePool, sortByCols);

                if (usedLayouts.has(cand.layoutSig)) continue;

                if (enforceDistinctSongSets && usedSongSets.has(cand.songSetSig) && attempt < 200) {
                    continue;
                }

                if (!fallback) fallback = cand;

                const hasDupRow = cand.rowSigs.some(rs => usedRows.has(rs));
                if (!hasDupRow || attempt >= 160) {
                    chosen = cand;
                    break;
                }
            }

            const finalCard = chosen || fallback || generateSingle3x9Card(safePool, sortByCols);
            usedSongSets.add(finalCard.songSetSig);
            usedLayouts.add(finalCard.layoutSig);
            finalCard.rowSigs.forEach(rs => usedRows.add(rs));
            cards.push(finalCard);
        }

        return cards;
    }

    /* =========================================================
       IMPRESIÓN A4 Y VISTA PREVIA
    ========================================================= */
    function updatePageOrientation(perPage) {
        const styleEl = document.getElementById("dynamic-page-style");
        if (!styleEl) return;
        styleEl.textContent = perPage === 1
            ? "@page { size: A4 landscape; margin: 0; }"
            : "@page { size: A4 portrait; margin: 0; }";
    }

    function renderPrintPreview() {
        const preview = document.getElementById("print-preview");
        if (!preview) return;

        const perPage = parseInt(document.getElementById("cards-per-page").value, 10) || 3;
        const startNum = parseBoundedInt(document.getElementById("start-num"), 1, 999, 1);
        const theme = document.getElementById("print-theme").value;
        const blankStyle = document.getElementById("blank-style").value;
        const title = getCustomTitle();
        const showPlayerLine = document.getElementById("opt-player-line").checked;
        const includeHost = document.getElementById("opt-host-sheet").checked;
        const showQrHost = document.getElementById("opt-qr-host").checked;
        const showQrCards = document.getElementById("opt-qr-cards").checked;
        const includeSlips = document.getElementById("opt-slips").checked;
        const safeSpotifyUrl = escapeHtml(currentSpotifyUrl);
        const safeTitle = escapeHtml(title);

        updatePageOrientation(perPage);

        const orientation = perPage === 1 ? "landscape" : "portrait";
        const themeClass = "theme-" + theme;
        const blankClass = "blank-" + blankStyle;
        const layoutClass = "layout-" + perPage;

        const cardQrSvg = showQrCards
            ? getQrSvgMarkup("card-qr-svg", "Código QR de la playlist de Spotify")
            : "";
        const hostQrSvg = (includeHost && showQrHost)
            ? getQrSvgMarkup("host-qr-svg", "Código QR de la playlist de Spotify")
            : "";

        const chunks = [];
        let totalPages = 0;

        for (let i = 0; i < currentCards.length; i += perPage) {
            totalPages++;
            const slice = currentCards.slice(i, i + perPage);
            chunks.push(`<div class="a4-sheet ${orientation} ${layoutClass} ${themeClass} ${blankClass}"><div class="sheet-grid">`);

            for (let slot = 0; slot < perPage; slot++) {
                const isLastRow = slot === perPage - 1;
                if (slot >= slice.length) {
                    chunks.push(`<div class="card-slot card-slot-empty ${isLastRow ? "last-row" : ""}"></div>`);
                    continue;
                }

                const card = slice[slot];
                const cardNum = startNum + i + slot;
                const cutMark = !isLastRow ? `<span class="cut-icon-h" aria-hidden="true">✂</span>` : "";
                const cardQrHtml = showQrCards
                    ? `<a class="card-qr-link" href="${safeSpotifyUrl}" target="_blank" rel="noopener noreferrer" aria-label="Abrir playlist de Spotify del cartón ${padNum(cardNum)}">${cardQrSvg}</a>`
                    : "";

                chunks.push(`<div class="card-slot ${isLastRow ? "last-row" : ""}">${cutMark}<div class="bingo-card">`);
                chunks.push(`
                    <div class="card-header">
                        <div class="card-title-group">
                            <span class="card-title">${HEADER_TREE_SVG} ${safeTitle}</span>
                            <span class="card-sub">15 canciones · 12 huecos</span>
                        </div>
                        <div class="card-right-group">
                            <div class="card-num-badge">Cartón #${padNum(cardNum)}</div>
                            ${cardQrHtml}
                        </div>
                    </div>
                `);

                chunks.push(`<div class="card-body"><div class="card-grid-3x9">`);
                for (let r = 0; r < 3; r++) {
                    for (let c = 0; c < 9; c++) {
                        const val = card.grid[r][c];
                        if (val === null) {
                            const altCls = (r + c) % 2 === 1 ? "alt-tint" : "";
                            const iconSvg = blankStyle === "icons"
                                ? BLANK_SVGS[(cardNum * 5 + r * 3 + c) % BLANK_SVGS.length]
                                : "";
                            chunks.push(`<div class="c-blank ${altCls}">${iconSvg}</div>`);
                        } else {
                            const lenCls = getLengthClass(val);
                            chunks.push(`<div class="c-cell ${lenCls}">${escapeHtml(val)}</div>`);
                        }
                    }
                }
                chunks.push(`</div></div>`);

                chunks.push(`<div class="card-footer">`);
                if (showPlayerLine) {
                    chunks.push(`<span class="player-line">Jugador: <span class="player-blank"></span></span>`);
                } else {
                    chunks.push(`<span>Edición Navideña 3×9</span>`);
                }
                chunks.push(`<span><a class="card-spotify-link" href="${safeSpotifyUrl}" target="_blank" rel="noopener noreferrer">♫ Playlist Spotify</a> · Línea (5) · Bingo (15) · #${padNum(cardNum)}</span>`);
                chunks.push(`</div>`);

                chunks.push(`</div></div>`);
            }

            chunks.push(`</div></div>`);
        }

        if (includeHost) {
            const sortedSongs = songs.toSorted((a, b) => a.localeCompare(b, "es"));
            const hostPerPage = orientation === "landscape" ? 36 : 40;
            for (let h = 0; h < sortedSongs.length; h += hostPerPage) {
                totalPages++;
                const chunk = sortedSongs.slice(h, h + hostPerPage);
                const isLastHostPage = (h + hostPerPage) >= sortedSongs.length;

                chunks.push(`<div class="a4-sheet ${orientation} host-sheet ${themeClass}">`);
                chunks.push(`
                    <div class="host-header">
                        <h2>🎤 Hoja de control — ${safeTitle}</h2>
                        <span>${sortedSongs.length} canciones · ${currentCards.length} cartones (#${padNum(startNum)}–#${padNum(startNum + currentCards.length - 1)})</span>
                    </div>
                    <p class="host-note">Marca cada canción según vaya sonando para comprobar fácilmente a los ganadores de <strong>Línea</strong> (cualquier fila de 5 canciones) y <strong>Bingo</strong> (las 15 canciones del cartón).</p>
                    ${(showQrHost && h === 0) ? `
                    <div class="host-spotify-bar">
                        <div class="host-spotify-text">
                            <p class="host-spotify-title">🎵 Playlist de Spotify para jugar</p>
                            <p class="host-spotify-sub">Escanea el código QR con el móvil o pulsa el enlace (si usas el PDF) para reproducir los villancicos en aleatorio:</p>
                            <a class="host-spotify-url" href="${safeSpotifyUrl}" target="_blank" rel="noopener noreferrer">open.spotify.com/playlist/11nQ1ukSMGcMz7pSddt2SG (acceso directo a la lista)</a>
                        </div>
                        <a class="host-qr-wrap" href="${safeSpotifyUrl}" target="_blank" rel="noopener noreferrer" aria-label="Abrir playlist de Spotify desde la hoja de control">
                            ${hostQrSvg}
                            <span class="host-qr-caption">ESCANEAR SPOTIFY</span>
                        </a>
                    </div>` : ""}
                    <div class="host-list">
                `);

                chunk.forEach(song => {
                    chunks.push(`
                        <div class="host-item">
                            <span class="host-checkbox"></span>
                            <span class="host-song-text">${escapeHtml(song)}</span>
                            <span class="host-order-box">#__</span>
                        </div>
                    `);
                });
                chunks.push(`</div>`);

                if (isLastHostPage) {
                    chunks.push(`
                        <div class="host-winners-box">
                            <div class="winner-slot">
                                <strong>🏆 Ganador/a de LÍNEA (5 en fila)</strong>
                                <div class="winner-line">Nombre / Cartón #:</div>
                                <div class="winner-line">Premio:</div>
                            </div>
                            <div class="winner-slot">
                                <strong>🎉 Ganador/a de BINGO (15 canciones)</strong>
                                <div class="winner-line">Nombre / Cartón #:</div>
                                <div class="winner-line">Premio:</div>
                            </div>
                        </div>
                    `);
                }
                chunks.push(`</div>`);
            }
        }

        if (includeSlips) {
            const slipsPerPage = orientation === "landscape" ? 18 : 24;
            const sortedSongs = songs.toSorted((a, b) => a.localeCompare(b, "es"));
            for (let s = 0; s < sortedSongs.length; s += slipsPerPage) {
                totalPages++;
                const chunk = sortedSongs.slice(s, s + slipsPerPage);
                chunks.push(`<div class="a4-sheet ${orientation} host-sheet ${themeClass}">`);
                chunks.push(`
                    <div class="host-header">
                        <h2>✂️ Papeletas recortables para sorteo</h2>
                        <span>Recorta por las líneas discontinuas · Pág. ${Math.floor(s / slipsPerPage) + 1}</span>
                    </div>
                    <div class="slips-grid">
                `);

                chunk.forEach((song, idx) => {
                    chunks.push(`
                        <div class="slip-item">
                            <span>${escapeHtml(song)}</span>
                            <span class="slip-tag">♫ ${s + idx + 1}/${sortedSongs.length}</span>
                        </div>
                    `);
                });
                chunks.push(`</div></div>`);
            }
        }

        const fragment = document.createRange().createContextualFragment(chunks.join(""));
        preview.replaceChildren(fragment);

        const summaryEl = document.getElementById("print-summary");
        if (summaryEl) {
            summaryEl.textContent = `${currentCards.length} cartones · ${totalPages} hoja${totalPages === 1 ? "" : "s"} A4`;
        }
    }

    function regenerateAll() {
        const countInput = document.getElementById("card-count");
        const count = parseBoundedInt(countInput, 1, 120, 12);
        const sortByCols = document.getElementById("opt-sort-cols").checked;
        currentCards = generateUniqueCards(count, songs, sortByCols);
        renderPrintPreview();
    }

    function printCards() {
        window.print();
    }

    /* =========================================================
       GESTIÓN DE LA LISTA DE CANCIONES (SIN window.alert)
    ========================================================= */
    function updateSongsStatus() {
        const textarea = document.getElementById("songs-input");
        const list = parseSongsFromTextarea(textarea.value);
        const msg = document.getElementById("songs-status-msg");
        const combos = combinations(list.length, CARDS_NEED);

        document.getElementById("song-count-summary").textContent = String(songs.length);
        document.getElementById("combos-summary").textContent = formatIntEs(combinations(songs.length, CARDS_NEED));

        if (list.length < CARDS_NEED) {
            msg.textContent = `⚠️ Tienes ${list.length} canciones únicas (mínimo ${CARDS_NEED} para rellenar un cartón).`;
            msg.className = "songs-error";
        } else if (list.length === CARDS_NEED) {
            msg.textContent = `ℹ️ ${list.length} canciones: todos compartirían las mismas 15 canciones en distinto hueco (añade al menos 5 más).`;
            msg.className = "songs-warning";
        } else if (list.length < 20) {
            msg.textContent = `ℹ️ ${list.length} canciones (${formatIntEs(combos)} combinaciones distintas). Ideal añadir hasta 20–30.`;
            msg.className = "songs-warning";
        } else {
            msg.textContent = `✅ ${list.length} canciones únicas · ${formatIntEs(combos)} combinaciones posibles de cartón.`;
            msg.className = "songs-ok";
        }
    }

    function applySongs() {
        const textarea = document.getElementById("songs-input");
        const parsed = parseSongsFromTextarea(textarea.value);
        const msg = document.getElementById("songs-status-msg");

        if (parsed.length < CARDS_NEED) {
            const details = document.getElementById("songs-details");
            if (details && !details.open) {
                details.open = true;
            }
            msg.textContent = `❌ No se puede aplicar: necesitas al menos ${CARDS_NEED} canciones únicas para el formato 3×9 (ahora tienes ${parsed.length}).`;
            msg.className = "songs-error";
            return;
        }

        songs = parsed;
        textarea.value = songs.join("\n");
        saveSongs(songs);
        updateSongsStatus();
        regenerateAll();
        newPlayCard();
    }

    function addSuggestedSongs() {
        const textarea = document.getElementById("songs-input");
        const current = parseSongsFromTextarea(textarea.value);
        const seen = new Set(current.map(s => s.toLowerCase()));
        let added = 0;

        EXTRA_SUGGESTED_SONGS.forEach(s => {
            if (!seen.has(s.toLowerCase())) {
                current.push(s);
                seen.add(s.toLowerCase());
                added++;
            }
        });

        textarea.value = current.join("\n");
        if (added > 0) {
            applySongs();
        } else {
            updateSongsStatus();
        }
    }

    function resetDefaultSongs() {
        songs = [...DEFAULT_SONGS];
        currentSpotifyUrl = DEFAULT_SPOTIFY_URL;
        saveSongs(songs);
        savePlaylistMeta(currentSpotifyUrl, DEFAULT_TITLE);
        const titleInput = document.getElementById("custom-title");
        if (titleInput) titleInput.value = DEFAULT_TITLE;
        document.getElementById("songs-input").value = songs.join("\n");
        syncSpotifyUi();
        updateSongsStatus();
        regenerateAll();
        newPlayCard();
    }

    function syncSpotifyUi() {
        document.querySelectorAll("a.spotify-url-preview").forEach(el => {
            el.href = currentSpotifyUrl;
            el.textContent = currentSpotifyUrl;
        });
        document.querySelectorAll("a.btn-spotify").forEach(el => {
            el.href = currentSpotifyUrl;
        });
        renderStaticQrContainers();
        updatePlayCardTitle();
    }

    function setSpotifyLoadStatus(message, isError) {
        const statusEl = document.getElementById("spotify-load-status");
        if (!statusEl) return;
        statusEl.textContent = message || "";
        statusEl.classList.toggle("is-error", Boolean(isError));
    }

    function updateSpotifyAuthUi() {
        const btn = document.getElementById("btn-spotify-auth");
        if (!btn || !window.SpotifyPlaylist) return;
        const status = window.SpotifyPlaylist.getAuthStatus();
        if (status.connected) {
            btn.textContent = "✅ Spotify conectado (Desconectar)";
            btn.dataset.connected = "true";
        } else {
            btn.textContent = "🔗 Conectar con Spotify";
            btn.dataset.connected = "false";
        }
    }

    async function loadPlaylistFromSpotify(inputValue) {
        if (!window.SpotifyPlaylist) return;
        const raw = (inputValue || "").trim();
        if (!raw) {
            setSpotifyLoadStatus("Pega primero un enlace o URI de playlist de Spotify.", true);
            return;
        }

        const btnLoad = document.getElementById("btn-load-playlist");
        if (btnLoad) btnLoad.disabled = true;
        setSpotifyLoadStatus("Leyendo canciones de Spotify…", false);

        try {
            const cleanTitles = document.getElementById("opt-clean-titles")?.checked !== false;
            const result = await window.SpotifyPlaylist.fetchPlaylist(raw, { cleanTitles });

            if (result.songs.length === 0) {
                setSpotifyLoadStatus("La playlist no contiene canciones reproducibles.", true);
                return;
            }

            currentSpotifyUrl = result.url;
            songs = result.songs;
            saveSongs(songs);
            savePlaylistMeta(result.url, result.name);

            const textarea = document.getElementById("songs-input");
            if (textarea) textarea.value = songs.join("\n");

            const titleInput = document.getElementById("custom-title");
            if (titleInput && result.name) {
                titleInput.value = result.name.slice(0, 52);
            }

            syncSpotifyUi();
            updateSongsStatus();
            if (songs.length >= CARDS_NEED) {
                regenerateAll();
                newPlayCard();
                setSpotifyLoadStatus(`✅ «${result.name}» cargada (${songs.length} canciones únicas).`, false);
            } else {
                setSpotifyLoadStatus(`⚠️ «${result.name}» solo tiene ${songs.length} canciones (mínimo ${CARDS_NEED}). Añade más en el editor.`, true);
            }
        } catch (err) {
            if (err && err.code === "NEED_AUTH") {
                if (!window.SpotifyPlaylist.getClientId()) {
                    const details = document.getElementById("spotify-setup-details");
                    if (details) details.open = true;
                    setSpotifyLoadStatus("Configura tu Client ID de Spotify abajo y pulsa «Conectar con Spotify».", true);
                } else {
                    setSpotifyLoadStatus("Redirigiendo a Spotify para autorizar…", false);
                    try {
                        await window.SpotifyPlaylist.startPkceLogin(raw);
                    } catch (authErr) {
                        setSpotifyLoadStatus(authErr.message, true);
                    }
                }
            } else {
                setSpotifyLoadStatus(err.message || "Error al leer la playlist.", true);
            }
        } finally {
            if (btnLoad) btnLoad.disabled = false;
        }
    }

    /* =========================================================
       MODO 2: JUGAR EN PANTALLA (CARTÓN 3×9 ACCESIBLE)
    ========================================================= */
    function updatePlayCardTitle() {
        const titleEl = document.getElementById("play-card-title");
        if (titleEl) {
            titleEl.textContent = "🎶 " + getCustomTitle();
        }
    }

    function newPlayCard() {
        const sortByCols = document.getElementById("opt-sort-cols").checked;
        playCard = generateSingle3x9Card(songs, sortByCols);
        renderPlayCard();
    }

    function renderPlayCard() {
        updatePlayCardTitle();

        const gridEl = document.getElementById("play-grid");
        if (!gridEl || !playCard) return;

        const nodes = [];
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 9; c++) {
                const val = playCard.grid[r][c];
                if (val === null) {
                    const blank = document.createElement("div");
                    blank.className = (r + c) % 2 === 1 ? "blank-play alt-tint" : "blank-play";
                    blank.setAttribute("aria-hidden", "true");
                    const svgFrag = document.createRange().createContextualFragment(
                        BLANK_SVGS[(r * 4 + c) % BLANK_SVGS.length]
                    );
                    blank.replaceChildren(svgFrag);
                    nodes.push(blank);
                } else {
                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.className = "cell-play";
                    btn.dataset.row = String(r);
                    btn.dataset.col = String(c);
                    btn.setAttribute("aria-pressed", "false");
                    btn.textContent = val;
                    nodes.push(btn);
                }
            }
        }

        gridEl.replaceChildren(...nodes);
        updatePlayStatus(false);
    }

    function togglePlayCell(btn) {
        const isMarked = btn.classList.toggle("marked");
        btn.setAttribute("aria-pressed", isMarked ? "true" : "false");
        updatePlayStatus(true);
    }

    function clearPlayMarks() {
        document.querySelectorAll("#play-grid .cell-play").forEach(btn => {
            btn.classList.remove("marked", "row-winner");
            btn.setAttribute("aria-pressed", "false");
        });
        updatePlayStatus(false);
    }

    function updatePlayStatus(fromClick) {
        let totalMarked = 0;
        let completedRows = 0;

        for (let r = 0; r < 3; r++) {
            const rowCells = Array.from(document.querySelectorAll(`#play-grid .cell-play[data-row="${r}"]`));
            const rowMarked = rowCells.filter(el => el.classList.contains("marked")).length;
            totalMarked += rowMarked;

            const isFullRow = rowMarked === 5;
            if (isFullRow) completedRows++;
            rowCells.forEach(el => el.classList.toggle("row-winner", isFullRow));
        }

        const counterEl = document.getElementById("play-counter");
        if (counterEl) {
            counterEl.textContent = `Aciertos: ${totalMarked} / 15 · Líneas: ${completedRows} / 3`;
        }

        const status = document.getElementById("play-status");
        if (!status) return;

        if (totalMarked === 15) {
            status.textContent = "🎉🎊 ¡¡BINGO!! ¡Has completado las 15 canciones! 🎊🎉";
            status.classList.add("celebrate");
        } else if (completedRows >= 1) {
            status.textContent = completedRows === 1
                ? "🏆 ¡LÍNEA! ¡Sigue tachando hasta conseguir el BINGO!"
                : `🏆 ¡${completedRows} LÍNEAS! ¡Ya casi tienes el BINGO!`;
            status.classList.add("celebrate");
        } else {
            status.textContent = fromClick
                ? `Llevas ${totalMarked} de 15 canciones marcadas.`
                : "¡Haz clic en las canciones según vayan sonando!";
            status.classList.remove("celebrate");
        }
    }

    /* =========================================================
       PESTAÑAS ACCESIBLES (ROVING TABINDEX + TECLADO)
    ========================================================= */
    function switchMode(mode) {
        const isPrint = mode !== "play";
        document.body.classList.toggle("mode-print", isPrint);
        document.body.classList.toggle("mode-play", !isPrint);

        const tabPrint = document.getElementById("tab-print");
        const tabPlay = document.getElementById("tab-play");
        const viewPrint = document.getElementById("view-print");
        const viewPlay = document.getElementById("view-play");

        if (tabPrint) {
            tabPrint.setAttribute("aria-selected", isPrint ? "true" : "false");
            tabPrint.setAttribute("tabindex", isPrint ? "0" : "-1");
        }
        if (tabPlay) {
            tabPlay.setAttribute("aria-selected", isPrint ? "false" : "true");
            tabPlay.setAttribute("tabindex", isPrint ? "-1" : "0");
        }
        if (viewPrint) {
            viewPrint.hidden = !isPrint;
        }
        if (viewPlay) {
            viewPlay.hidden = isPrint;
        }

        const activeTab = isPrint ? tabPrint : tabPlay;
        if (activeTab && typeof activeTab.scrollIntoView === "function") {
            activeTab.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
    }

    function initTabs() {
        const tabPrint = document.getElementById("tab-print");
        const tabPlay = document.getElementById("tab-play");
        const tabs = [tabPrint, tabPlay].filter(Boolean);
        if (tabs.length === 0) return;

        tabs.forEach((tab, index) => {
            tab.addEventListener("click", () => {
                switchMode(tab.id === "tab-play" ? "play" : "print");
            });

            tab.addEventListener("keydown", event => {
                let targetIndex = null;
                if (event.key === "ArrowRight") {
                    targetIndex = (index + 1) % tabs.length;
                } else if (event.key === "ArrowLeft") {
                    targetIndex = (index - 1 + tabs.length) % tabs.length;
                } else if (event.key === "Home") {
                    targetIndex = 0;
                } else if (event.key === "End") {
                    targetIndex = tabs.length - 1;
                }

                if (targetIndex === null) return;
                event.preventDefault();
                const targetTab = tabs[targetIndex];
                switchMode(targetTab.id === "tab-play" ? "play" : "print");
                targetTab.focus();
            });
        });
    }

    /* =========================================================
       INICIALIZACIÓN
    ========================================================= */
    function init() {
        initThemeManager();
        initTabs();
        setupDialogClosedByFallback();

        try {
            const savedMeta = localStorage.getItem(PLAYLIST_STORAGE_KEY);
            if (savedMeta) {
                const parsedMeta = JSON.parse(savedMeta);
                const titleInput = document.getElementById("custom-title");
                if (parsedMeta && parsedMeta.title && titleInput) {
                    titleInput.value = String(parsedMeta.title).slice(0, 52);
                }
            }
        } catch (e) { /* Ignorar */ }

        syncSpotifyUi();

        const textarea = document.getElementById("songs-input");
        if (textarea) {
            textarea.value = songs.join("\n");
            textarea.addEventListener("input", updateSongsStatus);
        }

        // Controles vista imprimir
        document.getElementById("card-count").addEventListener("change", regenerateAll);
        document.getElementById("start-num").addEventListener("change", renderPrintPreview);
        document.getElementById("cards-per-page").addEventListener("change", renderPrintPreview);
        document.getElementById("print-theme").addEventListener("change", renderPrintPreview);
        document.getElementById("blank-style").addEventListener("change", renderPrintPreview);
        document.getElementById("custom-title").addEventListener("input", () => {
            renderPrintPreview();
            updatePlayCardTitle();
        });
        document.getElementById("opt-sort-cols").addEventListener("change", () => {
            regenerateAll();
            newPlayCard();
        });
        document.getElementById("opt-player-line").addEventListener("change", renderPrintPreview);
        document.getElementById("opt-host-sheet").addEventListener("change", renderPrintPreview);
        document.getElementById("opt-qr-host").addEventListener("change", renderPrintPreview);
        document.getElementById("opt-qr-cards").addEventListener("change", renderPrintPreview);
        document.getElementById("opt-slips").addEventListener("change", renderPrintPreview);

        document.getElementById("btn-print").addEventListener("click", printCards);
        document.getElementById("btn-shuffle").addEventListener("click", regenerateAll);

        // Barra Spotify + Modal QR
        document.getElementById("panel-qr-thumb").addEventListener("click", openQrModal);
        document.getElementById("play-qr-thumb").addEventListener("click", openQrModal);
        document.getElementById("btn-open-qr-panel").addEventListener("click", openQrModal);
        document.getElementById("btn-open-qr-play").addEventListener("click", openQrModal);
        document.getElementById("btn-close-modal").addEventListener("click", closeQrModal);
        document.getElementById("btn-copy-panel").addEventListener("click", () => copySpotifyUrl("copy-toast-panel"));
        document.getElementById("btn-copy-modal").addEventListener("click", () => copySpotifyUrl("copy-toast-modal"));

        // Editor de canciones
        document.getElementById("btn-apply-songs").addEventListener("click", applySongs);
        document.getElementById("btn-add-extra").addEventListener("click", addSuggestedSongs);
        document.getElementById("btn-reset-songs").addEventListener("click", resetDefaultSongs);

        // Juego en pantalla
        document.getElementById("btn-new-play").addEventListener("click", newPlayCard);
        document.getElementById("btn-clear-play").addEventListener("click", clearPlayMarks);
        document.getElementById("play-grid").addEventListener("click", event => {
            const btn = event.target.closest(".cell-play");
            if (btn) {
                togglePlayCell(btn);
            }
        });

        // Integración Spotify OAuth PKCE (v2.0)
        if (window.SpotifyPlaylist) {
            const redirectEl = document.getElementById("spotify-redirect-uri");
            if (redirectEl) redirectEl.textContent = window.SpotifyPlaylist.getRedirectUri();

            const clientIdInput = document.getElementById("spotify-client-id");
            if (clientIdInput) clientIdInput.value = window.SpotifyPlaylist.getClientId();

            const playlistInput = document.getElementById("spotify-playlist-input");
            if (playlistInput && currentSpotifyUrl !== DEFAULT_SPOTIFY_URL) {
                playlistInput.value = currentSpotifyUrl;
            }

            updateSpotifyAuthUi();

            document.getElementById("btn-save-client-id")?.addEventListener("click", () => {
                const val = clientIdInput ? clientIdInput.value : "";
                const saved = window.SpotifyPlaylist.setClientId(val);
                setSpotifyLoadStatus(saved ? "✅ Client ID guardado. Ya puedes conectar con Spotify." : "Client ID borrado.", !saved);
            });

            document.getElementById("btn-copy-redirect")?.addEventListener("click", () => {
                const uri = window.SpotifyPlaylist.getRedirectUri();
                if (navigator.clipboard && window.isSecureContext) {
                    navigator.clipboard.writeText(uri).then(() => {
                        setSpotifyLoadStatus("✅ Redirect URI copiada al portapapeles.", false);
                    }).catch(() => {});
                }
            });

            document.getElementById("btn-spotify-auth")?.addEventListener("click", async () => {
                const btn = document.getElementById("btn-spotify-auth");
                if (btn && btn.dataset.connected === "true") {
                    window.SpotifyPlaylist.disconnect();
                    updateSpotifyAuthUi();
                    setSpotifyLoadStatus("Sesión de Spotify desconectada.", false);
                    return;
                }
                try {
                    const pending = playlistInput ? playlistInput.value.trim() : "";
                    await window.SpotifyPlaylist.startPkceLogin(pending);
                } catch (err) {
                    const details = document.getElementById("spotify-setup-details");
                    if (details) details.open = true;
                    setSpotifyLoadStatus(err.message, true);
                }
            });

            document.getElementById("btn-load-playlist")?.addEventListener("click", () => {
                loadPlaylistFromSpotify(playlistInput ? playlistInput.value : "");
            });

            window.SpotifyPlaylist.handleAuthCallbackIfPresent().then(cb => {
                updateSpotifyAuthUi();
                if (cb.handled) {
                    if (cb.error) {
                        setSpotifyLoadStatus(cb.error, true);
                    } else if (cb.pendingPlaylistInput) {
                        if (playlistInput) playlistInput.value = cb.pendingPlaylistInput;
                        loadPlaylistFromSpotify(cb.pendingPlaylistInput);
                    } else {
                        setSpotifyLoadStatus("✅ Conectado con Spotify. Pega una playlist y pulsa «Cargar playlist».", false);
                    }
                }
            });
        }

        updateSongsStatus();
        regenerateAll();
        newPlayCard();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
