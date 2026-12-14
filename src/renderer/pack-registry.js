/* One registry per process. Pack data is validated by the main process. */
(function(root){
  let active={wallpapers:{},themes:{},icons:{},panels:{},installed:[],warnings:[]};
  const api={
    replace(value){ active=value; },
    get data(){ return active; },
    scene(id){ return Object.hasOwn(active.wallpapers,id)?active.wallpapers[id]:undefined; },
    hasIcons(id){ return Object.hasOwn(active.icons,id); },
    label(id){
      for(const pack of active.installed || []) {
        const item=(pack.items || []).find(entry=>entry.id===id);
        if(item?.label)return item.label;
      }
      return id;
    }
  };
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.edexPacks=api;
})(typeof window==='undefined'?globalThis:window);
