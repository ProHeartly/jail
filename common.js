// shared by content.js and popup.js

const SALT = "jail-salt";

// derives the key bytes (base64)
async function makeKey(passphrase) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: enc.encode(SALT), iterations: 100000, hash: "SHA-256" },
        base,
        256
    );
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

// base64 to AES key
function importKey(b64) {
    const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}