// lets first test with simple static passwordd
const PASSWORD = "test";
const SALT = 'jail-salt';
const PATTERN = /jail\{([A-Za-z0-9+\/=]+)\}/;

// derives the AES key
const keyPromise = (async () => {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey("raw", enc.encode(PASSWORD), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt: enc.encode(SALT), iterations: 100000, hash: "SHA-256" },
        base,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
    );
})();

// ciphertext to normal text
async function decrypt(b64) {
    const all = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const data = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: all.slice(0, 12) },
        await keyPromise,
        all.slice(12)
    );

    return new TextDecoder().decode(data)
}

// normal text to encryption (aka jail{..})
async function encrypt(text) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        await keyPromise,
        new TextEncoder().encode(text)
    );
    const all = new Uint8Array([...iv, ...new Uint8Array(data)]);
    return "jail{" + btoa(String.fromCharCode(...all)) + "}";
}

// looks at every text node under root, decrypts any jail{..} (aka our format for encrytion) if any found
async function scan(root) {
    if (!root) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []
    while (walker.nextNode()) nodes.push(walker.currentNode);

    for (const node of nodes) {
        if (node.parentElement.closest("[contenteditable]")) continue;
        if (!node.textContent.includes("jail{")) continue;
        const match = node.textContent.match(PATTERN)
        if (match) {
            try {
                node.textContent = node.textContent.replace(match[0], await decrypt(match[1]));
            } catch {
                // just leave it alone (if wrong pass or random text)
            }
        } else {
            continue;
        }
    }
}

new MutationObserver(mutations => {
    for (const m of mutations) {
        if (m.type === "characterData") {
            scan(m.target.parentElement);
        } else {
            for (const added of m.addedNodes) {
                scan(added.nodeType === 1 ? added : added.parentElement);
            }
        }
    }
}).observe(document.body, { childList: true, subtree: true, characterData: true });

scan(document.body);

// Alt+E in the msg box activates the encrypt
document.addEventListener("keydown", async e => {
    if (!e.altKey || e.code !== "KeyE") return;

    const box = document.activeElement;
    if (!box.isContentEditable) return;

    e.preventDefault();
    const out = await encrypt(box.textContent);
    document.execCommand("selectAll");
    document.execCommand("insertText", false, out);
});