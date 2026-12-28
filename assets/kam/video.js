'use strict';
const clips = JSON.parse(document.querySelector('#catalog').textContent);
const isPro = document.body.classList.contains('pro');
const $ = sel => document.querySelector(sel);
let lang = new URLSearchParams(location.search).get('lang');
if (!['en','zh'].includes(lang)) {
  try { lang = localStorage.getItem('kamHubLang'); } catch {}
}
let filter = 'all';
const t = (en,zh) => lang === 'zh' ? zh : en;
const player = $('#player'), dialog = $('dialog');
function clock(seconds) {
  const n = Math.round(seconds);
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}
function el(tag, cls, value) {
  const node = document.createElement(tag);
  node.className = cls;
  if(value != null) node.textContent = value;
  return node;
}
function link(label,href,cls) {
  const a = el('a',cls||'',label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function original(v) {
  if (v.drive) {
    return link(t('Download original','下载原片')+' · '+v.size,'https://drive.google.com/uc?export=download&id='+v.drive,'primary');
  }
  const a=el('a','primary',t('Download video','下载视频')+' · '+v.size);
  a.href=v.video;
  a.download=v.video.split('/').pop();
  return a;
}
function localCopy(v) {
  const a=el('a','',t('Save preview','下载预览版'));
  a.href=v.video;
  a.download=v.video.split('/').pop();
  return a;
}
let savedScrollY = 0;
function play(v,time=0) {
  savedScrollY = window.scrollY;
  $('#title').textContent=t(...v.title);
  const sec = [original(v)];
  if (v.drive) {
    sec.push(localCopy(v), link(t('Open in Drive','在云端打开')+' ↗','https://drive.google.com/file/d/'+v.drive+'/view'));
  } else if (v.source) {
    sec.push(link(t('Original post','查看原帖')+' ↗', v.source));
  }
  $('#secondary').replaceChildren(...sec);
  $('#error').hidden=true;
  player.poster=v.poster;
  player.muted=true;
  player.src=v.video;
  dialog.showModal();
  if(time) player.currentTime=time;
  player.play().catch(()=>{ if(player.error) $('#error').hidden=false; });
}
function buildCard(v) {
  const card=el('article',''), poster=el('button','poster');
  poster.setAttribute('aria-label',t('Play ','播放')+t(...v.title));
  poster.innerHTML='<svg aria-hidden="true" viewBox="0 0 48 48"><circle cx="24" cy="24" r="23" fill="#10151ba6" stroke="white"/><path d="M19 14L35 24L19 34Z" fill="currentColor"/></svg>';
  const img=el('img','');
  img.alt='';img.src=v.poster;img.loading='lazy';
  poster.prepend(img);
  poster.append(el('span','',clock(v.duration)));
  poster.onclick=()=>play(v);
  const body=el('div','body'), line=el('div','line');
  line.append(el('span','',v.res));
  if (v.source) line.append(link(v.platform+' ↗',v.source));
  else if (v.platform) line.append(el('span','',v.platform));
  body.append(line,el('h2','',t(...v.title)));
  if (v.author) body.append(el('div','credit',v.author));
  const desc=el('p','desc',t(...v.desc));
  if (v.cue) {
    const cue=el('button','cue',t('Play at ','从 ')+clock(v.cue)+t('',' 播放'));
    cue.onclick=()=>play(v,v.cue);
    desc.append(' ',cue);
  }
  const actions=el('div','actions'), links=el('div','links');
  if (v.drive) {
    links.append(localCopy(v),link(t('Open in Drive','在云端打开')+' ↗','https://drive.google.com/file/d/'+v.drive+'/view'));
  } else if (v.source) {
    links.append(link(t('Original video','原始视频')+' ↗',v.source));
  }
  actions.append(original(v));
  if (links.childNodes.length) actions.append(links);
  body.append(desc,actions);
  card.append(poster,body);
  return card;
}
function render() {
  const root=$('#grid');
  root.replaceChildren();
  const sections = [
    ['short', 'short', 'Short videos', '转发短片'],
    ['long', 'long', 'Footage for editing', '剪辑素材'],
    ['pro', 'progrid', 'Creator edits · 9:16', '实拍竖版剪辑 · 9:16'],
    ['lab', 'labgrid', 'Lab tests · 16:9', '实验测试成片 · 16:9']
  ];
  for(const [kind, cls, enLabel, zhLabel] of sections){
    if(filter!=='all' && filter!==kind)continue;
    const rows=clips.filter(v=>v.kind===kind);
    if (!rows.length) continue;
    if (isPro && filter==='all') root.append(el('h2','section-title',t(enLabel,zhLabel)));
    const group=el('section','grid '+cls);
    group.setAttribute('aria-label',t(enLabel,zhLabel));
    rows.forEach(v=>group.append(buildCard(v)));
    root.append(group);
  }
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
}
function setLang(next) {
  lang=next==='zh'?'zh':'en';
  document.documentElement.lang=t('en','zh-CN');
  try { localStorage.setItem('kamHubLang',lang); } catch {}
  document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
  $('.languages').setAttribute('aria-label',t('Language','语言'));
  document.querySelectorAll('[data-zh]').forEach(n=>{n.dataset.en ||= n.textContent; n.textContent=t(n.dataset.en,n.dataset.zh);});
  document.title=$('h1').textContent+' | '+$('.brand').firstChild.textContent;
  $('#close').setAttribute('aria-label',t('Close player','关闭播放器'));
  if(isPro) $('#related').href='../f08c8923ad95a622/?lang='+lang;
  render();
}
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render();});
document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{
  const url=new URL(location.href);url.searchParams.set('lang',b.dataset.lang);
  history.replaceState(null,'',url);setLang(b.dataset.lang);
});
$('#close').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
dialog.addEventListener('close',()=>{player.pause();player.removeAttribute('src');player.load();window.scrollTo({top:savedScrollY,behavior:'instant'});});
player.addEventListener('error',()=>{if(dialog.open)$('#error').hidden=false;});
setLang(lang);
