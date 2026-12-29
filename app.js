// Pages shown inside the AI 开发成果 demos load without the sidebar and top bar.
if (new URLSearchParams(location.search).get('embed') === '1') {
  document.documentElement.classList.add('is-embed');
  const embedStyle = document.createElement('style');
  embedStyle.textContent = '.is-embed .sidebar,.is-embed .topbar,.is-embed .mobile-overlay{display:none!important}.is-embed .app-shell{display:block!important}.is-embed .workspace{margin:0!important;width:100%!important;max-width:none!important}.is-embed .main-content{margin:0 auto!important;width:100%!important;max-width:1180px!important;padding-top:24px!important}';
  document.head.append(embedStyle);
}
const page = document.body.dataset.page;
const sidebar = document.querySelector('.sidebar');
const overlay = document.querySelector('.mobile-overlay');
const menuButton = document.querySelector('.menu-button');
const compactNavigation = window.matchMedia('(max-width: 980px)');
const workspace = document.querySelector('.workspace');

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function setSidebar(open, restoreFocus = true) {
  open = open && compactNavigation.matches;
  sidebar?.classList.toggle('open', open);
  if (sidebar) sidebar.inert = compactNavigation.matches && !open;
  if (workspace) workspace.inert = open;
  document.body.classList.toggle('nav-open', open);
  if (overlay) overlay.hidden = !open;
  menuButton?.setAttribute('aria-expanded', String(open));
  if (open) {
    sidebar?.querySelector('.nav-close')?.focus({ preventScroll: true });
    window.hubNav?.reveal();
  }
  else if (restoreFocus && compactNavigation.matches) {
    requestAnimationFrame(() => {
      if (!sidebar?.classList.contains('open') && compactNavigation.matches) menuButton?.focus();
    });
  }
}

function pageHeading(title, description = '') {
  return `<header class="page-heading"><h1>${escapeHtml(title)}</h1>${description ? `<p>${escapeHtml(description)}</p>` : ''}</header>`;
}

function sectionHead(title, action = '') {
  return `<div class="section-head"><h2>${escapeHtml(title)}</h2>${action}</div>`;
}

// The sidebar is defined once in data/content.json. scripts/build-nav.js writes this same
// markup into every page so navigation works before (and without) JavaScript.
function navMarkup(nav, pageId, parentId = '') {
  const activeId = nav.some((item) => item.id === pageId) ? pageId : parentId || pageId;
  const active = nav.find((item) => item.id === activeId);
  const link = (item) => {
    const label = escapeHtml(item.label);
    if (item.reserved) return `<span class="nav-reserved" role="link" aria-disabled="true">${label}<span class="nav-reserved-note">预留</span></span>`;
    const current = item.id === activeId;
    const classes = [current && 'active', item.parent && 'nav-child', active?.parent === item.id && 'nav-ancestor', item.external && 'nav-external'].filter(Boolean).join(' ');
    return `<a href="${escapeHtml(item.file)}" data-page="${escapeHtml(item.id)}"${classes ? ` class="${classes}"` : ''}${current ? ` aria-current="${activeId === pageId ? 'page' : 'location'}"` : ''}${item.external ? ` aria-label="${label}（离开工作台，进入样站）"` : ''}><span>${label}</span>${item.external ? '<span aria-hidden="true">↗</span>' : ''}</a>`;
  };
  let group = '';
  return nav.filter((item) => !item.parent).map((item) => {
    const heading = item.group && item.group !== group ? `\n<div class="nav-group">${escapeHtml(item.group)}</div>` : '';
    group = item.group || group;
    const children = nav.filter((child) => child.parent === item.id);
    if (!children.length) return `${heading}\n${link(item)}`;
    const open = active && (active.id === item.id || active.parent === item.id);
    return `${heading}\n<div class="nav-branch" data-branch="${escapeHtml(item.id)}">${link(item)}<details class="nav-children"${open ? ' open' : ''}><summary aria-label="${escapeHtml(item.label)}的子页（${children.length}）"><span class="nav-chevron" aria-hidden="true"></span></summary>${children.map(link).join('')}</details></div>`;
  }).join('') + '\n';
}

function renderShell(data) {
  const parentPage = document.body.dataset.navParent;
  const activePage = page === 'topics' && location.pathname.endsWith('topic.html')
    ? new URLSearchParams(location.search).get('slug')
    : page;
  document.querySelector('#site-title').textContent = '海外用户运营';
  document.querySelector('#site-subtitle').textContent = 'Hub';
  const navigation = document.querySelector('#nav-list');
  if (!String(navigation.innerHTML).includes('data-page=')) {
    navigation.innerHTML = navMarkup(data.nav, activePage, parentPage);
    window.hubNav?.restore();
  }
  const current = data.nav.find((item) => item.id === activePage) || data.nav.find((item) => item.id === parentPage);
  const breadcrumb = document.querySelector('#breadcrumb-page');
  breadcrumb.textContent = document.body.dataset.breadcrumb || current?.label || (page === 'home' ? '首页' : page === 'topics' ? '资料索引' : breadcrumb.textContent);
}


function renderResearch(data) {
  const r = data.research;
  document.title = `${r.title}｜${data.site.title}`;
  document.querySelector('meta[name="description"]').content = r.meta_description;
  document.querySelector('#content').innerHTML = `
    ${pageHeading(r.title)}
    <section class="section research-entry">
      <a class="research-preview" href="https://oedro-light-research.onrender.com/" target="_blank" rel="noopener" aria-label="打开 OEDRO 工作灯问卷">
        <img src="assets/light-research/hawthorne-preview.jpg?v=20260914-r2" alt="OEDRO 工作灯问卷界面示意" width="1440" height="900">
      </a>
      <div class="research-launch-copy">
        <p>问卷会根据你的回答继续追问。</p>
        <a class="research-open" href="https://oedro-light-research.onrender.com/" target="_blank" rel="noopener">开始问卷 ↗</a>
      </div>
    </section>`;
}

function renderFlipbooks(data) {
  const flipbooks = data.flipbooks;
  document.title = `${flipbooks.title}｜${data.site.title}`;
  document.querySelector('meta[name="description"]').content = "OEDRO 品牌故事和车主问卷。";
  document.querySelector('#content').innerHTML = `
    ${pageHeading(flipbooks.title)}
    <section class="section flipbook-demo-grid" aria-label="两本翻页书">
      ${flipbooks.entries.map((entry) => `<article class="flipbook-demo-item" data-searchable>
        <h2>${escapeHtml(entry.title)}</h2>
        <a href="${escapeHtml(entry.href)}" aria-label="打开${escapeHtml(entry.title)}">
          <img src="${escapeHtml(entry.image)}" alt="${escapeHtml(entry.image_alt)}" width="${escapeHtml(entry.image_width)}" height="${escapeHtml(entry.image_height)}" loading="eager" decoding="async">
        </a>
      </article>`).join('')}
    </section>`;
}

function voiceThreadContext(item) {
  const url = new URL(item.source_link);
  const reddit = url.pathname.match(/^\/r\/([^/]+)\/comments\/[^/]+\/([^/]+)/);
  const forum = url.pathname.match(/\/threads\/([^/.]+)/);
  const slug = reddit?.[2] || forum?.[1] || '';
  // These headings translate only the public URL slugs, never unverified comment bodies.
  const headings = {
    tonneau_covers: 'Nissan Frontier 货箱盖讨论',
    oedro_running_boards: 'OEDRO 脚踏板讨论',
    please_help_me_pick_some_side_railsstepsrunning: "侧护栏、踏步和脚踏板怎么选？",
    oedro_low_profile_hard_quad_fold_tonneau_cover: 'OEDRO 低平四折硬质货箱盖讨论',
    recommendations_for_a_truck_bed_cover: '想选一款货箱盖，有什么推荐？',
    hard_tonneau_worth_it: '硬质货箱盖值得买吗？',
    'oedro-low-profile-tri-fold-tonneau-cover': 'OEDRO 低平三折货箱盖讨论',
    '4-fold-low-prifile-tonneau-cover-409-79': '低平四折货箱盖讨论'
  };
  const topicLabels = {
    tonneau_cover: '货箱盖', running_boards: '脚踏板', floor_mats: '脚垫', bumper: '保险杠',
    complaint: '产品讨论', recommendation: '选购建议', fitment: '车型适配', installation: '安装',
    warranty: '保修', product_quality: '产品质量', shipping_returns: '配送与退换', support: '售后支持', general: '产品讨论'
  };
  return {
    heading: headings[slug] || topicLabels[item.topic] || '产品讨论',
    community: reddit ? `r/${reddit[1]}` : url.hostname.replace(/^www\./, ''),
    category: topicLabels[item.topic] || '产品讨论'
  };
}

function renderUserVoice(data, voice, radar) {
  const copy = data.user_voice || {};
  const insights = Array.isArray(voice?.actions)
    ? voice.actions.filter((item) => item && ['approved', 'routed', 'closed'].includes(item.status))
    : [];
  const actionLabels = {
    faq: '常见问题', research_question: '研究问题', discord_topic: '社群话题',
    product_feedback: '产品反馈', support_feedback: '支持反馈', content_idea: '内容方向',
    official_site_article_candidate: '官网内容'
  };
  const topicLabels = {
    tonneau_cover: '货箱盖', running_boards: '脚踏板', floor_mats: '脚垫', bumper: '保险杠',
    complaint: '产品问题', recommendation: '选购建议', fitment: '车型适配', installation: '安装', warranty: '保修', product_quality: '产品质量',
    shipping_returns: '配送与退换', support: '售后支持', community: '社区', general: '通用问题'
  };
  const sourceLabels = { reddit: 'Reddit', forum: '车型论坛', youtube: 'YouTube', bluesky: 'Bluesky' };
  const radarItems = Array.isArray(radar?.items) ? radar.items : [];
  const mentions = radar?.mentions?.schema_version === 1 ? radar.mentions : null;
  const mentionKey = (item) => `${item.platform}:${item.object_id}`;
  const forumDomains = ['f150forum.com', 'mavericktruckclub.com', 'tacomaworld.com', 'tundras.com',
    'ramforum.com', 'silveradosierra.com', 'jeepforum.com', 'jlwranglerforums.com', 'jeepgladiatorforum.com', 'coloradofans.com'];

  const awareIsoPattern = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/;
  const blockedPathPattern = /\/(?:user|users|profile|profiles|member|members|account|accounts)(?:\/|$)/i;
  function calendarDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    if (year < 1000 || month < 1 || month > 12 || day < 1) return false;
    return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function awareNanoseconds(value) {
    if (typeof value !== 'string' || !awareIsoPattern.test(value) || !calendarDate(value.slice(0, 10))
      || /[+-]14:(?!00)/.test(value)) return null;
    const wholeSecond = Date.parse(value.replace(/\.\d+(?=Z|[+-]\d{2}:\d{2}$)/, ''));
    if (!Number.isFinite(wholeSecond)) return null;
    const fraction = /\.(\d+)(?=Z|[+-]\d{2}:\d{2}$)/.exec(value)?.[1] || '';
    return BigInt(wholeSecond) * 1000000n + BigInt(fraction.padEnd(9, '0'));
  }

  function awareTimestamp(value) { return awareNanoseconds(value) !== null; }

  function safeMentionLink(value, platform, objectId) {
    if (typeof value !== 'string' || value.length > 2048 || /[\s\\]/.test(value)) return false;
    let url;
    try { url = new URL(value); } catch { return false; }
    if (url.protocol !== 'https:' || !/^https:\/\/[a-z0-9.-]+\//i.test(value) || url.port || url.hash) return false;
    const host = url.hostname.toLowerCase();
    const onDomain = (domain) => host === domain || host === `www.${domain}`;
    const query = [...url.searchParams.keys()];
    const matchesId = (id) => objectId === undefined || objectId === id;
    if (platform === 'YouTube') {
      const videoPath = /^\/(?:shorts\/|live\/)?([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname);
      if (onDomain('youtu.be') || onDomain('youtube.com') && /^\/(?:shorts|live)\//.test(url.pathname)) {
        return !query.length && !!videoPath && matchesId(videoPath[1]);
      }
      const videoId = url.searchParams.get('v');
      const commentId = url.searchParams.get('lc');
      return onDomain('youtube.com') && url.pathname === '/watch'
        && query.every((key) => ['v', 'lc'].includes(key)) && query.length <= 2
        && /^[A-Za-z0-9_-]{11}$/.test(videoId || '')
        && (!url.searchParams.has('lc') || /^[A-Za-z0-9_.-]{1,200}$/.test(commentId))
        && matchesId(commentId ? `${videoId}:${commentId}` : videoId);
    }
    if (query.length) return false;
    if (platform === 'Reddit') {
      const post = /^\/(?:r\/[^/]+\/)?comments\/([a-z0-9]+)(?:\/([^/]+))?(?:\/([a-z0-9]+))?\/?$/i.exec(url.pathname);
      return (onDomain('reddit.com') || host === 'old.reddit.com') && !!post
        && matchesId(post[3] ? `t1_${post[3]}` : `t3_${post[1]}`);
    }
    if (platform === 'Bluesky') {
      const post = /^\/profile\/([^/]+)\/post\/([A-Za-z0-9]+)\/?$/.exec(url.pathname);
      return host === 'bsky.app' && !!post && matchesId(`${post[1]}/${post[2]}`);
    }
    if (platform === 'X') {
      const post = /^\/(?:[^/]+|i\/web)\/status\/(\d+)\/?$/.exec(url.pathname);
      return (onDomain('x.com') || onDomain('twitter.com')) && !!post && matchesId(post[1]);
    }
    if (platform === 'Trustpilot') {
      const review = /^\/reviews\/([a-f0-9]+)\/?$/i.exec(url.pathname);
      return onDomain('trustpilot.com') && !!review && matchesId(review[1]);
    }
    if (platform === '媒体文章') {
      if (onDomain('thedrive.com')) {
        return ['/news/save-20-on-bolt-on-running-boards-for-gm-trucks-and-jeep-wranglers',
          '/news/summer-scores-short-money-truck-mods-that-punch-above-their-price'].includes(url.pathname)
          && matchesId(`thedrive.com:${url.pathname}`);
      }
      return host === 'mycarquest.com'
        && url.pathname === '/2026/08/a-practical-upgrade-for-everyday-vehicle-protection-with-oedro-floor-mats.html'
        && matchesId(`mycarquest.com:${url.pathname}`);
    }
    const forumHost = host.replace(/^www\./, '');
    if (platform === '汽车论坛' && ['ram-rho.com', 'ramforum.com', 'f150lightningforum.com'].includes(forumHost)) {
      const replyPattern = forumHost !== 'f150lightningforum.com'
        ? /^\/threads\/[^/]+\.\d+\/post-(\d+)\/?$/i
        : /^\/forum\/threads\/[^/]+\.\d+\/post-(\d+)\/?$/i;
      const reply = replyPattern.exec(url.pathname);
      const thread = forumHost === 'ram-rho.com'
        ? /^\/threads\/[^/]+\.(\d+)\/?$/i.exec(url.pathname) : null;
      const nativeId = reply?.[1] || thread?.[1];
      return !!nativeId && matchesId(`${forumHost}:${nativeId}`);
    }
    const forumPath = onDomain('mavericktruckclub.com')
      ? url.pathname.replace(/^\/forum(?=\/threads\/)/, '') : url.pathname;
    const forumId = /^\/(?:threads|posts)\/(?:[^/]*[.-])?(\d+)\/?$/i.exec(forumPath)?.[1]
      || /^\/f\d+\/[^/]+-(\d+)\/?$/i.exec(forumPath)?.[1];
    return platform === '汽车论坛' && forumDomains.some((domain) => host === domain || host.endsWith(`.${domain}`))
      && !!forumId && !blockedPathPattern.test(url.pathname) && matchesId(`${host.replace(/^www\./, '')}:${forumId}`);
  }

  function publicationBounds(publication) {
    if (publication.precision === 'datetime') {
      const instant = awareNanoseconds(publication.published_at);
      return [instant, instant];
    }
    if (publication.precision !== 'date') return null;
    const [year, month, day] = publication.date.split('-').map(Number);
    const midnight = Date.UTC(year, month - 1, day);
    const zone = publication.source_timezone;
    const offset = typeof zone === 'string' && /^(?:UTC)?([+-])(\d{2}):(\d{2})$/.exec(zone);
    let minutes = null;
    if (zone === 'UTC' || zone === 'Z') minutes = 0;
    else if (offset && Number(offset[2]) <= 14 && Number(offset[3]) < 60
      && (Number(offset[2]) < 14 || Number(offset[3]) === 0)) {
      minutes = (Number(offset[2]) * 60 + Number(offset[3])) * (offset[1] === '+' ? 1 : -1);
    }
    // A source date without a usable offset spans all civil time zones (UTC-12 through UTC+14).
    const bounds = minutes === null ? [midnight - 14 * 3600000, midnight + 36 * 3600000]
      : [midnight - minutes * 60000, midnight + 86400000 - minutes * 60000];
    return [BigInt(bounds[0]) * 1000000n, BigInt(bounds[1]) * 1000000n - 1n];
  }

  function orderMentionIntervals(items) {
    const known = [], unknown = [];
    items.forEach((item, index) => {
      const bounds = publicationBounds(item.publication);
      if (bounds) known.push({ item, index, start: bounds[0], end: bounds[1] });
      else unknown.push(item);
    });
    const ordered = [];
    while (known.length) {
      const latestStart = known.reduce((latest, record) => record.start > latest ? record.start : latest, known[0].start);
      // Preserve unknown date-only order only where their time intervals overlap.
      const nextIndex = known.findIndex((record) => record.end >= latestStart);
      ordered.push(known.splice(nextIndex, 1)[0].item);
    }
    return ordered.concat(unknown);
  }
  const visibleMentions = (items) => (Array.isArray(items) ? items : []).filter((item) => {
    if (!item || typeof item.summary !== 'string' || !item.summary.trim() || [...item.summary].length > 300
      || typeof item.object_id !== 'string' || !/^[A-Za-z0-9_.:/-]{1,200}$/.test(item.object_id)
      || !safeMentionLink(item.source_link, item.platform, item.object_id) || !item.publication) return false;
    const publication = item.publication;
    return publication.precision === 'datetime' && awareTimestamp(publication.published_at)
        && publication.date === publication.published_at.slice(0, 10)
      || publication.precision === 'date' && calendarDate(publication.date) && publication.published_at === null
      || publication.precision === 'unknown' && publication.date === null && publication.published_at === null;
  });
  const uniqueMentions = (items) => [...new Map(items.map((item) => [mentionKey(item), item])).values()];
  const windowStart = awareNanoseconds(mentions?.batch?.window_start);
  const windowEnd = awareNanoseconds(mentions?.batch?.window_end);
  const currentMentions = orderMentionIntervals(uniqueMentions(visibleMentions(mentions?.batch?.items)).filter((item) => {
    if (windowStart === null || windowEnd === null || windowEnd - windowStart !== 72n * 3600000000000n) return false;
    const bounds = publicationBounds(item.publication);
    return bounds !== null && bounds[0] >= windowStart && bounds[1] < windowEnd;
  }));
  const batchDates = [mentions?.batch?.window_start, mentions?.batch?.window_end]
    .filter(awareTimestamp).map((value) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(Date.parse(value)));
  const currentKeys = new Set(currentMentions.map(mentionKey));
  const storedHistory = uniqueMentions(visibleMentions(mentions?.history));
  const historyMentions = orderMentionIntervals(storedHistory.filter((item) =>
    item.publication.precision !== 'unknown' && !currentKeys.has(mentionKey(item))));
  const undatedMentions = storedHistory.filter((item) => item.publication.precision === 'unknown');
  const knownMentions = [...currentMentions, ...historyMentions, ...undatedMentions];
  const legacyItems = radarItems.filter((item) => !knownMentions.some((known) =>
    safeMentionLink(item.source_link, known.platform, known.object_id)));
  const currentEmptyText = !mentions || radar?.method === 'verified_mention_history_migration'
    ? "近期暂无可查看的原帖。"
    : "这三天暂无已核实的 OEDRO 原帖。";
  const renderMentions = (items) => `<div class="voice-thread-list">${items.map((item) => `<article class="voice-thread voice-mention" data-searchable>
    <div class="voice-thread-meta">${item.publication.date ? `<time datetime="${escapeHtml(item.publication.published_at || item.publication.date)}">${escapeHtml(item.publication.date)}</time>` : ''}<span class="voice-thread-category">${escapeHtml(item.platform)}</span></div>
    <p class="voice-thread-summary">${escapeHtml(item.summary)}</p>
    <a class="voice-thread-link" href="${escapeHtml(item.source_link)}" target="_blank" rel="noopener noreferrer">查看原帖 <span aria-hidden="true">↗</span></a>
  </article>`).join('')}</div>`;
  document.title = `${copy.title || '问题与反馈'}｜${data.site.title}`;
  document.querySelector('meta[name="description"]').content = "OEDRO 货箱盖、脚踏板及车型相关的公开讨论与原帖。";
  document.querySelector('#content').innerHTML = `
    ${pageHeading(copy.title || '问题与反馈', "从公开讨论里找安装、车型适配、质量和售后问题。")}
    <section class="section voice-discussions" aria-labelledby="recent-mentions-heading">
      <div class="section-head"><h2 id="recent-mentions-heading">近期原帖</h2></div>
      ${batchDates.length === 2 ? `<p class="voice-date">检索窗口 <time>${batchDates[0]}</time> 至 <time>${batchDates[1]}</time></p>` : ''}
      ${currentMentions.length ? renderMentions(currentMentions) : `<p class="empty-state">${currentEmptyText}</p>`}
    </section>
    <section class="section voice-discussions" aria-labelledby="history-mentions-heading">
      <div class="section-head"><h2 id="history-mentions-heading">历史提及</h2></div>
      ${historyMentions.length ? `<details class="voice-archived"><summary>查看历史原帖（${historyMentions.length} 条）</summary>${renderMentions(historyMentions)}</details>` : currentMentions.length || undatedMentions.length || legacyItems.length
        ? '<p class="empty-state">暂无历史提及</p>' : '<p class="empty-state">暂无公开问题记录</p>'}
    </section>
    ${undatedMentions.length || legacyItems.length ? `<section class="section voice-discussions" aria-labelledby="unverified-mentions-heading">
      <details class="voice-archived">
      <summary id="unverified-mentions-heading">更多原帖（${undatedMentions.length + legacyItems.length} 条）</summary>
      ${undatedMentions.length ? renderMentions(undatedMentions) : ''}
      ${legacyItems.length ? `<div class="voice-thread-list">
        ${legacyItems.map((item) => {
          const thread = voiceThreadContext(item);
          return `<article class="voice-thread" data-searchable>
            <div class="voice-thread-meta"><span class="voice-thread-category">${escapeHtml(sourceLabels[item.source_family] || item.source_family)}</span></div>
            <div class="voice-thread-summary"><h2>${escapeHtml(thread.heading)}</h2><p class="voice-thread-community">${escapeHtml(thread.community)}</p></div>
            <a class="voice-thread-link" href="${escapeHtml(item.source_link)}" target="_blank" rel="noopener noreferrer" aria-label="查看原帖：${escapeHtml(thread.heading)}">查看原帖 <span aria-hidden="true">↗</span></a>
          </article>`;
        }).join('')}
      </div>` : ''}
      </details>
    </section>` : ''}
    ${insights.length ? `<section class="section user-voice-surface">
      <div class="section-head"><h2>已确认的洞察与行动</h2></div>
      <div class="voice-insights">
        ${insights.map((item) => `<article class="voice-insight" data-searchable>
          <h3>${escapeHtml(topicLabels[item.public_topic] || item.public_topic)} · ${escapeHtml(actionLabels[item.action_type] || item.action_type)}</h3>
          <p class="voice-evidence">${Number(item.source_count) || 0} 个公开来源 · ${Number(item.independent_voice_count) || 0} 个独立声音</p>
        </article>`).join('')}
      </div>
    </section>` : ''}`;
}

const topicTitleMap = {
  当前判断: '品牌表达', "OEDRO 怎么说": '表达原则', 不同渠道怎么变: '各渠道的语气',
  明确不采用: '禁用表达', 当前验证状态: '验证状态'
};

function cleanTopicTitle(title) {
  return topicTitleMap[title] || title;
}

function topicSectionMarkup(section, index) {
  const title = cleanTopicTitle(section.title);
  const paragraphs = (section.paragraphs || []).map((item) => `<p>${escapeHtml(item)}</p>`).join('');
  const items = section.items?.length ? `<ul>${section.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : '';
  const rows = section.rows?.length ? `<div class="topic-steps">${section.rows.map((item) => `<div><strong>${escapeHtml(item.label)}</strong><p>${escapeHtml(item.text)}</p></div>`).join('')}</div>` : '';
  return `<section class="topic-content-section" id="topic-section-${index}" data-searchable><h2>${escapeHtml(title)}</h2>${paragraphs}${items}${rows}</section>`;
}

function renderDiscord(topic, data) {
  document.title = `${topic.title}｜${data.site.title}`;
  document.querySelector('meta[name="description"]').content = topic.description;
  document.querySelector('#content').innerHTML = `
    ${pageHeading(topic.title)}
    <nav class="discord-server-nav" aria-label="服务器">
      ${topic.servers.map(server => `<a href="#${escapeHtml(server.id)}">${escapeHtml(server.name)}</a>`).join('')}
    </nav>
    ${topic.servers.map(server => `
      <section class="discord-server section" id="${escapeHtml(server.id)}">
        <header class="discord-server-heading"><h2>${escapeHtml(server.name)}</h2>${server.members ? `<span>${escapeHtml(server.members)}</span>` : ''}</header>
        <div class="discord-layout">
          <section class="discord-channel-map" aria-label="${escapeHtml(server.name)} 频道结构">
            <h3>频道结构</h3>
            <div class="discord-groups">${server.groups.map(group => `
              <section class="discord-group"><h4>${escapeHtml(group.name)}</h4>
                <ul>${group.channels.map(channel => `<li><span aria-hidden="true">#</span> ${escapeHtml(channel)}</li>`).join('')}</ul>
              </section>`).join('')}</div>
          </section>
          ${server.bots.length || server.settings.length ? `<section class="discord-configuration"><h3>设置与机器人</h3>
            <dl>${server.bots.map(bot => `<div><dt>${escapeHtml(bot.name)}</dt><dd>${escapeHtml(bot.purpose)}</dd></div>`).join('')}${server.settings.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>
          </section>` : ''}
        </div>
      </section>`).join('')}`;
}

function visibleTopicSections(topic) {
  if (!topic.sections?.length) return [];
  const ids = {
    'brand-voice-system': ['current', 'persona', 'tone-by-situation', 'signature-and-banned', 'voice-check', 'brand-name', 'everyday-example', 'discord-example', 'fitment-example', 'support-example', 'research-example', 'ugc-example', 'principles', 'channels', 'donts'],
  }[topic.slug];
  return ids ? topic.sections.filter((section) => ids.includes(section.id)) : topic.sections;
}

function renderRelatedPages(pages = []) {
  if (!pages.length) return '';
  return `<section class="topic-content-section topic-related" id="topic-related" data-searchable>
    <h2>相关页面</h2>
    <div class="related-page-list">${pages.map((item) => `<a href="${escapeHtml(item.href)}"><strong>${escapeHtml(item.label)}</strong><span aria-hidden="true">→</span></a>`).join('')}</div>
  </section>`;
}

async function renderTopic(data) {
  const slug = new URLSearchParams(window.location.search).get('slug') || 'discord-community';
  if (slug === 'discord-community' && location.hash === '#cozeware') {
    location.replace('topic.html?slug=discord-community-cozeware#cozeware');
    return;
  }
  if (!['discord-community', 'discord-community-cozeware', 'brand-voice-system', 'brand-voice-cozeware'].includes(slug)) {
    document.title = `专题已下线｜${data.site.title}`;
    document.querySelector('#content').innerHTML = '<header class="page-heading"><h1>专题已下线</h1><p><a href="index.html">返回首页查看现有资料</a></p></header>';
    return;
  }
  const isDiscord = slug.startsWith('discord-community');
  const source = isDiscord ? 'discord-community' : slug;
  const response = await fetch(`data/topics/${encodeURIComponent(source)}.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error('专题加载失败');
  const topic = await response.json();
  document.querySelector('#content').dataset.topic = slug;
  if (isDiscord) {
    const brand = slug === 'discord-community-cozeware' ? 'cozeware' : 'oedro';
    const server = topic.servers.find(item => item.id === brand);
    renderDiscord({ title: `${server.name} Discord 频道`, description: server.scope, servers: [server] }, data);
    return;
  }
  const sections = visibleTopicSections(topic);
  document.title = `${topic.title}｜${data.site.title}`;
  document.querySelector('meta[name="description"]').content = topic.description;
  document.querySelector('#content').innerHTML = `
    ${pageHeading(topic.title, topic.description)}
    <div class="topic-layout">
      <article class="topic-body">${sections.map(topicSectionMarkup).join('')}
        ${renderRelatedPages(topic.related_pages)}
      </article>
    </div>`;
}

// Sidebar memory: the sidebar keeps its own place when the reader moves between pages.
// Scroll position lives in sessionStorage (this tab only); opened branches live in
// localStorage. Storage can be unavailable, so every access falls back silently.
window.hubNav = (function createHubNav() {
  const nav = document.querySelector('#nav-list');
  if (!sidebar || !nav || typeof nav.querySelectorAll !== 'function') return null;
  const keys = { open: 'hub-nav-open', scroll: 'hub-nav-scroll', anchor: 'hub-nav-anchor' };
  const read = (area, key) => { try { return JSON.parse(window[area].getItem(key) || 'null'); } catch { return null; } };
  const write = (area, key, value) => { try { window[area].setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ } };
  const remove = (area, key) => { try { window[area].removeItem(key); } catch { /* storage blocked */ } };
  const currentLink = () => nav.querySelector('a[aria-current]');
  const pageKey = location.pathname + location.search;
  const saveScroll = () => {
    // Only a position that shows the current page's entry is worth remembering.
    const current = currentLink();
    if (current && !fullyVisible(current)) return;
    const saved = read('sessionStorage', keys.scroll) || {};
    const pages = saved.pages && typeof saved.pages === 'object' ? saved.pages : {};
    pages[pageKey] = sidebar.scrollTop;
    write('sessionStorage', keys.scroll, { last: sidebar.scrollTop, pages });
  };
  const offsetInSidebar = (element) => element.getBoundingClientRect().top - sidebar.getBoundingClientRect().top;

  function applyOpenState() {
    const saved = read('localStorage', keys.open) || {};
    nav.querySelectorAll('.nav-branch').forEach((branch) => {
      const details = branch.querySelector('details');
      if (details) details.open = !!branch.querySelector('a[aria-current]') || saved[branch.dataset.branch] === true;
    });
  }

  function fullyVisible(link) {
    if (!link.getClientRects().length) return true;
    const box = sidebar.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    return item.top >= box.top && item.bottom <= box.bottom;
  }

  // center: deep links and restores; nearest: smallest move after a resize or a group toggle.
  function reveal(link = currentLink(), mode = 'center') {
    if (!link || !link.getClientRects().length || sidebar.clientHeight === 0) return;
    const box = sidebar.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    const margin = 16;
    if (item.top >= box.top + margin && item.bottom <= box.bottom - margin) return;
    if (mode === 'nearest') {
      sidebar.scrollTop += item.top < box.top + margin ? item.top - box.top - margin : item.bottom - box.bottom + margin;
    } else {
      sidebar.scrollTop += item.top - box.top - (box.height - item.height) / 2;
    }
  }

  // Layout can still shift after the first restore (window resizing, fonts, images),
  // so re-check on the next frames and whenever the layout changes.
  // Timers rather than animation frames, so the check also runs in background tabs.
  let settleTimer = 0;
  function settle(mode = 'nearest') {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => reveal(currentLink(), mode), 60);
  }

  function markCurrent(id) {
    const link = id && nav.querySelector(`a[data-page="${CSS.escape(id)}"]`);
    if (!link) return;
    link.classList.add('active');
    link.setAttribute('aria-current', 'page');
    const branch = link.closest('.nav-branch');
    const parent = branch?.querySelector(':scope > a');
    if (parent && parent !== link) parent.classList.add('nav-ancestor');
  }

  function restore() {
    applyOpenState();
    const current = currentLink();
    const anchor = read('sessionStorage', keys.anchor);
    remove('sessionStorage', keys.anchor);
    if (anchor && current && anchor.id === current.dataset.page) {
      // Arrived by clicking this entry: put it back at the height where it was clicked.
      sidebar.scrollTop += offsetInSidebar(current) - anchor.top;
    } else {
      // Refresh, back and forward: this page's own last position, else the last page's.
      // Refresh, back and forward use this page's own position. A page opened fresh has
      // none, so its entry is centred instead of borrowing another page's position.
      const saved = read('sessionStorage', keys.scroll) || {};
      const top = saved.pages?.[pageKey] ?? (current ? null : saved.last);
      if (typeof top === 'number') sidebar.scrollTop = top;
    }
    reveal(current);
    // The first seconds after opening a page are when layout still moves (window being
    // resized, fonts and images arriving); re-check a few times.
    [120, 600, 1500, 3000].forEach((delay) => setTimeout(() => reveal(currentLink(), 'center'), delay));
  }

  nav.addEventListener('click', (event) => {
    const summary = event.target.closest('summary');
    if (summary) { summary.parentElement.dataset.userToggle = 'true'; return; }
    const link = event.target.closest('a[data-page]');
    if (!link) return;
    write('sessionStorage', keys.anchor, { id: link.dataset.page, top: offsetInSidebar(link) });
    saveScroll();
  });
  nav.addEventListener('toggle', (event) => {
    const details = event.target;
    if (!details.dataset?.userToggle) return;
    delete details.dataset.userToggle;
    const saved = read('localStorage', keys.open) || {};
    saved[details.closest('.nav-branch').dataset.branch] = details.open;
    write('localStorage', keys.open, saved);
    settle();
  }, true);
  window.addEventListener('resize', () => settle(), { passive: true });
  // Any change to the sidebar's height or the list's height (viewport, fonts, groups).
  if (typeof ResizeObserver === 'function') {
    const watcher = new ResizeObserver(() => settle());
    watcher.observe(sidebar);
    watcher.observe(nav);
  }
  window.addEventListener('load', () => settle());
  document.fonts?.ready?.then(() => settle());
  let pending = false;
  sidebar.addEventListener('scroll', () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; saveScroll(); });
  }, { passive: true });
  window.addEventListener('pagehide', saveScroll);

  if (page === 'topics') markCurrent(new URLSearchParams(location.search).get('slug'));
  if (nav.querySelector('a')) restore();
  return { restore, reveal, markCurrent };
})();

if (sidebar) {
  sidebar.id = 'workspace-navigation';
  sidebar.insertAdjacentHTML('afterbegin', '<button class="nav-close" type="button" aria-label="关闭导航">×</button>');
  sidebar.querySelector('.nav-close').addEventListener('click', () => setSidebar(false));
}
menuButton?.setAttribute('aria-controls', 'workspace-navigation');
setSidebar(false, false);
compactNavigation.addEventListener('change', () => setSidebar(false, false));
menuButton?.addEventListener('click', () => setSidebar(!sidebar?.classList.contains('open')));
overlay?.addEventListener('click', () => setSidebar(false));
document.addEventListener('keydown', (event) => {
  if (!sidebar?.classList.contains('open')) return;
  if (event.key === 'Escape') { event.preventDefault(); setSidebar(false); }
  if (event.key === 'Tab') {
    const items = [...sidebar.querySelectorAll('a[href],button,summary')].filter((item) => item.getClientRects().length);
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});

// Keep the mascot page independent from unrelated page data.
window.fetchHubJSON = async function fetchHubJSON(url, { retry = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: retry ? 'reload' : 'default' });
    if (!response.ok) throw new Error('页面数据加载失败');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
};

async function initMascotNavigation(retry = false) {
  const navigation = document.querySelector('#nav-list');
  navigation.setAttribute('aria-busy', 'true');
  navigation.innerHTML = '<p role="status">正在加载导航…</p><a href="index.html">返回首页</a>';
  try {
    renderShell(await window.fetchHubJSON('data/content.json', { retry }));
  } catch (error) {
    navigation.innerHTML = '<p role="alert">导航加载超时或连接失败</p><a href="mascot.html" id="retry-navigation">重试导航</a><a href="index.html">返回首页</a>';
    navigation.querySelector('#retry-navigation').addEventListener('click', (event) => {
      event.preventDefault();
      initMascotNavigation(true);
    });
    console.error(error);
  } finally {
    navigation.setAttribute('aria-busy', 'false');
  }
}

async function init() {
  if (location.pathname.endsWith('topic.html') && new URLSearchParams(location.search).get('slug') === 'external-signals-to-relationships') {
    location.replace('user-voice.html#feedback-method');
    return;
  }
  const [dataResponse, voiceResponse, radarResponse] = await Promise.all([
    fetch('data/content.json', { cache: 'no-store' }),
    Promise.resolve(null),
    Promise.resolve(null)
  ]);
  if (!dataResponse.ok) throw new Error('页面数据加载失败');
  const [data, voice, radar] = await Promise.all([
    dataResponse.json(),
    voiceResponse ? voiceResponse.json() : Promise.resolve(null),
    radarResponse ? radarResponse.json() : Promise.resolve(null)
  ]);
  renderShell(data);
  if (page === 'research') renderResearch(data);
  if (page === 'flipbooks') renderFlipbooks(data);
  if (page === 'voice') {
    await window.initFullweb();
  }
  if (page === 'topics' && location.pathname.endsWith('topic.html')) await renderTopic(data);
  if (page === 'email-templates') await window.initEmailTemplates?.();
  if (page === 'newsletter') await window.initNewsletter?.();
  if (page === 'products' || page === 'products-cozeware') await window.initProducts?.();
}

const mainContent = document.querySelector('#content');
const contextSupplement = document.querySelector('#context-supplement')?.outerHTML || '';
function restoreContextSupplement() {
  if (contextSupplement && !document.querySelector('#context-supplement')) mainContent.insertAdjacentHTML('beforeend', contextSupplement);
}
const staticContentPage = ['home', 'daily-ops-board', 'loyalty-credits-hub', 'ugc-plan', 'ugc-weekly', 'email-templates', 'context', 'studio', 'content-guides', 'content-guides-oedro', 'content-guides-cozeware', 'daily-ops', 'content-review', 'comics-gallery', 'skills', 'ugc-engine', 'loyalty', 'repurchase', 'freshflow', 'competitor-experience', 'customer-analytics', 'discord-activity', 'mascot-workflow', 'social-brand', 'merch-plan', 'merch-revised', 'merch-cozeware', 'first-outreach', 'discord-invite-plan', 'ugc-activity', 'user-segments-oedro', 'content-pool', 'tracker-oedro', 'tracker-cozeware', 'promotions', 'giveaway-r1', 'giveaway-r2-prizes', 'survey-index', 'survey-tonneau', 'survey-order', 'survey-lamp', 'ad-tests', 'video-freshflow-sleep', 'video-oedro-projector-worklight-v2', 'loyalty-cozeware', 'mascot-cozeware', 'mascot-friends', 'email-templates-cozeware', 'newsletter-cozeware', 'ai-dev', 'ai-dev-survey', 'ai-dev-bruno', 'ai-dev-site', 'ai-dev-guides', 'ai-dev-flipbooks', 'ai-dev-light', 'ai-dev-radar', 'ai-dev-voice', 'ai-dev-hub'].includes(page) || page?.startsWith('campaigns-');
if (page === 'mascot') {
  if (!document.querySelector('#nav-list').querySelector('a')) initMascotNavigation();
} else {
  mainContent.setAttribute('tabindex', '-1');
  mainContent.setAttribute('aria-busy', 'true');
  if (!staticContentPage) mainContent.innerHTML = '<p class="loading-state" role="status">正在加载…</p>';
  init().catch((error) => {
    if (staticContentPage) {
      const navigation = document.querySelector('#nav-list');
      if (navigation && !navigation.querySelector('a')) {
        navigation.innerHTML = '<p role="alert">导航暂时无法加载</p><a href="">重新加载</a><a href="index.html">返回首页</a>';
      }
      console.error(error);
      return;
    }
    mainContent.innerHTML = '<div class="load-error" role="alert"><h1>页面暂时无法加载</h1><p>检查连接后重试，或回首页。</p><button type="button" id="reload-page">重试</button><a href="index.html">返回首页</a></div>';
    document.querySelector('#reload-page').addEventListener('click', () => location.reload());
    console.error(error);
  }).finally(() => { restoreContextSupplement(); mainContent.setAttribute('aria-busy', 'false'); });

}


// Present image assets at the same entry point as their download link.
function showLinkedImages() {
  document.querySelectorAll('#content a[href]').forEach((link) => {
    const url = new URL(link.href, location.href);
    if (!/\.(png|jpe?g|webp|avif)(?:$)/i.test(url.pathname) || link.querySelector('img,picture') || link.dataset.previewChecked || link.closest('.post-links, [data-no-preview]')) return;
    link.dataset.previewChecked = 'true';
    const image = document.createElement('img');
    image.src = link.href;
    image.alt = link.textContent.trim() || '图片素材';
    image.loading = 'lazy';
    image.decoding = 'async';
    link.classList.add('asset-preview-link');
    link.prepend(image);
  });
}
if (typeof MutationObserver !== 'undefined') {
  showLinkedImages();
  new MutationObserver(showLinkedImages).observe(document.querySelector('#content'), { childList: true, subtree: true });
}


// Retain event handlers when grouping existing content under its verified brand.
function completeBrandSections() {
  const content = document.querySelector('#content');
  if (!content?.querySelector('.page-heading') || content.getAttribute('aria-busy') === 'true' || content.querySelector('.brand-section')) return;
  if (!['newsletter', 'flipbooks'].includes(page)) return;
  const supplement = content.querySelector('#context-supplement');
  const oedro = document.createElement('section');
  oedro.className = 'brand-section';
  oedro.setAttribute('aria-labelledby', 'oedro-brand-title');
  oedro.innerHTML = '<h2 class="brand-section-title" id="oedro-brand-title">OEDRO</h2>';
  for (const child of [...content.children]) {
    if (!child.classList.contains('page-heading') && child !== supplement) oedro.append(child);
  }
  const cozeware = document.createElement('section');
  cozeware.className = 'brand-section';
  cozeware.setAttribute('aria-labelledby', 'cozeware-brand-title');
  cozeware.innerHTML = '<h2 class="brand-section-title" id="cozeware-brand-title">Cozeware</h2>';
  if (page === 'newsletter' && supplement) {
    const journals = [...supplement.querySelectorAll('.journals > article')];
    if (journals.length === 2) {
      oedro.append(journals[0]);
      cozeware.append(journals[1]);
      supplement.querySelector('.journals').remove();
    }
  }
  content.append(oedro);
  if (cozeware.children.length > 1) content.append(cozeware);
  if (supplement) content.append(supplement);
}

function markContentLinks() {
  document.querySelectorAll('#content a[href]').forEach((link) => {
    if (link.dataset.linkChecked) return;
    link.dataset.linkChecked = 'true';
    const destination = new URL(link.href, location.href);
    if (destination.origin !== location.origin && /^https?:$/.test(destination.protocol) && !link.querySelector('img, picture')) {
      link.classList.add('external-link');
      // Existing visible arrows remain part of their original link labels.
      if (!link.textContent.includes('↗')) {
        const marker = document.createElement('span');
        marker.className = 'external-link-icon';
        marker.setAttribute('aria-hidden', 'true');
        marker.textContent = ' ↗';
        link.append(marker);
      }
    }
  });
}
if (typeof MutationObserver !== 'undefined') {
  const refreshContentAffordances = () => { completeBrandSections(); markContentLinks(); };
  refreshContentAffordances();
  new MutationObserver(refreshContentAffordances).observe(document.querySelector('#content'), { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy'] });
}
