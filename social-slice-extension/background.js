chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "capture_full_page") {
    const tabId = request.tabId;
    const debuggee = { tabId: tabId };
    
    // Attach debugger untuk mengambil full page screenshot
    chrome.debugger.attach(debuggee, "1.3", () => {
      if (chrome.runtime.lastError) {
        console.error("Debugger attach error:", chrome.runtime.lastError.message);
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
        return;
      }
      
      // Script cerdas untuk scroll sampai bawah agar lazy-load/animasi muncul, 
      // lalu kembali ke atas dan mengambil tinggi (height) aktual.
      const scrollScript = `
        new Promise((resolve) => {
          const distance = 500;
          const delay = 150;
          let totalHeight = 0;
          
          // Detect the scroll container (body, html, or a specific div)
          const getScrollContainer = () => {
            if (document.scrollingElement) return document.scrollingElement;
            if (document.documentElement.scrollHeight > window.innerHeight) return document.documentElement;
            return document.body;
          };

          const container = getScrollContainer();
          
          const scrollStep = () => {
            const scrollHeight = container.scrollHeight;
            window.scrollBy(0, distance);
            totalHeight += distance;
            
            if (totalHeight < scrollHeight) {
              setTimeout(scrollStep, delay);
            } else {
              // Final check for lazy content that might have expanded the page
              setTimeout(() => {
                const newHeight = container.scrollHeight;
                if (newHeight > scrollHeight) {
                  scrollStep();
                  return;
                }
                
                // Scroll back to top
                window.scrollTo(0, 0);
                
                // Wait for any images to finish loading and transitions to settle
                const waitForImages = () => {
                  const imgs = Array.from(document.images);
                  const loading = imgs.filter(img => !img.complete);
                  if (loading.length > 0) {
                    setTimeout(waitForImages, 500);
                  } else {
                    // Hide scrollbars for a cleaner capture
                    const style = document.createElement('style');
                    style.innerHTML = '::-webkit-scrollbar { display: none !important; }';
                    document.head.appendChild(style);

                    // Force layout recalculation for sticky elements
                    window.dispatchEvent(new Event('scroll'));
                    window.dispatchEvent(new Event('resize'));
                    
                    setTimeout(() => {
                      const width = Math.max(document.body.scrollWidth, document.documentElement.scrollWidth, document.body.offsetWidth, document.documentElement.clientWidth);
                      const height = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight, document.body.offsetHeight, document.documentElement.clientHeight);
                      
                      // Remove scrollbar hide style after metrics are taken
                      document.head.removeChild(style);
                      
                      resolve(JSON.stringify({ width, height }));
                    }, 2000); 
                  }
                };
                
                waitForImages();
              }, 1200);
            }
          };
          
          scrollStep();
        });
      `;

      // Eksekusi script di halaman target
      chrome.debugger.sendCommand(debuggee, "Runtime.evaluate", {
        expression: scrollScript,
        awaitPromise: true
      }, (evalResult) => {
        if (chrome.runtime.lastError || !evalResult.result) {
          chrome.debugger.detach(debuggee);
          sendResponse({ success: false, error: chrome.runtime.lastError?.message || "Evaluation failed" });
          return;
        }

        let metrics;
        try {
          metrics = JSON.parse(evalResult.result.value);
        } catch(e) {
          metrics = { width: 1280, height: 2000 }; // Fallback more sensible for desktop
        }

        const width = Math.ceil(metrics.width);
        const height = Math.ceil(metrics.height);
        
        // Ambil screenshot melampaui viewport (True Full Page)
        chrome.debugger.sendCommand(debuggee, "Page.captureScreenshot", {
          format: "png",
          clip: {
            x: 0,
            y: 0,
            width: width,
            height: height,
            scale: 1
          },
          captureBeyondViewport: true
        }, (result) => {
          chrome.debugger.detach(debuggee);
          
          if (chrome.runtime.lastError) {
            sendResponse({ success: false, error: chrome.runtime.lastError.message });
            return;
          }
          if (!result || !result.data) {
            sendResponse({ success: false, error: "Tidak ada data gambar" });
            return;
          }
          
          const dataUrl = "data:image/png;base64," + result.data;
          
          // Simpan gambar ke local storage dan buka editor
          chrome.storage.local.set({ capturedImage: dataUrl }, () => {
            chrome.tabs.create({ url: "editor.html" });
            sendResponse({ success: true });
          });
        });
      });
    });
    
    // Mengembalikan true menandakan response async
    return true; 
  }

  if (request.action === "capture_element") {
    const tabId = sender.tab.id;
    const clip = request.clip;
    const debuggee = { tabId: tabId };
    
    chrome.debugger.attach(debuggee, "1.3", () => {
      if (chrome.runtime.lastError) {
        console.error("Debugger attach error:", chrome.runtime.lastError.message);
        return;
      }

      chrome.debugger.sendCommand(debuggee, "Page.captureScreenshot", {
        format: "png",
        clip: {
          x: Math.round(clip.x),
          y: Math.round(clip.y),
          width: Math.round(clip.width),
          height: Math.round(clip.height),
          scale: 1
        },
        captureBeyondViewport: true
      }, (result) => {
        chrome.debugger.detach(debuggee);
        if (!chrome.runtime.lastError && result && result.data) {
          const dataUrl = "data:image/png;base64," + result.data;
          chrome.storage.local.set({ capturedImage: dataUrl }, () => {
            chrome.tabs.create({ url: "editor.html" });
          });
        }
      });
    });
    return true;
  }
});
