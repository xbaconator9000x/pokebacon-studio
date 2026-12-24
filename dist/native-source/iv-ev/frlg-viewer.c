// Original local UI-only viewer. Native game stat getter and display only.
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#define fn(addr,ret,args) ((ret(*)args)((addr)|1u))
#include "profile.h"
#define S (*(u8**)SUMMARY_PTR)
#define XY (*(u8**)XY_PTR)
#define PAGE 0x3214
#define STATE 0x3270
#define MODE 0x3208
#define VIEW 0x3201 // allocated zeroed padding after isEgg (u8 ALIGN(4))
#define MON 0x3290
#define COPY fn(COPY_WINDOW,void,(u8,u8))
#define GET fn(GET_MON,u32,(void*,int,void*))
#define DEC fn(DECIMAL,void,(u8*,u32,u8,u8))
#define TITLE fn(PRINT_TITLE,void,(const u8*))
#define PROMPT fn(PRINT_PROMPT,void,(const u8*))
#define RENDER fn(RENDER_SKILLS_WINDOW,void,(void))
#define ACTIVE fn(TASK_ACTIVE,u8,(void*))
static const u8 stats[]={0xcd,0xe8,0xd5,0xe8,0xe7,0xff};
static const u8 ivs[]={0xc3,0xd0,0xe7,0xff};
static const u8 evs[]={0xbf,0xd0,0xe7,0xff};
static const u8 prompt[]={0xbb,0xf0,0,0xcd,0xeb,0xdd,0xe8,0xd7,0xdc,0,0xea,0xdd,0xd9,0xeb,0xff};
static const u8 ivfields[]={39,40,41,43,44,42};
static const u8 evfields[]={26,27,28,30,31,29};
static int eligible(void) {
 return S && !( *(volatile u8*)(MAIN+0x439)&2) && !*(volatile u8*)REMOTE &&
 !S[0x3200] && !S[0x3204] && !*(u32*)(S+0x3024) &&
 ((S[MODE]==5 && S[0x321c]) || (S[MODE]==0 && *(u32*)(S+0x32f4)==PARTY));
}
extern void originalInput(u8);
extern void originalDraw(void);
extern void originalHeader(u8);
void header(u8 p) {
 originalHeader(p);
 if(p==1 && eligible()) {
  TITLE(S[VIEW]==1?ivs:S[VIEW]==2?evs:stats);
  PROMPT(prompt);
 }
}
void draw(void) {
 if(!eligible() || S[VIEW]<1 || S[VIEW]>2) {originalDraw();return;}
 const u8 *field=S[VIEW]==1?ivfields:evfields;
 u8 old[34],pos[12],j,k;
 // Copy only formatted stat fields and their x-coordinate bytes.
 for(j=0;j<9;j++)old[j]=S[0x3090+j];
 for(j=0;j<25;j++)old[9+j]=S[0x309c+j];
 for(j=0;j<12;j++)pos[j]=XY[2+j];
 for(j=0;j<6;j++){
  u8 *str=S+(j==0?0x3090:0x309c+(j-1)*5);
  u32 n=GET(S+MON,field[j],0);
  DEC(str,n,0,3);
  u16 x=(j==0?63:27)-((n>99?3:n>9?2:1)*6);
  XY[2+j*2]=(u8)x;XY[3+j*2]=0;
 }
 originalDraw();
 for(j=0;j<9;j++)S[0x3090+j]=old[j];
 for(k=0;k<25;k++)S[0x309c+k]=old[9+k];
 for(j=0;j<12;j++)XY[2+j]=pos[j];
}
void input(u8 task) {
 u16 keys=*(volatile u16*)(MAIN+0x2e);
 if(eligible() && S[PAGE]==1 && S[STATE]==2 && !S[0x3234] &&
 (keys&0x3f3)==1 && !(*(volatile u8*)(PALETTE+7)&128) &&
 fn(LINK_WAIT,u8,(void))()!=1 && fn(LINK_OTHER,u8,(void))()!=1 &&
 !ACTIVE((void*)(TASK_SLIDE|1)) && !ACTIVE((void*)(TASK_MON|1))){
  S[VIEW]=S[VIEW]>=2?0:S[VIEW]+1;
  header(1);RENDER();
  COPY(S[0x3000],2);COPY(S[0x3001],2);COPY(S[0x3003],2);
  return;
 }
 originalInput(task);
}
