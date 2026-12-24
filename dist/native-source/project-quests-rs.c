/* Exact stock Ruby USA rev1 and Sapphire USA rev2 only.
 * SaveBlock2 is static (0x02024EA4), unlike FireRed/Emerald pointer layouts.
 * A 144-byte record at +0x580 lies wholly within BattleTowerData's trailing
 * filler_4D1[0x317], and native save section 0 covers all 0x890 bytes.
 * Native new-game clearing must zero the record, never normal play.
 * No native flags, link data, or existing Battle Tower fields are used.
 */
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#ifndef STUDIO_RS_VAR0
#error Define exact reviewed special variable 0x8000 address
#endif
#ifndef STUDIO_RS_VAR1
#error Define exact reviewed special variable 0x8001 address
#endif
#ifndef STUDIO_RS_RESULT
#error Define exact reviewed special variable 0x800D address
#endif
#define TOKEN 0x55667788u
#define SAVE_ADDRESS 0x02025424u
__attribute__((section(".text.entry")))
void project_quests(void) {
 volatile u16 *var0=(volatile u16 *)STUDIO_RS_VAR0;
 volatile u16 *var1=(volatile u16 *)STUDIO_RS_VAR1;
 volatile u16 *result=(volatile u16 *)STUDIO_RS_RESULT;
 volatile u8 *p=(volatile u8 *)SAVE_ADDRESS;
 volatile u32 *header=(volatile u32 *)p;
 u32 slot=*var0,op=*var1;
 *result=2;
 if(slot>=1024||op>2)return;
 if(header[0]!=0x31514D53u||header[1]!=TOKEN){
  for(u32 i=0;i<144;i++)if(p[i])return;
  if(op==0){*result=0;return;}
  header[0]=0x31514D53u;header[1]=TOKEN;
 }
 u32 byte=16+(slot>>3),mask=1u<<(slot&7);
 if(op==1)p[byte]|=mask;
 if(op==2)p[byte]&=~mask;
 *result=(p[byte]&mask)?1:0;
}
