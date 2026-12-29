(() => {
"use strict";
const settings = window.INVASION_SETTINGS || {};
const endpoint = settings.presenceEndpoint || "";
const $ = id => document.getElementById(id);
const widget = $("presence-widget");
const enabled = !!widget && settings.edition !== "portal" &&
    location.hostname === settings.productionHost &&
    /^https:\/\//i.test(endpoint);

const INTERVAL = 60000, MIN_GAP = 5000, TIMEOUT = 5000;
const SESSION_KEY = "disenoit.olympus.invasion.presence.v1";
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
let sessionId, state = "menu", timer = null, busy = false,
    pending = false, lastAttempt = -Infinity;

function setText(id, value) {
    const node = $(id);
    const text = String(value);
    if (node && node.textContent !== text) node.textContent = text;
}
function clearCounts(message) {
    for (const key of ["online", "playing", "menu"]) setText("presence-" + key, "—");
    setText("presence-status", message);
    widget.dataset.state = "unavailable";
}
function render(data) {
    const keys = ["online", "playing", "menu"];
    if (!data || data.success !== true ||
        !keys.every(k => Number.isSafeInteger(data[k]) && data[k] >= 0) ||
        data.online !== data.playing + data.menu) {
        throw new Error("Invalid presence response");
    }
    for (const k of keys) setText("presence-" + k, data[k].toLocaleString("es-UY"));
    setText("presence-status", "Sesiones activas · actualización cada minuto");
    widget.dataset.state = "live";
}
function cancelTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
}
function schedule(ms) {
    cancelTimer();
    if (!document.hidden) timer = setTimeout(beat, ms);
}
function requestSoon() {
    if (!enabled || !sessionId || document.hidden) return;
    pending = true;
    if (!busy) schedule(Math.max(0, MIN_GAP - (Date.now() - lastAttempt)));
}
async function beat() {
    timer = null;
    if (document.hidden || busy || !sessionId) return;
    busy = true;
    pending = false;
    lastAttempt = Date.now();
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), TIMEOUT);
    try {
        const response = await fetch(endpoint, {
            method: "POST",
            credentials: "omit",
            cache: "no-store",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({session_id: sessionId, state}),
            signal: controller.signal
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
        render(await response.json());
    } catch {
        clearCounts("Contador no disponible · podés seguir jugando");
    } finally {
        clearTimeout(deadline);
        busy = false;
        if (!document.hidden) schedule(pending ?
            Math.max(0, MIN_GAP - (Date.now() - lastAttempt)) : INTERVAL);
    }
}
function setState(next) {
    if (next !== "menu" && next !== "playing") return;
    if (state === next) return;
    state = next;
    requestSoon();
}

window.InvasionPresence = Object.freeze({setState});
if (!enabled) return;
widget.hidden = false;
try {
    // Keep the same anonymous ID when the current tab reloads.
    try { sessionId = sessionStorage.getItem(SESSION_KEY); } catch {}
    if (!UUID.test(sessionId || "")) {
        sessionId = crypto.randomUUID();
        try { sessionStorage.setItem(SESSION_KEY, sessionId); } catch {}
    }
} catch {
    clearCounts("Contador no disponible");
    return;
}

document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelTimer();
    else requestSoon();
});
requestSoon();
})();
