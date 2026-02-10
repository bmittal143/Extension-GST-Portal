// GST Return Downloader - Background Service Worker

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'downloadFile') {
        handleDownload(message.data);
        sendResponse({ success: true });
    }
    return true;
});

// Handle file downloads
async function handleDownload(data) {
    const { url, filename, content, mimeType } = data;

    if (content) {
        // Create blob from content
        const blob = new Blob([content], { type: mimeType || 'application/octet-stream' });
        const blobUrl = URL.createObjectURL(blob);

        try {
            await chrome.downloads.download({
                url: blobUrl,
                filename: filename,
                saveAs: false
            });
        } catch (error) {
            console.error('Download failed:', error);
        }
    } else if (url) {
        // Download from URL
        try {
            await chrome.downloads.download({
                url: url,
                filename: filename,
                saveAs: false
            });
        } catch (error) {
            console.error('Download failed:', error);
        }
    }
}

// Install/Update handler
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('GST Return Downloader installed successfully!');

        // Set default storage values
        chrome.storage.local.set({
            lastFY: '2025-26',
            lastFormat: 'json',
            preferences: {
                autoRefresh: true,
                showNotifications: true
            }
        });
    } else if (details.reason === 'update') {
        console.log('GST Return Downloader updated to version', chrome.runtime.getManifest().version);
    }
});
