.syntax unified
.cpu arm7tdmi
.thumb
.global originalInput
.thumb_func
originalInput:
 push {r4,r5,lr}
 lsls r0,r0,#24
 lsrs r4,r0,#24
 ldr r3,=0x081221ed
 bl call_r3
 ldr r3,=0x081c051b
 bx r3
.global originalClear
.thumb_func
originalClear:
 push {r4,lr}
 lsls r0,r0,#24
 lsrs r0,r0,#24
 adds r1,r0,#0
 ldr r3,=0x081c2c41
 bx r3
.thumb_func
call_r3:
 bx r3
.ltorg
