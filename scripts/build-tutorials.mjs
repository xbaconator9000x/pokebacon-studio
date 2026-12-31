import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {TUTORIALS} from '../dist/tutorials.js';
export function markdown(){
 let o='# Tutorials\n\nThe same tutorials are in the app (Help, then Tutorials) and on the [published page](https://xbaconator9000x.github.io/pokebacon-studio/tutorials.html). This file is generated from `dist/tutorials.js`, so edit that one.\n\n';
 o+=TUTORIALS.map(t=>`- [${t.title}](#${t.id}) (${t.time})`).join('\n')+'\n';
 for(const t of TUTORIALS){
  o+=`\n## ${t.title}\n<a id="${t.id}"></a>\n\n${t.intro}\n\n**Why it works this way.** ${t.why}\n\n`;
  if(t.id==='compiled-title')o+='[Illustrated, printable title screen guide](../../dist/title-workshop-guide.html)\n\n';
  o+=t.steps.map((s,i)=>`${i+1}. ${s}`).join('\n')+'\n';
  if(t.notes?.length)o+='\n'+t.notes.map(n=>`- ${n}`).join('\n')+'\n';
 }
 return o;
}
if(process.argv[1]?.endsWith('build-tutorials.mjs')){mkdirSync('docs/tutorials',{recursive:true});writeFileSync('docs/tutorials/README.md',markdown());console.log('wrote docs/tutorials/README.md');}
