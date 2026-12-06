'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const dashboard=require('../src/panels/hardware-dashboard'),opts=require('../src/panels/hardware-dashboard-options'),view=require('../src/panels/hardware-overview-view'),visuals=require('../touch-portal/BOCKIS-eDEX-Connect/visuals');
const {readConnectPreview}=require('../lib/connect-preview'),{snapshot}=require('../src/renderer/preset-model');
test('setup owns configuration, scan, diagnostics and help; panel is display-only',()=>{
 const panel=dashboard.markup(),setup=dashboard.setupMarkup();
 for(const field of ['data-hardware-scan','data-hardware-overview-controls','data-hardware-diagnostics-summary','data-hardware-setup-mappings','data-connect-preview-refresh','hardwareDashboard.connectHelp']){assert.ok(setup.includes(field),field);assert.ok(!panel.includes(field),field);}
 assert.match(panel,/data-hardware-overview/);assert.match(panel,/data-hardware-dashboard/);
});
test('HUD and GRID select a matching aspect, custom geometry is preserved',()=>{
 const values={status:'ready','cpu.temperature':46,'gpu.temperature':42};
 for(const [w,h,format,box] of [[900,350,'wide','800 450'],[450,450,'square','600 600'],[240,480,'portrait','450 800']]){
  assert.equal(view.aspect(w,h),format);
  for(const template of ['hud','grid']){const svg=view.svg(values,{},template,undefined,format);assert.ok(svg.includes('viewBox="0 0 '+box+'"'));assert.match(svg,/46 C/);assert.match(svg,/42 C/);}
  assert.match(view.svg(values,{},'custom',undefined,format),/viewBox="0 0 800 450"/);
 }
});
test('setup draft merge preserves other changes and machine-specific GPU stays outside presets',()=>{
 const base=opts.normalize({overviewSlots:{Center:'cpu.temperature'},sensorMappings:{'cpu.temperature':'old'},gpuId:'gpu0'});
 const current=opts.normalize({...base,overviewSlots:{...base.overviewSlots,'Top Left':'gpu.load'},sensorMappings:{...base.sensorMappings,'cpu.fan':'other'}});
 const draft=opts.normalize({...base,view:'overview',overviewSlots:{Center:'cpu.load'},sensorMappings:{'cpu.temperature':'new'},gpuId:'gpu1'});
 const next=opts.mergeSetup(current,base,draft);
 assert.equal(next.view,'overview');assert.equal(next.gpuId,'gpu1');assert.equal(next.overviewSlots['Top Left'],'gpu.load');assert.equal(next.sensorMappings['cpu.fan'],'other');assert.equal(next.sensorMappings['cpu.temperature'],'new');assert.equal(base.sensorMappings['cpu.temperature'],'old');
 assert.ok(!Object.hasOwn(snapshot({hardwareDashboard:next}).hardwareDashboard,'gpuId'));
 assert.equal(opts.mergeSetup(current,base,base).sensorMappings['cpu.fan'],'other');
});
test('PNG export is valid in all formats and custom geometry stays unmodified',()=>{
 const values={status:'ready','cpu.temperature':46};
 for(const [format,w,h] of [['square',800,800],['landscape',800,450],['portrait',450,800]]){
  for(const template of ['hud','grid','custom']){
   const png=Buffer.from(visuals.drawOverview(values,'cyan',{},template,format),'base64');
   assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h);
  }
 }
});
test('preview reads only the known plugin PNG path and rejects non-PNG and oversized files',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bockis-preview-read-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 assert.equal(await readConnectPreview(dir),null);
 const folder=path.join(dir,'TouchPortal','plugins','BOCKIS-eDEX-Connect');await fs.mkdir(folder,{recursive:true});const file=path.join(folder,'overview-preview.png');
 const png=visuals.drawOverview({status:'ready'},'cyan',{},'hud','portrait');await fs.writeFile(file,Buffer.from(png,'base64'));const result=await readConnectPreview(dir);assert.equal(result.dataUrl,'data:image/png;base64,'+png);assert.equal(result.width,450);assert.equal(result.height,800);
 await fs.writeFile(file,'not png');assert.equal(await readConnectPreview(dir),null);await fs.writeFile(file,Buffer.alloc(2*1024*1024+1));assert.equal(await readConnectPreview(dir),null);
});
