document.addEventListener('DOMContentLoaded', () => {
  if (typeof GLightbox !== 'function') return;
  const figures = [...document.querySelectorAll('.post-content .numbered-figure')];
  document.querySelectorAll('.post-content img').forEach(img => {
    // Tables keep their hover behavior; existing links retain their destination.
    if (img.closest('table, a, button')) return;
    const link = document.createElement('a');
    link.href = img.currentSrc || img.src;
    link.className = 'image-lightbox';
    link.dataset.type = 'image';
    link.dataset.alt = img.alt;
    link.setAttribute('aria-label', `放大图片：${img.alt || '图片'}`);
    const figure = img.closest('figure');
    const caption = figure?.querySelector('figcaption');
    if (caption) {
      const copy = caption.cloneNode(true);
      copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      const index = figures.indexOf(figure);
      if (index >= 0) copy.prepend(`Figure ${index + 1}. `);
      link.dataset.description = copy.innerHTML;
    }
    img.before(link);
    link.append(img);
  });
  const lightbox = GLightbox({
    selector: '.image-lightbox',
    descPosition: 'bottom',
    closeOnOutsideClick: true,
    moreLength: 0,
    zoomable: false
  });
  lightbox.on('open', () => {
    document.querySelector('.glightbox-container')?.addEventListener('click', event => {
      if (event.target.closest('.gslide-description a')) lightbox.close();
    });
  });
});
