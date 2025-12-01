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
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.tabs.sendMessage(
        tabs[0].id,
        { action: "getCollectedImages" },
        (response) => {
          if (response && response.urls && response.urls.length > 0) {
            chrome.runtime.sendMessage({
              action: "downloadAllImages",
              urls: response.urls,
            });
            // Clear after download
            chrome.tabs.sendMessage(tabs[0].id, {
              action: "clearCollectedImages",
            });
            updateImageCount();
          }
        }
      );
    });
  });

  // Clear collected images
  clearBtn.addEventListener("click", () => {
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
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.tabs.sendMessage(
        tabs[0].id,
        { action: "getCollectedImages" },
        (response) => {
          const count = response ? response.count : 0;
          imageCount.textContent = count;
          downloadBtn.disabled = count === 0;
          clearBtn.disabled = count === 0;
        }
      );
    });
  }

  // Update count periodically
  setInterval(updateImageCount, 1000);
});
