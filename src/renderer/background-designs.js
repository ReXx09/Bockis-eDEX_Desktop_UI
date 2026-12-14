/* Shared wallpaper catalogue, scene assets and procedural pattern painter. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.edexBackgroundDesigns=api;})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const PATTERNS=Object.freeze([
    ['grid','Original grid'],['solid','Solid background'],['scanlines','Scanlines'],['radial','Radial glow'],['hex','Hex field'],['gradient','Accent gradient'],
    ['circuit','Circuit Board'],['cyber-grid','Cyber Grid'],['dots','Dot Matrix'],['radar','HUD Radar'],['blueprint','Blueprint'],['carbon','Carbon Fiber'],['wave','Digital Wave'],['stars','Starfield'],['network','Data Network'],['diagonal','Diagonal Lines'],['triangles','Triangular Mesh'],['energy','Energy Core']
  ].map(([id,label])=>Object.freeze({id,label})));
  // The same allowlist supplies Windows, desktop, picker and live preview.
  const scenes = new Map([
    ['ember', 'Ember Wake', 1882, 836],
    ['citadel', 'Cloud Citadel', 1881, 836],
    ['gateway', 'Light Portal', 1881, 836]
  ].map(([id,label,width,height]) => [id, Object.freeze({id, label, width, height, image: id + '.png'})]));
  const packs = typeof module==='object'&&module.exports ? require('./pack-registry') : window.edexPacks;
  const sceneFor = id => scenes.get(id) || packs?.scene(id);
  const allWallpapers = () => [...WALLPAPERS, ...Object.values(packs?.data.wallpapers || {})];
  const WALLPAPERS = Object.freeze([...PATTERNS, ...scenes.values()]);
  const ids=new Set(PATTERNS.map(w=>w.id));
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  const rgb=(hex,fallback)=>/^#[0-9a-f]{6}$/i.test(String(hex))?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)):fallback;
  const mod=(v,p)=>((v%p)+p)%p;
  const near=(v,p,t)=>Math.min(mod(v,p),p-mod(v,p))<t;
  function paintFor(style,colors={},gridCell=32){
    const bg=rgb(colors.light_black||colors.black,[5,8,13]),grey=rgb(colors.grey,[38,40,40]);
    const acc=['r','g','b'].map((k,i)=>Number.isFinite(Number(colors[k]))&&colors[k]!=null?clamp(Math.round(Number(colors[k])),0,255):[170,207,209][i]);
    const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
    const cell=clamp(Math.round(Number(gridCell)||32),12,96);
    if(style==='solid')return ()=>bg;
    if(style==='grid'||!ids.has(style)){const line=mix(bg,grey,.55);return(x,y)=>x%cell===cell-1||y%cell===cell-1?line:bg;}
    if(style==='scanlines'){const line=mix(bg,acc,.08);return(x,y)=>y%3===0?line:bg;}
    if(style==='hex'){const line=mix(bg,acc,.12);return(x,y)=>((x+y*2)%48<3||(x*2+y)%48<3)?line:bg;}
    // Quantized colours avoid per-pixel allocation during Windows wallpaper generation.
    const palette=Array.from({length:101},(_,i)=>mix(bg,acc,i/100));
    const tone=t=>palette[clamp(Math.round(t*100),0,100)];
    if(style==='radial')return(x,y,w,h)=>mix(bg,acc,.45*(1-Math.min(1,Math.hypot((x-w/2)/(w/2),(y-h/2)/(h/2)))));
    if(style==='gradient')return(x,y,w,h)=>mix(bg,acc,1-clamp(x/Math.max(1,w)*.65+y/Math.max(1,h)*.35,0,1));
    // Designs use a normalized 480x270 canvas, with repeating elements and fixed geometry.
    // All values are deterministic; no animations, external resources or random allocations.
    const sample=(x,y)=>{
      const u=mod(x,48),v=mod(y,48),dx=x-240,dy=y-135;
      switch(style){
        case 'circuit': return (Math.abs(u-8)<.65&&v<25||Math.abs(u-26)<.65&&v>21||Math.abs(v-23)<.65&&u>8&&u<26)? .35:Math.hypot(u-26,v-40)<2.1?.50:Math.hypot(u-8,v-7)<1.9?.42:0;
        case 'cyber-grid': {const z=y-92;if(z<0)return near(y,24,.35)?.035:0;const k=1+z/20;return near(dx/k,12,.45)||near(85*Math.log(k),22,.8)?.32:Math.min(.08,z/2200);}
        case 'dots': return Math.hypot(mod(x,12)-6,mod(y,12)-6)<1.05?.36:0;
        case 'radar': {const r=Math.hypot(dx,dy);return near(r,27,.7)||Math.abs(dx)<.5||Math.abs(dy)<.5?.30:dx>0&&dy<0&&dx<-dy*1.35&&r<115?.09:0;}
        case 'blueprint': return near(x,48,.6)||near(y,48,.6)?.27:near(x,12,.3)||near(y,12,.3)?.095:0;
        case 'carbon': {const a=Math.floor(x/8),b=Math.floor(y/8);return (a+b)%2===0?(near(y,2,.4)?.12:.045):(near(x,2,.4)?.10:.025);}
        case 'wave': return near(y-17*Math.sin(x/44),21,.65)?.30:0;
        case 'stars': {const a=Math.floor(x/19),b=Math.floor(y/19),n=((a*73856093)^(b*19349663))>>>0;return n%5!==0&&Math.hypot(mod(x,19)-(2+n%15),mod(y,19)-(2+(n>>>8)%15))<(n%11===0?1.35:.65)? .35+n%31/100:0;}
        case 'network': {const a=mod(x,48),b=mod(y,42);return Math.hypot(a-6,b-6)<1.8||Math.hypot(a-30,b-30)<1.8?.56:Math.abs(a-b)<.65||Math.abs(a+b-36)<.65?.18:0;}
        case 'diagonal': return near(x+y,18,.75)?.25:0;
        case 'triangles': return near(y,24,.55)||near(x+y*.72,34,.55)||near(x-y*.72,34,.55)?.26:0;
        case 'energy': {const r=Math.hypot(dx,dy),glow=.36*Math.max(0,1-r/105)**2;return Math.min(.60,glow+(r<9?.22:near(r,24,.65)&&r<100?.19:0));}
        default:return 0;
      }
    };
    return(x,y,w,h)=>tone(sample(x/Math.max(1,w)*480,y/Math.max(1,h)*270));
  }
  const cache=new Map();
  function sampleImage(style,colors={},grid=32,width=320,height=180){
    const scene=sceneFor(style);
    if(scene) return scene.url || '../assets/wallpapers/'+scene.image;
    // The browser creates only bounded static thumbnails. Rendering never touches the real desktop.
    width=clamp(Math.round(width)||320,16,480);height=clamp(Math.round(height)||180,16,320);
    const key=JSON.stringify([style,colors.r,colors.g,colors.b,colors.light_black,colors.black,colors.grey,grid,width,height]);
    if(cache.has(key)){const value=cache.get(key);cache.delete(key);cache.set(key,value);return value;}
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');const image=ctx.createImageData(width,height),paint=paintFor(style,colors,grid);
    // Sample the native 2560x1440 design at subpixels to reduce scanline/grid aliasing.
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const offset=(y*width+x)*4;let r=0,g=0,b=0;
      if(style==='grid'||style==='scanlines'){
        // Area coverage for single-pixel lines: fixed point samples can miss every line.
        const pitch=style==='grid'?clamp(Math.round(Number(grid)||32),12,96):3;
        const cumulative=z=>Math.floor(z/pitch)+clamp(mod(z,pitch)-(style==='grid'?pitch-1:0),0,1);
        const coverage=(a,b)=>clamp((cumulative(b)-cumulative(a))/(b-a),0,1);
        const cy=coverage(y*1440/height,(y+1)*1440/height),cx=style==='grid'?coverage(x*2560/width,(x+1)*2560/width):0;
        const t=1-(1-cx)*(1-cy),base=paint(1,1,2560,1440),line=paint(pitch-1,style==='grid'?pitch-1:0,2560,1440);
        for(let i=0;i<3;i++)image.data[offset+i]=base[i]+(line[i]-base[i])*t;
        image.data[offset+3]=255;continue;
      }
      for(const sy of [.2,.7])for(const sx of [.2,.7]){const c=paint(Math.floor((x+sx)*2560/width),Math.floor((y+sy)*1440/height),2560,1440);r+=c[0];g+=c[1];b+=c[2];}
      image.data[offset]=r/4;image.data[offset+1]=g/4;image.data[offset+2]=b/4;image.data[offset+3]=255;
    }
    ctx.putImageData(image,0,0);const url=canvas.toDataURL('image/png');cache.set(key,url);while(cache.size>32)cache.delete(cache.keys().next().value);return url;
  }
  return {WALLPAPERS,paintFor,sampleImage,sceneFor,allWallpapers};
});
