const SALT = 'jail-salt';
const PATTERN = /jail\{([A-Za-z0-9+\/=]+)\}/;
let keyPromise;


// derives the AES key
async function makeKey(passphrase) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt: enc.encode(SALT), iterations: 100000, hash: "SHA-256" },
        base,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
    );
}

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
                node.parentElement.classList.add("jail-decrypted");
                node.parentElement.title = "Decrypted by JAIL";
            } catch {
                // (if wrong pass or random text)
                node.textContent = node.textContent.replace(match[0], "[JAIL🔒] : HEY!! this couldn't be decrypted. Check your passkey or tell them to send again.");
            }
        } else {
            continue;
        }
    }
}

function start() {
    // small lock befire decrypted msg to denote decryption (drawn by css so copying the msg wont copy the lock)
    const style = document.createElement("style");
    style.textContent = `.jail-decrypted::before { content: "🔓"; font-size: .75em; opacity: .5; margin-right: .3em; }`;
    document.head.append(style);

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

    // Alt+E in the msg box activates the encrypt, decrypts if alr encrypted
    let sendPlain = false;

    document.addEventListener("keydown", async e => {
        if (sendPlain) return;

        const box = document.activeElement;
        if (!box.isContentEditable) return;

        if (e.altKey && e.code === "KeyE") {
            e.preventDefault();
            await toggleBox(box);
        }

        if (e.key === "Enter" && e.ctrlKey) {
            e.preventDefault();
            e.stopPropagation();
            sendPlain = true;
            pressEnter(box);
            sendPlain = false;
            return;
        }
        
        const text = box.textContent;
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing && text && !text.startsWith("jail{")) {
            e.preventDefault();
            e.stopPropagation();
            await encryptbox(box);

            pressEnter(box);
        }
    }, true);
}

// simulates Enter key so the site sends the msg
function pressEnter(box) {
    box.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true
    }));
}

async function toggleBox(box) {
    const match = box.textContent.match(PATTERN);
    const out = match ? await decrypt(match[1]) : await encrypt(box.textContent);
    document.execCommand("selectAll");
    document.execCommand("insertText", false, out);
}

// swaps the content of box with encrypted version
async function encryptbox(box) {
    const out = await encrypt(box.textContent);
    document.execCommand("selectAll");
    document.execCommand("insertText", false, out);
}


// only runs on site where user has turned on, and only with a passphrase set
(async () => {
    const { sites = {}, passphrase } = await chrome.storage.local.get(["sites", "passphrase"]);
    if (!sites[location.hostname] || !passphrase) return;

    keyPromise = makeKey(passphrase);
    start();
})();