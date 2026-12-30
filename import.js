// Node 20+. Only writes a new file, never overwrites live data.
import {readFileSync,writeFileSync} from 'node:fs';
import {groups,validate} from './engine.js';
import {verify} from './verify.js';

export function merge(db,patch){
  validate(db);
  if(patch.version!==1||Object.keys(patch).some(k=>k!=='version'&&!groups.includes(k)))throw Error('Invalid patch format');
  const output={version:1};
  for(const key of groups){
    const extra=patch[key]===undefined?[]:patch[key];
    if(!Array.isArray(extra))throw Error('Expected array: '+key);
    output[key]=[...db[key],...extra];
  }
  validate(output);
  return output;
}
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('node import.js patch.json candidate.json');
const db=merge(JSON.parse(readFileSync(new URL('./database.json',import.meta.url),'utf8')),JSON.parse(readFileSync(input,'utf8')));
verify(db);
const content=['{','  "version": 1,',groups.map(k=>'  "'+k+'": [\n'+db[k].map(x=>'    '+JSON.stringify(x)).join(',\n')+'\n  ]').join(',\n'),'}'].join('\n');
writeFileSync(output,content+'\n',{flag:'wx'});
console.log('Validated candidate',output,db.quests.length,'quests');
