.syntax unified
.cpu arm7tdmi
.thumb
.global originalInput
.thumb_func
originalInput:
 push {r4,r5,r6,r7,lr}
 mov r7,r8
 push {r7}
 sub sp,#4
 ldr r3,=0x08134849
 bx r3
.global originalDraw
.thumb_func
originalDraw:
 push {r4,r5,r6,lr}
 mov r6,r9
 mov r5,r8
 push {r5,r6}
 ldr r3,=0x081370f5
 bx r3
.global originalHeader
.thumb_func
originalHeader:
 push {lr}
 lsls r0,r0,#24
 lsrs r0,r0,#24
 cmp r0,#5
 ldr r3,=0x08137d31
 bx r3
.ltorg
