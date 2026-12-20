import test from 'node:test';
import assert from 'node:assert/strict';
import {libraryPacks,libraryRows} from '../dist/sprite-library.js';

test('library uses natural ordering, keeps same-name games distinct and supports explicit game + sprite IDs',()=>{
 const make=(id,name,nums)=>({id,name,people:[],pokemon:[],trainers:nums.map(id=>({id,name:'Trainer '+id}))});
 const a=make('aaaaaaaa0','Johtó',[20,2,1,10]);
 const b=make('bbbbbbbb0','JOHTO',[2]);
 const c=make('cccccccc0','Hoenn',[2,1]);
 const packs=[a,b,c];
 const options={trainers:true};
 assert.deepEqual(libraryPacks(packs).map(x=>x.label),['Johtó (aaaaaaaa)','JOHTO (bbbbbbbb)','Hoenn']);
 assert.deepEqual(libraryRows(packs,{...options,source:a.id}).map(x=>x.row.id),[1,2,10,20]);
 assert.deepEqual(libraryRows(packs,{...options,query:'  johto   #2  '}).map(x=>x.sourceId),[a.id,b.id]);
 assert.deepEqual(libraryRows(packs,{...options,query:'bbbbbbbb #2'}).map(x=>x.sourceId),[b.id]);
 assert.deepEqual(libraryRows(packs,{...options,query:'2'}).map(x=>x.row.id),[2,2,2]);
 assert.deepEqual(libraryRows(packs,{...options,query:'johto #999'}),[]);
 assert.equal(a.name,'Johtó');
});
