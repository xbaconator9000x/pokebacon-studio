/* PokéBacon read-only stats viewer for exact stock US Ruby rev1 and Sapphire rev2.
   Anchor addresses verified from native stock disassembly and historical pret/pokeruby
   code-only review (0793afb9e8eeb508375344ca683f97bbc797771a).
   No saved Pokémon, box, flags, Flash or gameplay data writes. Only scratch padding
   in the native summary workspace 0x02018000 plus normal renderer calls. */
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#define fn(a,ret,args) ((ret (*)args)((a)|1))
#define S ((volatile u8*)0x02018000)
#define MON ((void*)0x02018010)
#define MAIN ((volatile u8*)0x03001770)
#define PAGE 0x0b
#define MODE 0x08
#define VIEW 0x81
#define DRAWN 0x82
#ifndef TEXTDELTA
#define TEXTDELTA 0
#endif
#define GET fn(0x0803cb60,u32,(void*,int,void*))
#define DEC fn(0x08006ddc,u8*,(u8*,u32))
#define CLEAR fn(0x08071ea4+TEXTDELTA,void,(u8,u8,u8,u8))
#define ALIGNED fn(0x08072bf8+TEXTDELTA,void,(const u8*,u8,u8,u16))
#define PX fn(0x080a1f18,void,(const u8*,u8,u8,u16,int))
#define LR fn(0x080f92a4,u8,(void))
static const u8 stats[]={0xcd,0xe8,0xd5,0xe8,0xe7,0xff};
static const u8 ivs[]={0xc3,0xd0,0xe7,0xff};
static const u8 evs[]={0xbf,0xd0,0xe7,0xff};
static const u8 prompt[]={0xbb,0xf0,0x00,0xcd,0xeb,0xdd,0xe8,0xd7,0xdc,0x00,0xea,0xdd,0xd9,0xeb,0xff};
static const u8 ivfields[]={39,40,41,43,44,42};
static const u8 evfields[]={26,27,28,30,31,29};
extern void originalInput(u8 task);
extern void originalStats(void *mon);
extern void originalHeader(void);
static int eligible(void) {
 return S[PAGE]==1 && !(MAIN[0x43d]&2) && (S[MODE]==0 || S[MODE]==5)
  && !GET(MON,45,0);
}
static void clearNums(void) {
 CLEAR(16,7,21,8);
 CLEAR(17,9,21,12);
 CLEAR(27,7,29,12);
}
void header(void) {
 if(eligible()){
   CLEAR(0,0,10,1); CLEAR(21,0,29,1);
   const u8* title=S[VIEW]==1?ivs:S[VIEW]==2?evs:stats;
   PX(title,13,2,0,1); PX(prompt,13,168,0,1);
   S[DRAWN]=1;
 }else{
   if(S[DRAWN]){CLEAR(21,0,29,1);S[DRAWN]=0;}
   S[VIEW]=0;
   originalHeader();
 }
}
void statdraw(void *mon) {
 originalStats(mon);
 if(!eligible() || S[VIEW]==0 || S[VIEW]>2)return;
 clearNums();
 const u8 *fields=S[VIEW]==1?ivfields:evfields;
 u8 buf[8];
 for(u8 i=0;i<6;i++){
   DEC(buf,GET(mon,fields[i],0));
   ALIGNED(buf,i<3?16:27,7+(i<3?i:i-3)*2,i<3?50:18);
 }
}
void input(u8 task) {
 u16 k=*(volatile u16*)(MAIN+0x2e);
 if(S[PAGE]!=1){S[VIEW]=0; S[DRAWN]=0;}
 if(eligible() && (k&0xf3)==1 && !(*(volatile u8*)0x0202f38f&128) && LR()==0){
  S[VIEW]=S[VIEW]>=2?0:S[VIEW]+1;
  clearNums();
  statdraw(MON);
  header();
  return;
 }
 if((k&0x32) && S[PAGE]==1)S[VIEW]=0; // leave Skills on B/left/right
 originalInput(task);
}
