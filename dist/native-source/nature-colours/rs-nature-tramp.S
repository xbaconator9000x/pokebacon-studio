.syntax unified
.cpu arm7tdmi
.thumb
.global alignedEntry
.thumb_func
alignedEntry:
 ldr r3,=aligned
 mov ip,r3
 pop {r3}
 bx ip
.global originalAligned
.thumb_func
originalAligned:
 push {r4,r5,r6,lr}
 sub sp,#8
 adds r6,r0,#0
 adds r4,r1,#0
 lsls r4,r4,#24
 lsrs r4,r4,#24
 lsls r2,r2,#24
 lsrs r2,r2,#24
#ifdef SAPPHIRE
 ldr r0,=0x08072c0d
#else
 ldr r0,=0x08072c09
#endif
 bx r0
.ltorg
