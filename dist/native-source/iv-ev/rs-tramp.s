.syntax unified
.cpu arm7tdmi
.thumb
.global originalInput
.thumb_func
originalInput:
 push {r4,r5,lr}
 lsls r0,r0,#24
 lsrs r4,r0,#24
 ldr r0,=0x0202f388
 ldr r3,=0x0809e1c5
 bx r3
.global originalStats
.thumb_func
originalStats:
 push {r4,r5,lr}
 adds r5,r0,#0
 movs r4,#0
 adds r0,r4,#0
 ldr r3,=0x0809ff8d
 bx r3
.global originalHeader
.thumb_func
originalHeader:
 push {r4,r5,lr}
 ldr r2,=0x020231cc
 movs r5,#252
 strb r5,[r2,#0]
 ldr r3,=0x080a0df9
 bx r3
.ltorg
