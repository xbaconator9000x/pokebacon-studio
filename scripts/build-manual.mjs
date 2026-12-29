import {writeFileSync,mkdirSync} from 'node:fs';
import {PARTS} from '../dist/manual.js';
const img=(i)=>`![${i.alt}](../../dist/manual-img/${i.src})\n*${i.cap}*\n\n_Capture: ${i.version}_\n`;
export function markdown(){
 let o='# PokéBacon Studio training manual\n\nA step by step guide to making your own ROM hack with PokéBacon Studio. The same manual is in the app (Help, then Open training manual) and on the [published page](https://xbaconator9000x.github.io/pokebacon-studio/manual.html). This file is generated from `dist/manual.js`, so edit that one.\n\n## Contents\n\n';
 for(const p of PARTS){o+=`- **${p.title}**\n`;for(const c of p.chapters)o+=`  - [${c.title}](#${c.id})\n`;}
 for(const p of PARTS){o+=`\n# ${p.title}\n`;for(const c of p.chapters){
  o+=`\n## ${c.title}\n<a id="${c.id}"></a>\n\n${c.intro}\n\n`;
  if(c.why)o+=`**Why it works this way.** ${c.why}\n\n`;
  if(c.layout){for(const page of c.layout){o+=`\n### ${page.h}\n\n`;for(const n of page.steps)o+=`${n+1}. ${c.steps[n]}\n`;o+='\n';for(const n of page.images)o+=img(c.imgs[n])+'\n';}}
  else if(c.steps)o+=c.steps.map((s,i)=>`${i+1}. ${s}`).join('\n')+'\n';
  for(const [sectionIndex,s] of (c.sections||[]).entries()){o+=`\n### ${s.h}\n\n`;for(const t of s.p||[])o+=t+'\n\n';if(s.steps)o+=s.steps.map((x,i)=>`${i+1}. ${x}`).join('\n')+'\n';for(const n of c.sectionImages?.[sectionIndex]||[])o+=img(c.imgs[n])+'\n';}
  if(!c.layout&&!c.sectionImages&&c.imgs?.length){o+='\n### Screenshots and examples\n\n';for(const i of c.imgs)o+=img(i)+'\n';}
  if(c.tips?.length)o+='\n'+c.tips.map(t=>`> ${t}`).join('\n>\n')+'\n';
 }}
 return o;
}
if(process.argv[1]?.endsWith('build-manual.mjs')){mkdirSync('docs/manual',{recursive:true});writeFileSync('docs/manual/README.md',markdown());console.log('wrote docs/manual/README.md');}
