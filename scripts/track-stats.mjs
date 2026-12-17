// Takes one daily snapshot of repo stats and appends it to stats/history.csv.
// Needs GH_TOKEN. Views and clones need a token with push access (TRAFFIC_TOKEN);
// without it those columns are left blank. GitHub only keeps traffic for 14 days,
// which is why this is saved daily.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
const repo=process.env.GITHUB_REPOSITORY||'xbaconator9000x/pokebacon-studio';
const api=async(path,token=process.env.GH_TOKEN)=>{const r=await fetch('https://api.github.com/repos/'+repo+path,{headers:{authorization:'Bearer '+token,accept:'application/vnd.github+json','user-agent':'pokebacon-stats'}});if(!r.ok)throw new Error(path+' '+r.status);return r.json();};
const maybe=async(path,token)=>{try{return await api(path,token)}catch{return null}};
const day=new Date().toISOString().slice(0,10);
const info=await api('');
const releases=await api('/releases?per_page=100');
const apk=releases.flatMap(r=>r.assets).filter(a=>/\.apk$/i.test(a.name)).reduce((n,a)=>n+a.download_count,0);
const all=releases.flatMap(r=>r.assets).reduce((n,a)=>n+a.download_count,0);
const latest=releases[0];const latestApk=latest?latest.assets.filter(a=>/\.apk$/i.test(a.name)).reduce((n,a)=>n+a.download_count,0):0;
const tt=process.env.TRAFFIC_TOKEN;
const views=tt?await maybe('/traffic/views',tt):null,clones=tt?await maybe('/traffic/clones',tt):null,refs=tt?await maybe('/traffic/popular/referrers',tt):null;
const todayView=views?.views?.find(v=>v.timestamp.startsWith(day))||views?.views?.at(-1);
const row={date:day,stars:info.stargazers_count,forks:info.forks_count,watchers:info.subscribers_count,open_issues:info.open_issues_count,apk_downloads_total:apk,all_downloads_total:all,latest_release:latest?.tag_name||'',latest_apk_downloads:latestApk,views_14d:views?.count??'',unique_visitors_14d:views?.uniques??'',clones_14d:clones?.count??'',unique_cloners_14d:clones?.uniques??'',reddit_visits_14d:refs?refs.filter(r=>/reddit/.test(r.referrer)).reduce((n,r)=>n+r.count,0):''};
mkdirSync('stats',{recursive:true});
const cols=Object.keys(row),file='stats/history.csv';
let lines=existsSync(file)?readFileSync(file,'utf8').trim().split('\n'):[cols.join(',')];
lines=lines.filter((l,i)=>i===0||!l.startsWith(day+','));
lines.push(cols.map(c=>row[c]).join(','));
writeFileSync(file,lines.join('\n')+'\n');
const rows=lines.slice(1).map(l=>Object.fromEntries(l.split(',').map((v,i)=>[cols[i],v])));
const prev=rows.at(-2),cur=rows.at(-1),d=k=>prev&&prev[k]!==''&&cur[k]!==''?(+cur[k]-+prev[k]):null,fmt=n=>n===null?'':(n>0?` (+${n})`:n<0?` (${n})`:' (0)');
let md=`# PokéBacon Studio stats\n\nLast snapshot: ${day}. Change is since the previous snapshot. History is in [history.csv](history.csv).\n\n| | Now | Change |\n| --- | --- | --- |\n`;
for(const [k,l] of [['apk_downloads_total','APK downloads, all releases'],['latest_apk_downloads','APK downloads, latest release ('+row.latest_release+')'],['stars','Stars'],['forks','Forks'],['open_issues','Open issues'],['views_14d','Repo views, last 14 days'],['unique_visitors_14d','Unique visitors, last 14 days'],['clones_14d','Clones, last 14 days'],['reddit_visits_14d','Visits from Reddit, last 14 days']])md+=`| ${l} | ${cur[k]===''?'n/a':cur[k]} | ${fmt(d(k))} |\n`;
md+='\nViews, clones and Reddit visits need a TRAFFIC_TOKEN secret. Reddit post views themselves are not available to any API, so note those by hand.\n';
if(refs?.length)md+='\n## Where visitors came from (14 days)\n\n| Source | Views | Unique |\n| --- | --- | --- |\n'+refs.map(r=>`| ${r.referrer} | ${r.count} | ${r.uniques} |\n`).join('');
writeFileSync('stats/README.md',md);console.log(md);
