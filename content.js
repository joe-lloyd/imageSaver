let fastSaveEnabled = false;

// Initialize state
chrome.storage.local.get(["fastSaveEnabled"], (result) => {
  fastSaveEnabled = result.fastSaveEnabled || false;
});

// Listen for changes in storage
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === "local" && changes.fastSaveEnabled) {
    fastSaveEnabled = changes.fastSaveEnabled.newValue;
  }
});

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

    // Basic heuristic: if it's a link around an image, we assume it's a grid item.
    // We can refine this selector if needed based on specific site classes.

    event.preventDefault();
    event.stopPropagation();

    const detailUrl = anchor.href;
    console.log("Fast Save: Intercepted click. Fetching:", detailUrl);

    try {
      const response = await fetch(detailUrl);
      const text = await response.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(text, "text/html");

      // Strategy 1: Look for "Original image" link
      // Many booru-style sites have a link with text "Original image" or similar
      let downloadUrl = null;

      // Try to find a link that looks like a download or original image
      // Common patterns: "Original image", "Download", "Resize"
      const links = Array.from(doc.querySelectorAll("a"));
      const originalLink = links.find(
        (a) =>
          a.textContent.toLowerCase().includes("original image") ||
          a.textContent.toLowerCase().includes("download") ||
          a.textContent.toLowerCase().includes("click here to open") // sometimes used
      );

      if (originalLink) {
        downloadUrl = originalLink.href;
      } else {
        // Strategy 2: Look for the main image on the page
        // Often has an id like 'image' or is the largest image
        const mainImage =
          doc.querySelector("#image") || doc.querySelector(".image");
        if (mainImage) {
          downloadUrl = mainImage.src;
        }
      }

      if (downloadUrl) {
        console.log("Fast Save: Found image URL:", downloadUrl);
        chrome.runtime.sendMessage(
          { action: "downloadImage", url: downloadUrl },
          (response) => {
            if (response && response.success) {
              // Visual feedback could be added here (e.g., flash the thumbnail green)
              console.log("Download started");
            } else {
              console.error("Download failed", response);
              // Fallback: open the page if download fails?
              // window.location.href = detailUrl;
            }
          }
        );
      } else {
        console.warn(
          "Fast Save: Could not find full image URL. Opening page normally."
        );
        window.location.href = detailUrl;
      }
    } catch (error) {
      console.error("Fast Save: Error fetching detail page:", error);
      window.location.href = detailUrl;
    }
  },
  true
); // Use capture phase to ensure we catch it before other listeners
