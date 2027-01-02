// One reviewed movement engine extension, generated path data and existing
// directionSequenceIndex. No new RAM or save variables and no movement scripts
// are executed on every map; the ordinary native object callback owns each step.
import {sha256Small} from './sha256.js';
import {compilePatrolPath,PATROL_MOVEMENT_TYPE} from './native-patrol-format.js';
const C='src/event_object_movement.c',H='include/constants/event_object_movement.h';
export const PATROL_HEADER='src/data/object_events/pb_patrol_routes.h';
export const PATROL_REGISTRY='data/pokebacon/native-patrols.json';
const enc=new TextEncoder(),dec=new TextDecoder(),read=(f,p)=>dec.decode(f.get(p)||new Uint8Array()),fail=s=>{throw Error('NPC patrol: '+s);};
const profile={
 [C]:'3cc7971e65f39d56bf3ee561925c9c3d127008eebdb76f125f1ed630949189fe',
 [H]:'15b284b871fea83ab38cc8d38b9a981af670996a086b47a65d786e407dce75a9',
 'tools/mapjson/mapjson.cpp':'64c42e5f941b4c3a5f80388898ba3343c4b65d62a6626a1c46ec03c71098b57b',
 'include/fieldmap.h':'0fbb0758e354e23903c4ca586878914c53aeb738eea3a3244ad31e6f68646804',
 'include/global.fieldmap.h':'d29e7550fb84d6c197d359c799e35a55fd445d575a104386d099f703df1cb6a7',
 'include/constants/maps.h':'66c0f056578ba31ca0519e55e2f500aaf79bf9abb8aed0f66bf16d7e149fbae6'
};
const callback=
// generated C below is a fixed code template, not sourced from author text.
'/* PB_NATIVE_PATROL_RUNTIME_V1 */\n#include "data/object_events/pb_patrol_routes.h"\n' +
'static const struct PbPatrolRoute *FindPbPatrolRoute(const struct ObjectEvent *o)\n{\n' +
'    u8 i;\n    if (o->isPlayer || o->trainerType != TRAINER_TYPE_NONE || o->mapGroup != gSaveBlock1Ptr->location.mapGroup || o->mapNum != gSaveBlock1Ptr->location.mapNum)\n        return NULL;\n' +
'    for (i = 0; i < PB_PATROL_ROUTE_COUNT; i++)\n    {\n        const struct PbPatrolRoute *r = &sPbPatrolRoutes[i];\n' +
'        if (r->mapGroup == o->mapGroup && r->mapNum == o->mapNum && r->localId == o->localId && r->graphicsId == o->graphicsId && r->spawnX + MAP_OFFSET == o->initialCoords.x && r->spawnY + MAP_OFFSET == o->initialCoords.y)\n            return r;\n    }\n    return NULL;\n}\n' +
'static bool8 PbPatrolAtPoint(const struct ObjectEvent *o, const struct PbPatrolRoute *r, u8 i)\n{\n    return o->currentCoords.x == o->initialCoords.x + r->points[i].x && o->currentCoords.y == o->initialCoords.y + r->points[i].y;\n}\n' +
'static u8 ResolvePbPatrolIndex(const struct ObjectEvent *o, const struct PbPatrolRoute *r)\n{\n    u8 i, index = o->directionSequenceIndex, found = r->count;\n' +
'    if (index < r->count)\n    {\n        u8 previous = (index == 0) ? r->count - 1 : index - 1;\n        if (PbPatrolAtPoint(o, r, index))\n            return index;\n        if (PbPatrolAtPoint(o, r, previous))\n            return previous;\n    }\n' +
'    for (i = 0; i < r->count; i++)\n    {\n        if (!PbPatrolAtPoint(o, r, i))\n            continue;\n        if (found != r->count)\n            return r->count;\n        found = i;\n    }\n    return found;\n}\n' +
'static bool8 PbPatrolCallback(struct ObjectEvent *o, struct Sprite *sprite)\n{\n    const struct PbPatrolRoute *r;\n    u8 index, next, action;\n    s8 dx, dy;\n    enum Direction direction;\n' +
'    if (sprite->sTypeFuncId == 0)\n    {\n        ClearObjectEventMovement(o, sprite);\n        sprite->sTypeFuncId = 1;\n        return TRUE;\n    }\n' +
'    if (sprite->sTypeFuncId == 2)\n    {\n        if (ObjectEventExecSingleMovementAction(o, sprite))\n        {\n            o->singleMovementActive = FALSE;\n            sprite->sTypeFuncId = 1;\n        }\n        return FALSE;\n    }\n' +
'    r = FindPbPatrolRoute(o);\n    if (r == NULL || r->count < 2 || r->count > 64)\n        return FALSE;\n    index = ResolvePbPatrolIndex(o, r);\n    if (index >= r->count)\n        return FALSE;\n' +
'    next = (index + 1 == r->count) ? 0 : index + 1;\n    dx = r->points[next].x - r->points[index].x;\n    dy = r->points[next].y - r->points[index].y;\n' +
'    if (dx == 1 && dy == 0) direction = DIR_EAST;\n    else if (dx == -1 && dy == 0) direction = DIR_WEST;\n    else if (dx == 0 && dy == 1) direction = DIR_SOUTH;\n    else if (dx == 0 && dy == -1) direction = DIR_NORTH;\n    else return FALSE;\n' +
'    SetObjectEventDirection(o, direction);\n    if (GetCollisionInDirection(o, direction) == COLLISION_NONE)\n    {\n        action = GetWalkNormalMovementAction(direction);\n        o->directionSequenceIndex = next;\n    }\n    else\n    {\n        action = GetFaceDirectionMovementAction(direction);\n        o->directionSequenceIndex = index;\n    }\n' +
'    ObjectEventSetSingleMovement(o, sprite, action);\n    o->singleMovementActive = TRUE;\n    sprite->sTypeFuncId = 2;\n    return TRUE;\n}\n' +
'static void MovementType_PBPatrol(struct Sprite *sprite)\n{\n    UpdateObjectEventCurrentMovement(&gObjectEvents[sprite->sObjEventId], sprite, PbPatrolCallback);\n}\n/* PB_NATIVE_PATROL_RUNTIME_END */\n\n';
const patches={
 [H]:[['#define NUM_MOVEMENT_TYPES                             0x54\n','#define MOVEMENT_TYPE_PB_PATROL                        0x54\n#define NUM_MOVEMENT_TYPES                             0x55\n']],
 [C]:[
 ['static void (*const sMovementTypeCallbacks[])(struct Sprite *) =','static void MovementType_PBPatrol(struct Sprite *sprite);\n\nstatic void (*const sMovementTypeCallbacks[])(struct Sprite *) ='],
 ['    [MOVEMENT_TYPE_NONE] = MovementType_None,\n','    [MOVEMENT_TYPE_PB_PATROL] = MovementType_PBPatrol,\n    [MOVEMENT_TYPE_NONE] = MovementType_None,\n'],
 ['static const bool8 sMovementTypeHasRange[NUM_MOVEMENT_TYPES] = {\n','static const bool8 sMovementTypeHasRange[NUM_MOVEMENT_TYPES] = {\n    [MOVEMENT_TYPE_PB_PATROL] = TRUE,\n'],
 ['const u8 gInitialMovementTypeFacingDirections[NUM_MOVEMENT_TYPES] = {\n','const u8 gInitialMovementTypeFacingDirections[NUM_MOVEMENT_TYPES] = {\n    [MOVEMENT_TYPE_PB_PATROL] = DIR_SOUTH,\n'],
 ['movement_type_def(MovementType_CopyPlayer, gMovementTypeFuncs_CopyPlayer)\n',callback+'movement_type_def(MovementType_CopyPlayer, gMovementTypeFuncs_CopyPlayer)\n']
 ]};
function substitute(s,a,b){const at=s.indexOf(a);if(at<0||s.indexOf(a,at+1)!==-1)fail('The reviewed native movement code changed.');return s.slice(0,at)+b+s.slice(at+a.length);}
export function nativePatrolBaseFile(path,bytes){
 if(!(bytes instanceof Uint8Array)||!patches[path])return bytes;
 let text=dec.decode(bytes),installed=path===C?text.includes('/* PB_NATIVE_PATROL_RUNTIME_V1 */'):text.includes('#define MOVEMENT_TYPE_PB_PATROL ');
 if(!installed)return bytes;
 for(const [before,after] of [...patches[path]].reverse())text=substitute(text,after,before);
 return enc.encode(text);
}
export function assertNativePatrolProfile(files,engine){
 if(engine!=='pokeemerald'||Object.entries(profile).some(([p,h])=>!files.has(p)||sha256Small(nativePatrolBaseFile(p,files.get(p)))!==h))fail('This exact source has no reviewed drawn-patrol runtime.');
}
const mapOK=s=>typeof s==='string'&&/^[A-Za-z0-9_]{1,160}$/.test(s),idOK=s=>typeof s==='string'&&/^MAP_[A-Z0-9_]+$/.test(s);
export const patrolGraphicsOK=s=>typeof s==='string'&&(/^(?:OBJ_EVENT_GFX_(?!VAR_)[A-Z0-9_]+|OBJ_EVENT_GFX_SPECIES\([A-Z0-9_]+\)|OBJ_EVENT_GFX_MON_BASE\+SPECIES_[A-Z0-9_]+)$/.test(s));
export function validatePatrolRegistry(rows){
 if(!Array.isArray(rows)||rows.length>64)fail('Use up to 64 drawn patrols in this source.');
 const keys=new Set();
 for(const r of rows){
  if(!r||Object.keys(r).length!==5||!mapOK(r.map)||!Number.isInteger(r.index)||r.index<0||r.index>=254||!idOK(r.mapId)||typeof r.identity!=='string'||r.identity.length>4096)fail('Invalid installed patrol identity.');
  const key=r.mapId+':'+r.index;if(keys.has(key))fail('Duplicate native patrol identity.');keys.add(key);
  let row;try{row=JSON.parse(r.identity);}catch{fail('Invalid original patrol NPC.');}
  if(!row||!patrolGraphicsOK(row.graphics_id)||row.trainer_type!=='TRAINER_TYPE_NONE'||String(row.flag??'0')!=='0'||row.movement_type===PATROL_MOVEMENT_TYPE)fail('Original NPC graphics or native identity is not reviewed.');
  compilePatrolPath(r.route,row);
 }
}
export function patrolInstalledRow(record){
 const row=JSON.parse(record.identity),r=compilePatrolPath(record.route,row);
 return {...row,movement_type:PATROL_MOVEMENT_TYPE,movement_range_x:r.rx,movement_range_y:r.ry};
}
export function nativePatrolHeader(rows){
 validatePatrolRegistry(rows);
 const head='#ifndef GUARD_PB_NATIVE_PATROL_ROUTES_H\n#define GUARD_PB_NATIVE_PATROL_ROUTES_H\n\n/* Generated by PokéBacon Studio, do not edit by hand. */\nstruct PbPatrolPoint { s8 x, y; };\nstruct PbPatrolRoute { u8 mapGroup, mapNum, localId, count; s16 spawnX, spawnY; u16 graphicsId; const struct PbPatrolPoint *points; };\n';
 const arrays=rows.map((r,i)=>{const row=JSON.parse(r.identity),p=compilePatrolPath(r.route,row);return 'static const struct PbPatrolPoint sPbPatrolPoints'+i+'[] = { '+p.offsets.map(([x,y])=>'{ '+x+', '+y+' }').join(', ')+' };\n';}).join('');
 const table=rows.map((r,i)=>{const row=JSON.parse(r.identity),p=compilePatrolPath(r.route,row);return '    { MAP_GROUP('+r.mapId+'), MAP_NUM('+r.mapId+'), '+(r.index+1)+', '+p.steps+', '+row.x+', '+row.y+', '+row.graphics_id+', sPbPatrolPoints'+i+' },\n';}).join('');
 return head+arrays+'\nstatic const struct PbPatrolRoute sPbPatrolRoutes[] = {\n'+table+'    {0},\n};\n#define PB_PATROL_ROUTE_COUNT '+rows.length+'\n\n#endif\n';
}
function patched(path,base){let text=dec.decode(base);for(const [before,after] of patches[path])text=substitute(text,before,after);return enc.encode(text);}
export function readNativePatrolRegistry(files,engine){
 const hasRegistry=files.has(PATROL_REGISTRY),hasHeader=files.has(PATROL_HEADER),hasPatch=read(files,C).includes('/* PB_NATIVE_PATROL_RUNTIME_V1 */')||read(files,H).includes('#define MOVEMENT_TYPE_PB_PATROL ');
 if(!hasRegistry&&!hasHeader&&!hasPatch)return [];
 assertNativePatrolProfile(files,engine);
 if(!hasRegistry||!hasHeader||!hasPatch)fail('Installed patrol runtime or route data is incomplete.');
 let data;try{data=JSON.parse(read(files,PATROL_REGISTRY));}catch{fail('Invalid installed patrol registry.');}
 if(!data||data.version!==1||Object.keys(data).length!==2)fail('Unreviewed patrol registry.');
 validatePatrolRegistry(data.rows);
 if(read(files,PATROL_HEADER)!==nativePatrolHeader(data.rows))fail('Installed patrol route data changed outside Studio.');
 for(const p of [C,H])if(sha256Small(files.get(p))!==sha256Small(patched(p,nativePatrolBaseFile(p,files.get(p)))))fail('Installed native patrol code changed.');
 return data.rows;
}
export function writeNativePatrolRuntime(files,engine,rows){
 validatePatrolRegistry(rows);assertNativePatrolProfile(files,engine);readNativePatrolRegistry(files,engine);
 const out=new Map(files);
 if(!rows.length){for(const p of [C,H])out.set(p,nativePatrolBaseFile(p,files.get(p)));out.delete(PATROL_REGISTRY);out.delete(PATROL_HEADER);return out;}
 for(const p of [C,H])out.set(p,patched(p,nativePatrolBaseFile(p,files.get(p))));
 out.set(PATROL_HEADER,enc.encode(nativePatrolHeader(rows)));out.set(PATROL_REGISTRY,enc.encode(JSON.stringify({version:1,rows})+'\n'));
 readNativePatrolRegistry(out,engine);
 return out;
}
