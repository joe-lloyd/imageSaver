document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("toggleSave");
  const imageCount = document.getElementById("imageCount");
  const downloadBtn = document.getElementById("downloadBtn");
  const clearBtn = document.getElementById("clearBtn");
  const shortcutsToggle = document.getElementById("shortcutsToggle");
  const shortcutsContent = document.getElementById("shortcutsContent");
  const shortcutsArrow = document.getElementById("shortcutsArrow");

  // Load saved state
  chrome.storage.local.get(["fastSaveEnabled"], (result) => {
    toggle.checked = result.fastSaveEnabled || false;
  });

  // Update count on popup open
  updateImageCount();

  // Save state on change
  toggle.addEventListener("change", () => {
    const enabled = toggle.checked;
    chrome.storage.local.set({ fastSaveEnabled: enabled });
  });

  // Download all collected images
  downloadBtn.addEventListener("click", async () => {
    // Read directly from storage
    chrome.storage.local.get(["selectedImageUrls"], (result) => {
      const urls = result.selectedImageUrls || [];
      if (urls.length > 0) {
        chrome.runtime.sendMessage({
          action: "downloadAllImages",
          urls: urls,
        });
        // Clear after download
        chrome.storage.local.set({ selectedImageUrls: [] });
        // Also tell content script to clear
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          chrome.tabs.sendMessage(tabs[0].id, {
            action: "clearCollectedImages",
          });
        });
        updateImageCount();
      }
    });
  });

  // Clear collected images
  clearBtn.addEventListener("click", () => {
    chrome.storage.local.set({ selectedImageUrls: [] });
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.tabs.sendMessage(
        tabs[0].id,
        { action: "clearCollectedImages" },
        () => {
          updateImageCount();
        }
      );
    });
  });

  // Toggle shortcuts section
  shortcutsToggle.addEventListener("click", () => {
    shortcutsContent.classList.toggle("open");
    shortcutsArrow.textContent = shortcutsContent.classList.contains("open")
      ? "▲"
      : "▼";
  });

  function updateImageCount() {
    // Read directly from storage instead of asking content script
    chrome.storage.local.get(["selectedImageUrls"], (result) => {
      const urls = result.selectedImageUrls || [];
      const count = urls.length;
      imageCount.textContent = count;
      downloadBtn.disabled = count === 0;
      clearBtn.disabled = count === 0;
    });
  }

  // Update count periodically
  setInterval(updateImageCount, 1000);
});
