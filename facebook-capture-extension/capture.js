chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === "LDD_CAPTURE_SELECTION") {
    const selected = (window.getSelection()?.toString() || "").trim();
    sendResponse({url: location.href, text: selected});
  }
});