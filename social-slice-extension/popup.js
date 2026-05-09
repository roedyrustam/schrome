document.getElementById('captureBtn').addEventListener('click', async () => {
  const btn = document.getElementById('captureBtn');
  const loading = document.getElementById('loading');
  
  btn.disabled = true;
  loading.style.display = 'block';

  let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  chrome.runtime.sendMessage({ action: "capture_full_page", tabId: tab.id }, (response) => {
    if (chrome.runtime.lastError) {
      alert("Error: " + chrome.runtime.lastError.message);
      btn.disabled = false;
      loading.style.display = 'none';
      return;
    }
    
    if (response && !response.success) {
      alert("Gagal mengambil screenshot: " + (response.error || "Unknown error"));
      btn.disabled = false;
      loading.style.display = 'none';
    }
  });
});

document.getElementById('captureElementBtn').addEventListener('click', async () => {
  let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const overlay = document.createElement('div');
      overlay.style.position = 'fixed';
      overlay.style.top = '0';
      overlay.style.left = '0';
      overlay.style.width = '100vw';
      overlay.style.height = '100vh';
      overlay.style.zIndex = '2147483647';
      overlay.style.cursor = 'crosshair';
      document.body.appendChild(overlay);

      const highlight = document.createElement('div');
      highlight.style.position = 'absolute';
      highlight.style.backgroundColor = 'rgba(243, 156, 18, 0.4)';
      highlight.style.border = '2px solid #f39c12';
      highlight.style.pointerEvents = 'none';
      highlight.style.zIndex = '2147483646';
      document.body.appendChild(highlight);

      let isDragging = false;
      let startX = 0;
      let startY = 0;
      let hasDragged = false;

      const onMouseMove = (e) => {
        if (isDragging) {
            hasDragged = true;
            const currentX = e.clientX;
            const currentY = e.clientY;
            
            const left = Math.min(startX, currentX);
            const top = Math.min(startY, currentY);
            const width = Math.abs(currentX - startX);
            const height = Math.abs(currentY - startY);
            
            highlight.style.top = (top + window.scrollY) + 'px';
            highlight.style.left = (left + window.scrollX) + 'px';
            highlight.style.width = width + 'px';
            highlight.style.height = height + 'px';
            highlight.style.backgroundColor = 'rgba(46, 204, 113, 0.4)'; // Hijau saat manual drag
            highlight.style.border = '2px dashed #2ecc71';
        } else {
            overlay.style.pointerEvents = 'none';
            const el = document.elementFromPoint(e.clientX, e.clientY);
            overlay.style.pointerEvents = 'auto';
            
            if(el) {
              const rect = el.getBoundingClientRect();
              highlight.style.top = (rect.top + window.scrollY) + 'px';
              highlight.style.left = (rect.left + window.scrollX) + 'px';
              highlight.style.width = rect.width + 'px';
              highlight.style.height = rect.height + 'px';
              highlight.style.backgroundColor = 'rgba(243, 156, 18, 0.4)'; // Oranye untuk auto-snap
              highlight.style.border = '2px solid #f39c12';
            }
        }
      };

      const onMouseDown = (e) => {
          if (e.button !== 0) return; // Hanya klik kiri
          isDragging = true;
          hasDragged = false;
          startX = e.clientX;
          startY = e.clientY;
      };

      const onMouseUp = (e) => {
        if (e.button !== 0) return;
        isDragging = false;
        e.preventDefault();
        e.stopPropagation();
        
        let clip = {};

        if (hasDragged && Math.abs(e.clientX - startX) > 10 && Math.abs(e.clientY - startY) > 10) {
            // Mode Drag Manual
            clip = {
                x: Math.min(startX, e.clientX) + window.scrollX,
                y: Math.min(startY, e.clientY) + window.scrollY,
                width: Math.abs(e.clientX - startX),
                height: Math.abs(e.clientY - startY)
            };
        } else {
            // Mode Auto-Snap Elemen (Hanya klik)
            overlay.style.pointerEvents = 'none';
            const el = document.elementFromPoint(e.clientX, e.clientY);
            const rect = el.getBoundingClientRect();
            clip = {
              x: rect.left + window.scrollX,
              y: rect.top + window.scrollY,
              width: rect.width,
              height: rect.height
            };
        }

        document.body.removeChild(overlay);
        document.body.removeChild(highlight);
        document.removeEventListener('mousemove', onMouseMove);
        overlay.removeEventListener('mousedown', onMouseDown);
        overlay.removeEventListener('mouseup', onMouseUp);

        chrome.runtime.sendMessage({ action: "capture_element", clip: clip });
      };

      document.addEventListener('mousemove', onMouseMove);
      overlay.addEventListener('mousedown', onMouseDown);
      overlay.addEventListener('mouseup', onMouseUp);
    }
  });

  window.close(); // Tutup popup agar user bisa mengklik halaman
});
