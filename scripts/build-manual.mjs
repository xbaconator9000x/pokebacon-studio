import {writeFileSync,mkdirSync} from 'node:fs';
import {PARTS} from '../dist/manual.js';
const img=(i)=>`![${i.alt}](../../dist/manual-img/${i.src})\n*${i.cap}*\n`;
export function markdown(){
 let o='# PokéBacon Studio training manual\n\nA step by step guide to making your own ROM hack with PokéBacon Studio. The same manual is in the app (Help, then Open training manual) and on the [published page](https://xbaconator9000x.github.io/pokebacon-studio/manual.html). This file is generated from `dist/manual.js`, so edit that one.\n\n## Contents\n\n';
 for(const p of PARTS){o+=`- **${p.title}**\n`;for(const c of p.chapters)o+=`  - [${c.title}](#${c.id})\n`;}
 for(const p of PARTS){o+=`\n# ${p.title}\n`;for(const c of p.chapters){
  o+=`\n## ${c.title}\n<a id="${c.id}"></a>\n\n${c.intro}\n\n`;
  if(c.why)o+=`**Why it works this way.** ${c.why}\n\n`;
  for(const i of c.imgs||[])o+=img(i)+'\n';
  if(c.steps)o+=c.steps.map((s,i)=>`${i+1}. ${s}`).join('\n')+'\n';
  for(const s of c.sections||[]){o+=`\n### ${s.h}\n\n`;for(const t of s.p||[])o+=t+'\n\n';if(s.steps)o+=s.steps.map((x,i)=>`${i+1}. ${x}`).join('\n')+'\n';}
  if(c.tips?.length)o+='\n'+c.tips.map(t=>`> ${t}`).join('\n>\n')+'\n';
 }}
 return o;
}
if(process.argv[1]?.endsWith('build-manual.mjs')){mkdirSync('docs/manual',{recursive:true});writeFileSync('docs/manual/README.md',markdown());console.log('wrote docs/manual/README.md');}
