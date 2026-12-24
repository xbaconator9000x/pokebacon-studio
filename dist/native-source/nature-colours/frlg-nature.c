#include "nature-common.h"
#ifndef LG
#define PRINT 0x0812e51c
#define COPY 0x08003f20
#else
#define PRINT 0x0812e56c
#define COPY 0x08003f34
#endif
#define S (*(u8**)0x0203b140)
#define XY (*(u8**)0x0203b144)
extern void originalRender(void);
static const u8 rows[]={0,1,3,4,2},ys[]={22,35,48,61,74};
static const u8 red[]={0,1,2},blue[]={0,7,6};
void render(void){
 originalRender();
 if(!S || *(volatile u8*)(0x030030f0+0x439)&2 || *(volatile u8*)0x03003f64 || S[0x3200] || S[0x3204] || *(u32*)(S+0x3024) || S[0x3201] || S[0x3214]!=1 || !((S[0x3208]==5 && S[0x321c]) || (S[0x3208]==0 && *(u32*)(S+0x32f4)==0x02024284)))return;
 u32 pid=*(u32*)(S+0x3290);u8 dirty=0;
 for(u8 i=0;i<5;i++){u8 mod=natureModifier(pid,rows[i]);if(!mod)continue;dirty=1;
  fn(PRINT,void,(u8,u8,u8,u8,const u8*,u8,const u8*))(S[0x3003],2,XY[4+i*2]+50,ys[i],mod==1?red:blue,255,S+0x309c+i*5);
 }
 if(dirty)fn(COPY,void,(u8,u8))(S[0x3003],2);
}
