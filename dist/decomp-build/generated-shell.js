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

// Exact-checkpoint mode must not silently bless a broad legacy shell shortcut.
// These are bounded, literal forms reviewed against the pinned EE Makefiles;
// unsupported expressions may still be inspected by legacy mode, but cannot
// establish reusable exact checkpoint provenance.
export function reviewedExactShellForm(command){
 const c=command.trim();
 if(/^(?:uname(?: -s)?|(?:dirname|basename) [A-Za-z0-9_./-]+)$/.test(c))return true;
 if(/^PATH="" arm-none-eabi-gcc(?: -mthumb)? (?:-print-file-name=(?:libgcc|libnosys|libc)\.a|--print-prog-name=cc1)$/.test(c))return true;
 if(c==='{ command -v sha1sum || command -v shasum; } 2>/dev/null')return true;
 if(/^mkdir -p(?: [A-Za-z0-9_./-]+)+$/.test(c))return true;
 if(c==='make -f make_tools.mk | sed "s/ /__SPACE__/g"'||reviewedGeneratedMake(c))return true;
 if(/^find data\/ -type f -name '\*\.inc'$/.test(c))return true;
 if(/^command -v (mgba-rom-test(?:-mac|-hydra)?) 2>\/dev\/null \|\| echo tools\/(?:mgba\/mgba-rom-test(?:-mac)?|mgba-rom-test-hydra\/mgba-rom-test-hydra)$/.test(c))return true;
 if(c==='cat sound/songs/midi/midi.cfg | sed "s/ /__SPACE__/g"')return true;
 // scaninc is reviewed as a WASI recipe; shell invocation was not observed in
 // the pinned parse. Refuse exact cache for such an unreviewed invocation.
 return false;
}
