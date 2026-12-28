const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('thermalBridge',{
 serialConnect:(path)=>ipcRenderer.invoke('thermal:serial-connect',path||null),
 networkConnect:(host,port)=>ipcRenderer.invoke('thermal:network-connect',host,port),
 print:(data)=>ipcRenderer.invoke('thermal:print',data),
 disconnect:()=>ipcRenderer.invoke('thermal:disconnect')
});
