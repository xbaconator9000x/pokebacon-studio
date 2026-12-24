#include "nature-common.h"
#define S ((volatile u8*)0x02018000)
#define MON ((u32*)0x02018010)
extern void originalAligned(const u8*,u8,u8,u16);
void aligned(const u8* str,u8 x,u8 y,u16 width){
 u32 lr=(u32)__builtin_return_address(0)&~1u;u8 row=255;
 if(lr==0x0809fff8)row=0;else if(lr==0x080a0014)row=1;else if(lr==0x080a0030)row=3;else if(lr==0x080a004c)row=4;else if(lr==0x080a0068)row=2;
 if(row==255 || S[0x0b]!=1 || !(S[8]==0 || S[8]==5) || S[0x81] || (*(volatile u8*)(0x03001770+0x43d)&2)){originalAligned(str,x,y,width);return;}
 u8 mod=natureModifier(*MON,row);if(!mod){originalAligned(str,x,y,width);return;}
 u8 buf[16],i=0;buf[0]=0xfc;buf[1]=1;buf[2]=mod==1?9:8;
 while(i<8 && str[i]!=0xff){buf[3+i]=str[i];i++;}buf[3+i]=0xfc;buf[4+i]=1;buf[5+i]=1;buf[6+i]=0xff;
 originalAligned(buf,x,y,width);
}
