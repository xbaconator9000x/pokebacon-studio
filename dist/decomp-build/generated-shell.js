// Restricted shell forms used by the reviewed Emerald Expansion Makefile.
// Do not implement arbitrary shell evaluation or execute imported scripts.
export function reviewedGeneratedMake(command){
 const m=/^\s*make\s+MAP_VERSION=(emerald|firered|ruby)\s+generated\s*\|\s*sed\s+"s\/ \/__SPACE__\/g"\s*$/.exec(command);
 return m?.[1]||null;
}
export function reviewedMapVersionRecipe(command){
 const m=/^\s*\(echo\s+"(emerald|firered|ruby)"\s*\|\s*cmp\s+\.map_version\s+-\)\s*\|\|\s*echo\s+"\1"\s*>\s*\.map_version\s*$/.exec(command);
 return m?.[1]||null;
}
export function reviewedIncFind(command,files,cwd=''){
 if(!/^\s*find\s+data\/\s+-type\s+f\s+-name\s+'\*\.inc'\s*$/.test(command))return null;
 const prefix=cwd?cwd.replace(/\/$/,'')+'/':'';
 return [...files].filter(p=>p.startsWith(prefix+'data/')&&p.endsWith('.inc')).sort().map(p=>p.slice(prefix.length)).join(' ');
}
export function literalSed(pattern,text){
 // These exact literal replacements are used by pret/Expansion recipes. Other
 // sed programs are not shell-evaluated, and must fail instead of being ignored.
 const m=/^s#(.*)#(.*)#g$/.exec(pattern)||/^s\/([^/\\]+)\/([^/\\]*)\/g$/.exec(pattern);
 if(!m||!m[1])throw Error('Unsupported sed expression '+pattern);
 return text.split(m[1]).join(m[2]);
}
