chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "downloadImage") {
    chrome.downloads.download(
      {
        url: request.url,
        conflictAction: "uniquify",
        saveAs: false,
      },
      (downloadId) => {
        if (chrome.runtime.lastError) {
          console.error(chrome.runtime.lastError);
          sendResponse({
            success: false,
            error: chrome.runtime.lastError.message,
          });
        } else {
          sendResponse({ success: true, downloadId: downloadId });
        }
      }
    );
    return true;
  } else if (request.action === "downloadAllImages") {
    // Download all images with a small delay between each to avoid overwhelming the browser
    const urls = request.urls;
    urls.forEach((url, index) => {
      setTimeout(() => {
        chrome.downloads.download({
          url: url,
          conflictAction: "uniquify",
          saveAs: false,
        });
      }, index * 200); // 200ms delay between downloads
    });
    sendResponse({ success: true, count: urls.length });
    return true;
  } else if (request.action === "updateBadge") {
    // Update the extension badge with the count
    const count = request.count;
    if (count > 0) {
      chrome.action.setBadgeText({ text: count.toString() });
      chrome.action.setBadgeBackgroundColor({ color: "#2196F3" });
    } else {
      chrome.action.setBadgeText({ text: "" });
    }
    return true;
  }
});
