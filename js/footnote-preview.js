// Use Hugo's existing links in both directions; clicks retain normal navigation.
(() => {
  const content = document.querySelector('.post-content');
  if (!content) return;
  const selector = 'a.footnote-ref, a.footnote-backref';
  const hover = window.matchMedia('(hover: hover)');
  const popup = document.createElement('aside');
  popup.id = 'footnote-preview';
  popup.className = 'footnote-preview';
  popup.hidden = true;
  popup.setAttribute('role', 'region');
  popup.setAttribute('aria-label', '脚注预览');
  document.body.append(popup);
  let active, timer, previousDescription;

  function close() {
    clearTimeout(timer);
    if (active) {
      if (previousDescription === null) active.removeAttribute('aria-describedby');
      else active.setAttribute('aria-describedby', previousDescription);
    }
    popup.hidden = true;
    popup.replaceChildren();
    active = null;
  }

  function position() {
    if (!active) return;
    const rect = active.getBoundingClientRect();
    const gap = 10, margin = 12;
    const below = window.innerHeight - rect.bottom - gap - margin;
    const above = rect.top - gap - margin;
    const useBelow = below >= Math.min(300, window.innerHeight * 0.6) || below >= above;
    popup.style.maxHeight = `${Math.max(0, Math.min(window.innerHeight * 0.6, useBelow ? below : above))}px`;
    const box = popup.getBoundingClientRect();
    popup.style.left = `${Math.max(margin, Math.min(rect.left, window.innerWidth - box.width - margin))}px`;
    popup.style.top = `${useBelow ? rect.bottom + gap : Math.max(margin, rect.top - gap - box.height)}px`;
  }

  function show(link) {
    clearTimeout(timer);
    if (active === link) return;
    const hash = link.getAttribute('href');
    if (!hash || !hash.startsWith('#')) return;
    let target;
    try { target = document.getElementById(decodeURIComponent(hash.slice(1))); }
    catch { return; }
    if (!target) return;
    const reverse = link.classList.contains('footnote-backref');
    const source = reverse ? target.closest('p, li, figcaption, td, th, blockquote') : target;
    if (!source) return;
    const clone = source.cloneNode(true);
    // Highlight before removing duplicate IDs from the preview copy.
    if (reverse) {
      const marker = [clone, ...clone.querySelectorAll('[id]')].find(el => el.id === target.id);
      if (marker) marker.classList.add('footnote-preview-origin');
    }
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    clone.querySelectorAll('.footnote-backref').forEach(el => el.remove());
    close();
    active = link;
    previousDescription = link.getAttribute('aria-describedby');
    link.setAttribute('aria-describedby', [previousDescription, popup.id].filter(Boolean).join(' '));
    const body = document.createElement('div');
    body.className = 'footnote-preview-body';
    body.append(...clone.childNodes);
    if (!reverse) {
      const number = document.createElement('span');
      number.className = 'footnote-preview-number';
      number.textContent = `${link.textContent.trim()} `;
      (body.querySelector('p') || body).prepend(number);
    }
    popup.append(body);
    popup.hidden = false;
    popup.scrollTop = 0;
    position();
  }

  function scheduleClose() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const focused = document.activeElement;
      if (popup.contains(focused) || active === focused) return;
      if (hover.matches && (popup.matches(':hover') || active?.matches(':hover'))) return;
      close();
    }, 220);
  }

  content.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch' || !hover.matches) return;
    const link = event.target.closest(selector);
    if (link) show(link);
  });
  content.addEventListener('pointerout', event => {
    if (event.target.closest(selector)) scheduleClose();
  });
  content.addEventListener('focusin', event => {
    if (event.target.matches(selector) && event.target.matches(':focus-visible')) show(event.target);
  });
  content.addEventListener('focusout', scheduleClose);
  popup.addEventListener('pointerenter', () => clearTimeout(timer));
  popup.addEventListener('pointerleave', scheduleClose);
  popup.addEventListener('focusin', () => clearTimeout(timer));
  popup.addEventListener('focusout', scheduleClose);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active) {
      const returnTo = popup.contains(document.activeElement) ? active : null;
      close();
      if (returnTo) { returnTo.focus(); close(); }
    }
    // Make links in the preview reachable directly from its trigger.
    if (event.key === 'Tab' && !event.shiftKey && active === document.activeElement) {
      const firstLink = popup.querySelector('a[href]');
      if (firstLink) { event.preventDefault(); firstLink.focus(); }
    }
  });
  document.addEventListener('click', event => {
    if (!popup.contains(event.target) || event.target.closest('a')) close();
  });
  window.addEventListener('resize', close);
  window.addEventListener('scroll', event => {
    if (!active || popup.contains(event.target)) return;
    const rect = active.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) close();
    else position();
  }, true);
})();
