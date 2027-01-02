// Portable, bounded fixed-path data. No arbitrary scripts or diagonal jumps.
const fail=s=>{throw Error('NPC patrol: '+s);};
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const PATROL_MOVEMENT_TYPE='MOVEMENT_TYPE_PB_PATROL';
export function compilePatrolPath(route,spawn){
 if(!route||Object.keys(route).length!==2||!['loop','pingpong'].includes(route.pattern)||!Array.isArray(route.points)||route.points.length<2||route.points.length>65||!spawn||!int(spawn.x,0,511)||!int(spawn.y,0,511))fail('Draw a cardinal path from the NPC spawn.');
 const points=route.points;
 if(!same(points[0]??{},spawn))fail('The first tile must be the NPC spawn.');
 for(const [i,p] of points.entries()){
  if(!p||Object.keys(p).length!==2||!int(p.x,0,511)||!int(p.y,0,511)||Math.abs(p.x-spawn.x)>15||Math.abs(p.y-spawn.y)>15)fail('Patrol tiles must stay within 15 tiles of the NPC spawn.');
  if(i&&distance(points[i-1],p)!==1)fail('Each tile must be one cardinal step from the previous tile.');
 }
 const last=points.at(-1);
 if(route.pattern==='loop'&&(points.length<3||!same(last,spawn)))fail('Close the loop by drawing back to the spawn tile.');
 if(route.pattern==='pingpong'&&same(last,spawn))fail('Use Loop for a closed route, or end a back-and-forth path away from the spawn.');
 const cycle=route.pattern==='loop'?points.slice(0,-1):[...points,...points.slice(1,-1).reverse()];
 if(cycle.length<2||cycle.length>64||distance(cycle.at(-1),cycle[0])!==1)fail('Use no more than 64 walking steps per full repeating cycle.');
 const offsets=cycle.map(p=>[p.x-spawn.x,p.y-spawn.y]),rx=Math.max(...offsets.map(p=>Math.abs(p[0]))),ry=Math.max(...offsets.map(p=>Math.abs(p[1])));
 return {cycle,offsets,rx,ry,steps:cycle.length};
}
