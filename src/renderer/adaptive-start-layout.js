(function () {
  'use strict';
  // Work in the same logical pixels and grid cells as desktop-layout.js.
  function plan({width,height,grid,central,primary=true,dockEnabled=true,dockPosition='bottom',dockHeight=72,edgeEnabled=true}) {
    const g=Math.max(4,Math.round(grid));
    const cols=Math.floor(width/g), rows=Math.floor(height/g);
    const layout={}; let desktopStage=null;
    if (!primary || cols<2 || rows<2) return {layout,desktopStage};
    const box=(x,y,w,h,zone='workspace')=>({gx:x,gy:y,gw:w,gh:h,x:x*g/width*100,y:y*g/height*100,w:w*g/width*100,h:h*g/height*100,zone});
    const min=(px)=>Math.max(2,Math.ceil(px/g));
    const reserve=dockEnabled?Math.min(rows,Math.ceil(dockHeight/g)):0;
    const top=dockPosition==='top'?reserve:0, bottom=rows-(dockPosition==='top'?0:reserve);
    const left=Math.max(0,Math.min(cols,Math.ceil(central.x/g)));
    const right=Math.max(left,Math.min(cols,Math.floor((central.x+central.width)/g)));
    let y=Math.max(top,Math.ceil(central.y/g));
    let end=Math.min(bottom,Math.floor((central.y+central.height)/g));
    const w=right-left;
    const desktopW=min(280), desktopH=min(200), clockW=min(220), clockH=min(96);
    // Reserve the desktop first. Optional panels must never reduce it below its minimum.
    if(w<desktopW || end-y<desktopH) return {layout,desktopStage};
    if(edgeEnabled && left>=clockW && end-y>=clockH) {
      let ey=y;
      layout.clock=box(0,ey,left,clockH,'edge'); ey+=clockH+1;
      for(const [id,pixels] of [['cpu',200],['ram',180],['drives',180]]) {
        const h=min(pixels);
        if(end-ey>=h) {layout[id]=box(0,ey,left,h,'edge');ey+=h+1;}
      }
    } else if(w>=clockW && end-y>=desktopH+clockH+1) {
      layout.clock=box(left,y,Math.min(w,Math.max(clockW,Math.floor(w*.4))),clockH); y+=clockH+1;
    }
    if(dockEnabled && w>=min(320)) {
      const taskH=min(100);
      // Prefer a distinct bottom edge, otherwise reserve a row inside the central zone.
      if(edgeEnabled && bottom-end>=taskH) layout.taskdock=box(left,bottom-taskH,w,taskH,'edge');
      else if(end-y>=desktopH+taskH+1) {layout.taskdock=box(left,end-taskH,w,taskH);end-=taskH+1;}
    }
    desktopStage=box(left,y,w,end-y);
    return {layout,desktopStage};
  }
  function clockCell(preferred,cols,rows,width,height) {
    return Math.max(1,Math.floor(Math.min(preferred,width/Math.max(1,cols),height/Math.max(1,rows))));
  }
  const api={plan,clockCell};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.edexAdaptiveStart=api;
})();
