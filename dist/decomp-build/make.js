// A small GNU make for decomp projects, written for a browser build with no native tools.
// It covers what pret-style Makefiles use: recursive and simple variables, += ?= :=,
// define/endef, conditionals, include, $(eval), $(call), the common text functions,
// explicit, pattern and static pattern rules, order-only prerequisites, target-specific
// variables, .PHONY, .SECONDEXPANSION and recursive $(MAKE) -C. File times are a logical
// clock kept by the host. Recipes run through a host-supplied shell.
//
// host = {
//   exists(path) -> bool, mtime(path) -> number|undefined, list() -> iterable of file paths,
//   readText(path) -> string|null, shell(cmd, cwd) -> string ($(shell)),
//   run(line, cwd) -> Promise<{code, log}> (recipe lines), log(msg)
// }

export class Make {
  constructor(host, { cwd = '', vars = {}, goals = [] } = {}) {
    this.h = host; this.cwd = cwd;
    this.vars = new Map();        // name -> {flavor:'simple'|'recursive', value, origin}
    this.cmdVars = new Set(Object.keys(vars));
    for (const [k, v] of Object.entries(vars)) this.vars.set(k, { flavor: 'simple', value: v, origin: 'command line' });
    this.set('MAKE', 'make', 'default'); this.set('CURDIR', '/' + cwd, 'default');
    this.set('MAKECMDGOALS', goals.join(' '), 'default'); this.set('SHELL', '/bin/sh', 'default');
    this.goals = goals;
    this.rules = new Map();       // target -> {prereqs:[], orderOnly:[], recipe:[]|null, vars:Map}
    this.patterns = [];           // {target, prereqs, orderOnly, recipe}
    this.targetVars = new Map();  // target -> [{name, op, value}]
    this.phony = new Set(); this.secondExpansion = false; this.defaultGoal = null;
    this.ran = 0; this.updated = new Map(); this.stats = { recipes: 0 };
    this.includes = []; this.deferMissing = true;
  }
  set(name, value, origin = 'file', flavor = 'simple') { this.vars.set(name, { flavor, value, origin }); }
  p(path) { // path relative to project root from this make's cwd
    const parts = []; for (const s of ((this.cwd ? this.cwd + '/' : '') + path).split('/')) { if (!s || s === '.') continue; if (s === '..') parts.pop(); else parts.push(s); } return parts.join('/');
  }

  // ---------- expansion ----------
  lookup(name, ctx) {
    if (ctx && ctx.auto && name in ctx.auto) return ctx.auto[name];
    if (ctx && ctx.locals && ctx.locals.has(name)) { const v = ctx.locals.get(name); return v.flavor === 'recursive' ? this.expand(v.value, ctx) : v.value; }
    const v = this.vars.get(name);
    if (!v) { if (/^\d+$/.test(name)) return ''; return ''; }
    return v.flavor === 'recursive' ? this.expand(v.value, ctx) : v.value;
  }
  expand(s, ctx) {
    if (s == null) return '';
    if (s.indexOf('$') < 0) return s;
    let out = '', i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c !== '$') { const j = s.indexOf('$', i); out += j < 0 ? s.slice(i) : s.slice(i, j); i = j < 0 ? s.length : j; continue; }
      const n = s[i + 1];
      if (n === '$') { out += '$'; i += 2; continue; }
      if (n === '(' || n === '{') {
        const close = n === '(' ? ')' : '}';
        let depth = 1, j = i + 2;
        while (j < s.length && depth) { if (s[j] === n) depth++; else if (s[j] === close) depth--; if (depth) j++; }
        const inner = s.slice(i + 2, j); i = j + 1;
        out += this.ref(inner, ctx); continue;
      }
      if (n === undefined) { i++; continue; }
      out += this.lookup(n, ctx); i += 2;
    }
    return out;
  }
  ref(inner, ctx) {
    const m = /^([a-z-]+)[ \t]+([\s\S]*)$/.exec(inner);
    if (m && FUNCS[m[1]]) return FUNCS[m[1]].call(this, m[2], ctx);
    if (m && m[1] === 'call') return this.call(m[2], ctx);
    // substitution reference $(VAR:a=b)
    const sr = /^([^:]+):([^=]*)=(.*)$/.exec(inner);
    if (sr && !/[$(]/.test(sr[1])) { const val = this.lookup(sr[1], ctx), f = this.expand(sr[2], ctx), r = this.expand(sr[3], ctx); const from = f.includes('%') ? f : '%' + f, to = r.includes('%') ? r : '%' + r; return words(val).map(w => patsubstWord(from, to, w)).join(' '); }
    const name = this.expand(inner, ctx);
    if (ctx && ctx.auto && /^[@<^*?|+][DF]$/.test(name)) { const v = ctx.auto[name[0]] ?? ''; return words(v).map(w => name[1] === 'D' ? (w.includes('/') ? w.slice(0, w.lastIndexOf('/')) : '.') : w.slice(w.lastIndexOf('/') + 1)).join(' '); }
    return this.lookup(name, ctx);
  }
  args(text, ctx, n) { // split function arguments at top-level commas (first n-1 commas)
    const out = []; let depth = 0, cur = '';
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '(' || c === '{') depth++; else if (c === ')' || c === '}') depth--;
      if (c === ',' && depth === 0 && (!n || out.length < n - 1)) { out.push(cur); cur = ''; continue; }
      cur += c;
    }
    out.push(cur); return out;
  }
  call(text, ctx) {
    const a = this.args(text, ctx).map(x => this.expand(x, ctx));
    const name = a[0].trim(); const locals = new Map();
    a.forEach((v, i) => locals.set(String(i), { flavor: 'simple', value: v }));
    for (let i = a.length; i < 10; i++) locals.set(String(i), { flavor: 'simple', value: '' });
    const v = this.vars.get(name); if (!v) return '';
    return this.expand(v.value, { ...(ctx || {}), locals });
  }

  // ---------- parsing ----------
  include(path) {
    const t = this.h.readText(this.p(path)); if (t == null) throw new Error('make: cannot include ' + path);
    this.parse(t, path);
  }
  parse(text, file = '<text>') {
    const raw = text.split('\n'); const lines = [];
    for (let i = 0; i < raw.length; i++) { // join continuation lines, keep recipe lines as-is
      let l = raw[i];
      while (/\\$/.test(l) && i + 1 < raw.length) { l = l.slice(0, -1) + (l.startsWith('\t') ? '\\\n' : ' ') + (l.startsWith('\t') ? raw[++i] : raw[++i].replace(/^\s+/, '')); }
      lines.push(l);
    }
    const cond = []; // stack of {active, taken, parentActive}
    const active = () => cond.every(c => c.active);
    let lastRule = null, define = null;
    for (let li = 0; li < lines.length; li++) {
      let line = lines[li];
      if (define) {
        if (/^\s*endef\b/.test(line)) { if (active()) { const body = define.lines.join('\n'); this.assign(define.name, define.op, body, define.override); } define = null; } else define.lines.push(line);
        continue;
      }
      if (line.startsWith('\t') && lastRule) { if (active()) lastRule.recipe.push(line.slice(1)); continue; }
      const stripped = stripComment(line);
      const t = stripped.trim();
      if (!t) { continue; }
      const kw = /^(ifeq|ifneq|ifdef|ifndef|else|endif)\b\s*(.*)$/.exec(t);
      if (kw) {
        const [, k, rest] = kw;
        if (k === 'endif') { cond.pop(); continue; }
        if (k === 'else') {
          const c = cond[cond.length - 1];
          if (rest) { const ok = !c.taken && this.test(rest); c.active = ok; if (ok) c.taken = true; }
          else { c.active = !c.taken; c.taken = true; }
          continue;
        }
        const parent = active();
        const ok = parent ? this.test(t) : false;
        cond.push({ active: ok, taken: ok }); continue;
      }
      if (!active()) continue;
      const def = /^(override\s+)?define\s+(\S+)\s*(=|:=|::=|\+=|\?=)?\s*$/.exec(t);
      if (def) { define = { name: def[2], op: def[3] || '=', override: !!def[1], lines: [] }; continue; }
      const inc = /^(-|s)?include\s+(.+)$/.exec(t);
      if (inc) { for (const f of words(this.expand(inc[2]))) { this.includes.push({ path: f, optional: !!inc[1] }); try { this.include(f); } catch (e) { if (!inc[1] && !this.deferMissing) throw e; } } lastRule = null; continue; }
      if (/^(export|unexport|vpath)\b/.test(t) && !/^export\s+\S+\s*(=|:=|\+=|\?=)/.test(t)) continue;
      const asg = /^(override\s+|export\s+)?([^\s:#=+?!]+)\s*(=|:=|::=|\+=|\?=|!=)\s*(.*)$/.exec(stripped.replace(/^\s+/, ''));
      if (asg) {
        this.assign(this.expand(asg[2]).trim(), asg[3], asg[4].replace(/\s+$/, ''), /override/.test(asg[1] || '')); lastRule = null; continue;
      }
      // a line that is only a function call (e.g. $(eval ...), $(info ...))
      const colonIdx = findRuleColon(stripped);
      if (colonIdx < 0) { const r = this.expand(t); if (r.trim()) throw new Error(`make: ${file}: missing separator: ${t.slice(0, 80)}`); lastRule = null; continue; }
      lastRule = this.rule(stripped, colonIdx);
    }
  }
  test(t) {
    const m = /^(ifeq|ifneq|else\s+ifeq|else\s+ifneq|ifdef|ifndef|else\s+ifdef|else\s+ifndef)\s*([\s\S]*)$/.exec(t.trim());
    const k = m[1].replace(/^else\s+/, ''), rest = m[2].trim();
    if (k === 'ifdef' || k === 'ifndef') { const name = this.expand(rest).trim(); const v = this.vars.get(name); const def = !!(v && v.value !== ''); return k === 'ifdef' ? def : !def; }
    let a, b;
    if (rest.startsWith('(')) { const inner = rest.slice(1, rest.lastIndexOf(')')); [a, b] = this.args(inner, null, 2); }
    else { const q = /^(["'])(.*?)\1\s+(["'])(.*?)\3$/.exec(rest); a = q[2]; b = q[4]; }
    const eq = this.expand(a).trim() === this.expand(b).trim();
    return k === 'ifeq' ? eq : !eq;
  }
  assign(name, op, value, override = false, into = this.vars) {
    if (into === this.vars && this.cmdVars.has(name) && !override) return;
    const cur = into.get(name);
    if (op === '?=') { if (cur) return; into.set(name, { flavor: 'recursive', value, origin: 'file' }); return; }
    if (op === ':=' || op === '::=') { into.set(name, { flavor: 'simple', value: this.expand(value), origin: 'file' }); return; }
    if (op === '+=') {
      if (!cur && into !== this.vars && this.vars.has(name)) { const g = this.vars.get(name); into.set(name, { ...g, value: g.value ? g.value + ' ' + (g.flavor === 'simple' ? this.expand(value) : value) : value }); return; }
      if (!cur) { into.set(name, { flavor: 'recursive', value, origin: 'file' }); return; }
      const add = cur.flavor === 'simple' ? this.expand(value) : value;
      into.set(name, { ...cur, value: cur.value ? cur.value + ' ' + add : add }); return;
    }
    if (op === '!=') { into.set(name, { flavor: 'simple', value: this.h.shell(this.expand(value), this.cwd).replace(/\n/g, ' ').trim(), origin: 'file' }); return; }
    into.set(name, { flavor: 'recursive', value, origin: 'file' });
  }
  rule(line, colon) {
    let left = line.slice(0, colon), right = line.slice(colon + 1);
    if (right.startsWith(':')) right = right.slice(1);
    let inlineRecipe = null;
    const semi = findTopSemicolon(right); if (semi >= 0) { inlineRecipe = right.slice(semi + 1).trim(); right = right.slice(0, semi); }
    const targets = words(this.expand(left));
    // target-specific variable
    const tv = /^\s*(override\s+|export\s+)?([^\s:#=+?]+)\s*(=|:=|\+=|\?=)\s*(.*)$/.exec(right);
    if (tv) { for (const t of targets) { if (!this.targetVars.has(t)) this.targetVars.set(t, []); this.targetVars.get(t).push({ name: tv[2], op: tv[3], value: tv[4] }); } return null; }
    // static pattern rule: targets: target-pattern: prereq-patterns
    let staticPat = null;
    const c2 = findRuleColon(right);
    if (c2 >= 0) { staticPat = this.expand(right.slice(0, c2)).trim(); right = right.slice(c2 + 1); }
    const expRight = this.secondExpansion ? right : this.expand(right);
    const firstPass = this.secondExpansion ? this.expandKeepingSecond(right) : expRight;
    const bar = firstPass.indexOf('|');
    const pre = bar >= 0 ? firstPass.slice(0, bar) : firstPass, oo = bar >= 0 ? firstPass.slice(bar + 1) : '';
    const recipe = inlineRecipe != null ? [inlineRecipe] : [];
    const shared = { recipe, hasRecipe: inlineRecipe != null };
    const record = { recipe };
    for (const t of targets) {
      if (t === '.PHONY') { words(pre).forEach(x => this.phony.add(x)); continue; }
      if (t === '.SECONDEXPANSION') { this.secondExpansion = true; continue; }
      if (t === '.SUFFIXES' && !words(pre).length) { this.noSuffixes = true; continue; }
      if (t === '.SECONDARY' && !words(pre).length) { this.allSecondary = true; continue; }
      if (t.startsWith('.') && /^\.[A-Z_]+$/.test(t)) continue;
      if (!this.defaultGoal && !t.includes('%') && !t.startsWith('.')) this.defaultGoal = t;
      if (staticPat) {
        const stem = matchPattern(staticPat, t); if (stem == null) continue;
        const pr = words(pre).map(x => x.replace('%', stem)), oor = words(oo).map(x => x.replace('%', stem));
        this.addRule(t, pr, oor, shared, stem);
      } else if (t.includes('%')) {
        this.patterns.push({ target: t, prereqs: words(pre), orderOnly: words(oo), shared });
      } else this.addRule(t, words(pre), words(oo), shared, null);
    }
    return { get recipe() { return { push: l => { shared.recipe.push(l); shared.hasRecipe = true; } }; } };
  }
  expandKeepingSecond(s) { // first expansion when .SECONDEXPANSION is on: $$ survives as $ for later
    return this.expand(s);
  }
  addRule(t, prereqs, orderOnly, shared, stem) {
    let r = this.rules.get(t);
    if (!r) {
      // a target can be named by several rules; the recipe comes from whichever has one, and
      // recipe lines arrive after the rule line, so keep every candidate and decide later
      r = { prereqs: [], orderOnly: [], cands: [], stem: null, get shared() { let last = null; for (const c of this.cands) if (c.hasRecipe || c.recipe.length) last = c; return last || this.cands[this.cands.length - 1] || null; } };
      this.rules.set(t, r);
    }
    r.prereqs.push(...prereqs); r.orderOnly.push(...orderOnly);
    if (!r.cands.includes(shared)) r.cands.push(shared);
    if (stem != null) r.stem = stem;
  }

  // ---------- building ----------
  findPattern(t, depth = 0) {
    if (depth > 4) return null;
    const cands = [];
    for (const pr of this.patterns) {
      if (!(pr.shared.hasRecipe || pr.shared.recipe.length)) continue;
      const stem = matchPattern(pr.target, t); if (stem == null) continue;
      const dir = t.includes('/') && !pr.target.includes('/') ? t.slice(0, t.lastIndexOf('/') + 1) : '';
      const sub = x => x.includes('%') ? (dir && !x.includes('/') ? dir + x.replace('%', stem.slice(dir.length)) : x.replace('%', stem)) : x;
      const prereqs = pr.prereqs.map(sub), orderOnly = pr.orderOnly.map(sub);
      cands.push({ prereqs, orderOnly, shared: pr.shared, stem });
    }
    // GNU make: first a rule whose prerequisites exist or are named targets, then one that needs chaining
    for (const c of cands) if (c.prereqs.every(p => this.h.exists(this.p(p)) || this.rules.has(p))) return c;
    for (const c of cands) if (c.prereqs.every(p => this.h.exists(this.p(p)) || this.rules.has(p) || this.findPattern(p, depth + 1))) return c;
    return null;
  }
  ruleFor(t) {
    const r = this.rules.get(t);
    if (r && r.shared && (r.shared.hasRecipe || r.shared.recipe.length)) return r;
    const pat = this.findPattern(t);
    // the pattern rule's prerequisites come first, so $< is the source the pattern matched
    if (pat) return { prereqs: [...pat.prereqs, ...(r?.prereqs || [])], orderOnly: [...pat.orderOnly, ...(r?.orderOnly || [])], shared: pat.shared, stem: pat.stem };
    return r || null;
  }
  async update(t, stack = new Set()) {
    if (this.updated.has(t)) return this.updated.get(t);
    if (stack.has(t)) return this.h.mtime(this.p(t)) ?? 0;
    stack.add(t);
    const r = this.ruleFor(t);
    const exists = this.h.exists(this.p(t));
    if (!r) {
      // with a bare .SECONDARY:, GNU make lets an existing target keep a prerequisite that is
      // gone and has no rule (pokefirered's graphics/unused frames)
      if (!exists && !this.phony.has(t)) { if (this.allSecondary && stack.size > 1 && this.h.exists(this.p([...stack][stack.size - 2]))) { this.updated.set(t, -1); stack.delete(t); return -1; } throw new Error(`make: no rule to make target '${t}'`); }
      const m = this.h.mtime(this.p(t)) ?? 0; this.updated.set(t, m); return m;
    }
    let prereqs = r.prereqs, orderOnly = r.orderOnly;
    let stem = r.stem;
    if (stem == null && !this.noSuffixes) { const m = /^(.*)(\.[A-Za-z0-9]+)$/.exec(t); if (m && SUFFIXES.has(m[2])) stem = m[1]; }
    const auto0 = { '@': t, '*': stem ?? '' };
    if (this.secondExpansion) {
      const ctx = { auto: auto0 };
      prereqs = prereqs.flatMap(x => x.includes('$') ? words(this.expand(x, ctx)) : [x]);
      orderOnly = orderOnly.flatMap(x => x.includes('$') ? words(this.expand(x, ctx)) : [x]);
    }
    let newest = 0; const newer = [];
    const own = this.h.mtime(this.p(t));
    for (const pq of prereqs) { const m = await this.update(pq, stack); if (m > newest) newest = m; if (own == null || m > own) newer.push(pq); }
    for (const pq of orderOnly) { if (!this.h.exists(this.p(pq))) await this.update(pq, stack); }
    const hasRecipe = r.shared && (r.shared.hasRecipe || r.shared.recipe.length);
    const need = this.phony.has(t) || !exists || newest > (own ?? -1);
    let result;
    if (need && hasRecipe) {
      const uniq = [...new Set(prereqs)];
      const auto = { '@': t, '<': prereqs[0] ?? '', '^': uniq.join(' '), '+': prereqs.join(' '), '?': [...new Set(newer)].join(' '), '|': [...new Set(orderOnly)].join(' '), '*': stem ?? '' };
      const locals = new Map();
      for (const v of this.targetVars.get(t) || []) this.assign(v.name, v.op, v.value, false, locals);
      const ctx = { auto, locals };
      const frame=this.h.beginTarget?.();let committed=false;
      try {
      for (const rl of r.shared.recipe) {
        let line = this.expand(rl, ctx);
        for (const sub of line.split('\\\n').join('').split('\n')) {
          let l = sub.trim(); let ignore = false;
          while (/^[@+-]/.test(l)) { if (l[0] === '-') ignore = true; l = l.slice(1).trim(); }
          if (!l) continue;
          const res = await this.runLine(l);
          if(res.code&&ignore)this.h.checkpointTaint?.('ignored recipe failure');
          if (res.code && !ignore) throw new Error(`make: *** [${t}] Error ${res.code}\n${res.log || ''}`);
        }
      }
      committed=true;
      }finally{if(frame!==undefined)this.h.finishTarget(frame,committed);}
      if(committed&&this.h.afterTarget)await this.h.afterTarget();
      this.stats.recipes++;
      result = this.h.mtime(this.p(t)) ?? this.h.now();
    } else if (need && !hasRecipe) {
      // no recipe: the target counts as changed when any prerequisite was remade
      result = Math.max(own ?? 0, newest);
    } else result = own ?? 0;
    this.updated.set(t, result); stack.delete(t);
    return result;
  }
  async runLine(l) {
    const sub = /^(?:cd\s+(\S+)\s*&&\s*)?(?:\S*\/)?make\b(.*)$/.exec(l);
    if (sub && /(^|\s)-C\s/.test(sub[2] + ' ') || (sub && /\s-f\s/.test(' ' + sub[2]))) {
      const a = tokenizeArgs(sub[2]); let dir = sub[1] || '', file = 'Makefile'; const vars = {}, goals = [];
      for (let i = 0; i < a.length; i++) { if (a[i] === '-C') dir = (dir ? dir + '/' : '') + a[++i]; else if (a[i] === '-f') file = a[++i]; else if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(a[i])) { const k = a[i].indexOf('='); vars[a[i].slice(0, k)] = a[i].slice(k + 1); } else if (!a[i].startsWith('-')) goals.push(a[i]); }
      for (const k of this.cmdVars) if (!(k in vars)) vars[k] = this.vars.get(k).value;
      const child = new Make(this.h, { cwd: this.p(dir), vars, goals });
      child.include(file);
      await child.build(goals);
      this.stats.recipes += child.stats.recipes;
      return { code: 0 };
    }
    return this.h.run(l, this.cwd);
  }
  // GNU make "remaking makefiles": included files that have rules (dependency .d files) are
  // brought up to date first; when any of them changed, the caller reads everything again.
  async remakeMakefiles() {
    let remade = false;
    for (const { path, optional } of this.includes) {
      if (this.phony.has(path) || !this.ruleFor(path)) { if (!optional && !this.h.exists(this.p(path))) throw new Error(`make: ${path}: No such file or directory`); continue; }
      const before = this.h.mtime(this.p(path));
      try { await this.update(path); } catch (e) { if (!optional) throw e; this.h.checkpointTaint?.('optional include failure'); continue; }
      if (this.h.mtime(this.p(path)) !== before) remade = true;
    }
    return remade;
  }
  async build(goals = this.goals) {
    const list = goals.length ? goals : [this.vars.get('.DEFAULT_GOAL')?.value || this.defaultGoal];
    for (const g of list) await this.update(g);
  }
}

// ---------- helpers ----------
const SUFFIXES = new Set(['.out','.a','.ln','.o','.c','.cc','.C','.cpp','.p','.f','.F','.m','.r','.y','.l','.ym','.lm','.s','.S','.mod','.sym','.def','.h','.info','.dvi','.tex','.texinfo','.texi','.txinfo','.w','.ch','.web','.sh','.elc','.el']);
function words(s) { return String(s).split(/\s+/).filter(Boolean); }
function stripComment(l) { let out = '', depth = 0; for (let i = 0; i < l.length; i++) { const c = l[i]; if (c === '\\' && l[i + 1] === '#') { out += '#'; i++; continue; } if (c === '(' || c === '{') depth++; else if (c === ')' || c === '}') depth--; if (c === '#' && depth <= 0) break; out += c; } return out; }
function findRuleColon(s) { let depth = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '(' || c === '{') depth++; else if (c === ')' || c === '}') depth--; else if (c === ':' && depth === 0) { if (s[i + 1] === '=' || (s[i + 1] === ':' && s[i + 2] === '=')) return -1; if (/^[A-Za-z]$/.test(s[i - 1] || '') && (s[i + 1] === '\\' || s[i + 1] === '/') ) continue; return i; } else if (c === '=' && depth === 0) return -1; } return -1; }
function findTopSemicolon(s) { let depth = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '(' || c === '{') depth++; else if (c === ')' || c === '}') depth--; else if (c === ';' && depth === 0) return i; } return -1; }
function matchPattern(pat, w) { const k = pat.indexOf('%'); if (k < 0) return pat === w ? '' : null; const a = pat.slice(0, k), b = pat.slice(k + 1); if (w.length >= a.length + b.length && w.startsWith(a) && w.endsWith(b)) return w.slice(a.length, w.length - b.length); return null; }
function patsubstWord(from, to, w) { const s = matchPattern(from, w); if (s == null) return w; return to.includes('%') ? to.replace('%', s) : to; }
function tokenizeArgs(s) { const out = []; let cur = null; for (let i = 0; i < s.length; i++) { const c = s[i]; if (/\s/.test(c)) { if (cur !== null) out.push(cur); cur = null; continue; } if (c === '"' || c === "'") { const j = s.indexOf(c, i + 1); cur = (cur ?? '') + s.slice(i + 1, j); i = j; continue; } cur = (cur ?? '') + c; } if (cur !== null) out.push(cur); return out; }
function globRe(p) { return new RegExp('^' + p.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\?/g, '[^/]')).join('[^/]*') + '$'); }

const FUNCS = {
  subst(t, c) { const [a, b, x] = this.args(t, c, 3).map(v => this.expand(v, c)); return a ? x.split(a).join(b) : x; },
  patsubst(t, c) { const [a, b, x] = this.args(t, c, 3).map(v => this.expand(v, c)); return words(x).map(w => patsubstWord(a.trim(), b.trim(), w)).join(' '); },
  strip(t, c) { return words(this.expand(t, c)).join(' '); },
  findstring(t, c) { const [a, x] = this.args(t, c, 2).map(v => this.expand(v, c)); return x.includes(a) ? a : ''; },
  filter(t, c) { const [p, x] = this.args(t, c, 2).map(v => this.expand(v, c)); const ps = words(p); return words(x).filter(w => ps.some(q => matchPattern(q, w) != null)).join(' '); },
  'filter-out'(t, c) { const [p, x] = this.args(t, c, 2).map(v => this.expand(v, c)); const ps = words(p); return words(x).filter(w => !ps.some(q => matchPattern(q, w) != null)).join(' '); },
  sort(t, c) { return [...new Set(words(this.expand(t, c)))].sort().join(' '); },
  word(t, c) { const [n, x] = this.args(t, c, 2).map(v => this.expand(v, c)); return words(x)[+n - 1] || ''; },
  words(t, c) { return String(words(this.expand(t, c)).length); },
  wordlist(t, c) { const [s, e, x] = this.args(t, c, 3).map(v => this.expand(v, c)); return words(x).slice(+s - 1, +e).join(' '); },
  firstword(t, c) { return words(this.expand(t, c))[0] || ''; },
  lastword(t, c) { const w = words(this.expand(t, c)); return w[w.length - 1] || ''; },
  dir(t, c) { return words(this.expand(t, c)).map(w => w.includes('/') ? w.slice(0, w.lastIndexOf('/') + 1) : './').join(' '); },
  notdir(t, c) { return words(this.expand(t, c)).map(w => w.slice(w.lastIndexOf('/') + 1)).join(' '); },
  suffix(t, c) { return words(this.expand(t, c)).map(w => { const b = w.slice(w.lastIndexOf('/') + 1), k = b.lastIndexOf('.'); return k >= 0 ? b.slice(k) : ''; }).filter(Boolean).join(' '); },
  basename(t, c) { return words(this.expand(t, c)).map(w => { const k = w.lastIndexOf('.'), s = w.lastIndexOf('/'); return k > s ? w.slice(0, k) : w; }).join(' '); },
  addsuffix(t, c) { const [s, x] = this.args(t, c, 2).map(v => this.expand(v, c)); return words(x).map(w => w + s).join(' '); },
  addprefix(t, c) { const [s, x] = this.args(t, c, 2).map(v => this.expand(v, c)); return words(x).map(w => s + w).join(' '); },
  join(t, c) { const [a, b] = this.args(t, c, 2).map(v => words(this.expand(v, c))); const n = Math.max(a.length, b.length), o = []; for (let i = 0; i < n; i++) o.push((a[i] || '') + (b[i] || '')); return o.join(' '); },
  wildcard(t, c) {
    const out = [];
    const all = this._all || (this._all = [...this.h.list()]);
    for (const pat of words(this.expand(t, c))) {
      const full = this.p(pat), pre = this.cwd ? this.cwd + '/' : '';
      if (!/[*?[]/.test(pat)) { if (this.h.exists(full)) out.push(pat); continue; }
      const re = globRe(full); const hits = all.filter(f => re.test(f)).sort();
      for (const h of hits) out.push(pre && h.startsWith(pre) ? h.slice(pre.length) : h);
    }
    return out.join(' ');
  },
  realpath(t, c) { return words(this.expand(t, c)).map(w => this.p(w)).join(' '); },
  abspath(t, c) { return words(this.expand(t, c)).map(w => '/' + this.p(w)).join(' '); },
  if(t, c) { const [a, b, e] = this.args(t, c, 3); return this.expand(a, c).trim() ? this.expand(b, c) : this.expand(e ?? '', c); },
  or(t, c) { for (const a of this.args(t, c)) { const v = this.expand(a, c).trim(); if (v) return v; } return ''; },
  and(t, c) { let v = ''; for (const a of this.args(t, c)) { v = this.expand(a, c).trim(); if (!v) return ''; } return v; },
  foreach(t, c) {
    const [n, l, body] = this.args(t, c, 3); const name = this.expand(n, c).trim();
    return words(this.expand(l, c)).map(w => { const locals = new Map(c?.locals || []); locals.set(name, { flavor: 'simple', value: w }); return this.expand(body, { ...(c || {}), locals }); }).join(' ');
  },
  eval(t, c) { this.parse(this.expand(t, c), '<eval>'); return ''; },
  shell(t, c) { return this.h.shell(this.expand(t, c), this.cwd).replace(/\n+$/, '').replace(/\n/g, ' '); },
  info(t, c) { this.h.log(this.expand(t, c)); return ''; },
  warning(t, c) { this.h.log('warning: ' + this.expand(t, c)); return ''; },
  error(t, c) { throw new Error('make: ' + this.expand(t, c)); },
  origin(t, c) { const v = this.vars.get(this.expand(t, c).trim()); return v ? v.origin : 'undefined'; },
  value(t, c) { return this.vars.get(this.expand(t, c).trim())?.value || ''; },
  flavor(t, c) { const v = this.vars.get(this.expand(t, c).trim()); return v ? v.flavor : 'undefined'; },
};
