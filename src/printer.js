import { buildReceipt, buildTestReceipt } from './escpos.js';
const OPTIONAL_SERVICES=['000018f0-0000-1000-8000-00805f9b34fb','0000ff00-0000-1000-8000-00805f9b34fb','0000ae00-0000-1000-8000-00805f9b34fb'];
export class PrinterManager {
 constructor(){this.kind=null;this.device=null;this.characteristic=null;this.writer=null;this.name='';}
 get connected(){return Boolean(this.device||this.writer||this.kind==='network');}
 async connectBLE(){
  if(!navigator.bluetooth)throw new Error('Web Bluetooth is unavailable. Use Chrome/Edge on a supported device, or the native bridge.');
  const device=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:OPTIONAL_SERVICES});
  const server=await device.gatt.connect(); let characteristic=null;
  for(const serviceUuid of OPTIONAL_SERVICES){try{const service=await server.getPrimaryService(serviceUuid);const chars=await service.getCharacteristics();characteristic=chars.find(c=>c.properties.write||c.properties.writeWithoutResponse);if(characteristic)break;}catch{}}
  if(!characteristic){const services=await server.getPrimaryServices();for(const s of services){const chars=await s.getCharacteristics();characteristic=chars.find(c=>c.properties.write||c.properties.writeWithoutResponse);if(characteristic)break;}}
  if(!characteristic){device.gatt.disconnect();throw new Error('No writable BLE characteristic found. This printer may use Bluetooth Classic (SPP), not BLE.');}
  this.kind='ble';this.device=device;this.characteristic=characteristic;this.name=device.name||'Bluetooth LE printer';device.addEventListener('gattserverdisconnected',()=>{this.device=null;this.characteristic=null;this.kind=null;});return this.name;
 }
 async connectSerial(port=null){
  if(window.thermalBridge?.serialConnect){const result=await window.thermalBridge.serialConnect(port);this.kind='desktop-serial';this.name=result?.name||port||'Serial printer';return this.name;}
  if(!('serial' in navigator))throw new Error('Web Serial is not available here. Use Chrome/Edge on desktop or the Windows desktop app.');
  this.device=await navigator.serial.requestPort();await this.device.open({baudRate:9600});this.writer=this.device.writable.getWriter();this.kind='web-serial';this.name='USB / Serial printer';return this.name;
 }
 async connectClassic(port=null){
  if(window.Capacitor?.Plugins?.ThermalPrinter){const p=window.Capacitor.Plugins.ThermalPrinter;const result=await p.connect();this.kind='android-classic';this.name=result?.name||'Bluetooth Classic printer';return this.name;}
  if(window.thermalBridge?.serialConnect){const result=await window.thermalBridge.serialConnect(port);this.kind='desktop-serial';this.name=result?.name||'Bluetooth COM printer';return this.name;}
  throw new Error('Bluetooth Classic needs the Android native bridge or a paired Windows COM port. Browser-only JavaScript cannot access SPP.');
 }
 async connectNetwork(host,port){if(!window.thermalBridge?.networkConnect)throw new Error('Network socket printing is available in the Windows desktop app only.');await window.thermalBridge.networkConnect(host,Number(port)||9100);this.kind='desktop-network';this.name=`Network printer (${host})`;return this.name;}
 async disconnect(){try{if(this.writer){await this.writer.releaseLock();this.writer=null;}if(this.device?.gatt?.connected)this.device.gatt.disconnect();if(window.Capacitor?.Plugins?.ThermalPrinter)await window.Capacitor.Plugins.ThermalPrinter.disconnect();if(window.thermalBridge?.disconnect)await window.thermalBridge.disconnect();}finally{this.device=null;this.characteristic=null;this.kind=null;this.name='';}}
 async send(data){
  if(this.kind==='ble'){const max=this.characteristic.properties.writeWithoutResponse?180:180;for(let i=0;i<data.length;i+=max){const chunk=data.slice(i,i+max);if(this.characteristic.writeValueWithoutResponse)await this.characteristic.writeValueWithoutResponse(chunk);else await this.characteristic.writeValue(chunk);}return;}
  if(this.kind==='web-serial'){await this.writer.write(data);return;}
  if(this.kind==='android-classic'){await window.Capacitor.Plugins.ThermalPrinter.print({data:Array.from(data)});return;}
  if(this.kind==='desktop-serial'||this.kind==='desktop-network'){await window.thermalBridge.print(Array.from(data));return;}
  throw new Error('Connect a printer before printing.');
 }
 async printSale(sale,opts){await this.send(buildReceipt(sale,opts));}
 async test(opts){await this.send(buildTestReceipt(opts));}
}
