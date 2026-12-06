'use strict';
const {contextBridge,ipcRenderer}=require('electron');
// No invoke/send capability is exposed to this read-only utility renderer.
contextBridge.exposeInMainWorld('settingsPreviewWindow',{onData:fn=>ipcRenderer.on('settings-preview-data',(_e,data)=>fn(data))});
