// Opt-in resizing for same-origin embeds. Measure content, not the iframe viewport,
// so the frame can shrink as well as grow after an interaction.
(() => {
  document.querySelectorAll('iframe[data-autoheight]').forEach((frame) => {
    let cleanup = () => {};
    const connect = () => {
      cleanup();
      try {
        const doc = frame.contentDocument;
        if (!doc?.body || doc.URL === 'about:blank') return;
        const content = doc.querySelector(frame.dataset.autoheight || 'body');
        if (!content) return;
        const win = doc.defaultView;
        let pending = 0;
        const measure = () => {
          pending = 0;
          const rect = content.getBoundingClientRect();
          const bodyStyle = win.getComputedStyle(doc.body);
          const contentStyle = win.getComputedStyle(content);
          const px = (value) => parseFloat(value) || 0;
          const trailing = content === doc.body ? 0
            : px(contentStyle.marginBottom) + px(bodyStyle.paddingBottom)
              + px(bodyStyle.borderBottomWidth);
          const height = Math.ceil(rect.bottom + win.scrollY + trailing
            + px(bodyStyle.marginBottom));
          if (height > 0 && frame.style.height !== `${height}px`) {
            frame.style.height = `${height}px`;
          }
        };
        const schedule = () => {
          if (!pending) pending = requestAnimationFrame(measure);
        };
        const observer = new ResizeObserver(schedule);
        observer.observe(content);
        doc.addEventListener('load', schedule, true);
        window.addEventListener('resize', schedule);
        doc.fonts?.ready.then(schedule);
        cleanup = () => {
          observer.disconnect();
          cancelAnimationFrame(pending);
          doc.removeEventListener('load', schedule, true);
          window.removeEventListener('resize', schedule);
        };
        schedule();
      } catch {
        // Cross-origin pages keep their original height.
      }
    };
    frame.addEventListener('load', connect);
    connect();
  });
})();
