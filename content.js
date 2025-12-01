let fastSaveEnabled = false;
const collectedImages = new Map(); // Map of anchor element -> {url, thumbnail}

// Initialize state
chrome.storage.local.get(["fastSaveEnabled"], (result) => {
  fastSaveEnabled = result.fastSaveEnabled || false;
});

// Listen for changes in storage
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === "local" && changes.fastSaveEnabled) {
    fastSaveEnabled = changes.fastSaveEnabled.newValue;

    // Clear collected images when disabled
    if (!fastSaveEnabled) {
      clearAllBorders();
      collectedImages.clear();
      updateBadge();
    }
  }
});

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getCollectedImages") {
    const urls = Array.from(collectedImages.values()).map((item) => item.url);
    sendResponse({ urls: urls, count: urls.length });
  } else if (request.action === "clearCollectedImages") {
    clearAllBorders();
    collectedImages.clear();
    updateBadge();
    sendResponse({ success: true });
  }
});

function clearAllBorders() {
  collectedImages.forEach((value, anchor) => {
    anchor.style.outline = "";
    anchor.style.outlineOffset = "";
  });
}

function updateBadge() {
  chrome.runtime.sendMessage({
    action: "updateBadge",
    count: collectedImages.size,
  });
}

document.addEventListener(
  "click",
  async (event) => {
    if (!fastSaveEnabled) return;

    // Check if the clicked element or its parent is an anchor tag
    const anchor = event.target.closest("a");
    if (!anchor) return;

    // Check if the anchor contains an image (likely a thumbnail)
    const img = anchor.querySelector("img");
    if (!img) return;

    event.preventDefault();
    event.stopPropagation();

    // Check if already collected - if so, remove it
    if (collectedImages.has(anchor)) {
      anchor.style.outline = "";
      anchor.style.outlineOffset = "";
      collectedImages.delete(anchor);
      updateBadge();
      console.log("Fast Save: Removed from collection");
      return;
    }

    const detailUrl = anchor.href;
    console.log("Fast Save: Intercepted click. Fetching:", detailUrl);

    // Add visual feedback immediately
    anchor.style.outline = "3px solid #2196F3";
    anchor.style.outlineOffset = "2px";

    try {
      const response = await fetch(detailUrl);
      const text = await response.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(text, "text/html");

      let downloadUrl = null;

      // Try to find a link that looks like a download or original image
      const links = Array.from(doc.querySelectorAll("a"));
      const originalLink = links.find(
        (a) =>
          a.textContent.toLowerCase().includes("original image") ||
          a.textContent.toLowerCase().includes("download") ||
          a.textContent.toLowerCase().includes("click here to open")
      );

      if (originalLink) {
        downloadUrl = originalLink.href;
      } else {
        // Look for the main image on the page
        const mainImage =
          doc.querySelector("#image") || doc.querySelector(".image");
        if (mainImage) {
          downloadUrl = mainImage.src;
        }
      }

      if (downloadUrl) {
        console.log("Fast Save: Found image URL:", downloadUrl);

        // Store the URL and thumbnail
        collectedImages.set(anchor, {
          url: downloadUrl,
          thumbnail: img.src,
        });

        updateBadge();
      } else {
        console.warn("Fast Save: Could not find full image URL.");
        // Remove the blue border if we couldn't find the image
        anchor.style.outline = "";
        anchor.style.outlineOffset = "";
      }
    } catch (error) {
      console.error("Fast Save: Error fetching detail page:", error);
      // Remove the blue border on error
      anchor.style.outline = "";
      anchor.style.outlineOffset = "";
    }
  },
  true
);
