const api = globalThis.browser ?? globalThis.chrome;

api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === "GET_KEY") {
        api.storage.session.get("key").then(({ key }) => sendResponse({ key }));
        return true;
    }
})