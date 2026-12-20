// Original indexed artwork for Studio, not extracted from a game or ROM.
const heads={
 hair:['...1111...','..133331..','.13333331.','.13344431.','.13444431.','..145541..','..144441..','...1111...'],
 cap:['...1111...','..177771..','.17777771.','.11111111.','.13444431.','..145541..','..144441..','...1111...'],
 hood:['...1111...','..177771..','.17777771.','.17444471.','.17444471.','.17544571.','..174471..','...1111...'],
};
const away=['...1111...','..133331..','.13333331.','.13333331.','.13333331.','..133331..','..133331..','...1111...'];
const profile=['...1111...','..133331..','.13333331.','.133444431','.133454441','..1344441.','..134441..','...1111...'];
const top=[
 ['..111111..','.17666771.','1766666671','1666666661','1666666661','1466666641','.17666671.','..111111..'],
 ['..111111..','.17666671.','1768886671','1668886661','1668886661','1468886641','.17666671.','..111111..'],
 ['...11111..','..1688671.','..1688671.','..1686671.','..1666741.','..1666741.','..166671..','...1111...'],
];
const legs=[
 ['..188881..','..181181..','..181181..','..111111..'],
 ['..188881..','.1811181..','.181..111.','.111......'],
 ['..188881..','..1811181.','.111..181.','......111.'],
];
const poses=[0,1,2];
function draw(head,dir,step,coat){
 const p=new Uint8Array(16*32);
 const add=(rows,x,y)=>rows.forEach((line,i)=>[...line].forEach((k,j)=>{if(k!=='.')p[(y+i)*16+x+j]=+k;}));
 add(dir===0?heads[head]:dir===1?away.map(r=>head==='hair'?r:r.replaceAll('3','7')):profile.map((r,i)=>head!=='hair'&&i<3?r.replaceAll('3','7'):r),3,12);
 let body=top[dir];
 if(coat)body=body.map((r,i)=>i>1&&i<6?r.replace(/6(?=6)|(?<=6)6/g,'7'):r);
 add(body,3,20);add(legs[step],3,28);
 return btoa(String.fromCharCode(...p));
}
function make(id,name,{player=false,head='hair',skin='#d5a378',hair='#49372e',shirt,trim,pants='#384655',coat=false}){
 const palette=['#000000','#272733','#83818d',hair,skin,'#302626',shirt,trim,pants,...Array(7).fill('#000000')];
 const frames=[0,1,2].flatMap(dir=>poses.map(step=>draw(head,dir,step,coat)));
 return{id,name,player,width:16,height:32,palette,frames,pixels:frames[0],starter:true};
}
export const studioStarterPeople=[
 make(65001,'Player · green field outfit',{player:true,head:'cap',shirt:'#627552',trim:'#94a76b',pants:'#695340'}),
 make(65002,'Player · blue trail outfit',{player:true,shirt:'#527592',trim:'#88b3b6',skin:'#9e644b',hair:'#3d3034'}),
 make(65003,'Hiker',{head:'cap',shirt:'#946642',trim:'#d0a264',pants:'#5c5947'}),
 make(65004,'Researcher',{shirt:'#749092',trim:'#ddd8bf',skin:'#a6775b',hair:'#77727b',coat:true}),
 make(65005,'Shopkeeper',{shirt:'#874e56',trim:'#d78267',hair:'#703f32',coat:true}),
 make(65006,'Ranger',{head:'cap',shirt:'#536e57',trim:'#7d9169',skin:'#805742',pants:'#55584b'}),
 make(65007,'Traveller',{head:'hood',shirt:'#635581',trim:'#9581aa',skin:'#b67f57'}),
 make(65008,'Dockworker',{head:'cap',shirt:'#46667b',trim:'#b6c4bc',skin:'#94644a',pants:'#474958'}),
];
