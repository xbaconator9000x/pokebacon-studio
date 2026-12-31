.syntax unified
.cpu arm7tdmi
.thumb
.global whiteout
.thumb_func
whiteout:
 push {r4-r7}
 ldr r3, =0x080e5115
 bl call_r3
 movs r5,r0
.global mode_word
mode_word:
 movs r6,#50
 cmp r6,#101
 beq formula
 movs r1,#100
 subs r1,r1,r6
 muls r0,r1
 ldr r2, =104857600
 movs r1,#0
 movs r3,#21
divide:
 lsls r1,r1,#1
 cmp r0,r2
 blo no_sub
 subs r0,r0,r2
 adds r1,#1
no_sub:
 lsrs r2,r2,#1
 subs r3,#1
 bne divide
 b set_money
formula:
 ldr r6,=0x020244ec
 movs r7,#1
party:
 movs r0,r6
 movs r1,#5
 movs r2,#0
 ldr r3,=0x0806a519
 bl call_r3
 cmp r0,#1
 bne next_mon
 movs r0,r6
 movs r1,#6
 movs r2,#0
 ldr r3,=0x0806a519
 bl call_r3
 cmp r0,#0
 bne next_mon
 movs r0,r6
 movs r1,#56
 movs r2,#0
 ldr r3,=0x0806a519
 bl call_r3
 cmp r0,r7
 bls next_mon
 movs r7,r0
next_mon:
 adds r6,#100
 ldr r3,=0x02024744
 cmp r6,r3
 blo party
 push {r5}
 movs r5,#0
 ldr r6,=0x867
badges:
 movs r0,r6
 ldr r3,=0x0809d791
 bl call_r3
 cmp r0,#0
 beq next_badge
 adds r5,#1
next_badge:
 adds r6,#1
 ldr r3,=0x86f
 cmp r6,r3
 blo badges
 adr r0,multipliers
 ldrb r1,[r0,r5]
 lsls r7,r7,#2
 muls r7,r1
 pop {r5}
 movs r1,#0
 cmp r7,r5
 bhs set_money
 subs r1,r5,r7
set_money:
 movs r0,r4
 ldr r3,=0x080e5129
 bl call_r3
 pop {r4-r7}
 ldr r3,=0x08084643
 bx r3
call_r3:
 bx r3
.align 2
multipliers:
 .byte 2,4,6,9,12,16,20,25,30
 .align 2
 .ltorg
