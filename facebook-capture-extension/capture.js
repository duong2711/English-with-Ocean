function isPostPermalink(href) {
  try {
    const url = new URL(href, location.origin);
    if (url.hostname !== "www.facebook.com" && url.hostname !== "m.facebook.com" && url.hostname !== "facebook.com") return false;
    return /\/(posts|permalink|photos|videos|reel)\//i.test(url.pathname) ||
      url.searchParams.has("story_fbid") || url.searchParams.has("multi_permalinks");
  } catch (_) { return false; }
}
function findSelectedPostLink(selection) {
  if (!selection || !selection.rangeCount) return "";
  let node = selection.getRangeAt(0).commonAncestorContainer;
  let element = node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
  let article = element && element.closest('[role="article"], article');
  if (!article && element) {
    let parent = element;
    for (let i = 0; parent && i < 7; i++, parent = parent.parentElement) {
      const anchors = parent.querySelectorAll ? Array.from(parent.querySelectorAll("a[href]")) : [];
      const match = anchors.find((anchor) => isPostPermalink(anchor.href));
      if (match) return match.href;
    }
  }
  if (!article) return "";
  const anchors = Array.from(article.querySelectorAll("a[href]"));
  const permalink = anchors.find((anchor) => isPostPermalink(anchor.href));
  return permalink ? permalink.href : "";
}
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== "LDD_CAPTURE_SELECTION") return;
  const selection = window.getSelection();
  const text = (selection ? selection.toString() : "").trim();
  sendResponse({
    url: location.href,
    postUrl: text ? findSelectedPostLink(selection) : "",
    text
  });
});
