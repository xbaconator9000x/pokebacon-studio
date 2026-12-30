import assert from 'node:assert/strict';

import * as updated from '../dist/native-templates.js';

const behavior={east:0x62,west:0x63,north:0x64,south:0x65};
const arr=Array(1024).fill(0);arr[1]=8;arr[3]=0x61;arr[4]=0x65;arr[5]=0x64;arr[6]=0x62;arr[7]=0x63;arr[8]=0x60;arr[9]=0x20;
const W=24,H=24,words=Array(W*H).fill(0x3001),warps=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(x===0||y===0||x===W-1||y===H-1)words[y*W+x]=0x0402;
for(const [x,y,id] of [[6,6,3],[9,9,3],[10,1,5],[10,H-2,4],[1,10,7],[W-2,10,6]]){warps.push({x,y});words[y*W+x]=0x3000|id;}
// Deliberately use an identical arrow ID on blocked cells; only declared open event word is authoritative.
for(let i=0;i<5;i++)words[i]=0x0404;
// Illegal undeclared door, movement behavior, and stair apron art.
words[12*W+12]=0x3008;words[13*W+12]=0x3009;words[6*W+7]=0x300a;
const maps=[{width:W,height:H,words,warps}];
const check=(plan,painted,attrs,mask=511)=>{const allowed=[0,8,0x0b];let exits=0;for(let i=0;i<painted.ids.length;i++){const x=i%plan.width,y=(i/plan.width)|0,b=attrs[painted.ids[i]]&mask,blocked=(painted.words[i]>>>10&3)!==0,c=plan.grid[y][x];if(c==='e'){const e=plan.exits.find(p=>p.x===x&&p.y===y);assert.equal(b,behavior[e.side]);assert.equal(blocked,false);exits++;}else{assert(allowed.includes(b),`illegal behavior ${b} at ${x},${y}`);assert.equal(blocked,c==='x'||c==='r',`collision at ${x},${y}`);}}assert.equal(exits,plan.exits.length);const e=plan.exits[0],seen=new Set(),todo=[e.y*plan.width+e.x];while(todo.length){const i=todo.pop();if(seen.has(i)||painted.words[i]>>>10&3)continue;seen.add(i);const x=i%plan.width,y=(i/plan.width)|0;for(const[dx,dy]of[[0,1],[1,0],[-1,0],[0,-1]])if(x+dx>=0&&x+dx<plan.width&&y+dy>=0&&y+dy<plan.height)todo.push((y+dy)*plan.width+x+dx);}assert.equal(seen.size,painted.words.filter(w=>(w>>>10&3)===0).length,'all walkable floor connected');};
for(const engine of ['frlg','emerald'])for(const side of Object.keys(behavior)){const style=updated.learnStyle(maps,arr,{engine,strictCave:true}),plan=updated.planLayout('room',16,12,{side,seed:29,rocks:false});check(plan,updated.paintPlan(plan,style),arr,engine==='frlg'?511:255);assert.notEqual(style.floor,10);}
// A native art ID can legally be used with different block collisions. It is
// not a safe automatic floor/edge donor if it is also used as solid wall.
const visualWords=words.slice();arr[11]=8;arr[12]=8;
for(let y=2;y<18;y++)for(let x=2;x<18;x++)visualWords[y*W+x]=0x300b;
visualWords[0]=0x040b;visualWords[W+18]=0x300c;
const visualStyle=updated.learnStyle([{width:W,height:H,words:visualWords,warps}],arr,{engine:'frlg',strictCave:true});assert.notEqual(visualStyle.floor,11);assert(![...visualStyle.edgeMasks.values()].includes(11));assert(![...visualStyle.edgeMasks.values()].includes(12));
const base=updated.learnStyle(maps,arr,{strictCave:true});assert.throws(()=>updated.paintPlan(updated.planLayout('room',16,12,{side:'east'}),{...base,exitBySide:new Map()}),/no reviewed east arrow/);
for(const recipe of ['room','mouth','open','corridor','island']){const plan=updated.planLayout(recipe,16,12),a=updated.paintPlan(plan,updated.learnStyle(maps,arr)),b=updated.paintPlan(plan,updated.learnStyle(maps,arr,{strictCave:false}));assert.deepEqual(a,b);}
console.log('PASS synthetic FRLG/RSE 4x directions, exact declared open word, stair exclusion, missing direction refusal, old non-cave outputs same');

import {hybridCaveSupported,validateHybridCaveCreate} from '../dist/source-hybrid-cave.js';import {hybridLandSupported,validateHybridLandEdit} from '../dist/source-hybrid-cave-wild.js';assert.equal(hybridCaveSupported(new Map()),false);assert.equal(hybridLandSupported(new Map()),false);assert.throws(()=>validateHybridCaveCreate({}),/Invalid/);assert.throws(()=>validateHybridLandEdit({}),/12 valid/);console.log('PASS hybrid profile rejects unreviewed source and malformed requests');
