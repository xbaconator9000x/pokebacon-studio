typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#define fn(a,ret,args) ((ret (*)args)((a)|1))
#define S (*(u8 **)0x0203cf1c)
#define PAGE 0x40c0
#define MODE 0x40bc
#define VIEW 0x40ca
#define LOCK 0x40c8
#define FILL fn(0x08003c48,void,(u8,u8))
#define PRINT fn(0x081c25a4,void,(u8,const u8*,u8,u8,u8,u8))
#define SMALLPRINT fn(0x08199eec,void,(u8,u8,u8,u8,u8,u8,const u8*,u8,const u8*))
#define ADD fn(0x081c2d2c,u8,(const void*,u8))
#define TABLE ((const void*)0x0861ccec)
#define PUT fn(0x0800378c,void,(u8))
#define CLEAR fn(0x080038a4,void,(u8))
#define SCHEDULE fn(0x081999bc,void,(u8))
#define GET fn(0x0806a518,u32,(void*,int,void*))
#define DEC fn(0x08008cc0,void,(u8*,u32,u8,u8))
#define BUFFERL fn(0x081c3710,void,(void))
#define BUFFERR fn(0x081c3808,void,(void))
#define STRING4 ((u8*)0x02021fc4)
#define ALIGN fn(0x081db368,int,(u8,const u8*,int))
#define ICON fn(0x081c2838,void,(u8,u8,u32))
#define ORIGINAL_SWITCH (*(const u8**)0x081c2abc)
static const u8 stats[]={0xcd,0xe8,0xd5,0xe8,0xe7,0xff}; // Stats
static const u8 ivs[]={0xc3,0xd0,0xe7,0xff}; // IVs
static const u8 evs[]={0xbf,0xd0,0xe7,0xff}; // EVs
static const u8 prompt[]={0xbb,0xf0,0x00,0xcd,0xeb,0xdd,0xe8,0xd7,0xdc,0x00,0xea,0xdd,0xd9,0xeb,0xff}; // A: Switch view
static const u8 ivfields[]={39,40,41,43,44,42};
static const u8 evfields[]={26,27,28,30,31,29};
static int eligible(void) {
 return S && !( *(volatile u8*)0x030026f9 & 2) && !S[0x74] && !S[LOCK] && (S[MODE]==2 || (S[MODE]==0 && *(u32*)S==0x020244ec));
}
static void header(void) {
 const u8* title=S[VIEW]==1?ivs:S[VIEW]==2?evs:stats;
 FILL(1,0); PRINT(1,title,2,1,0,1);
 FILL(6,0); SMALLPRINT(6,0,2,4,0,0,(const u8*)0x0861cd2c,0,prompt); PUT(6); SCHEDULE(0);
}
static void column(u8 right) {
 u8 win=ADD(TABLE,right?3:2),i,buffer[8];
 if(!eligible() || S[VIEW]==0 || S[VIEW]>2) {PRINT(win,STRING4,right?2:4,1,0,0);return;}
 for(i=0;i<3;++i) {
   u8 field=(S[VIEW]==1?ivfields:evfields)[i+(right?3:0)];
   DEC(buffer,GET(S+12,field,0),1,3);
   PRINT(win,buffer,right?2:28,1+i*16,0,0);
 }
}
void left(void){if(eligible())header();column(0);}
void right(void){column(1);}
extern void originalInput(u8 task);
extern void originalClear(u8 page);
void input(u8 task) {
 u16 keys=*(volatile u16*)0x030022ee;
 if(eligible() && S[PAGE]==1 && (keys&0xf3)==1 && fn(0x081221ec,u8,(void))()!=1 && !(*(volatile u8*)0x02037fdb&128) && fn(0x081220d0,u8,(void))()==0) {
   S[VIEW]=S[VIEW]>=2?0:S[VIEW]+1;
   FILL(ADD(TABLE,2),0); FILL(ADD(TABLE,3),0);
   BUFFERL();left();BUFFERR();right();
   return;
 }
 originalInput(task);
}
void clear(u8 page) {
 if(page==1 && eligible()) {
   int x=ALIGN(1,ORIGINAL_SWITCH,78);
   CLEAR(6); FILL(6,0); ICON(6,0,x>16?x-16:0); PRINT(6,ORIGINAL_SWITCH,x,1,0,0);
 }
 originalClear(page);
}
