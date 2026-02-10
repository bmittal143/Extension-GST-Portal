// GST Return Downloader - Popup (SAFE VERSION)
// Shows status only, does NOT trigger downloads

const MONTHS = [
  'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December', 'January', 'February', 'March'
];

const RETURN_TYPES = ['gstr1', 'gstr2a', 'gstr2b', 'gstr3b'];

let currentFY = '2025-26';
let currentFormat = 'json';
let monthlyStatus = {};
let isOnPortal = false;

document.addEventListener('DOMContentLoaded', () => {
  checkPortalAndLoadData();
  setupEventListeners();
});

async function checkPortalAndLoadData() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const statusDot = document.querySelector('.status-dot');
    const statusText = document.querySelector('.status-text');

    if (!tabs[0]) {
      displayOfflineMode();
      return;
    }

    isOnPortal = tabs[0].url && tabs[0].url.includes('gst.gov.in');

    if (isOnPortal) {
      statusDot.classList.add('online');
      statusDot.classList.remove('offline');
      statusText.textContent = 'Connected - Visit Returns Dashboard';

      chrome.tabs.sendMessage(tabs[0].id, { action: 'getReturnsData' }, (response) => {
        if (!chrome.runtime.lastError && response && response.data) {
          console.log('Got portal data:', response.data);
          monthlyStatus = response.data;
          renderTable();
        } else {
          loadFromStorage();
        }
      });

      chrome.tabs.sendMessage(tabs[0].id, { action: 'getClientInfo' }, (response) => {
        if (!chrome.runtime.lastError && response && response.clientName) {
          document.getElementById('clientName').textContent = response.clientName;
        }
      });

    } else {
      displayOfflineMode();
    }
  } catch (error) {
    displayOfflineMode();
  }
}

function loadFromStorage() {
  chrome.storage.local.get(['returnsData'], (result) => {
    if (result.returnsData) {
      monthlyStatus = result.returnsData;
      renderTable();
    } else {
      displayNoDataMode();
    }
  });
}

function displayOfflineMode() {
  const statusDot = document.querySelector('.status-dot');
  const statusText = document.querySelector('.status-text');

  isOnPortal = false;
  statusDot.classList.remove('online');
  statusDot.classList.add('offline');
  statusText.textContent = 'Please open GST Portal';

  displayNoDataMode();
}

function displayNoDataMode() {
  MONTHS.forEach(month => {
    monthlyStatus[month] = {};
    RETURN_TYPES.forEach(returnType => {
      monthlyStatus[month][returnType] = {
        status: 'unavailable',
        generated: 'Visit Returns Dashboard'
      };
    });
  });
  renderTable();
}

function renderTable() {
  const tbody = document.getElementById('tableBody');
  tbody.innerHTML = '';

  MONTHS.forEach(month => {
    const row = document.createElement('tr');
    row.innerHTML = `<td class="period-cell">${month}</td>`;

    RETURN_TYPES.forEach(returnType => {
      const status = monthlyStatus[month]?.[returnType] || { status: 'unavailable' };
      const canGenerate = returnType === 'gstr1' || returnType === 'gstr2a';

      // ALL BUTTONS DISABLED - Download manually
      row.innerHTML += `
        <td class="return-cell">
          <div class="cell-content">
            <span class="status-bar ${status.status}"></span>
            <button class="action-btn download" 
                    disabled
                    title="Download manually from GST Portal">
              ↓
            </button>
            ${canGenerate ? `
              <button class="action-btn generate" 
                      disabled
                      title="Generate manually from GST Portal">
                ↻
              </button>
            ` : ''}
          </div>
        </td>
      `;
    });

    tbody.appendChild(row);
  });
}

function setupEventListeners() {
  document.getElementById('fySelect').addEventListener('change', (e) => {
    currentFY = e.target.value;
  });

  document.querySelectorAll('.format-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.format-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentFormat = tab.dataset.format;
    });
  });

  document.getElementById('refreshBtn').addEventListener('click', async () => {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs[0] && tabs[0].url && tabs[0].url.includes('gst.gov.in')) {
      chrome.tabs.sendMessage(tabs[0].id, { action: 'refreshData' }, (response) => {
        if (response && response.success && response.data) {
          monthlyStatus = response.data;
          renderTable();
          showToast('Data refreshed!', 'success');
        } else {
          showToast('Go to Returns Dashboard to refresh', 'info');
        }
      });
    } else {
      showToast('Please open GST Portal', 'error');
    }
  });

  // Disable all action buttons
  document.getElementById('downloadAllBtn').addEventListener('click', () => {
    showToast('Please download manually from GST Portal', 'info');
  });

  document.getElementById('generateAllBtn').addEventListener('click', () => {
    showToast('Please generate manually from GST Portal', 'info');
  });

  document.querySelectorAll('.col-action-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      showToast('Please use GST Portal directly', 'info');
    });
  });
}

function showToast(message, type = 'info') {
  const existingToast = document.querySelector('.toast');
  if (existingToast) existingToast.remove();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    padding: 10px 20px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    z-index: 200;
    animation: slideUp 0.3s ease;
    background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
    color: white;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  `;

  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'slideDown 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

const style = document.createElement('style');
style.textContent = `
  @keyframes slideUp {
    from { opacity: 0; transform: translateX(-50%) translateY(20px); }
    to { opacity: 1; transform: translateX(-50%) translateY(0); }
  }
  @keyframes slideDown {
    from { opacity: 1; transform: translateX(-50%) translateY(0); }
    to { opacity: 0; transform: translateX(-50%) translateY(20px); }
  }
`;
document.head.appendChild(style);
