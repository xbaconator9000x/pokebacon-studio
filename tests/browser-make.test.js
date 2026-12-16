import test from 'node:test';import assert from 'node:assert/strict';
import{Make}from'../scripts/wasm-tools/browser-build/make.js';
function host(files){const t=new Map();let clock=10;const runs=[];
 const h={exists:p=>files.has(p),mtime:p=>files.has(p)?(t.get(p)??0):undefined,now:()=>++clock,list:()=>files.keys(),readText:p=>files.get(p)??null,
  shell:c=>c==='echo hi'?'hi\n':'',log:()=>{},
  run:async(l,cwd)=>{runs.push(l);const m=/>\s*(\S+)$/.exec(l);if(m){files.set(m[1],'x');t.set(m[1],++clock);}return{code:0}}};
 return{h,runs,touch:p=>{files.set(p,'y');t.set(p,++clock)}};}
test('make: variables, functions, pattern and static rules, call/eval, target variables',async()=>{
 const files=new Map([['Makefile',[
  'SRCS := $(wildcard src/*.c)','OBJS := $(patsubst src/%.c,build/%.o,$(SRCS))','CFLAGS = -O2','X ?= one','X ?= two','Y := $(shell echo hi)',
  'all: out.bin','define RULE','build/$1.o: src/$1.c','\tcc $$(CFLAGS) $$< > $$@','endef','$(foreach s,$(notdir $(basename $(SRCS))),$(eval $(call RULE,$(s))))',
  'build/b.o: CFLAGS += -g','out.bin: $(OBJS) | dir','\tlink $^ > $@','dir: ;','gen/%.h: data/%.json','\tjson $< > $@',
  '$(patsubst %,gen/%.txt,a): gen/%.txt: data/%.json','\tconv $* $< > $@','.PHONY: all','vals:','\techo $(X) $(Y) $(words $(OBJS)) $(if ,yes,no) $(filter %.o,a.o b.c) > vals.txt',
 ].join('\n')],['src/a.c',''],['src/b.c',''],['data/a.json','']]);
 const {h,runs,touch}=host(files);
 let mk=new Make(h);mk.include('Makefile');await mk.build([]);
 assert.deepEqual(runs,['cc -O2 src/a.c > build/a.o','cc -O2 -g src/b.c > build/b.o','link build/a.o build/b.o > out.bin']);
 runs.length=0;mk=new Make(h);mk.include('Makefile');await mk.build(['all']);assert.equal(runs.length,0,'nothing to do');
 touch('src/b.c');mk=new Make(h);mk.include('Makefile');await mk.build(['all']);assert.deepEqual(runs,['cc -O2 -g src/b.c > build/b.o','link build/a.o build/b.o > out.bin']);
 runs.length=0;mk=new Make(h);mk.include('Makefile');await mk.build(['gen/a.h','gen/a.txt','vals']);
 assert.deepEqual(runs,['json data/a.json > gen/a.h','conv a data/a.json > gen/a.txt','echo one hi 2 no a.o > vals.txt']);
});
test('make: command-line variables win, recursive make and errors',async()=>{
 const files=new Map([['Makefile','CC = gcc\nall:\n\t$(CC) x > o1\n\t$(MAKE) -C sub V=2\n'],['sub/Makefile','V ?= 1\nall:\n\tsub $(V) $(CC) > s1\n'],['bad/Makefile','all: missing.c\n\tx\n']]);
 const {h,runs}=host(files);const mk=new Make(h,{vars:{CC:'wasm-cc'}});mk.include('Makefile');await mk.build([]);
 assert.deepEqual(runs,['wasm-cc x > o1','sub 2 wasm-cc > s1']);
 const bad=new Make(h,{cwd:'bad'});bad.include('Makefile');await assert.rejects(bad.build([]),/no rule to make target 'missing.c'/);
});
