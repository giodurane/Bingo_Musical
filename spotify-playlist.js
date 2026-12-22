(function (global) {
    "use strict";

    const CLIENT_ID_KEY = "bingomusical_spotify_client_id";
    const TOKEN_KEY = "bingomusical_spotify_token";
    const PKCE_VERIFIER_KEY = "bingomusical_pkce_verifier";
    const PKCE_STATE_KEY = "bingomusical_pkce_state";
    const PENDING_PLAYLIST_KEY = "bingomusical_pending_playlist";

    const AUTH_ENDPOINT = "https://accounts.spotify.com/authorize";
    const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";
    const API_BASE = "https://api.spotify.com/v1";
    const SCOPES = "playlist-read-private playlist-read-collaborative";

    function getRedirectUri() {
        return global.location.origin + global.location.pathname;
    }

    function getClientId() {
        try {
            return (localStorage.getItem(CLIENT_ID_KEY) || "").trim();
        } catch (e) {
            return "";
        }
    }

    function setClientId(clientId) {
        const clean = (clientId || "").trim();
        try {
            if (clean) {
                localStorage.setItem(CLIENT_ID_KEY, clean);
            } else {
                localStorage.removeItem(CLIENT_ID_KEY);
            }
        } catch (e) { /* Ignorar */ }
        return clean;
    }

    function loadTokenData() {
        try {
            const raw = localStorage.getItem(TOKEN_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function saveTokenData(data) {
        try {
            localStorage.setItem(TOKEN_KEY, JSON.stringify(data));
        } catch (e) { /* Ignorar */ }
    }

    function disconnect() {
        try {
            localStorage.removeItem(TOKEN_KEY);
        } catch (e) { /* Ignorar */ }
    }

    function getAuthStatus() {
        const tok = loadTokenData();
        if (!tok || !tok.access_token) {
            return { connected: false, expiresAt: 0, hasRefreshToken: false };
        }
        return {
            connected: true,
            expiresAt: tok.expires_at || 0,
            hasRefreshToken: Boolean(tok.refresh_token)
        };
    }

    function parsePlaylistInput(raw) {
        const value = (raw || "").trim();
        if (!value) return null;

        // Formato URI: spotify:playlist:11nQ1ukSMGcMz7pSddt2SG
        const uriMatch = value.match(/^spotify:playlist:([a-zA-Z0-9]{10,40})$/i);
        if (uriMatch) {
            const id = uriMatch[1];
            return { id, url: `https://open.spotify.com/playlist/${id}` };
        }

        // Formato URL: https://open.spotify.com/playlist/11nQ1ukSMGcMz7pSddt2SG?...
        try {
            const parsed = new URL(value);
            if (parsed.hostname.includes("spotify.com")) {
                const parts = parsed.pathname.split("/").filter(Boolean);
                const idx = parts.indexOf("playlist");
                if (idx !== -1 && parts[idx + 1]) {
                    const id = parts[idx + 1];
                    return { id, url: value };
                }
            }
        } catch (e) {
            // No es URL absoluta; comprobar si es ID directo
        }

        // ID directo
        if (/^[a-zA-Z0-9]{15,32}$/.test(value)) {
            return { id: value, url: `https://open.spotify.com/playlist/${value}` };
        }

        return null;
    }

    function cleanSongTitle(rawTitle) {
        if (!rawTitle) return "";
        let title = String(rawTitle).trim();
        // Limpiar sufijos habituales de versiones/remasterizaciones manteniendo el título principal
        const patterns = [
            /\s*[-–—]\s*(?:\d{4}\s*)?(?:remaster(?:ed)?(?:\s*\d{4})?|radio edit|single version|album version|explicit|live(?:\s+at\s+.*)?|acoustic|versión\s+.*|version\s+.*)$/i,
            /\s*\((?:\d{4}\s*)?(?:remaster(?:ed)?(?:\s*\d{4})?|radio edit|single version|album version|feat\.?[^)]*|ft\.?[^)]*|with\s+[^)]*|explicit|live[^)]*)\)\s*$/i,
            /\s*\[(?:\d{4}\s*)?(?:remaster(?:ed)?(?:\s*\d{4})?|explicit|radio edit|feat\.?[^\]]*)\]\s*$/i
        ];
        let prev;
        do {
            prev = title;
            for (const rx of patterns) {
                title = title.replace(rx, "").trim();
            }
        } while (title !== prev && title.length > 0);
        return title || String(rawTitle).trim();
    }

    function base64UrlEncode(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }

    function generateRandomString(length) {
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
        const arr = new Uint8Array(length);
        global.crypto.getRandomValues(arr);
        let out = "";
        for (let i = 0; i < arr.length; i++) {
            out += chars[arr[i] % chars.length];
        }
        return out;
    }

    async function sha256(plain) {
        const encoder = new TextEncoder();
        const data = encoder.encode(plain);
        return global.crypto.subtle.digest("SHA-256", data);
    }

    async function startPkceLogin(pendingPlaylistInput) {
        const clientId = getClientId();
        if (!clientId) {
            throw new Error("Falta el Client ID de Spotify. Introdúcelo primero en la configuración de conexión.");
        }
        if (!global.crypto || !global.crypto.subtle) {
            throw new Error("Tu navegador requiere HTTPS o localhost para usar Web Crypto (OAuth PKCE).");
        }

        const verifier = generateRandomString(64);
        const state = generateRandomString(24);
        const challenge = base64UrlEncode(await sha256(verifier));

        sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
        sessionStorage.setItem(PKCE_STATE_KEY, state);
        if (pendingPlaylistInput) {
            sessionStorage.setItem(PENDING_PLAYLIST_KEY, pendingPlaylistInput);
        } else {
            sessionStorage.removeItem(PENDING_PLAYLIST_KEY);
        }

        const params = new URLSearchParams({
            response_type: "code",
            client_id: clientId,
            scope: SCOPES,
            redirect_uri: getRedirectUri(),
            state,
            code_challenge_method: "S256",
            code_challenge: challenge
        });

        global.location.assign(`${AUTH_ENDPOINT}?${params.toString()}`);
    }

    async function exchangeCodeForToken(code) {
        const clientId = getClientId();
        const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
        if (!clientId || !verifier) {
            throw new Error("Sesión PKCE incompleta. Vuelve a pulsar «Conectar con Spotify».");
        }

        const body = new URLSearchParams({
            client_id: clientId,
            grant_type: "authorization_code",
            code,
            redirect_uri: getRedirectUri(),
            code_verifier: verifier
        });

        const res = await fetch(TOKEN_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body
        });

        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`Error al autenticar con Spotify (${res.status}): ${errText}`);
        }

        const data = await res.json();
        saveTokenData({
            access_token: data.access_token,
            refresh_token: data.refresh_token || "",
            expires_at: Date.now() + (Number(data.expires_in || 3600) - 60) * 1000
        });
    }

    async function refreshAccessToken() {
        const clientId = getClientId();
        const tok = loadTokenData();
        if (!clientId || !tok || !tok.refresh_token) {
            return null;
        }

        const body = new URLSearchParams({
            client_id: clientId,
            grant_type: "refresh_token",
            refresh_token: tok.refresh_token
        });

        const res = await fetch(TOKEN_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body
        });

        if (!res.ok) {
            disconnect();
            return null;
        }

        const data = await res.json();
        const updated = {
            access_token: data.access_token,
            refresh_token: data.refresh_token || tok.refresh_token,
            expires_at: Date.now() + (Number(data.expires_in || 3600) - 60) * 1000
        };
        saveTokenData(updated);
        return updated.access_token;
    }

    async function getValidAccessToken() {
        const tok = loadTokenData();
        if (!tok || !tok.access_token) return null;
        if (tok.expires_at && Date.now() < tok.expires_at) {
            return tok.access_token;
        }
        return refreshAccessToken();
    }

    async function handleAuthCallbackIfPresent() {
        const params = new URLSearchParams(global.location.search);
        const code = params.get("code");
        const error = params.get("error");
        const returnedState = params.get("state");

        if (!code && !error) {
            return { handled: false, pendingPlaylistInput: "", error: null };
        }

        const expectedState = sessionStorage.getItem(PKCE_STATE_KEY);
        const pendingPlaylistInput = sessionStorage.getItem(PENDING_PLAYLIST_KEY) || "";

        // Limpiar URL inmediatamente
        global.history.replaceState({}, document.title, getRedirectUri());

        if (error) {
            sessionStorage.removeItem(PKCE_VERIFIER_KEY);
            sessionStorage.removeItem(PKCE_STATE_KEY);
            sessionStorage.removeItem(PENDING_PLAYLIST_KEY);
            return { handled: true, pendingPlaylistInput, error: `Autorización cancelada o denegada (${error}).` };
        }

        if (!expectedState || returnedState !== expectedState) {
            sessionStorage.removeItem(PKCE_VERIFIER_KEY);
            sessionStorage.removeItem(PKCE_STATE_KEY);
            sessionStorage.removeItem(PENDING_PLAYLIST_KEY);
            return { handled: true, pendingPlaylistInput, error: "Error de seguridad (state inválido) al volver de Spotify." };
        }

        try {
            await exchangeCodeForToken(code);
            sessionStorage.removeItem(PKCE_VERIFIER_KEY);
            sessionStorage.removeItem(PKCE_STATE_KEY);
            sessionStorage.removeItem(PENDING_PLAYLIST_KEY);
            return { handled: true, pendingPlaylistInput, error: null };
        } catch (err) {
            return { handled: true, pendingPlaylistInput, error: err.message };
        }
    }

    async function fetchJsonWithAuth(url, token) {
        const res = await fetch(url, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (res.status === 401) {
            const refreshed = await refreshAccessToken();
            if (!refreshed) {
                throw new Error("Tu sesión de Spotify ha caducado. Pulsa «Conectar con Spotify» de nuevo.");
            }
            const retry = await fetch(url, {
                headers: { Authorization: `Bearer ${refreshed}` }
            });
            if (!retry.ok) {
                throw new Error(`Spotify devolvió error ${retry.status} al leer la playlist.`);
            }
            return retry.json();
        }
        if (!res.ok) {
            if (res.status === 404) {
                throw new Error("No se encontró esa playlist. Comprueba que el enlace sea correcto y tengas acceso a ella.");
            }
            if (res.status === 403) {
                throw new Error("No tienes permiso para leer esa playlist (puede ser privada de otro usuario).");
            }
            throw new Error(`Error ${res.status} al consultar la API de Spotify.`);
        }
        return res.json();
    }

    async function fetchPlaylist(playlistInput, options = {}) {
        const parsed = parsePlaylistInput(playlistInput);
        if (!parsed) {
            throw new Error("Introduce un enlace o URI válido de playlist de Spotify.");
        }

        const token = await getValidAccessToken();
        if (!token) {
            const err = new Error("NEED_AUTH");
            err.code = "NEED_AUTH";
            throw err;
        }

        const cleanTitles = options.cleanTitles !== false;
        const metaUrl = `${API_BASE}/playlists/${encodeURIComponent(parsed.id)}?fields=name,external_urls,tracks(items(track(name,is_local)),next,total)`;
        const playlistData = await fetchJsonWithAuth(metaUrl, token);

        const rawItems = [];
        let tracksPage = playlistData.tracks;
        while (tracksPage) {
            if (Array.isArray(tracksPage.items)) {
                rawItems.push(...tracksPage.items);
            }
            if (tracksPage.next) {
                tracksPage = await fetchJsonWithAuth(tracksPage.next, token);
            } else {
                tracksPage = null;
            }
        }

        const seen = new Set();
        const songs = [];
        for (const item of rawItems) {
            const track = item && (item.track || item.item);
            if (!track || !track.name || track.is_local) continue;
            const finalTitle = cleanTitles ? cleanSongTitle(track.name) : String(track.name).trim();
            if (!finalTitle) continue;
            const key = finalTitle.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                songs.push(finalTitle);
            }
        }

        return {
            id: parsed.id,
            name: (playlistData.name || "Bingo Musical").trim(),
            url: (playlistData.external_urls && playlistData.external_urls.spotify) || parsed.url,
            songs,
            totalTracks: rawItems.length
        };
    }

    global.SpotifyPlaylist = {
        getRedirectUri,
        getClientId,
        setClientId,
        getAuthStatus,
        disconnect,
        parsePlaylistInput,
        cleanSongTitle,
        startPkceLogin,
        handleAuthCallbackIfPresent,
        fetchPlaylist
    };
})(window);
