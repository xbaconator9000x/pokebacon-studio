.syntax unified
.cpu arm7tdmi
.thumb
.global originalBufferLeft
.thumb_func
originalBufferLeft:
 push {r4,r5,r6,lr}
 mov r6,r9
 mov r5,r8
 push {r5,r6}
 ldr r3,=0x081c3719
 bx r3
.global originalBufferRight
.thumb_func
originalBufferRight:
 push {r4,r5,r6,lr}
 mov r6,r8
 push {r6}
 ldr r0,=0x02021cc4
 ldr r3,=0x081c3811
 bx r3
.ltorg
