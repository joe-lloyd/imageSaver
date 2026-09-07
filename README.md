# Fast Image Saver 🖼️

A Chrome extension that allows you to quickly download multiple full-size images from websites by selecting thumbnails in grid view. Perfect for batch downloading images from image galleries, booru-style sites, and other image hosting platforms.

## ✨ Features

- **One-Click Selection**: Click on thumbnail images to select them for download
- **Visual Feedback**: Selected images are highlighted with a blue border
- **Batch Download**: Download all selected images as a single ZIP file
- **Persistent Selection**: Your selections are saved even if you navigate away or close the browser
- **Keyboard Shortcuts**: Navigate and control the extension without touching your mouse
- **Smart Image Detection**: Automatically finds and downloads the full-resolution version of images
- **Cross-Page Selection**: Select images across multiple pages before downloading

## 📦 Installation

### From Source (Developer Mode)

1. Clone or download this repository to your local machine
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" using the toggle in the top-right corner
4. Click "Load unpacked"
5. Select the `imageSaver` directory
6. The extension icon should appear in your Chrome toolbar

## 🚀 Usage

### Basic Workflow

1. **Enable the Extension**: Click the extension icon in your toolbar and toggle it ON, or press `E` on any webpage
2. **Select Images**: Click on thumbnail images you want to download. Selected images will show a blue border
3. **Download**: Click "Download All" in the popup or press `D` to download all selected images as a ZIP file
4. **Clear Selection**: Press `C` or click "Clear" in the popup to deselect all images

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `E` | Toggle extension on/off |
| `D` | Download all selected images |
| `C` | Clear current selection |
| `N` | Navigate to next page |
| `P` | Navigate to previous page |
| `H` or `?` | Show help overlay |

> **Note**: Keyboard shortcuts work when you're not typing in an input field

## 🏗️ Technical Architecture

### Components

#### 1. **manifest.json**
- Defines extension metadata, permissions, and configuration
- Requests permissions for downloads, storage, and all URLs
- Configures the service worker and content scripts

#### 2. **content.js** (Content Script)
- Runs on every webpage when the extension is enabled
- Intercepts clicks on image thumbnails
- Fetches detail pages to extract full-resolution image URLs
- Manages visual feedback (blue borders)
- Handles keyboard shortcuts
- Stores selected image URLs in Chrome's local storage

#### 3. **background.js** (Service Worker)
- Handles ZIP file creation using JSZip library
- Manages the actual download process
- Updates the extension badge with selection count
- Fetches images as blobs for packaging

#### 4. **popup.html & popup.js** (Extension Popup)
- Provides a UI to toggle the extension on/off
- Displays count of selected images
- Offers buttons to download or clear selections
- Shows keyboard shortcuts reference

#### 5. **jszip.min.js**
- Third-party library for creating ZIP archives in the browser
- Used to package multiple images into a single download

### Data Flow

```
User clicks thumbnail
    ↓
content.js intercepts click
    ↓
Fetches detail page HTML
    ↓
Parses HTML to find full-size image URL
    ↓
Stores URL in Chrome local storage
    ↓
Updates badge count via background.js
    ↓
User clicks "Download All"
    ↓
background.js fetches all images as blobs
    ↓
Creates ZIP file using JSZip
    ↓
Triggers download via Chrome downloads API
```

### Storage Schema

The extension uses Chrome's `chrome.storage.local` API to persist data:

```javascript
{
  "fastSaveEnabled": boolean,        // Whether extension is active
  "selectedImageUrls": string[]      // Array of full-size image URLs
}
```

## 🔧 How It Works

1. **Image Detection**: When you click a thumbnail, the extension:
   - Finds the parent anchor (`<a>`) tag
   - Extracts the `href` (detail page URL)
   - Fetches the detail page HTML

2. **Full Image Extraction**: On the detail page, it searches for:
   - Links containing text like "original image", "download", or "click here to open"
   - Elements with IDs like `#image` or classes like `.image`
   - Extracts the full-resolution image URL

3. **Storage**: URLs are stored in two places:
   - `collectedImages` Map: In-memory storage for current page session (maps DOM elements to URLs)
   - `persistedUrls` Set: Saved to Chrome storage for persistence across sessions

4. **Download Process**:
   - Fetches each image URL as a blob
   - Adds each blob to a JSZip archive
   - Generates a base64-encoded ZIP file
   - Downloads using Chrome's downloads API with a timestamped filename

## ⚠️ Known Issues & Troubleshooting

### Windows Compatibility Issues

**Problem**: The extension may fail to fetch images on Windows due to CORS (Cross-Origin Resource Sharing) restrictions.

**Why it happens**:
- When `content.js` uses `fetch()` to retrieve detail pages or images, it's subject to the browser's CORS policy
- Some websites have stricter CORS headers that may be enforced differently on Windows vs. Mac
- Chrome's security policies may vary slightly between platforms

**Symptoms**:
- "Error fetching image" messages in the console
- Images not being added to the selection despite clicking
- Failed downloads or empty ZIP files

**Potential Solutions**:

1. **Use Background Script for Fetching** (Recommended):
   - Move the `fetch()` calls from `content.js` to `background.js`
   - Background scripts (service workers) have different CORS restrictions
   - Content scripts can send messages to the background script to perform fetches

2. **Request Specific Host Permissions**:
   - Instead of `<all_urls>`, specify exact domains in `manifest.json`
   - This may improve permission handling on Windows

3. **Check Chrome Version**:
   - Ensure you're running the same Chrome version on both platforms
   - Update to the latest version if needed

4. **Disable CORS Temporarily for Testing**:
   - Launch Chrome with `--disable-web-security` flag (NOT recommended for regular use)
   - This helps confirm if CORS is the issue

### Other Common Issues

**Images not downloading**:
- Ensure the extension is enabled (toggle should be ON)
- Check that you've selected images (badge should show count > 0)
- Look for errors in the browser console (F12 → Console tab)

**Blue borders not appearing**:
- The extension may not be enabled
- The website structure might not match expected patterns (anchor tags with images)

**ZIP file is empty**:
- Image URLs may have failed to fetch
- Check console for fetch errors
- Some images may require authentication or have download restrictions

## 🛠️ Development

### File Structure

```
imageSaver/
├── manifest.json           # Extension configuration
├── content.js             # Content script (runs on web pages)
├── background.js          # Service worker (background tasks)
├── popup.html            # Extension popup UI
├── popup.js              # Popup logic
├── jszip.min.js          # ZIP library
├── icons/
│   ├── icon16.png        # 16x16 icon
│   ├── icon48.png        # 48x48 icon
│   └── icon128.png       # 128x128 icon
└── README.md             # This file
```

### Debugging

1. **Content Script**: 
   - Open DevTools on the webpage (F12)
   - Look for "Fast Save:" prefixed console messages

2. **Background Script**:
   - Go to `chrome://extensions/`
   - Click "Inspect views: service worker" under the extension
   - Check console for ZIP creation and download messages

3. **Popup**:
   - Right-click the extension icon → Inspect popup
   - View console and debug popup.js

### Testing

1. Enable the extension on a test website with image galleries
2. Click several thumbnails to select them
3. Verify blue borders appear
4. Check badge count updates
5. Click "Download All" and verify ZIP downloads
6. Check ZIP contents to ensure images are present

## 🔐 Permissions Explained

- **downloads**: Required to trigger file downloads
- **storage**: Required to persist selected image URLs across sessions
- **host_permissions: <all_urls>**: Required to:
  - Inject content script on any website
  - Fetch detail pages to extract full-size image URLs
  - Download images from any domain

## 📝 License

This project is provided as-is for educational and personal use.

## 🤝 Contributing

Feel free to submit issues, fork the repository, and create pull requests for any improvements.

---

**Note**: This extension is designed for personal use. Always respect website terms of service and copyright when downloading images.
