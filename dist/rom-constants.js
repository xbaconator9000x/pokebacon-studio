// Named engine constants that live inside compiled code, found by matching the
// surrounding instructions rather than a fixed address. Only recognised builds
// get a constant; everything else is left alone.

import {findNationalMode,nationalModeWrites} from './native-national-mode.js';
import {findSafariSteps,safariStepWrites} from './native-safari-steps.js';
import {findSimpleFishing,simpleFishingWrites} from './native-simple-fishing.js';
import {findNumericIvEv,numericIvEvWrites} from './native-iv-ev.js';
import {findNatureColours,natureColourWrites} from './native-nature.js';
import {findBlackoutMoney,blackoutMoneyWrites} from './native-blackout-money.js';
const ADAPTERS = [{find:findBlackoutMoney,writes:blackoutMoneyWrites},{find:findNatureColours,writes:natureColourWrites},{find:findNumericIvEv,writes:numericIvEvWrites},{find:findNationalMode,writes:nationalModeWrites},{find:findSafariSteps,writes:safariStepWrites},{find:findSimpleFishing,writes:simpleFishingWrites}];

const u16 = (r, a) => r[a] | (r[a + 1] << 8);
const hex = (s) => Uint8Array.from(s.replace(/\s+/g, '').match(/../g).map((x) => parseInt(x, 16)));
function matchAt(rom, at, bytes) { if (at + bytes.length > rom.length) return false; for (let i = 0; i < bytes.length; i++) if (rom[at + i] !== bytes[i]) return false; return true; }

// pokeemerald shininess: (otId ^ personality halves) <= N-1. The standalone function keeps the number in
// `movs r3, #imm`; the compiler also inlined the same test as `cmp rN, #imm` into sprite palette, shiny
// animation and Pokémon creation code. All of them must change together.
const SHINY_BEFORE = hex('0b04 4b40 4340 0004 5840 010c');
const SHINY_AFTER = hex('0020 8b42 4041 7047');
const MIN_INLINE_SITES = 5;

function shinySites(rom) {
  const standalone = [];
  for (let at = 0; at + SHINY_BEFORE.length + 2 + SHINY_AFTER.length <= rom.length && standalone.length < 2; at += 2) {
    if (!matchAt(rom, at, SHINY_BEFORE)) continue;
    const imm = at + SHINY_BEFORE.length;
    if (rom[imm + 1] !== 0x23 || !matchAt(rom, imm + 2, SHINY_AFTER)) continue;
    standalone.push(imm);
  }
  if (standalone.length !== 1) return null;
  const value = rom[standalone[0]], inline = [];
  for (let at = 0x20; at + 2 <= Math.min(rom.length, 0x800000); at += 2) {
    const v = u16(rom, at);
    if ((v & 0xf800) !== 0x2800 || (v & 0xff) !== value) continue; // cmp rN, #value
    let lsr = false, eors = 0;
    for (let b = at - 6; b < at; b += 2) if (b >= 0 && u16(rom, b) >= 0x0c00 && u16(rom, b) <= 0x0c3f) lsr = true;
    for (let b = at - 20; b < at; b += 2) if (b >= 0 && (u16(rom, b) & 0xffc0) === 0x4040) eors++;
    if (lsr && eors >= 2) inline.push(at);
  }
  if (inline.length < MIN_INLINE_SITES) return null;
  return { value, standalone: standalone[0], inline };
}

const SHINY = {
  id: 'shiny-odds', label: 'Shiny odds', unit: 'N out of 65,536', min: 1, max: 256,
  description: 'A Pokémon is shiny when its shiny value is below N out of 65,536. Vanilla is 8 (1 in 8,192). The game stores this in 8-bit instructions, so N can be 1 to 256.',
};

export function findRomConstants(rom) {
  const out = [], s = shinySites(rom);
  if (s) out.push({ ...SHINY, address: s.standalone, sites: 1 + s.inline.length, value: s.value + 1 });
  for(const a of ADAPTERS)out.push(...a.find(rom));
  return out;
}

// Returns [{address, bytes}] writes for the requested values; throws on unknown ids or bad values.
export function romConstantWrites(rom, values) {
  const writes = [], supported = new Map(ADAPTERS.flatMap(a=>a.find(rom).map(row=>[row.id,{a,row}])));
  for (const [id, value] of Object.entries(values || {})) {
    if(supported.has(id)){
      const {a,row}=supported.get(id);
      if(!Number.isInteger(value)||value<row.min||value>row.max)throw Error(row.label+' must be a whole number from '+row.min+' to '+row.max+'.');
      writes.push(...a.writes(rom,{[id]:value}));continue;
    }
    const s = id === SHINY.id ? shinySites(rom) : null;
    if (!s) throw new Error('This ROM does not have the "' + id + '" constant, or its code was not recognised.');
    if (!Number.isInteger(value) || value < SHINY.min || value > SHINY.max) throw new Error(SHINY.label + ' must be a whole number from ' + SHINY.min + ' to ' + SHINY.max + '.');
    writes.push({ address: s.standalone, bytes: Uint8Array.of(value - 1) });
    for (const at of s.inline) writes.push({ address: at, bytes: Uint8Array.of(value - 1) });
  }
  const ranges=[];
  for(const w of writes){
    if(!Number.isInteger(w.address)||w.address<0||!(w.bytes instanceof Uint8Array)||!w.bytes.length||w.address+w.bytes.length>rom.length)throw Error('An engine setting contains an invalid native write.');
    if(ranges.some(([start,end])=>w.address<end&&w.address+w.bytes.length>start))throw Error('Two engine settings overlap. Apply only compatible settings.');
    ranges.push([w.address,w.address+w.bytes.length]);
  }
  return writes;
}

// Independent from species/table discovery; the native code guards above are
// the authority for these options. All writes are checked before committing.
export function applyRomConstants(source,values,output){
  const writes=romConstantWrites(source,values);
  for(const w of writes)if(output.bytes&&w.bytes.some((_,i)=>output.bytes[w.address+i]!==source[w.address+i]))throw Error('An engine setting conflicts with another compiled change.');
  for(const w of writes)output.write(w.address,w.bytes);
  return Object.keys(values||{}).length?['ROM constants: '+Object.keys(values).join(', ')]:[];
}
