(() => {
"use strict";
const $ = id => document.getElementById(id);
const settings = window.INVASION_SETTINGS || {};
const ALIAS_KEY = "disenoit.olympus.invasion.alias.v1";
const PLAYER_KEY = "disenoit.olympus.invasion.player-id.v1";
const PENDING_KEY = "disenoit.olympus.invasion.pending-score.v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PUBLIC_ID = /^[0-9A-F]{12}$/;
const baseEndpoint = settings.rankingEndpoint || "";
const endpoint = baseEndpoint ? baseEndpoint.replace(/\/+$/, "") + "/v2" : "";
const enabled = settings.edition !== "portal" &&
    location.hostname === settings.productionHost &&
    /^https:\/\//i.test(endpoint);
const profile = $("ranking-profile");
const panel = $("global-ranking");
const alias = $("ranking-alias");
const status = $("ranking-submit-status");
const loadStatus = $("ranking-load-status");
const refresh = $("ranking-refresh");
const table = $("ranking-table");
const rows = $("ranking-rows");
let loading = 0;
let submission = 0;
let activeVersion = 0;
let activePlayerId = "";
function getOrCreatePlayerId() {
    try {
        const stored = localStorage.getItem(PLAYER_KEY);
        if (stored && UUID.test(stored)) return stored.toLowerCase();
        // No random number fallback: a public alias is never an identity key.
        const fresh = globalThis.crypto.randomUUID().toLowerCase();
        if (!UUID.test(fresh)) return "";
        localStorage.setItem(PLAYER_KEY, fresh);
        const persisted = localStorage.getItem(PLAYER_KEY);
        return UUID.test(persisted || "") ? persisted.toLowerCase() : "";
    } catch { return ""; }
}

function say(message) {
    status.textContent = message;
    status.hidden = !message;
}
function readAlias() {
    try { return localStorage.getItem(ALIAS_KEY) || ""; }
    catch { return ""; }
}
function saveAlias(value) {
    try {
        if (value) localStorage.setItem(ALIAS_KEY, value);
        else localStorage.removeItem(ALIAS_KEY);
    } catch {}
}
function validAlias(value) {
    return /^[\p{L}\p{N}_ -]{2,24}$/u.test(value);
}

async function request(options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
        const response = await fetch(endpoint, {
            ...options,
            credentials: "omit",
            signal: controller.signal,
            cache: "no-store"
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
        const result = await response.json();
        if (result?.success !== true) throw new Error("Invalid response");
        return result;
    } finally {
        clearTimeout(timeout);
    }
}

function render(scores) {
    rows.replaceChildren();
    const list = scores.filter(s => s && typeof s.player === "string" &&
        Number.isInteger(s.score) && s.score >= 0 &&
        Number.isInteger(s.level) && s.level >= 1 && s.level <= 5 && PUBLIC_ID.test(s.publicId || ""))
        .slice(0, 10);
    for (const [index, entry] of list.entries()) {
        const row = document.createElement("tr");
        for (const value of [index + 1, entry.player + " · #" + entry.publicId, entry.character || "—",
            entry.level + "/5", entry.score.toLocaleString("es-UY")]) {
            const cell = document.createElement("td");
            cell.textContent = String(value);
            row.append(cell);
        }
        rows.append(row);
    }
    table.hidden = !list.length;
    loadStatus.textContent = list.length ? "" : "Todavía no hay puntajes. ¡Sé el primero!";
    loadStatus.hidden = !!list.length;
}

async function loadRanking() {
    if (!enabled) return;
    const id = ++loading;
    refresh.disabled = true;
    loadStatus.hidden = false;
    loadStatus.textContent = "Cargando ranking…";
    try {
        const result = await request();
        if (!Array.isArray(result.scores)) throw new Error("Invalid scores");
        if (id === loading) render(result.scores);
    } catch {
        if (id === loading) {
            loadStatus.hidden = false;
            loadStatus.textContent = "No se pudo actualizar el ranking. Podés seguir jugando.";
        }
    } finally {
        if (id === loading) refresh.disabled = false;
    }
}

function openMenu() {
    if (enabled) alias.disabled = false;
}

function begin() {
    if (!enabled) return "";
    const value = alias.value.trim();
    if (value && !validAlias(value)) {
        alias.setCustomValidity("Usá entre 2 y 24 letras, números, espacios o guiones.");
        alias.reportValidity();
        alias.focus();
        return null;
    }
    alias.setCustomValidity("");
    alias.value = value;
    saveAlias(value);
    alias.disabled = true;
    activeVersion++;
    activePlayerId = value ? getOrCreatePlayerId() : "";
    if(value && !activePlayerId) {
        say("No se pudo guardar tu identidad en este navegador. Esta partida será privada; habilitá el almacenamiento para publicar.");
        return "";
    }
    say(value ? "Jugás como " + value + ". Se conservará tu mejor puntaje." :
        "Partida privada: el récord queda en tu navegador.");
    return value;
}

// A score awaiting the revive decision is kept until the server confirms it,
// so closing the tab cannot lose it. Resending is safe: the API keeps the best.
function readPending() {
    try {
        const p = JSON.parse(localStorage.getItem(PENDING_KEY));
        return p && validAlias(p.player) && UUID.test(p.playerId) &&
            ["Aster", "Nerea","Talos","Selene","Orion"].includes(p.character) &&
            Number.isInteger(p.score) && p.score >= 0 &&
            Number.isInteger(p.level) && p.level >= 1 && p.level <= 5 ? p : null;
    } catch { return null; }
}
function clearPending(onlyIf) {
    try {
        if (!onlyIf || localStorage.getItem(PENDING_KEY) === onlyIf) localStorage.removeItem(PENDING_KEY);
    } catch {}
}
function post(body) {
    return request({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true
    });
}
async function flushPending() {
    const pending = enabled && readPending();
    if (!pending) return;
    const body = JSON.stringify(pending);
    try { await post(body); clearPending(body); } catch {}
}

function pendingRevival(score) {
    if (!enabled || !score.player || !activePlayerId) return;
    try { localStorage.setItem(PENDING_KEY, JSON.stringify({...score, playerId: activePlayerId})); } catch {}
    say("Podés revivir. Si terminás aquí y volvés al menú o jugás de nuevo, se publicará el puntaje.");
}
function resumed() {
    clearPending();
    if (enabled && activePlayerId && alias.value.trim()) say("Partida reanudada. El puntaje se publicará al finalizar.");
}

async function submit(score) {
    if (!enabled || !score.player || !activePlayerId) return;
    const playerId = activePlayerId;
    const id = ++submission;
    const version = activeVersion;
    say("Publicando puntaje…");
    try {
        const body = JSON.stringify({...score, playerId});
        const result = await post(body);
        clearPending(body);
        if (id === submission && version === activeVersion) {
            say("¡Partida registrada! Solo se conserva tu mejor marca." +
                (PUBLIC_ID.test(result.publicId || "") ? " Identidad pública: #" + result.publicId + "." : ""));
        }
        void loadRanking();
    } catch {
        // Do not retry automatically; a timeout may occur after the server has written.
        if (id === submission && version === activeVersion) {
            say("No se pudo confirmar la publicación. Tu récord local se conserva.");
        }
    }
}

// A named visitor may consult missions before playing, without publishing a score.
function identityForProfile(){
    return enabled && validAlias(alias.value.trim()) ? getOrCreatePlayerId() : "";
}
window.InvasionRanking = Object.freeze({openMenu, begin, pendingRevival, resumed, submit, identityForProfile});
if (settings.edition === "portal" || !endpoint) return;
profile.hidden = !enabled;
panel.hidden = false;
if (!enabled) {
    refresh.hidden = true;
    loadStatus.textContent = "El ranking global está disponible en el sitio oficial de Invasión.";
    return;
}
alias.value = readAlias();
alias.addEventListener("input", () => {
    alias.setCustomValidity("");
    if (!alias.value.trim() || validAlias(alias.value.trim())) saveAlias(alias.value.trim());
});
// Keep typing from activating Phaser's captured gameplay keys.
for (const event of ["keydown", "keyup", "keypress"]) {
    alias.addEventListener(event, e => {
        e.stopPropagation();
        if (event === "keydown" && (e.key === "Enter" || e.key === "Escape")) {
            e.preventDefault();
            alias.blur();
        }
    });
}
refresh.addEventListener("click", loadRanking);
window.addEventListener("pagehide", () => void flushPending());
void flushPending().then(loadRanking);
})();

