importScripts("jszip.min.js");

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
    // Download all images as a ZIP file
    downloadAsZip(request.urls)
      .then(() => {
        sendResponse({ success: true, count: request.urls.length });
      })
      .catch((error) => {
        console.error("Error creating ZIP:", error);
        sendResponse({ success: false, error: error.message });
      });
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

async function downloadAsZip(urls) {
  const zip = new JSZip();

  console.log("Creating ZIP with", urls.length, "images...");

  // Fetch all images as blobs
  const fetchPromises = urls.map(async (url, index) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Failed to fetch ${url}`);

      const blob = await response.blob();

      // Extract filename from URL or generate one
      const urlParts = url.split("/");
      let filename = urlParts[urlParts.length - 1].split("?")[0]; // Remove query params

      // If no extension, try to get from blob type
      if (!filename.includes(".")) {
        const ext = blob.type.split("/")[1] || "jpg";
        filename = `image_${index + 1}.${ext}`;
      }

      // Add to ZIP
      zip.file(filename, blob);
      console.log(`Added ${filename} to ZIP`);
    } catch (error) {
      console.error(`Error fetching image ${index}:`, error);
      // Continue with other images even if one fails
    }
  });

  // Wait for all images to be fetched
  await Promise.all(fetchPromises);

  // Generate ZIP file
  console.log("Generating ZIP file...");
  const zipBlob = await zip.generateAsync({ type: "base64" });

  // Generate filename with timestamp
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5);
  const zipFilename = `FastImageSaver_${timestamp}.zip`;

  // Download the ZIP using data URL
  const dataUrl = "data:application/zip;base64," + zipBlob;

  chrome.downloads.download(
    {
      url: dataUrl,
      filename: zipFilename,
      saveAs: false,
    },
    (downloadId) => {
      if (chrome.runtime.lastError) {
        console.error("Download error:", chrome.runtime.lastError);
      } else {
        console.log("ZIP download started:", downloadId);
      }
    }
  );
}
