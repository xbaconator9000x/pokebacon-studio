/* Read-only Gen III nature interpretation. Nature uses personality % 25, with
 * the usual Atk/Def/Speed/SpAtk/SpDef row and column order. */
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#define fn(a,ret,args) ((ret (*)args)((a)|1u))
static u8 natureOf(u32 pid){u32 r=0;for(int i=31;i>=0;i--){r=(r<<1)|((pid>>i)&1);if(r>=25)r-=25;}return r;}
static u8 natureModifier(u32 pid,u8 index){u8 n=natureOf(pid),up=0;while(n>=5){n-=5;up++;}return n==up?0:index==up?1:index==n?2:0;}
