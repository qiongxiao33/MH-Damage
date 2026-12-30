// Game mechanics and relational validation. No DOM or network.
export const groups = ['armor','monsters','moves','quests'];
export function validate(db) {
  const check = (ok,id) => { if (!ok) throw Error('数据校验失败 / '+id) };
  const string = x => typeof x==='string' && !!x.trim();
  const url = x => string(x) && /^https:\/\/[^\s]+$/.test(x);
  const positive = x => Number.isFinite(x) && x>0;
  const whole = x => Number.isInteger(x) && x>=0;
  check(db.version===1,'version');
  const index={};
  for(const key of groups){
    check(Array.isArray(db[key]) && db[key].length,key);
    const map=index[key]=new Map();
    for(const item of db[key]){
      const id=item.id;
      check(string(id)&&/^[a-z0-9-]+$/.test(id)&&!map.has(id),key+' '+id);
      map.set(id,item);
      if(key==='armor'||key==='monsters')check(string(item.name)&&['world','rise'].includes(item.game)&&url(item.source),id);
    }
  }
  for(const a of db.armor)check(whole(a.defense)&&typeof a.variants==='boolean',a.id);
  const byMonster=new Map();
  for(const m of db.monsters){
    check(positive(m.rage)&&Array.isArray(m.aliases)&&m.aliases.every(string)&&typeof m.note==='string',m.id);
    byMonster.set(m.id,[]);
  }
  for(const a of db.moves){
    check(byMonster.has(a.monster)&&string(a.name)&&whole(a.raw)&&whole(a.value)&&a.raw+a.value>0&&
      ['','无','冰','雷','龙','水','火'].includes(a.element)&&(!a.value||a.element)&&
      [undefined,'angry','calm'].includes(a.mode)&&[undefined,1,2,3].includes(a.minRank)&&
      (a.ice===undefined||typeof a.ice==='boolean')&&(a.status===undefined||string(a.status)),a.id);
    byMonster.get(a.monster).push(a);
  }
  const catalog=[];
  for(const q of db.quests){
    const armor=index.armor.get(q.armor);
    check(armor&&string(q.title)&&string(q.label)&&[1,2,3].includes(q.rank)&&
      ['story','end'].includes(q.phase)&&Array.isArray(q.targets)&&q.targets.length,q.id);
    for(const [i,t] of q.targets.entries()){
      const m=index.monsters.get(t.monster);
      check(m&&m.game===armor.game&&positive(t.attack)&&positive(t.multi??1)&&positive(t.normal??1)&&url(t.source),q.id);
      const moves=byMonster.get(m.id).filter(a=>(a.minRank??1)<=q.rank);
      check(moves.length,q.id);
      for(const key of ['include','exclude']){
        if(t[key]!==undefined)check(Array.isArray(t[key])&&t[key].every(id=>moves.some(a=>a.id===id)),q.id+' '+key);
      }
      const usable=moves.filter(a=>(!t.include||t.include.includes(a.id))&&!t.exclude?.includes(a.id));
      check(usable.length,q.id+' / '+m.id);
      catalog.push({q,t,m,armor,moves:usable,key:q.id+'-'+i});
    }
  }
  return catalog;
}

export function calculate({m,t,armor},move,options){
  const {defense,augment,ice,normal}=options;
  const factor=move.ice?ice:normal?(t.normal??1):1;
  const augmented=armor.variants?Math.max(0,defense+5*augment):null;
  const hits=[];
  for(const d of augmented===null?[defense]:[defense,augmented]){
    const base=(move.raw+move.value)*80/(80+d)*t.attack*factor*(t.multi??1);
    for(const skill of armor.variants?[1,0.5]:[1]){
      for(const mode of ['calm','angry']){
        const damage=base*(mode==='angry'?m.rage:1)*skill;
        hits.push(move.mode&&mode!==move.mode?'—':Math.max(1,Math.floor(damage+1e-8)));
      }
    }
  }
  return {hits,factor,augmented};
}
export const columns=["组别","任务","防御","任务倍率","怒倍率","状态倍率","多目标倍率","近战系数","体力","招式","物理","属性","属性值","异常标记","炼化防御","未怒","怒","天衣未怒","天衣怒","炼化未怒","炼化怒","炼化天衣未怒","炼化天衣怒","火耐","水耐","雷耐","冰耐","龙耐","招式来源","调查表"];
export function record(entry,move,opts,result){
  const {m,t,armor,q}=entry,{hits,factor,augmented}=result;
  return [q.label,q.title,opts.defense,t.attack,m.rage,factor,t.multi??1,1,opts.hp,
    move.name+(move.ice?' ×'+factor.toFixed(2):''),move.raw,move.element,move.value,move.status??'',
    augmented??'',...hits,...Array(8-hits.length).fill(''),0,0,0,0,0,m.source,armor.variants?t.source:''];
}
export function encodeCSV(rows){
  return rows.map(row=>row.map(value=>{
    let v=String(value);
    if(typeof value==='string'&&/^\s*[=+@-]/.test(v)) v="'"+v;
    return /[",\n\r]/.test(v)?'"'+v.replaceAll('"','""')+'"':v;
  }).join(',')).join('\r\n');
}
