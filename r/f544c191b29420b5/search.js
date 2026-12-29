(() => {
  const input = document.getElementById('guide-find-input');
  const countEl = document.getElementById('guide-find-count');
  const prevBtn = document.getElementById('guide-find-prev');
  const nextBtn = document.getElementById('guide-find-next');
  const clearBtn = document.getElementById('guide-find-clear');
  const contentRoot = document.getElementById('handbook-content');
  const chips = Array.from(document.querySelectorAll('.find-shortcut'));

  if (!input || !contentRoot) return;

  let marks = [];
  let activeIndex = -1;

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function clearMarks() {
    for (const mark of marks) {
      const parent = mark.parentNode;
      if (!parent) continue;
      parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
      parent.normalize();
    }
    marks = [];
    activeIndex = -1;
  }

  function syncChipState(term) {
    const lower = term.trim().toLowerCase();
    for (const chip of chips) {
      const match = (chip.dataset.term || '').toLowerCase() === lower && lower.length > 0;
      chip.setAttribute('aria-pressed', match ? 'true' : 'false');
    }
  }

  function updateControls(query) {
    const trimmed = query.trim();
    if (!trimmed) {
      countEl.textContent = '';
      countEl.classList.remove('is-empty');
      prevBtn.hidden = true;
      nextBtn.hidden = true;
      clearBtn.hidden = true;
      return;
    }

    clearBtn.hidden = false;
    if (marks.length === 0) {
      countEl.textContent = '未找到匹配项';
      countEl.classList.add('is-empty');
      prevBtn.hidden = true;
      nextBtn.hidden = true;
      return;
    }

    countEl.classList.remove('is-empty');
    countEl.textContent = `${activeIndex + 1} / ${marks.length}`;
    prevBtn.hidden = marks.length <= 1;
    nextBtn.hidden = marks.length <= 1;
  }

  function focusMark(index, shouldScroll) {
    if (!marks.length) return;
    if (activeIndex >= 0 && marks[activeIndex]) {
      marks[activeIndex].classList.remove('kw-active');
    }
    activeIndex = (index + marks.length) % marks.length;
    const current = marks[activeIndex];
    current.classList.add('kw-active');
    updateControls(input.value);
    if (shouldScroll) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      current.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    }
  }

  function collectTextNodes(root) {
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent || parent.closest('script, style, mark.kw-hit')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let current = walker.nextNode();
    while (current) {
      nodes.push(current);
      current = walker.nextNode();
    }
    return nodes;
  }

  function runHighlight(rawQuery, shouldScroll) {
    clearMarks();
    const query = rawQuery.trim();
    syncChipState(query);

    if (!query) {
      updateControls('');
      return;
    }

    const regex = new RegExp(escapeRegExp(query), 'gi');
    const textNodes = collectTextNodes(contentRoot);

    for (const node of textNodes) {
      const text = node.nodeValue;
      regex.lastIndex = 0;
      if (!regex.test(text)) continue;

      regex.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let lastPos = 0;
      let match = regex.exec(text);
      while (match) {
        if (match.index > lastPos) {
          frag.appendChild(document.createTextNode(text.slice(lastPos, match.index)));
        }
        const mark = document.createElement('mark');
        mark.className = 'kw-hit';
        mark.textContent = match[0];
        frag.appendChild(mark);
        marks.push(mark);
        lastPos = match.index + match[0].length;
        match = regex.exec(text);
      }
      if (lastPos < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastPos)));
      }
      node.parentNode.replaceChild(frag, node);
    }

    if (marks.length > 0) {
      focusMark(0, shouldScroll);
    } else {
      updateControls(query);
    }
  }

  input.addEventListener('input', () => {
    runHighlight(input.value, false);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && marks.length > 0) {
      event.preventDefault();
      focusMark(event.shiftKey ? activeIndex - 1 : activeIndex + 1, true);
    } else if (event.key === 'Escape') {
      input.value = '';
      runHighlight('', false);
    }
  });

  prevBtn.addEventListener('click', () => focusMark(activeIndex - 1, true));
  nextBtn.addEventListener('click', () => focusMark(activeIndex + 1, true));
  clearBtn.addEventListener('click', () => {
    input.value = '';
    runHighlight('', false);
    input.focus();
  });

  for (const chip of chips) {
    chip.addEventListener('click', () => {
      const term = chip.dataset.term || '';
      if (input.value.trim().toLowerCase() === term.toLowerCase()) {
        if (marks.length > 1) {
          focusMark(activeIndex + 1, true);
        } else {
          input.value = '';
          runHighlight('', false);
        }
        return;
      }
      input.value = term;
      runHighlight(term, true);
    });
  }
})();
