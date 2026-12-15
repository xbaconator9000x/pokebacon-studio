#include <stdlib.h>
#include <stdio.h>
void* __cxa_allocate_exception(unsigned long n){(void)n;fprintf(stderr,"fatal: out of memory or internal error\n");abort();}
void __cxa_throw(void*a,void*b,void(*c)(void*)){(void)a;(void)b;(void)c;abort();}
