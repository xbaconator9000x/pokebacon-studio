// Public source-project API. Existing callers retain their imports while the
// GBA implementation is owned by a platform runtime.
import { resolveSourceRuntime } from './platform-runtime.js';
export { sourceDigest, makeSourceSettings, validateSourceSettings, sourceChanges } from './gba-source-project.js';
import { sourceDigest, makeSourceSettings } from './gba-source-project.js';
import { normalizeSource, SOURCE_LIMIT } from './source-archive.js';
import { detectSourceEngine } from './source-features.js';
import { makeZip, makeZipAsync } from './zip.js';
export function sourceInventory(files, engine = detectSourceEngine(files)) {
  return resolveSourceRuntime(engine).inspect(files);
}
export function prepareSourceExport(original, settings, project, options = {}) {
  return resolveSourceRuntime(settings?.engine).export(original, settings, project, options);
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
// Original source backups have the exact original attachment digest and no
// queued changes, report, or injected editor metadata.
export async function backupOriginalSource(files,settings,{progress=()=>{}}={}){
  await verifyStoredSource({id:settings.archiveId,entries:[...files]},settings);
  const entries=[...files],total=entries.reduce((n,[p,b])=>n+b.length+76+2*new TextEncoder().encode(p).length,22);
  const zip=total>32*1024*1024?await makeZipAsync(entries,{progress}):makeZip(entries);
  if(zip.size>SOURCE_LIMIT)throw Error('Original source backup exceeds the supported ZIP limit. Keep your original source folder or ZIP.');
  return zip;
}
