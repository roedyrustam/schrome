document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('editorCanvas');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('sliceOverlay');
  const sliceDirectionSelect = document.getElementById('sliceDirection');
  const sliceCountSelect = document.getElementById('sliceCount');
  const aspectRatioSelect = document.getElementById('aspectRatio');
  const downloadBtn = document.getElementById('downloadBtn');
  const customPxInputs = document.getElementById('customPxInputs');
  const customW = document.getElementById('customW');
  const customH = document.getElementById('customH');
  const container = document.getElementById('canvasContainer');
  const loadingOverlay = document.getElementById('loadingOverlay');
  const toast = document.getElementById('toast');
  const zoomFitBtn = document.getElementById('zoomFit');
  const zoomInBtn = document.getElementById('zoomIn');
  const zoomOutBtn = document.getElementById('zoomOut');
  const zoomLevelText = document.getElementById('zoomLevel');
  const platformPresets = document.getElementById('platformPresets');
  const watermarkToggle = document.getElementById('watermarkToggle');
  const watermarkText = document.getElementById('watermarkText');
  
  // Edit tools removed from sidebar
  const btnRotateLeft = null;
  const btnRotateRight = null;
  const btnCrop = null;

  let sourceImg = new Image();
  let imgScale = 1;
  let isAutoFit = true;
  let overlayRect = { x: 0, y: 0, w: 0, h: 0 };
  let isDragging = false;
  let dragType = ''; // 'move', 'nw', 'ne', 'sw', 'se'
  let dragStartX, dragStartY, initialRect;

  // Load image from storage
  chrome.storage.local.get(['capturedImage'], (result) => {
    if (result.capturedImage) {
      sourceImg.onload = () => {
        loadingOverlay.style.display = 'none';
        initCanvas();
      };
      sourceImg.onerror = () => {
        loadingOverlay.innerHTML = '<p style="color: #ff5f56;">Gagal memuat gambar. Silakan coba capture ulang.</p>';
        console.error("Image load failed");
      };
      sourceImg.src = result.capturedImage;
    } else {
      loadingOverlay.innerHTML = '<p>Gambar tidak ditemukan. Silakan capture halaman terlebih dahulu.</p>';
    }
  });

  // Image Edit logic removed as buttons were removed to expand workspace
  function applyImageEdit(tempCanvas) {
    loadingOverlay.style.display = 'flex';
    sourceImg.src = tempCanvas.toDataURL('image/png', 1.0);
  }

  function initCanvas() {
    canvas.width = sourceImg.width;
    canvas.height = sourceImg.height;
    ctx.drawImage(sourceImg, 0, 0);
    
    // Fit canvas visual scale to both width and height for a better overview
    const workspace = document.getElementById('workspace');
    const availableWidth = workspace.clientWidth - 100;
    const availableHeight = workspace.clientHeight - 100;
    
    const scaleX = availableWidth / sourceImg.width;
    const scaleY = availableHeight / sourceImg.height;
    
    if (isAutoFit) {
      imgScale = Math.min(scaleX, scaleY, 1.0);
    }
    
    // Minimum scale to keep it usable
    if (imgScale < 0.01) imgScale = 0.01;

    container.style.transform = `scale(${imgScale})`;
    
    // Centering and removing extra space caused by scale
    const scaledWidth = sourceImg.width * imgScale;
    const scaledHeight = sourceImg.height * imgScale;
    
    container.style.marginBottom = `${-(sourceImg.height - scaledHeight)}px`;
    container.style.marginRight = `${-(sourceImg.width - scaledWidth)}px`;

    // Update Zoom Level Text
    zoomLevelText.innerText = `${Math.round(imgScale * 100)}%`;

    // Active button state
    zoomFitBtn.classList.toggle('primary', isAutoFit);
    
    calculateOverlaySize();
  }

  zoomFitBtn.addEventListener('click', () => {
    isAutoFit = true;
    initCanvas();
  });

  zoomInBtn.addEventListener('click', () => {
    isAutoFit = false;
    imgScale = Math.min(imgScale + 0.1, 3.0); // Max 300%
    initCanvas();
  });

  zoomOutBtn.addEventListener('click', () => {
    isAutoFit = false;
    imgScale = Math.max(imgScale - 0.1, 0.05); // Min 5%
    initCanvas();
  });

  // Handle Window Resize
  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(initCanvas, 100);
  });

  function calculateOverlaySize() {
    const count = parseInt(sliceCountSelect.value);
    const direction = sliceDirectionSelect.value;
    const ratioStr = aspectRatioSelect.value;
    
    let aspectW = 1, aspectH = 1;
    if (ratioStr === "custom_px") {
      aspectW = parseFloat(customW.value) || 1080;
      aspectH = parseFloat(customH.value) || 1080;
    } else if (ratioStr !== "free") {
      const parts = ratioStr.split(':');
      aspectW = parseFloat(parts[0]);
      aspectH = parseFloat(parts[1]);
    }

    let totalW, totalH;

    if (direction === 'horizontal') {
      let h = Math.min(1080, sourceImg.height * 0.8);
      let sliceW = (h / aspectH) * aspectW;
      totalW = sliceW * count;
      totalH = h;

      if (totalW > sourceImg.width) {
        totalW = sourceImg.width * 0.9;
        sliceW = totalW / count;
        totalH = (sliceW / aspectW) * aspectH;
      }
    } else {
      let w = Math.min(1080, sourceImg.width * 0.8);
      let sliceH = (w / aspectW) * aspectH;
      totalH = sliceH * count;
      totalW = w;

      if (totalH > sourceImg.height) {
        totalH = sourceImg.height * 0.9;
        sliceH = totalH / count;
        totalW = (sliceH / aspectH) * aspectW;
      }
    }

    overlayRect.w = totalW;
    overlayRect.h = totalH;
    overlayRect.x = 0;
    overlayRect.y = 0;
    
    updateOverlay();
  }

  function updateOverlay() {
    overlay.style.left = overlayRect.x + 'px';
    overlay.style.top = overlayRect.y + 'px';
    overlay.style.width = overlayRect.w + 'px';
    overlay.style.height = overlayRect.h + 'px';

    const direction = sliceDirectionSelect.value;
    overlay.className = 'slice-overlay dir-' + direction;

    // Update slice indicators
    const count = parseInt(sliceCountSelect.value);
    overlay.innerHTML = '';
    
    for (let i = 0; i < count; i++) {
      const line = document.createElement('div');
      line.className = 'slice-line';
      line.style.flex = '1';
      overlay.appendChild(line);
    }

    // Add resize handles
    ['nw', 'ne', 'sw', 'se'].forEach(pos => {
      const handle = document.createElement('div');
      handle.className = `resize-handle resize-${pos}`;
      handle.dataset.pos = pos;
      overlay.appendChild(handle);
    });

    // Sidebar preview removed
    // updateSlicePreviews();
  }

  function updateSlicePreviews() {
    // This function is now a no-op as the sidebar is removed
    return;
  }

  sliceDirectionSelect.addEventListener('change', calculateOverlaySize);
  sliceCountSelect.addEventListener('change', calculateOverlaySize);
  aspectRatioSelect.addEventListener('change', () => {
    if (aspectRatioSelect.value === 'custom_px') {
      customPxInputs.style.display = 'flex';
    } else {
      customPxInputs.style.display = 'none';
    }
    calculateOverlaySize();
  });
  customW.addEventListener('input', calculateOverlaySize);
  customH.addEventListener('input', calculateOverlaySize);

  platformPresets.addEventListener('change', () => {
    const val = platformPresets.value;
    if (val === 'ig_carousel') {
      aspectRatioSelect.value = '4:5';
      sliceDirectionSelect.value = 'horizontal';
    } else if (val === 'ig_story' || val === 'tt_video') {
      aspectRatioSelect.value = '9:16';
      sliceDirectionSelect.value = 'vertical';
    } else if (val === 'ig_post' || val === 'li_doc') {
      aspectRatioSelect.value = '1:1';
      sliceDirectionSelect.value = 'horizontal';
    }
    calculateOverlaySize();
  });

  watermarkToggle.addEventListener('change', () => {
    watermarkText.style.display = watermarkToggle.checked ? 'block' : 'none';
    updateSlicePreviews();
  });

  watermarkText.addEventListener('input', updateSlicePreviews);

  // Mouse / Touch events for Overlay Interaction
  overlay.addEventListener('mousedown', startDrag);
  document.addEventListener('mousemove', doDrag);
  document.addEventListener('mouseup', endDrag);

  function startDrag(e) {
    isDragging = true;
    dragStartX = e.clientX / imgScale;
    dragStartY = e.clientY / imgScale;
    initialRect = { ...overlayRect };
    
    if (e.target.classList.contains('resize-handle')) {
      dragType = e.target.dataset.pos;
    } else {
      dragType = 'move';
    }
    e.preventDefault();
  }

  function doDrag(e) {
    if (!isDragging) return;
    
    const dx = (e.clientX / imgScale) - dragStartX;
    const dy = (e.clientY / imgScale) - dragStartY;

    const count = parseInt(sliceCountSelect.value);
    const direction = sliceDirectionSelect.value;
    const ratioStr = aspectRatioSelect.value;
    
    let aspectW = 1, aspectH = 1, isFree = false;
    if (ratioStr === "free") {
      isFree = true;
    } else if (ratioStr === "custom_px") {
      aspectW = parseFloat(customW.value) || 1080;
      aspectH = parseFloat(customH.value) || 1080;
    } else {
      const parts = ratioStr.split(':');
      aspectW = parseFloat(parts[0]);
      aspectH = parseFloat(parts[1]);
    }
    
    let totalRatio = 1;
    if (!isFree) {
      if (direction === 'horizontal') {
        totalRatio = (aspectW * count) / aspectH;
      } else {
        totalRatio = aspectW / (aspectH * count);
      }
    }

    if (dragType === 'move') {
      overlayRect.x = initialRect.x + dx;
      overlayRect.y = initialRect.y + dy;
    } else {
      let newW = initialRect.w;
      let newH = initialRect.h;

      // Handle horizontal resize
      if (dragType.includes('e')) newW = initialRect.w + dx;
      if (dragType.includes('w')) newW = initialRect.w - dx;
      
      if (isFree) {
        if (dragType.includes('s')) newH = initialRect.h + dy;
        if (dragType.includes('n')) newH = initialRect.h - dy;
      } else {
        newH = newW / totalRatio;
      }

      // Ensure minimum size
      if (newW < 50) newW = 50;
      if (newH < 50) newH = 50;

      // Adjust positions based on anchor points
      if (dragType.includes('n')) overlayRect.y = initialRect.y + (initialRect.h - newH);
      if (dragType.includes('w')) overlayRect.x = initialRect.x + (initialRect.w - newW);
      
      overlayRect.w = newW;
      overlayRect.h = newH;
    }

    // Constraints to keep within canvas boundaries
    if (overlayRect.x < 0) overlayRect.x = 0;
    if (overlayRect.y < 0) overlayRect.y = 0;
    if (overlayRect.x + overlayRect.w > sourceImg.width) overlayRect.x = sourceImg.width - overlayRect.w;
    if (overlayRect.y + overlayRect.h > sourceImg.height) overlayRect.y = sourceImg.height - overlayRect.h;

    updateOverlay();
  }

  function endDrag() {
    isDragging = false;
    dragType = '';
  }

  // Download logic
  downloadBtn.addEventListener('click', () => {
    const count = parseInt(sliceCountSelect.value);
    const direction = sliceDirectionSelect.value;
    const ratioStr = aspectRatioSelect.value;
    
    const sliceW = direction === 'horizontal' ? overlayRect.w / count : overlayRect.w;
    const sliceH = direction === 'horizontal' ? overlayRect.h : overlayRect.h / count;

    let exportW = sliceW;
    let exportH = sliceH;

    if (ratioStr === "custom_px") {
      // Paksa ukuran akhir sesuai input pixel secara eksak
      exportW = parseInt(customW.value) || 1080;
      exportH = parseInt(customH.value) || 1080;
    }

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = exportW;
    tempCanvas.height = exportH;
    const tCtx = tempCanvas.getContext('2d');

    for (let i = 0; i < count; i++) {
      tCtx.clearRect(0, 0, exportW, exportH);
      
      const sourceX = direction === 'horizontal' ? overlayRect.x + (i * sliceW) : overlayRect.x;
      const sourceY = direction === 'horizontal' ? overlayRect.y : overlayRect.y + (i * sliceH);

      tCtx.drawImage(
        sourceImg,
        sourceX, sourceY, sliceW, sliceH,
        0, 0, exportW, exportH
      );

      // Apply Watermark
      if (watermarkToggle.checked && watermarkText.value) {
        tCtx.font = 'bold 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
        tCtx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        tCtx.textAlign = 'right';
        tCtx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        tCtx.shadowBlur = 10;
        tCtx.fillText(watermarkText.value, exportW - 40, exportH - 40);
        tCtx.shadowBlur = 0; // Reset shadow for next slice
      }
      
      setTimeout(() => {
        const link = document.createElement('a');
        const fileName = `${platformPresets.value}_${i+1}.png`;
        link.download = fileName;
        link.href = tempCanvas.toDataURL('image/png', 0.9);
        link.click();

        // Show toast on last item
        if (i === count - 1) {
          showToast(`Berhasil mengunduh ${count} potongan!`);
        }
      }, i * 400);
    }
  });

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }
});
