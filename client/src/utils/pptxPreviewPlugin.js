const PPTX_MIME =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const BASE_WIDTH = 960;
const BASE_HEIGHT = 540;

// Adapts pptx-preview (pure HTML/DOM/SVG) to FilePreviewViewer's plugin interface
// so PPTX renders inside the script-disabled iframe without pptx-browser's bugs.
export function pptxPreviewPlugin() {
  return {
    id: "pptx",
    name: "PowerPoint Presentation",
    extensions: [".pptx"],
    mimeTypes: [PPTX_MIME],
    weight: 80,
    supports(file) {
      const ext = file.metadata.extension?.toLowerCase();
      const mime = file.metadata.mimeType?.toLowerCase();
      if (ext) return this.extensions.includes(ext);
      return this.mimeTypes.includes(mime || "");
    },
    getToolbarActions(instance) {
      return [
        {
          id: "page-nav",
          icon: "",
          label: "Slide Navigation",
          type: "page-nav",
          group: "navigation",
          value: instance.getCurrentPage?.() ?? 1,
          max: instance.getPageCount?.() ?? 1,
          execute: (action, page) => {
            const cur = instance.getCurrentPage?.() ?? 1;
            const total = instance.getPageCount?.() ?? 1;
            if (action === "prev") {
              if (cur > 1) instance.goToPage?.(cur - 1);
            } else if (action === "next") {
              if (cur < total) instance.goToPage?.(cur + 1);
            } else if (typeof page === "number") {
              instance.goToPage?.(page);
            } else if (typeof action === "number") {
              instance.goToPage?.(action);
            }
          },
        },
        {
          id: "zoom-out",
          icon: "zoom-out",
          label: "Zoom Out",
          type: "button",
          group: "zoom",
          execute: () => instance.zoomOut?.(),
        },
        {
          id: "zoom-in",
          icon: "zoom-in",
          label: "Zoom In",
          type: "button",
          group: "zoom",
          execute: () => instance.zoomIn?.(),
        },
        {
          id: "fit-page",
          icon: "fit-page",
          label: "Fit to Slide",
          type: "button",
          group: "zoom",
          execute: () => instance.fitToPage?.(),
        },
        {
          id: "reset-zoom",
          icon: "reset-zoom",
          label: "Reset Zoom",
          type: "button",
          group: "zoom",
          execute: () => instance.resetZoom?.(),
        },
        {
          id: "fit-width",
          icon: "fit-width",
          label: "Fit to Width",
          type: "button",
          group: "zoom",
          execute: () => instance.fitToWidth?.(),
        },
        {
          id: "rotate-cw",
          icon: "rotate-cw",
          label: "Rotate",
          type: "button",
          group: "view",
          execute: () => instance.rotateCW?.(),
        },
      ];
    },
    async render(ctx) {
      const { init } = await import("pptx-preview");
      const doc = ctx.container.ownerDocument || document;
      const isDark = ctx.options?.theme === "dark";

      const wrapper = doc.createElement("div");
      wrapper.className = "fp-pptx-wrapper";
      wrapper.style.cssText = `
        width: 100%;
        height: 100%;
        overflow: auto;
        box-sizing: border-box;
        background: ${isDark ? "#0f172a" : "#e2e8f0"};
      `;

      const scrollWrapper = doc.createElement("div");
      scrollWrapper.className = "fp-pptx-scroll-wrapper";
      scrollWrapper.style.cssText = `
        min-width: 100%;
        min-height: 100%;
        width: max-content;
        height: max-content;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 24px;
        box-sizing: border-box;
      `;

      const sizer = doc.createElement("div");
      sizer.className = "fp-pptx-sizer";
      sizer.style.cssText = `
        position: relative;
        flex-shrink: 0;
        display: flex;
        justify-content: center;
        align-items: center;
      `;

      const slideContainer = doc.createElement("div");
      slideContainer.className = "fp-slide-container";
      slideContainer.style.cssText = `
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
        border-radius: 4px;
        overflow: hidden;
        background: #ffffff;
        transform-origin: center center;
        transition: transform 0.2s ease;
        flex-shrink: 0;
      `;

      sizer.appendChild(slideContainer);
      scrollWrapper.appendChild(sizer);
      wrapper.appendChild(scrollWrapper);
      ctx.container.innerHTML = "";
      ctx.container.style.overflow = "auto";
      ctx.container.appendChild(wrapper);

      // Use load() + renderSingleSlide() so navigation runs through the host toolbar
      // instead of click handlers inside the script-disabled iframe.
      const previewer = init(slideContainer, {
        width: BASE_WIDTH,
        height: BASE_HEIGHT,
        mode: "slide",
      });

      await previewer.load(ctx.buffer.slice(0));

      const slideCount = Math.max(0, previewer.slideCount || 0);
      const slideW = previewer.htmlRender?.renderPort?.width || BASE_WIDTH;
      const slideH = previewer.htmlRender?.renderPort?.height || BASE_HEIGHT;

      if (previewer.wrapper) {
        previewer.wrapper.style.width = `${slideW}px`;
        previewer.wrapper.style.height = `${slideH}px`;
        previewer.wrapper.style.background = "#ffffff";
        previewer.wrapper.style.overflow = "hidden";
        previewer.wrapper.style.margin = "0";
      }

      let currentSlide = 1;
      let scale = 1;
      let rotation = 0;
      let fitMode = ctx?.options?.fitMode || "width";
      let isUserZoomed = false;

      const calculateFitScale = (mode = fitMode) => {
        const availW = Math.max(200, ctx.container.clientWidth - 48);
        const availH = Math.max(200, ctx.container.clientHeight - 48);
        if (mode === "page") {
          return Math.min(2.5, Math.min(availW / slideW, availH / slideH));
        }
        return Math.min(2.5, availW / slideW);
      };

      const applyTransform = () => {
        const isRotated90 = rotation % 180 !== 0;
        const boxW = Math.round((isRotated90 ? slideH : slideW) * scale);
        const boxH = Math.round((isRotated90 ? slideW : slideH) * scale);
        sizer.style.width = `${boxW}px`;
        sizer.style.height = `${boxH}px`;
        slideContainer.style.width = `${slideW}px`;
        slideContainer.style.height = `${slideH}px`;
        slideContainer.style.transform = `scale(${scale}) rotate(${rotation}deg)`;
        slideContainer.style.transformOrigin = "center center";
      };

      const renderCurrentSlide = () => {
        if (slideCount === 0) return;
        previewer.renderSingleSlide(currentSlide - 1);
        const activeSlide = previewer.wrapper?.querySelector(
          `.pptx-preview-slide-wrapper-${currentSlide - 1}`,
        );
        if (activeSlide) {
          activeSlide.style.top = "0";
          activeSlide.style.margin = "0";
        }
        ctx.emit("page-change", {
          page: currentSlide,
          totalPages: slideCount,
        });
        if (!isUserZoomed) {
          scale = calculateFitScale(fitMode);
        }
        applyTransform();
      };

      renderCurrentSlide();

      const ro =
        typeof ResizeObserver !== "undefined"
          ? new ResizeObserver(() => {
              if (!isUserZoomed) {
                scale = calculateFitScale(fitMode);
                applyTransform();
              }
            })
          : null;
      ro?.observe(ctx.container);

      const cleanup = () => {
        ro?.disconnect();
        previewer.destroy?.();
        wrapper.remove();
        ctx.container.innerHTML = "";
      };
      ctx.signal.addEventListener("abort", cleanup);

      return {
        destroy: cleanup,
        goToPage: (page) => {
          if (page >= 1 && page <= slideCount) {
            currentSlide = page;
            renderCurrentSlide();
          }
        },
        getPageCount: () => Math.max(1, slideCount),
        getCurrentPage: () => currentSlide,
        zoomIn: () => {
          isUserZoomed = true;
          scale += 0.15;
          applyTransform();
        },
        zoomOut: () => {
          isUserZoomed = true;
          scale = Math.max(0.2, scale - 0.15);
          applyTransform();
        },
        getZoom: () => scale,
        setZoom: (level) => {
          isUserZoomed = true;
          scale = Math.max(0.2, Math.min(4, level));
          applyTransform();
        },
        fitToPage: () => {
          isUserZoomed = false;
          fitMode = "page";
          scale = calculateFitScale("page");
          rotation = 0;
          applyTransform();
        },
        fitToWidth: () => {
          isUserZoomed = false;
          fitMode = "width";
          scale = calculateFitScale("width");
          rotation = 0;
          applyTransform();
        },
        resetZoom: () => {
          isUserZoomed = false;
          fitMode = ctx?.options?.fitMode || "width";
          scale = calculateFitScale(fitMode);
          rotation = 0;
          wrapper.scrollTop = 0;
          wrapper.scrollLeft = 0;
          ctx.container.scrollTop = 0;
          ctx.container.scrollLeft = 0;
          applyTransform();
        },
        rotateCW: () => {
          rotation = (rotation + 90) % 360;
          applyTransform();
        },
        rotateCCW: () => {
          rotation = (rotation - 90 + 360) % 360;
          applyTransform();
        },
      };
    },
  };
}
