const site = document.getElementById("site");
const toggle = document.getElementById("toggle");
const pass = document.getElementById("pass");
const save = document.getElementById("save");
const status = document.getElementById("status");

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const host = new URL(tab.url).hostname;

const { sites = {} } = await chrome.storage.local.get("sites");
const { key } = await chrome.storage.session.get("key");

site.textContent = host;
toggle.checked = !!sites[host];

pass.placeholder = key ? "set for this session" : "enter to unlock";
status.textContent = key ? "🔓 unlocked until you close the browser" : "🔒 locked, enter your passphrase to unlock";


toggle.onchange = async () => {
    sites[host] = toggle.checked;
    await chrome.storage.local.set({ sites });
    chrome.tabs.reload(tab.id);
};

save.onclick = async () => {
    if (!pass.value) return;

    await chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_AND_UNTRUSTED_CONTEXTS" });
    await chrome.storage.session.set({ key: await makeKey(pass.value) });

    chrome.tabs.reload(tab.id);
    pass.value = "";
    status.textContent = "Saved. Reload your other tabs to use it there.";
};