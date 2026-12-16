(() => {
  'use strict';
  const byId = id => document.getElementById('da-' + id);
  const brands = ['OEDRO', 'Cozeware'];
  const communityLinks = {
    OEDRO: ['#garage-talk', 'https://discord.com/channels/1518518326551121980/1518850510323449926'],
    Cozeware: ['#general-chat', 'https://discord.com/channels/1485563726449868852/1485811028158709831'],
  };
  const metrics = {member_authors:'发言人数', member_messages:'发言条数', member_reply_to_member:'成员互回'};
  const integer = n => Number.isSafeInteger(n) && n >= 0;
  const value = n => integer(n) ? n.toLocaleString('zh-CN') : '—';
  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  const short = d => String(d).slice(5).replace('-', '/');
  function el(tag, text, cl) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cl) node.className = cl;
    return node;
  }
  const labels = {today:'今天', recent3:'近 3 天', recent:'近 7 天', previous:'前 7 天', recent30:'近 30 天'};
  const servicePeriods = {recent3:'近 3 天', recent7:'近 7 天', recent30:'近 30 天'};
  const serviceTypes = {
    tickets:{title:'客服工单', counts:{tickets_opened:'新开工单', team_replies:'团队消息'}},
    ticket_handling:{title:'工单值守记录', counts:{handling_actions:'处理次数'}},
    dms:{title:'私信', counts:{conversations:'已记录会话', team_replies:'团队回复'}},
  };
  let data, range='recent', serviceRange='recent7', metric='member_authors', picked;
  const series = name => data.brands[name];
  function periods(item, id){
    if(id==='today') return item.daily.at(-1);
    return item.weeks?.[id] ?? item.periods?.[id] ?? {};
  }
  const dateSpan = item => item.date ? short(item.date) + ' 至更新时' :
    item.start && item.end ? short(item.start) + ' – ' + short(item.end) : '—';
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
      const brand = el('div',null,'da-brand-link');
      const [channel, url] = communityLinks[name];
      const link = el('a',channel,'da-channel-link');
      link.href=url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.setAttribute('aria-label',`${name} Discord ${channel}`);
      brand.append(el('strong',name),link);
      title.append(brand, el('small',dateSpan(cur)));
      const hero=el('div',null,'da-hero');
      hero.append(el('b',value(cur.member_authors)),el('span',integer(cur.member_authors)?'个账号发言':'发言账号数'));
      if(range==='recent') hero.append(el('small',change(cur.member_authors,prev.member_authors)));
      const list=el('dl',null,'da-stats');
      const entries=[['成员消息',cur.member_messages],['成员互回',cur.member_reply_to_member],
        ['带问号的消息',cur.member_questions],['团队回复',cur.team_reply_to_member]];
      if(range!=='today') entries.push(['多日发言人数',cur.returning_member_authors]);
      if(integer(cur.member_questions_with_team_reply)) entries.push(['团队引用的提问',cur.member_questions_with_team_reply]);
      for(const [label,n] of entries){
        const cell=el('div');cell.append(el('dt',label),el('dd',value(n)));list.append(cell);
      }
      group.append(title,hero,list);
      if(integer(cur.team_messages)){
        group.append(el('p','另有团队消息 '+value(cur.team_messages)+' 条、未分类 '+value(cur.pending_messages)+' 条、机器人 '+value(cur.bot_messages)+' 条。','da-note'));
      }
      if(cur.status==='partial' && integer(cur.member_authors)){
        group.append(el('p','本期只覆盖部分记录，数字限于已核范围。','da-note'));
      } else if(cur.status!=='complete' || !integer(cur.member_authors)){
        group.append(el('p','本期覆盖不完整，缺少的数字以「—」表示。','da-note'));
      }
      box.append(group);
    }
    const holder=byId('channels');holder.replaceChildren();
    holder.append(el('p',dateSpan(periods(series('OEDRO'),range)),'da-note'));
    const table=el('table'),head=table.createTHead().insertRow();
    table.setAttribute('aria-label',labels[range]+'频道参与情况');
    for(const label of ['频道 · '+labels[range],'普通账号数','普通账号消息','团队消息','未分类消息']) { const th=el('th'); th.scope='col'; if(label.includes('·')) th.textContent='频道';else th.append(label.slice(0,2),el('span',label.slice(2),'da-wide'));head.append(th); }
    for(const name of brands) {
      const group=table.createTBody();
      const h=group.insertRow().insertCell();h.colSpan=5;h.append(el('span',name,'da-name '+(name==='OEDRO'?'oe':'cz')));
      const channels=series(name).channels.map(c=>({name:c.name,stat:periods(c,range)}));
      channels.sort((a,b)=>(b.stat?.member_authors??-1)-(a.stat?.member_authors??-1));
      for (const channel of channels) {
        const row=group.insertRow();
        row.insertCell().textContent=channel.name;
        for(const key of ['member_authors','member_messages','team_messages','pending_messages']) row.insertCell().textContent=value(channel.stat?.[key]);
      }
    }
    holder.append(table,el('p','同一账号在多个频道发言，品牌合计只算一次。','da-note'));
  }
  function serviceSummary(){
    const box=byId('service-summary');
    box.replaceChildren();
    const selected=series(brands[0]).service?.tickets?.periods?.[serviceRange];
    byId('service-date').textContent=selected?dateSpan(selected):'';
    for(const name of brands){
      const group=el('div',null,'da-service-brand');
      group.append(el('h3',name));
      for(const [type,definition] of Object.entries(serviceTypes)){
        const source=series(name).service?.[type];
        const period=source?.periods?.[serviceRange];
        const status=period?.status ?? source?.status;
        const full=status==='complete';
        const observed=status==='observed_lower_bound';
        const card=el('div',null,'da-service-source');
        const head=el('div',null,'da-title');
        const coverage=full?'本期覆盖完整':observed?'已记录下限':type==='dms'?'未接入':'暂无可用数据';
        head.append(el('h4',definition.title),el('span',coverage,'da-coverage'));
        card.append(head);
        if(typeof source?.covered_since==='string' && isoDate.test(source.covered_since)){
          card.append(el('p',`最早可核记录 ${source.covered_since}`,'da-note'));
        }
        const counts=el('dl',null,'da-stats');
        for(const [key,label] of Object.entries(definition.counts)){
          const n=period?.[key];
          const text=full?value(n):observed && integer(n) && n>0?`至少 ${value(n)}`:'—';
          const cell=el('div');
          cell.append(el('dt',label),el('dd',text));
          counts.append(cell);
        }
        card.append(counts);
        if(type==='ticket_handling'){
          card.append(el('p','按值守记录统计处理次数，同一工单可计多次。','da-note'));
        } else if(observed){
          card.append(el('p',type==='tickets'?'仅计可读工单和消息。':'只计已记录的私信活动。','da-note'));
        } else if(type==='tickets' && !full){
          card.append(el('p','当前无可读的工单列表和消息记录。','da-note'));
        }
        group.append(card);
      }
      box.append(group);
    }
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
    if(![1,2].includes(d.schema_version) || !Array.isArray(d.days) || d.days.length!==15) throw Error('date range');
    const stamp=new Date(d.generated_at);
    if(!Number.isFinite(+stamp))throw Error('time');
    for(const n of brands){
      const b=d.brands[n];
      if(!b?.weeks?.recent || !b.weeks.previous || !Array.isArray(b.channels) || b.daily.length!==d.days.length ||
        !d.days.every((day,i)=>day===b.daily[i].date)) throw Error('incomplete');
      if(d.schema_version===2 && (!b.periods?.recent3 || !b.periods.recent30 ||
        !Object.keys(serviceTypes).every(type=>b.service?.[type]))) throw Error('incomplete');
    }
    data=d; picked=d.days.length-2;
    const clock=byId('clock');
    const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(stamp);
    clock.textContent='北京时间 '+date+' 更新 · 每天 10:40、16:30 定时采集';
    const warnings=[];
    if(Date.now()-stamp>36*3600*1000) warnings.push('数据超过 36 小时未更新，以下为上次成功记录。');
    for(const name of brands) {
      const b=series(name);
      if(b.daily.some(x=>!integer(x.member_authors)) || b.channels.some(c=>c.daily?.some(x=>!integer(x.member_authors)))) warnings.push(name+' 有缺失记录，表内用「—」标记。');
    }
    if(warnings.length){byId('alert').textContent=warnings.join(' ');byId('alert').hidden=false;}
    const ranges=d.schema_version===2?labels:{today:labels.today,recent:labels.recent,previous:labels.previous};
    buttons('range',ranges,range,key=>{range=key;summary()});
    buttons('metric',metrics,metric,key=>{metric=key;trend()});
    summary(); trend();
    if(d.schema_version===2){
      buttons('service-range',servicePeriods,serviceRange,key=>{serviceRange=key;serviceSummary()});
      serviceSummary();
      byId('service').hidden=false;
    }
    for(const txt of [
      '普通账号是排除已知团队、机器人和未分类账号后剩余的 Discord 账号。发言人数按账号统计，真人身份需另行核实。',
      '多日发言人数指本期至少在两个日期发过言的账号数。成员互回指成员直接回复其他成员的消息条数。团队回复单独计数。',
      '提问按普通账号发出的带问号消息计。团队直接引用过的提问按提问日归入当期，每条只计一次。这个数字只反映直接引用，实际处理进度以具体讨论为准。团队回复按回复当天计条数。今天只计到更新时间，周对比使用完整自然日。'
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
