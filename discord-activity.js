(() => {
  'use strict';
  const byId = id => document.getElementById('da-' + id);
  const brands = ['OEDRO', 'Cozeware'];
  const metrics = {member_authors:'发言人数', member_messages:'发言条数', member_reply_to_member:'成员互回'};
  const integer = n => Number.isSafeInteger(n) && n >= 0;
  const value = n => integer(n) ? n.toLocaleString('zh-CN') : '—';
  const short = d => String(d).slice(5).replace('-', '/');
  function el(tag, text, cl) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cl) node.className = cl;
    return node;
  }
  const labels = {recent:'近 7 个完整日', previous:'前 7 日', today:'今天'};
  let data, range='recent', metric='member_authors', picked;
  const series = name => data.brands[name];
  const periods = (item, id) => id === 'today' ? item.daily?.at(-1) : item.weeks?.[id];
  const dateSpan = item => item.date ? short(item.date) + ' 至更新时' : short(item.start) + ' – ' + short(item.end);
  function change(a,b){
    if (!integer(a) || !integer(b)) return '缺少上期对比';
    return a === b ? '与上期持平' : '比上期' + (a > b ? '多 ' : '少 ') + value(Math.abs(a-b)) + ' 人';
  }
  function buttons(id,options,selected,action){
    const box=byId(id);
    for (const [key, title] of Object.entries(options)){
      const b=el('button',title);
      b.type='button';
      b.setAttribute('aria-pressed',String(key===selected));
      b.onclick=()=>{
        for(const other of box.children) other.setAttribute('aria-pressed',String(other===b));
        action(key);
      };
      box.append(b);
    }
  }
  function summary(){
    const box=byId('kpis');box.replaceChildren();
    for (const name of brands) {
      const cur=periods(series(name),range), prev=periods(series(name),'previous');
      const group=el('div',null,'da-team');
      const title=el('div',null,'da-title');
      title.append(el('strong',name), el('small',dateSpan(cur)));
      const hero=el('div',null,'da-hero');
      hero.append(el('b',value(cur.member_authors)),el('span','人发言'));
      if(range==='recent') hero.append(el('small',change(cur.member_authors,prev.member_authors)));
      const list=el('dl',null,'da-stats');
      const entries=[['成员消息',cur.member_messages],['成员互回',cur.member_reply_to_member],
        ['成员提问',cur.member_questions],['团队回复',cur.team_reply_to_member]];
      if(range!=='today') entries.push(['多日发言人数',cur.returning_member_authors]);
      if(integer(cur.member_questions_with_team_reply)) entries.push(['获团队回复的提问',cur.member_questions_with_team_reply]);
      for(const [label,n] of entries){
        const cell=el('div');cell.append(el('dt',label),el('dd',value(n)));list.append(cell);
      }
      group.append(title,hero,list);
      if(integer(cur.team_messages)){
        group.append(el('p','另有团队消息 '+value(cur.team_messages)+' 条、未分类 '+value(cur.pending_messages)+' 条、机器人 '+value(cur.bot_messages)+' 条。','da-note'));
      }
      if(!integer(cur.member_authors)) group.append(el('p','本期记录不完整，详见下方频道。','da-note'));
      box.append(group);
    }
    const holder=byId('channels');holder.replaceChildren();
    holder.append(el('p',dateSpan(periods(series('OEDRO'),range)),'da-note'));
    const table=el('table'),head=table.createTHead().insertRow();
    table.setAttribute('aria-label',labels[range]+'频道参与情况');
    for(const label of ['频道 · '+labels[range],'外部人数','外部消息','团队消息','未分类消息']) { const th=el('th'); th.scope='col'; if(label.includes('·')) th.textContent='频道';else th.append(label.slice(0,2),el('span',label.slice(2),'da-wide'));head.append(th); }
    for(const name of brands) {
      const group=table.createTBody();
      const h=group.insertRow().insertCell();h.colSpan=4;h.append(el('span',name,'da-name '+(name==='OEDRO'?'oe':'cz')));
      const channels=series(name).channels.map(c=>({name:c.name,stat:periods(c,range)}));
      channels.sort((a,b)=>(b.stat?.member_authors??-1)-(a.stat?.member_authors??-1));
      for (const channel of channels) {
        const row=group.insertRow();
        row.insertCell().textContent=channel.name;
        for(const key of ['member_authors','member_messages','team_messages','pending_messages']) row.insertCell().textContent=value(channel.stat?.[key]);
      }
    }
    holder.append(table,el('p','同一人在多个频道发言，品牌合计只算一次。','da-note'));
  }
  function trend(){
    const plot=byId('plot'), bars=el('div',null,'da-columns');
    const counts=data.days.map((_,i)=>brands.map(name=>series(name).daily[i][metric]));
    const max=Math.max(1,...counts.flat().filter(integer));
    const unit=metric==='member_authors'?'人':'条';
    byId('trend').textContent={member_authors:'每天有多少人发言',member_messages:'成员每天发了多少条消息',member_reply_to_member:'成员每天互相回复了多少次'}[metric];
    function selectDay(i){
      picked=i;
      [...bars.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
      const readout=byId('day');readout.replaceChildren(el('strong',short(data.days[i])+(i===data.days.length-1?' 至更新时':'')));
      for(const [j,name] of brands.entries()) readout.append(el('span',name+'  '+value(counts[i][j])+(integer(counts[i][j])?unit:'')));
    }
    counts.forEach((pair,i)=>{
      const btn=el('button',null,'da-bar');
      btn.type='button';
      const description=short(data.days[i])+' · '+brands.map((name,j)=>name+' '+value(pair[j])+(integer(pair[j])?unit:' 数据缺失')).join('，');
      btn.setAttribute('aria-label',description);btn.title=description;
      for(const n of pair){
        const mark=el('span');
        mark.style.height=integer(n)?(n/max*86)+'%':'0';
        mark.append(el('i',value(n)));btn.append(mark);
      }
      btn.append(el('time',short(data.days[i])));
      btn.onclick=()=>selectDay(i);
      btn.onfocus=()=>selectDay(i);
      bars.append(btn);
    });
    plot.replaceChildren(bars);selectDay(picked);
  }
  function load(d) {
    if(d.schema_version!==1 || !Array.isArray(d.days) || d.days.length!==15) throw Error('date range');
    const stamp=new Date(d.generated_at);
    if(!Number.isFinite(+stamp))throw Error('time');
    for(const n of brands){
      const b=d.brands[n];
      if(!b?.weeks?.recent || !b.weeks.previous || !Array.isArray(b.channels) || b.daily.length!==d.days.length ||
        !d.days.every((day,i)=>day===b.daily[i].date)) throw Error('incomplete');
    }
    data=d; picked=d.days.length-2;
    const clock=byId('clock');
    const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(stamp);
    clock.textContent='北京时间 '+date+' 更新 · 只统计外部成员，团队、机器人和未分类账号另计';
    const warnings=[];
    if(Date.now()-stamp>36*3600*1000) warnings.push('数据超过 36 小时未更新，以下为上次成功记录。');
    for(const name of brands) {
      const b=series(name);
      if(b.daily.some(x=>!integer(x.member_authors)) || b.channels.some(c=>c.daily?.some(x=>!integer(x.member_authors)))) warnings.push(name+' 有缺失记录，表内用「—」标记。');
    }
    if(warnings.length){byId('alert').textContent=warnings.join(' ');byId('alert').hidden=false;}
    buttons('range',labels,range,key=>{range=key;summary()});
    buttons('metric',metrics,metric,key=>{metric=key;trend()});
    summary(); trend();
    for(const txt of [
      '只统计表中所列频道，按账号统计发言人数。外部成员为已识别的普通成员，未分类消息来自身份尚未确认的账号。',
      '多日发言人数指本期至少有两天发言的人。成员互回指成员直接回复其他成员的消息条数。团队回复单独计数。',
      '提问按含问号的消息估算。获回复的提问按提问日归入当期，每个问题只计一次。团队回复按回复当天计条数，只统计窗口内的直接引用。今天只计到更新时间，周对比使用完整自然日。'
    ]) byId('def').append(el('p',txt));
    byId('view').hidden=false;
  }
  fetch('discord-activity.json',{cache:'no-store'}).then(r=>{
    if(!r.ok) throw Error('fetch');
    return r.json();
  }).then(load).catch(()=>{
    byId('view').hidden=true;
    byId('clock').textContent='暂时无法读取统计数据。';
    const retry=el('button','重新加载');retry.onclick=()=>location.reload();
    byId('clock').append(' ',retry);
  });
})();
