// GST Return Downloader - Content Script (SAFE READ-ONLY VERSION)
// This script ONLY reads data, does NOT click any buttons

(function () {
    'use strict';

    console.log('GST Return Downloader: Content script loaded (READ-ONLY mode)');

    // State
    let clientInfo = null;
    let returnsData = null;

    // Initialize
    init();

    function init() {
        detectClientInfo();

        if (isReturnsDashboard()) {
            console.log('GST Return Downloader: On Returns Dashboard - parsing data');
            setTimeout(parseReturnsDashboard, 1000); // Wait for page to fully load
        }
    }

    // Check if on Returns Dashboard
    function isReturnsDashboard() {
        const url = window.location.href;
        return url.includes('/returns/auth/returns-dashboard') ||
            url.includes('/returns/dashboard') ||
            (url.includes('returns') && document.title.toLowerCase().includes('dashboard'));
    }

    // Extract client info
    function detectClientInfo() {
        const selectors = [
            '.username', '.user-name', '.taxpayer-name',
            '[class*="user"]', '[class*="taxpayer"]',
            '[id*="gstin"]', '[class*="gstin"]'
        ];

        for (const selector of selectors) {
            try {
                const element = document.querySelector(selector);
                if (element && element.textContent.trim()) {
                    const text = element.textContent.trim();
                    const gstinMatch = text.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/);

                    clientInfo = {
                        name: text.replace(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/, '').trim() || 'GST Taxpayer',
                        gstin: gstinMatch ? gstinMatch[0] : null
                    };

                    if (clientInfo.name || clientInfo.gstin) {
                        console.log('GST Return Downloader: Found client info:', clientInfo);
                        break;
                    }
                }
            } catch (e) {
                // Continue
            }
        }

        if (!clientInfo || !clientInfo.gstin) {
            const pageText = document.body.innerText;
            const gstinMatch = pageText.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/);
            if (gstinMatch) {
                clientInfo = { name: 'GST Taxpayer', gstin: gstinMatch[0] };
            }
        }
    }

    // Parse Returns Dashboard - READ ONLY
    function parseReturnsDashboard() {
        const months = ['April', 'May', 'June', 'July', 'August', 'September',
            'October', 'November', 'December', 'January', 'February', 'March'];

        returnsData = {};

        // Initialize with unavailable status
        months.forEach(month => {
            returnsData[month] = {
                gstr1: { status: 'unavailable', generated: null },
                gstr2a: { status: 'unavailable', generated: null },
                gstr2b: { status: 'unavailable', generated: null },
                gstr3b: { status: 'unavailable', generated: null }
            };
        });

        // Try to find tables
        const tables = document.querySelectorAll('table');
        console.log(`GST Return Downloader: Found ${tables.length} tables on page`);

        // Look for any text indicators of filed returns
        const pageText = document.body.innerText.toLowerCase();
        const returnKeywords = ['gstr-1', 'gstr-2a', 'gstr-2b', 'gstr-3b', 'filed', 'download'];
        const hasReturnInfo = returnKeywords.some(keyword => pageText.includes(keyword));

        console.log('GST Return Downloader: Page contains return info:', hasReturnInfo);

        // Store whatever we found
        chrome.storage.local.set({
            returnsData,
            lastUpdated: Date.now(),
            dashboardUrl: window.location.href
        }, () => {
            console.log('GST Return Downloader: Data stored (read-only)');
        });
    }

    // Listen for messages - READ ONLY, NO CLICKING
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        console.log('GST Return Downloader: Received message:', message);

        switch (message.action) {
            case 'getClientInfo':
                sendResponse({
                    success: true,
                    clientName: clientInfo?.name || 'Unknown',
                    gstin: clientInfo?.gstin || null
                });
                break;

            case 'getReturnsData':
                if (returnsData) {
                    sendResponse({ success: true, data: returnsData });
                } else {
                    chrome.storage.local.get(['returnsData'], (result) => {
                        sendResponse({ success: true, data: result.returnsData || null });
                    });
                    return true;
                }
                break;

            case 'refreshData':
                if (isReturnsDashboard()) {
                    parseReturnsDashboard();
                    setTimeout(() => {
                        chrome.storage.local.get(['returnsData'], (result) => {
                            sendResponse({ success: true, data: result.returnsData });
                        });
                    }, 500);
                    return true;
                } else {
                    sendResponse({ success: false, error: 'Not on Returns Dashboard' });
                }
                break;

            case 'download':
            case 'generate':
                // DISABLED - Do not click anything
                sendResponse({
                    success: false,
                    error: 'Auto-download disabled',
                    message: 'Please download manually from the GST portal'
                });
                break;

            default:
                sendResponse({ success: false, error: 'Unknown action' });
        }

        return true;
    });

    // Debug functions
    window.__gstDownloader = {
        clientInfo: () => clientInfo,
        returnsData: () => returnsData,
        refresh: () => parseReturnsDashboard(),
        isOnDashboard: () => isReturnsDashboard()
    };

})();
