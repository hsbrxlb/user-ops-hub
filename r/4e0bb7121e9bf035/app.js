(function () {
  'use strict';

  // Yield shared Hub floating overlays to this page's integrated TOC and Lightbox.
  window.__pageToc = true;
  window.__hubLightbox = true;

  const sections = Array.from(document.querySelectorAll('section[data-toc]'));
  const desktopTocList = document.getElementById('desktop-toc-list');
  const mobileTocList = document.getElementById('mobile-toc-list');
  const mobileTocCurrent = document.getElementById('mobile-toc-current');
  const mobileTocToggle = document.getElementById('mobile-toc-toggle');
  const mobileTocPanel = document.getElementById('mobile-toc-panel');

  const tocLinksById = new Map();

  function buildTocInto(listEl) {
    if (!listEl) return;
    const frag = document.createDocumentFragment();
    sections.forEach(function (sec) {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'toc-link';
      link.href = '#' + sec.id;
      link.textContent = sec.getAttribute('data-toc') || sec.id;
      link.addEventListener('click', function () {
        setMobileMenuOpen(false);
      });
      li.appendChild(link);
      frag.appendChild(li);

      if (!tocLinksById.has(sec.id)) {
        tocLinksById.set(sec.id, []);
      }
      tocLinksById.get(sec.id).push(link);
    });
    listEl.appendChild(frag);
  }

  function setMobileMenuOpen(open) {
    if (!mobileTocToggle || !mobileTocPanel) return;
    mobileTocToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    mobileTocPanel.hidden = !open;
  }

  function setActiveSection(sectionId) {
    tocLinksById.forEach(function (links, id) {
      const active = id === sectionId;
      links.forEach(function (link) {
        link.classList.toggle('is-active', active);
        if (active) {
          link.setAttribute('aria-current', 'true');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    });

    const activeSection = sections.find(function (sec) {
      return sec.id === sectionId;
    });
    if (activeSection && mobileTocCurrent) {
      mobileTocCurrent.textContent = activeSection.getAttribute('data-toc') || '';
    }
  }

  buildTocInto(desktopTocList);
  buildTocInto(mobileTocList);

  if (sections.length > 0) {
    const initialHash = window.location.hash.replace(/^#/, '');
    const matched = sections.some(function (sec) {
      return sec.id === initialHash;
    });
    setActiveSection(matched ? initialHash : sections[0].id);
  }

  if (mobileTocToggle && mobileTocPanel) {
    mobileTocToggle.addEventListener('click', function () {
      const isExpanded = mobileTocToggle.getAttribute('aria-expanded') === 'true';
      setMobileMenuOpen(!isExpanded);
    });

    document.addEventListener('click', function (event) {
      if (mobileTocPanel.hidden) return;
      const bar = mobileTocToggle.closest('.mobile-toc-bar');
      if (bar && !bar.contains(event.target)) {
        setMobileMenuOpen(false);
      }
    });
  }

  if ('IntersectionObserver' in window && sections.length > 0) {
    const visibleRatios = new Map();
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            visibleRatios.set(entry.target.id, entry.intersectionRatio);
          } else {
            visibleRatios.delete(entry.target.id);
          }
        });
        if (visibleRatios.size > 0) {
          let topSectionId = sections[0].id;
          for (let i = 0; i < sections.length; i += 1) {
            if (visibleRatios.has(sections[i].id)) {
              topSectionId = sections[i].id;
              break;
            }
          }
          setActiveSection(topSectionId);
        }
      },
      { rootMargin: '-12% 0px -65% 0px', threshold: [0, 0.1, 0.5] }
    );
    sections.forEach(function (sec) {
      observer.observe(sec);
    });
  }

  const zoomTriggers = Array.from(document.querySelectorAll('.zoom-trigger[data-zoom-src]'));
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxPrev = document.getElementById('lightbox-prev');
  const lightboxNext = document.getElementById('lightbox-next');

  let activeIndex = -1;
  let returnFocusTrigger = null;

  function renderLightbox(index) {
    if (!zoomTriggers.length || !lightboxImg) return;
    activeIndex = (index + zoomTriggers.length) % zoomTriggers.length;
    const trigger = zoomTriggers[activeIndex];
    const src = trigger.getAttribute('data-zoom-src') || '';
    const caption = trigger.getAttribute('data-zoom-caption') || '';
    const thumb = trigger.querySelector('img');

    lightboxImg.src = src;
    lightboxImg.alt = thumb ? thumb.alt : caption;
    if (lightboxCaption) {
      lightboxCaption.textContent = caption;
    }
    if (lightboxCounter) {
      lightboxCounter.textContent = String(activeIndex + 1) + ' / ' + String(zoomTriggers.length);
    }
  }

  function openLightbox(index, trigger) {
    if (!lightbox) return;
    returnFocusTrigger = trigger;
    renderLightbox(index);
    lightbox.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    if (lightboxClose) {
      lightboxClose.focus({ preventScroll: true });
    }
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.documentElement.style.overflow = '';
    if (lightboxImg) {
      lightboxImg.src = '';
    }
    if (returnFocusTrigger && typeof returnFocusTrigger.focus === 'function') {
      returnFocusTrigger.focus({ preventScroll: true });
    }
    returnFocusTrigger = null;
  }

  zoomTriggers.forEach(function (trigger, idx) {
    trigger.addEventListener('click', function () {
      openLightbox(idx, trigger);
    });
  });

  if (lightbox) {
    lightbox.querySelectorAll('[data-lb-close]').forEach(function (el) {
      el.addEventListener('click', closeLightbox);
    });
  }

  if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
  }
  if (lightboxPrev) {
    lightboxPrev.addEventListener('click', function () {
      renderLightbox(activeIndex - 1);
    });
  }
  if (lightboxNext) {
    lightboxNext.addEventListener('click', function () {
      renderLightbox(activeIndex + 1);
    });
  }

  document.addEventListener('keydown', function (event) {
    if (lightbox && !lightbox.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        renderLightbox(activeIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        renderLightbox(activeIndex + 1);
      } else if (event.key === 'Tab') {
        const focusables = [lightboxClose, lightboxPrev, lightboxNext].filter(Boolean);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }
      return;
    }

    if (event.key === 'Escape' && mobileTocPanel && !mobileTocPanel.hidden) {
      setMobileMenuOpen(false);
      if (mobileTocToggle) {
        mobileTocToggle.focus();
      }
    }
  });
})();
