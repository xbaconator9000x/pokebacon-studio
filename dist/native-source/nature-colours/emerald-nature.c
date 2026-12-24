#include "nature-common.h"
#define S (*(u8**)0x0203cf1c)
#define STR ((u8*)0x02021fc4)
static const u8 rowStats[2][3]={{255,0,1},{3,4,2}};
extern void originalBufferLeft(void),originalBufferRight(void);
static void colour(u8 col){
  if(!S || *(volatile u8*)0x030026f9&2 || S[0x74] || S[0x40c8] || S[0x40ca] || !(S[0x40bc]==2 || (S[0x40bc]==0 && *(u32*)S==0x020244ec)))return;
  u8 tmp[96],len=0,row=0,dirty=0,started=0;u32 pid=*(u32*)(S+12);
  for(u8 i=0;i<64;i++){
    u8 ch=STR[i];if(row>=3)return;
    if(!started){u8 mod=natureModifier(pid,rowStats[col][row]);if(mod){tmp[len++]=0xfc;tmp[len++]=1;tmp[len++]=mod==1?5:8;dirty=1;}started=1;}
    if(ch==0xfe || ch==0xff){tmp[len++]=0xfc;tmp[len++]=1;tmp[len++]=1;tmp[len++]=ch;started=0;row++;if(ch==0xff){if(dirty)for(u8 j=0;j<len;j++)STR[j]=tmp[j];return;}}
    else tmp[len++]=ch;
  }
}
void bufferLeft(void){originalBufferLeft();colour(0);}
void bufferRight(void){originalBufferRight();colour(1);}
