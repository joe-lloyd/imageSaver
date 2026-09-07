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
    // Try to download all images as a ZIP file
    // If that fails due to 403 errors, fall back to individual downloads
    downloadAsZip(request.urls)
      .then(() => {
        sendResponse({ success: true, count: request.urls.length });
      })
      .catch((error) => {
        console.error("ZIP creation failed, falling back to individual downloads:", error);
        // Fallback: download images individually using Chrome's download API
        downloadIndividually(request.urls)
          .then(() => {
            sendResponse({ success: true, count: request.urls.length, method: 'individual' });
          })
          .catch((fallbackError) => {
            console.error("Individual downloads also failed:", fallbackError);
            sendResponse({ success: false, error: fallbackError.message });
          });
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
      console.log(`[${index + 1}/${urls.length}] Attempting to fetch: ${url}`);

      // Try multiple strategies to bypass 403 errors
      let response;
      let lastError;

      // Strategy 1: Try with origin referrer policy (most permissive for same-origin)
      try {
        response = await fetch(url, {
          referrerPolicy: 'origin',
          headers: {
            'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
          },
          mode: 'cors',
          credentials: 'omit'
        });
        if (response.ok) {
          console.log(`✓ Strategy 1 (origin) worked for image ${index + 1}`);
        }
      } catch (e) {
        lastError = e;
        console.log(`✗ Strategy 1 failed: ${e.message}`);
      }

      // Strategy 2: If first failed, try with no-referrer
      if (!response || !response.ok) {
        try {
          response = await fetch(url, {
            referrerPolicy: 'no-referrer',
            headers: {
              'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
            },
            mode: 'cors',
            credentials: 'omit'
          });
          if (response.ok) {
            console.log(`✓ Strategy 2 (no-referrer) worked for image ${index + 1}`);
          }
        } catch (e) {
          lastError = e;
          console.log(`✗ Strategy 2 failed: ${e.message}`);
        }
      }

      // Strategy 3: Try with unsafe-url (last resort)
      if (!response || !response.ok) {
        try {
          response = await fetch(url, {
            referrerPolicy: 'unsafe-url',
            headers: {
              'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
            },
            mode: 'cors',
            credentials: 'include'
          });
          if (response.ok) {
            console.log(`✓ Strategy 3 (unsafe-url) worked for image ${index + 1}`);
          }
        } catch (e) {
          lastError = e;
          console.log(`✗ Strategy 3 failed: ${e.message}`);
        }
      }

      if (!response || !response.ok) {
        const status = response ? response.status : 'N/A';
        console.error(`✗ All strategies failed for image ${index + 1}. Status: ${status}, URL: ${url}`);
        throw new Error(`Failed to fetch ${url}: HTTP ${status} ${response?.statusText || lastError?.message}`);
      }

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

async function downloadIndividually(urls) {
  console.log(`Downloading ${urls.length} images individually (fallback mode)...`);

  const downloadPromises = urls.map((url, index) => {
    return new Promise((resolve, reject) => {
      // Extract filename from URL
      const urlParts = url.split("/");
      let filename = urlParts[urlParts.length - 1].split("?")[0];

      // Add index to prevent conflicts
      const ext = filename.split('.').pop();
      const name = filename.replace(`.${ext}`, '');
      filename = `${name}_${index + 1}.${ext}`;

      chrome.downloads.download(
        {
          url: url,
          filename: `FastImageSaver/${filename}`,
          conflictAction: 'uniquify',
          saveAs: false
        },
        (downloadId) => {
          if (chrome.runtime.lastError) {
            console.error(`Failed to download ${url}:`, chrome.runtime.lastError);
            reject(chrome.runtime.lastError);
          } else {
            console.log(`✓ Downloaded ${index + 1}/${urls.length}: ${filename}`);
            resolve(downloadId);
          }
        }
      );
    });
  });

  // Wait for all downloads to start
  await Promise.all(downloadPromises);
  console.log(`All ${urls.length} downloads initiated successfully`);
}
