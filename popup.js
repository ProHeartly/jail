const site = document.getElementById("site");
const toggle = document.getElementById("toggle");
const pass = document.getElementById("pass");
const save = document.getElementById("save");
const status = document.getElementById("status");

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const host = new URL(tab.url).hostname;
const { sites = {}, passphrase = "" } = await chrome.storage.local.get(["sites", "passphrase"]);

site.textContent = host;
toggle.checked = !!sites[host];
pass.value = passphrase

toggle.onchange = async () => {
    sites[host] = toggle.checked;
    await chrome.storage.local.set({ sites });
    chrome.tabs.reload(tab.id);
};

save.onclick = async () => {
    await chrome.storage.local.set({ passphrase: pass.value });
    chrome.tabs.reload(tab.id);
    status.textContent = "Saved. Reload your other tabs to use it there.";
};