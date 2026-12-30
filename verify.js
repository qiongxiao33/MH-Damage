import {validate,calculate,record,columns,encodeCSV} from './engine.js';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function verify(db,expected=JSON.parse(readFileSync(new URL('./baseline.json',import.meta.url),'utf8'))){
  const all=validate(db);
  const index=new Map(all.flatMap(entry=>entry.moves.map(move=>[entry.key+'/'+move.id,{entry,move}])));
  const cases=expected.cases;
  const counts=cases.map(()=>0);
  for(const [key,id,...values] of expected.results){
    const hit=index.get(key+'/'+id);
    if(!hit)throw Error('Missing '+key+'/'+id);
    const {entry,move}=hit;
    const opts={defense:entry.armor.defense,augment:5,hp:150,ice:1.7,normal:false};
    const line=record(entry,move,opts,calculate(entry,move,opts));
    if(line.length!==columns.length||line.slice(15,23).some((v,i)=>v!==values[i]))throw Error('Damage changed '+key+'/'+id);
    if(entry.m.id==='r-anja'&&move.status?.includes('劫血'))throw Error('Unexpected bloodblight');
    cases.forEach(({ice,gear},i)=>{
      const {hits}=calculate(entry,move,{...opts,ice});
      const offset=entry.armor.variants?gear:0;
      if(hits.slice(offset,offset+2).some(v=>v>=150))counts[i]++;
    });
  }
  if(expected.results.length!==583||cases.some((c,i)=>c.fatal!==counts[i]))throw Error('Fatal threshold mismatch');
  if(encodeCSV([['a,b']])!=='"a,b"')throw Error('CSV escaping');
  console.log('Passed',expected.results.length,'migration rows and',cases.length,'state combinations');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  verify(JSON.parse(readFileSync(new URL('./database.json',import.meta.url),'utf8')));
