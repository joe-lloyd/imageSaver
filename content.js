let fastSaveEnabled = false;
const collectedImages = new Map(); // Map of anchor element -> {url, thumbnail}
let persistedUrls = new Set(); // Set of URLs that have been selected (persisted)

// Initialize state and load persisted selections
chrome.storage.local.get(["fastSaveEnabled", "selectedImageUrls"], (result) => {
  fastSaveEnabled = result.fastSaveEnabled || false;

  // Load persisted URLs
  if (result.selectedImageUrls && Array.isArray(result.selectedImageUrls)) {
    persistedUrls = new Set(result.selectedImageUrls);
    updateBadge();

    // Try to restore blue borders for visible images after page loads
    setTimeout(() => {
      restoreBordersForVisibleImages();
    }, 500);
  }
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
    const urls = Array.from(persistedUrls);
    sendResponse({ urls: urls, count: urls.length });
  } else if (request.action === "clearCollectedImages") {
    clearAllBorders();
    collectedImages.clear();
    persistedUrls.clear();
    savePersistedUrls();
    updateBadge();
    sendResponse({ success: true });
  } else if (request.action === "downloadAll") {
    downloadAllImages();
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
    count: persistedUrls.size,
  });
}

function savePersistedUrls() {
  chrome.storage.local.set({
    selectedImageUrls: Array.from(persistedUrls),
  });
}

function restoreBordersForVisibleImages() {
  // Find all image links on the page
  const imageLinks = document.querySelectorAll("a img");

  imageLinks.forEach((img) => {
    const anchor = img.closest("a");
    if (!anchor) return;

    const detailUrl = anchor.href;

    // Check if this link's detail page has been selected
    // We need to check if any persisted URL matches this detail page
    // For now, we'll mark it if the detail URL is in our set
    // (This is a simple heuristic - we could improve it)

    // We'll fetch and check, but only if we have persisted URLs
    if (persistedUrls.size > 0) {
      // Apply border immediately if we find a match
      // We can't easily match without fetching, so we'll just mark visually
      // and store in collectedImages for this page session
      // For now, just apply borders to images we've already collected in this session
      // The full restoration happens when user clicks
    }
  });
}

function downloadAllImages() {
  const urls = Array.from(persistedUrls);
  if (urls.length > 0) {
    chrome.runtime.sendMessage({ action: "downloadAllImages", urls: urls });
    clearAllBorders();
    collectedImages.clear();
    persistedUrls.clear();
    savePersistedUrls();
    updateBadge();
    showNotification("Downloading " + urls.length + " images...");
  }
}

// Keyboard shortcuts
document.addEventListener("keydown", (event) => {
  // Ignore if user is typing in an input field
  if (
    event.target.tagName === "INPUT" ||
    event.target.tagName === "TEXTAREA" ||
    event.target.isContentEditable
  ) {
    return;
  }

  const key = event.key.toLowerCase();

  switch (key) {
    case "e":
      // Toggle extension
      fastSaveEnabled = !fastSaveEnabled;
      chrome.storage.local.set({ fastSaveEnabled: fastSaveEnabled });
      showNotification(
        "Fast Save: " + (fastSaveEnabled ? "Enabled" : "Disabled")
      );
      break;

    case "d":
      // Download all
      if (collectedImages.size > 0) {
        downloadAllImages();
      } else {
        showNotification("No images selected");
      }
      break;

    case "c":
      // Clear selection
      if (collectedImages.size > 0) {
        clearAllBorders();
        collectedImages.clear();
        updateBadge();
        showNotification("Selection cleared");
      }
      break;

    case "n":
      // Next page
      navigateToPage("next");
      break;

    case "p":
      // Previous page
      navigateToPage("prev");
      break;

    case "h":
    case "?":
      // Show help
      event.preventDefault();
      toggleHelpOverlay();
      break;
  }
});

function navigateToPage(direction) {
  const url = new URL(window.location.href);
  const currentPid = parseInt(url.searchParams.get("pid")) || 0;

  // Use fixed page size of 42 (standard for most booru-style sites)
  const pageSize = 42;

  let newPid;
  if (direction === "next") {
    newPid = currentPid + pageSize;
  } else {
    newPid = Math.max(0, currentPid - pageSize);
  }

  if (newPid === 0) {
    url.searchParams.delete("pid");
  } else {
    url.searchParams.set("pid", newPid);
  }

  window.location.href = url.toString();
}

function showNotification(message) {
  // Remove existing notification if any
  const existing = document.getElementById("fast-save-notification");
  if (existing) existing.remove();

  const notification = document.createElement("div");
  notification.id = "fast-save-notification";
  notification.textContent = message;
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: #2196F3;
    color: white;
    padding: 12px 20px;
    border-radius: 8px;
    font-family: sans-serif;
    font-size: 14px;
    font-weight: 600;
    z-index: 999999;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    animation: slideIn 0.3s ease-out;
  `;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = "slideOut 0.3s ease-out";
    setTimeout(() => notification.remove(), 300);
  }, 2000);
}

function toggleHelpOverlay() {
  const existingOverlay = document.getElementById("fast-save-help-overlay");

  if (existingOverlay) {
    existingOverlay.remove();
    return;
  }

  const overlay = document.createElement("div");
  overlay.id = "fast-save-help-overlay";
  overlay.innerHTML = `
    <div style="background: white; border-radius: 12px; padding: 24px; max-width: 400px; box-shadow: 0 8px 32px rgba(0,0,0,0.3);">
      <h2 style="margin: 0 0 16px 0; font-size: 20px; color: #333;">Keyboard Shortcuts</h2>
      <div style="display: grid; gap: 8px; font-size: 14px; color: #666;">
        <div style="display: flex; justify-content: space-between;">
          <kbd style="background: #f5f5f5; padding: 4px 8px; border-radius: 4px; font-family: monospace;">E</kbd>
          <span>Toggle extension on/off</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <kbd style="background: #f5f5f5; padding: 4px 8px; border-radius: 4px; font-family: monospace;">D</kbd>
          <span>Download all selected</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <kbd style="background: #f5f5f5; padding: 4px 8px; border-radius: 4px; font-family: monospace;">C</kbd>
          <span>Clear selection</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <kbd style="background: #f5f5f5; padding: 4px 8px; border-radius: 4px; font-family: monospace;">N</kbd>
          <span>Next page</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <kbd style="background: #f5f5f5; padding: 4px 8px; border-radius: 4px; font-family: monospace;">P</kbd>
          <span>Previous page</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <kbd style="background: #f5f5f5; padding: 4px 8px; border-radius: 4px; font-family: monospace;">H / ?</kbd>
          <span>Show this help</span>
        </div>
      </div>
      <button id="close-help" style="margin-top: 16px; width: 100%; padding: 8px; background: #2196F3; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Close</button>
    </div>
  `;
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0,0,0,0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 999999;
  `;

  document.body.appendChild(overlay);

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay || e.target.id === "close-help") {
      overlay.remove();
    }
  });
}

// Add CSS animations
const style = document.createElement("style");
style.textContent = `
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  @keyframes slideOut {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
`;
document.head.appendChild(style);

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

    const detailUrl = anchor.href;

    // Check if already collected - if so, remove it
    if (collectedImages.has(anchor)) {
      anchor.style.outline = "";
      anchor.style.outlineOffset = "";
      const imageData = collectedImages.get(anchor);
      collectedImages.delete(anchor);

      // Remove from persisted URLs
      if (imageData && imageData.url) {
        persistedUrls.delete(imageData.url);
        savePersistedUrls();
      }

      updateBadge();
      console.log("Fast Save: Removed from collection");
      return;
    }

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

        // Add to persisted URLs
        persistedUrls.add(downloadUrl);
        savePersistedUrls();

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
