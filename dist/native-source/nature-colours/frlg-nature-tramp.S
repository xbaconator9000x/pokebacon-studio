.syntax unified
.cpu arm7tdmi
.thumb
.global originalRender
.thumb_func
originalRender:
 push {r4,lr}
 ldr r4,=0x0203b140
 ldr r0,[r4]
 ldr r1,=0x3003
#ifdef LG
 ldr r3,=0x08136fa5
#else
 ldr r3,=0x08136f55
#endif
 bx r3
.ltorg
