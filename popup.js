document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("toggleSave");
  const status = document.getElementById("status");

  // Load saved state
  chrome.storage.local.get(["fastSaveEnabled"], (result) => {
    toggle.checked = result.fastSaveEnabled || false;
    updateStatus(toggle.checked);
  });

  // Save state on change
  toggle.addEventListener("change", () => {
    const enabled = toggle.checked;
    chrome.storage.local.set({ fastSaveEnabled: enabled }, () => {
      updateStatus(enabled);
    });
  });

  function updateStatus(enabled) {
    status.textContent = enabled ? "Enabled" : "Disabled";
    status.style.color = enabled ? "green" : "red";
  }
});
