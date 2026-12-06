'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {resetFields,changedPages}=require('../src/renderer/settings-layout-preview');
const fields=new Map([['grid','grid'],['rain-speed','background'],['window-zone-enabled','scale-zone'],['edge-zone-enabled','edge-zone'],['zone-left','edge-zone'],['zone-right','edge-zone'],['layout-all-displays','layout'],['dock','dock']]);
test('Smart Control Center keeps changes scoped to their canonical settings fields',()=>{
 const dirty=new Set(['grid','zone-left','zone-right','dock']);
 assert.deepEqual([...changedPages(fields,id=>dirty.has(id))],[['grid',1],['edge-zone',2],['dock',1]]);
 dirty.delete('grid');assert.equal(changedPages(fields,id=>dirty.has(id)).has('grid'),false);
 assert.deepEqual(resetFields('grid',fields),['grid']);assert.deepEqual(resetFields('theme-library',fields),[]);
 assert.deepEqual(resetFields('background',fields),['rain-speed']);
});
test('shared zone reset covers both zones and monitor scope but never grid or dock',()=>{
 const expected=['window-zone-enabled','edge-zone-enabled','zone-left','zone-right','layout-all-displays'];
 for(const page of ['layout','scale-zone','edge-zone'])assert.deepEqual(resetFields(page,fields),expected);
 assert.deepEqual(resetFields('dock',fields),['dock']);
});
