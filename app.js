import {validate,calculate,record,columns,encodeCSV} from './engine.js';
const el=id=>document.getElementById(id);
const escapeHTML=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const anchor=(url,name)=>'<a target="_blank" rel="noopener" href="'+escapeHTML(url)+'">'+escapeHTML(name)+'</a>';
const titles=['未怒','怒','天衣未怒','天衣怒','炼化未怒','炼化怒','炼化天衣未怒','炼化天衣怒'];
const number=(id,low,high,fallback)=>Math.max(low,Math.min(high,Math.trunc(Number(el(id).value||fallback))));
const label=({q,m})=>q.label.includes(m.name)?q.label:q.label+' · '+m.name;
const overrides=new Map();
let catalog=[],page=0,rows=[];
const limit=16;
function options(entry){
  return {hp:number('hp',1,99999,150),defense:overrides.get(entry.key)??entry.armor.defense,
    augment:number('aug',-20,30,5),ice:Number(el('ice').value),normal:el('state').value==='normal'};
}
function compare(){
  const entry=catalog.find(e=>e.q.id==='ar300-valstrax');
  const move=entry?.moves.find(a=>a.id==='r-valstrax-003');
  if(!move){el('bars').parentElement.hidden=true;return}
  const opts=options(entry),{hits,augmented}=calculate(entry,move,opts);
  el('bars').innerHTML=[opts.defense,augmented].map((def,j)=>{
    const val=hits[1+j*4],dead=val>=opts.hp;
    return '<div class="line"><span>'+(j?'炼化后':'无炼化')+' · '+def+' 防</span><div class="track"><div style="height:100%;background:'+
      (dead?'#c65534':'#08756e')+';width:'+Math.min(100,100*val/opts.hp)+'%"></div></div><strong>'+
      val+' 伤害 · '+(dead?'力尽':'余 '+(opts.hp-val)+' 血')+'</strong></div>';
  }).join('');
}
function draw(){
  compare();
  rows=[columns];
  const groups=[],sel=el('sel').value,game=el('game').value;
  const term=el('query').value.trim().toLowerCase();
  let total=0;
  for(const entry of catalog){
    const {key,m,t,q,armor,moves}=entry;
    if(game&&game!==m.game)continue;
    if(sel==='-2'?q.phase!=='story':sel==='-3'?q.phase!=='end':sel!=='-1'&&sel!==q.id)continue;
    const opts=options(entry),hp=opts.hp,offset=armor.variants?+el('gear').value:0;
    const prefix=[label(entry),q.title,armor.name,...m.aliases].join(' ').toLowerCase();
    const danger=[],matched=[];
    for(const move of moves){
      if(term&&!prefix.includes(term)&&![move.name,move.element,move.status].some(v=>v?.toLowerCase().includes(term)))continue;
      const result=calculate(entry,move,opts);
      const line=record(entry,move,opts,result),name=escapeHTML(line[9]);
      const pair=result.hits.slice(offset,offset+2);
      if(pair.some(x=>x>=hp))danger.push({name,pair});
      else if(el('kill').checked)continue;
      rows.push(line);
      matched.push({move,name,result});
    }
    if(matched.length){groups.push({entry,opts,matched,danger});total+=danger.length}
  }
  el('count').textContent=(rows.length-1)+' 条判定 · '+total+' 条可致命';
  const max=Math.max(1,Math.ceil(groups.length/limit));
  page=Math.min(page,max-1);
  el('pager').innerHTML=max<2?'':'<button id="prev">上一页</button>第 '+(page+1)+' / '+max+' 页<button id="next">下一页</button>';
  if(max>1)for(const [key,step] of [['prev',-1],['next',1]]){
    el(key).disabled=page+step<0||page+step>=max;
    el(key).onclick=()=>{page+=step;draw();el('overview').scrollIntoView()};
  }
  const shown=groups.slice(page*limit,(page+1)*limit);
  el('risks').innerHTML=[...shown].sort((a,b)=>Number(!a.danger.length)-Number(!b.danger.length)).map(({entry,opts,danger})=>{
    const count=danger.filter(a=>a.pair[0]>=opts.hp).length;
    return '<details '+(danger.length&&danger.length<=12?'open':'')+'><summary>'+escapeHTML(label(entry))+' · '+
      (danger.length?danger.length+' 条可致命，其中 '+count+' 条未怒已达线':'所选判定均未达线')+'</summary>'+
      danger.map(({name,pair})=>'<div class="hit"><span>'+name+'</span><span>'+
        pair.map(v=>v>=opts.hp?'<strong class="bad">'+v+'</strong>':v).join(' / ')+'</span></div>').join('')+'</details>';
  }).join('')||'没有匹配的判定';
  el('out').innerHTML=shown.map(({entry,opts,matched})=>{
    const {key,q,t,m,armor}=entry;
    const body=matched.map(({name,move:a,result})=>'<tr><td>'+name+' <small>'+escapeHTML(a.status||'')+'</small></td><td>'+
      a.raw+'</td><td>'+(a.value?escapeHTML(a.element)+a.value:'—')+'</td>'+
      result.hits.map(v=>'<td class="'+(v>=opts.hp?'bad':v>=opts.hp/2?'mid':'')+'">'+v+'</td>').join('')+'</tr>').join('');
    return '<section><h2>'+escapeHTML(label(entry))+' · '+(m.game==='rise'?'崛起 / 曙光':'世界 / 冰原')+'</h2>'+
      anchor(t.source,q.title)+'　'+anchor(m.source,'招式')+'　'+anchor(armor.source,armor.name)+
      '　防御 <input type="number" min="0" max="99999" data-key="'+key+'" value="'+opts.defense+'">'+
      '　任务 ×'+t.attack+'　怒 ×'+m.rage+'　多目标 ×'+(t.multi??1)+
      (armor.variants?'　<b>炼化后 '+matched[0].result.augmented+' 防</b>':'')+
      '<p>'+escapeHTML(m.note)+'</p><div class="wrap"><table><thead><tr>'+
      ['招式 / 判定','物理','属性',...titles.slice(0,armor.variants?8:2)].map(x=>'<th>'+x+'</th>').join('')+
      '</tr></thead><tbody>'+body+'</tbody></table></div></section>';
  }).join('')||'没有匹配的招式';
}
function start(db){
  catalog=validate(db);
  el('stats').textContent=db.quests.length+' 组任务 · '+catalog.reduce((n,e)=>n+e.moves.length,0)+' 条判定';
  const refs=new Map();
  for(const {m,t,q,armor} of catalog){
    refs.set(m.source,m.name+' · '+m.game);
    refs.set(armor.source,armor.name);
    if(!refs.has(t.source))refs.set(t.source,q.title);
  }
  el('refs').innerHTML=[...refs].map(([url,name])=>anchor(url,name)).join(' ')+"<a target=\"_blank\" rel=\"noopener\" href=\"https://steamcommunity.com/sharedfiles/filedetails/?id=3110663576&l=koreana\">冰原计算验证</a> <a target=\"_blank\" rel=\"noopener\" href=\"https://note.com/roomba_online/n/ndc8c46c8abc6\">曙光公式争议来源</a> <a target=\"_blank\" rel=\"noopener\" href=\"https://wikiwiki.jp/nenaiko/%E3%82%B7%E3%82%B9%E3%83%86%E3%83%A0/%E6%AD%A6%E5%99%A8%E7%A8%AE%E7%89%B9%E6%80%A7\">武器种类修正</a>";
  function list(){
    const sel=el('sel');
    sel.options.length=3;
    for(const q of db.quests){
      const first=q.targets[0];
      if(!el('game').value||db.monsters.find(m=>m.id===first.monster).game===el('game').value)
        sel.add(new Option(q.label+' · '+q.title,q.id));
    }
    sel.value='-1';
  }
  list();
  document.querySelector('nav').oninput=el('gear').onchange=el('ice').onchange=e=>{
    if(e.target===el('game'))list();
    page=0;draw();
  };
  el('out').onchange=e=>{
    const {key}=e.target.dataset;
    if(key){overrides.set(key,Math.min(99999,Math.max(0,Math.trunc(+e.target.value))));draw()}
  };
  el('reset').onclick=()=>location.reload();
  el('save').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff'+encodeCSV(rows)],{type:'text/csv;charset=utf-8'}));
    a.download='MH-Defense.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  draw();
}
fetch('./database.json').then(response=>{
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
}).then(start).catch(err=>{el('stats').textContent='无法加载数据，请刷新重试。'+err.message});
