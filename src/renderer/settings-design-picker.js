/* An expandable visual view of an existing select. The select remains the only draft value. */
(function(root){
  'use strict';
  function attach({select,modal,translate=(key,fallback)=>fallback,render,onHover=()=>{},mode="tiles",labelInSample=false,closeOnSelect=false,hideHint=false,onOpen=()=>{},fontStack=value=>JSON.stringify(value)+', sans-serif'}){
    if(!select||!modal||!select.parentNode)return null;
    const el=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n;};
    const host=el('details','settings-design-picker'),summary=el('summary','settings-design-summary'),sample=el('span','settings-design-sample'),name=el('span','settings-design-name'),grid=el('div','settings-design-grid');
    const hint=el('p','settings-design-hint');hint.textContent=mode==='fonts'?translate('studio.design.fontHint','Schriftvorschau · Fehlende Schriften werden durch eine Ersatzschrift angezeigt.'):translate('settings.design.hint','Zum Ausprobieren mit der Maus darüberfahren, zum Auswählen anklicken.');
    host.dataset.pickerMode=mode;summary.append(sample,name);host.append(summary,hint,grid);hint.hidden=hideHint;select.after(host);select.hidden=true;
    let timer=null,hover=null,disposed=false,rendered=false;
    const tiles=new Map();let optionSignature="";
    function clear(){clearTimeout(timer);timer=null;if(hover!==null){hover=null;onHover(null);}}
    function schedule(value){clear();if(disposed||select.disabled||!host.open||value===select.value)return;timer=setTimeout(()=>{timer=null;if(disposed||!host.open||select.disabled||!modal.isConnected||!host.getClientRects().length)return;hover=value;onHover(value);},300);}
    function paint(node,value,label){node.replaceChildren();render(node,value,label);}
    function sync(redraw=false){
      if(disposed)return;
      hint.textContent=mode==='fonts'?translate('studio.design.fontHint','Schriftvorschau · Fehlende Schriften werden durch eine Ersatzschrift angezeigt.'):translate('settings.design.hint','Zum Ausprobieren mit der Maus darüberfahren, zum Auswählen anklicken.');
      const option=select.selectedOptions[0];name.textContent=option?.textContent||select.value;
      const signature=JSON.stringify(Array.from(select.options,o=>[o.value,o.textContent]));
      if(signature!==optionSignature){optionSignature=signature;grid.replaceChildren();tiles.clear();rendered=false;}
      if(mode==='fonts'){name.style.fontFamily=fontStack(select.value);}
      const fieldLabel=document.getElementById(select.getAttribute('aria-labelledby'))?.textContent||select.getAttribute('aria-label')||'';
      summary.setAttribute('aria-label',[fieldLabel,name.textContent].filter(Boolean).join(': '));
      if(redraw||sample.dataset.value!==select.value){paint(sample,select.value);sample.dataset.value=select.value;}
      if(select.disabled){host.open=false;clear();}summary.setAttribute('aria-disabled',String(select.disabled));host.dataset.disabled=String(select.disabled);
      if(host.open&&!rendered){for(const opt of select.options){const button=el('button',labelInSample?'settings-design-tile settings-design-tile-inner-label':'settings-design-tile');button.type='button';button.dataset.value=opt.value;const thumb=el('span','settings-design-sample'),innerLabel=labelInSample?opt.textContent:undefined;paint(thumb,opt.value,innerLabel);button.append(thumb);if(!labelInSample){const label=el('span','settings-design-label');label.textContent=opt.textContent;if(mode==='fonts')label.style.fontFamily=fontStack(opt.value);button.append(label);}button.addEventListener('pointerenter',()=>schedule(opt.value));button.addEventListener('pointerleave',clear);button.addEventListener('focus',()=>schedule(opt.value));button.addEventListener('blur',clear);button.addEventListener('click',()=>{if(select.disabled)return;clear();if(select.value!==opt.value){select.value=opt.value;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}sync();if(closeOnSelect){host.open=false;summary.focus();}});grid.append(button);tiles.set(opt.value,{button,thumb,innerLabel});}rendered=true;}
      for(const [value,{button,thumb,innerLabel}] of tiles){button.setAttribute('aria-pressed',String(value===select.value));button.disabled=select.disabled;if(redraw)paint(thumb,value,innerLabel);}
    }
    function outsideClick(e){if(!host.contains(e.target)){host.open=false;clear();}}
    function onToggle(){if(disposed)return;document.removeEventListener('pointerdown',outsideClick);if(!host.open)clear();else {onOpen();if(closeOnSelect)document.addEventListener('pointerdown',outsideClick);}sync();}
    summary.addEventListener('click',e=>{if(select.disabled)e.preventDefault();});host.addEventListener('toggle',onToggle);
    host.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&host.open){e.stopPropagation();e.preventDefault();host.open=false;clear();summary.focus();return;}
      if(mode!=='fonts'||select.disabled||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(!host.open){host.open=true;sync();}
      const buttons=[...grid.querySelectorAll('button:not(:disabled)')];if(!buttons.length)return;
      const index=buttons.indexOf(document.activeElement);
      const target=e.key==='Home'?0:e.key==='End'?buttons.length-1:e.key==='ArrowDown'?Math.min(buttons.length-1,index+1):index<0?buttons.length-1:Math.max(0,index-1);
      buttons[target]?.focus();
    });
    const onInput=()=>{clear();sync();};select.addEventListener('input',onInput);select.addEventListener('change',onInput);
    const observer=new MutationObserver(()=>sync());observer.observe(select,{attributes:true,attributeFilter:['disabled']});
    sync();return {host,clear,collapse(){host.open=false;clear();},refresh:()=>sync(true),dispose(){disposed=true;clear();document.removeEventListener('pointerdown',outsideClick);observer.disconnect();select.removeEventListener('input',onInput);select.removeEventListener('change',onInput);select.hidden=false;host.remove();}};
  }
  function wallpaperSample(node,value,colors,grid){const img=document.createElement('img');img.alt='';img.draggable=false;if(root.edexBackgroundDesigns.sceneFor(value))img.className='scene-thumbnail';img.src=root.edexBackgroundDesigns.sampleImage(value,colors,grid,160,90);node.append(img);}
  function dockSample(node,value,label){const shape=document.createElement('span');shape.className='settings-design-dock';shape.dataset.frame=value;const dots=document.createElement('span');dots.className='settings-design-dock-dots';for(let i=0;i<5;i++)dots.append(document.createElement('i'));shape.append(dots);if(label){const text=document.createElement('span');text.className='settings-design-label settings-design-dock-label';text.textContent=label;shape.append(text);}node.append(shape);}
  root.edexDesignPicker={attach,wallpaperSample,dockSample};
})(window);
