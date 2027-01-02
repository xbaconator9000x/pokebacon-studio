// Public source-project API. Existing callers retain their imports while the
// GBA implementation is owned by a platform runtime.
import {applyNativeRoomTransfers} from './source-native-room-transfer.js';
import {sourceCanvasSettings} from './source-canvas-map.js';
import { resolveSourceRuntime } from './platform-runtime.js';
export { sourceDigest, makeSourceSettings, validateSourceSettings, sourceChanges } from './gba-source-project.js';
import { sourceDigest, makeSourceSettings } from './gba-source-project.js';
import { normalizeSource, sourcePath, SOURCE_LIMIT } from './source-archive.js';
import { detectSourceEngine } from './source-features.js';
import { makeZip, makeZipAsync } from './zip.js';
import {prepareNativeMapPlan} from './source-native-map-plan.js';
import {applyPorymapConfig,applySourceMapEdits,applySourcePaletteEdits,applySourceBvdEdits} from './decomp-project.js';
import {applySourceMapAdditions} from './source-map-additions.js';
export function sourceInventory(files, engine = detectSourceEngine(files)) {
  return resolveSourceRuntime(engine).inspect(files);
}
export function prepareSourceExport(original, settings, project, options = {}) {
  const projected=applyNativeRoomTransfers(original,settings);const planned=sourceCanvasSettings(projected,settings,project);return resolveSourceRuntime(planned?.engine).export(original, planned, project, options);
}
// Source export is synchronous for existing workflows. Native art plans need
// an explicit async review on the effective attached source, with that plan
// omitted, before the normal immutable export can apply it.
export async function prepareSourceNativeMapPlans(original,settings,project,options={}){
 const plans=settings?.sourceMapAdditions?.nativePlans;if(!plans?.length)return;
 if(!Array.isArray(plans)||plans.length!==1)throw Error('Only one reviewed native map conversion is supported.');
 const without={...settings,sourceMapAdditions:{...settings.sourceMapAdditions,nativePlans:[]}};
 // Only materialise the bounded map stage, not a second whole source report
 // or editor-project serialization. Final synchronous export still rechecks
 // exact source/bank CRCs and refuses conflicting intervening edits.
 const projected=applyNativeRoomTransfers(original,without),planned=sourceCanvasSettings(projected,without,project);let effective=applyPorymapConfig(projected,planned);effective=applySourceMapEdits(effective,planned).files;effective=applySourcePaletteEdits(effective,planned).files;effective=applySourceBvdEdits(effective,planned).files;effective=applySourceMapAdditions(effective,settings.engine,planned);
 await prepareNativeMapPlan(effective,plans[0]);
}
export async function importSourceEntries(entries, name) {
  const files = normalizeSource(entries), engine = detectSourceEngine(files);
  const runtime = resolveSourceRuntime(engine);
  const settings = makeSourceSettings(engine, 'source-' + await sourceDigest(files), name);
  return { files, settings, inventory: runtime.inspect(files) };
}

// Verify cold local source before accepting its bytes as the saved project.
export async function verifyStoredSource(record, settings) {
  if (!record || record.id !== settings.archiveId || !Array.isArray(record.entries))
    throw Error('Saved source record is missing or has the wrong identity.');
  const files = new Map(record.entries);
  if (files.size !== record.entries.length) throw Error('Duplicate saved source path.');
  const normalized=normalizeSource(files);
  if (normalized.size!==files.size || [...normalized.keys()].some(p=>!files.has(p)))
    throw Error('Saved source record has invalid paths.');
  if ('source-' + await sourceDigest(files) !== settings.archiveId || detectSourceEngine(files) !== settings.engine)
    throw Error('Saved source bytes do not match this project.');
  return { files, inventory: sourceInventory(files, settings.engine) };
}
// A late import must not replace a different project or newer queued edits.
export const sourceAttachmentScope=project=>({project,settings:project.sourceEngine,serialized:JSON.stringify(project.sourceEngine)});
export const sourceAttachmentScopeCurrent=(api,scope)=>api.project()===scope.project &&
  scope.project.sourceEngine===scope.settings && JSON.stringify(scope.project.sourceEngine)===scope.serialized;
export async function attachSourceSession(api,entries,name,{scope=sourceAttachmentScope(api.project()),confirmReplace=()=>false}={}){
  const check=()=>{if(!sourceAttachmentScopeCurrent(api,scope))throw Error('Project changed during source import. Choose the source again.');};
  check();
  const result=await importSourceEntries(entries,name);
  check();
  const same=scope.settings?.archiveId===result.settings.archiveId;
  if(same&&scope.settings.engine!==result.settings.engine)throw Error('Saved source engine differs from this archive.');
  if(scope.settings&&!same){const allowed=await confirmReplace(scope.settings,result.settings);check();if(allowed!==true)return null;}
  await api.writeSource({id:result.settings.archiveId,entries:[...result.files]});
  check();
  const settings=same?scope.settings:result.settings;
  if(!same)api.change(()=>scope.project.sourceEngine=settings);
  return {...result,settings};
}
// Both source downloads must be reimportable by the existing archive reader.
// Never silently produce a ZIP beyond its limits, including Studio's metadata.
export async function packSourceZip(files,options={}){
 if(!(files instanceof Map)||!files.size||files.size>40000)throw Error('Keep the exported source project at 1–40,000 files, including Studio metadata.');
 let total=0,storedSize=22;const encoder=new TextEncoder();
 for(const [p,b] of files){
  sourcePath(p);
  if(!(b instanceof Uint8Array)||b.length>32*1024*1024||(total+=b.length)>SOURCE_LIMIT)
   throw Error('Keep the exported source below 256 MB unpacked, with files below 32 MB.');
  storedSize+=b.length+76+2*encoder.encode(p).length;
 }
 const entries=[...files];
 const zip=storedSize>32*1024*1024||entries.length>1024
  ?await makeZipAsync(entries,{...options,compact:true}):makeZip(entries);
 if(zip.size>SOURCE_LIMIT)throw Error('Source ZIP exceeds the supported 256 MB archive limit. Reduce the source project or use its original folder.');
 return zip;
}
// Original source backups have the exact original attachment digest and no
// queued changes, report, or injected editor metadata.
export async function backupOriginalSource(files,settings,options={}){
 await verifyStoredSource({id:settings.archiveId,entries:[...files]},settings);
 return packSourceZip(files,options);
}
