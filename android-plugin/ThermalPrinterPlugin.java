package com.example.universalthermalpos;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import java.io.OutputStream;
import java.util.Set;
import java.util.UUID;

@CapacitorPlugin(name = "ThermalPrinter", permissions = {
 @Permission(alias = "bluetooth", strings = { Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN })
})
public class ThermalPrinterPlugin extends Plugin {
 private BluetoothSocket socket; private OutputStream output;
 private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
 @PluginMethod public void connect(PluginCall call) {
  if (Build.VERSION.SDK_INT >= 31 && getContext().checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) { requestPermissionForAlias("bluetooth", call, "bluetoothPerms"); return; }
  connectBonded(call);
 }
 @com.getcapacitor.annotation.PermissionCallback private void bluetoothPerms(PluginCall call) { connectBonded(call); }
 private void connectBonded(PluginCall call) {
  try {
   BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter(); if (adapter == null || !adapter.isEnabled()) throw new Exception("Enable Bluetooth first.");
   Set<BluetoothDevice> devices = adapter.getBondedDevices(); BluetoothDevice target = null; String requested = call.getString("address");
   if (requested != null) target = adapter.getRemoteDevice(requested);
   else for (BluetoothDevice d : devices) { String n = d.getName(); if (n != null && (n.toLowerCase().contains("dpp") || n.toLowerCase().contains("printer") || n.toLowerCase().contains("pos") || n.toLowerCase().contains("print"))) { target = d; break; } }
   if (target == null) { JSArray arr = new JSArray(); for (BluetoothDevice d : devices) { JSObject item = new JSObject(); item.put("name", d.getName()); item.put("address", d.getAddress()); arr.put(item); } JSObject result = new JSObject(); result.put("pairedDevices", arr); call.resolve(result); return; }
   socket = target.createRfcommSocketToServiceRecord(SPP_UUID); socket.connect(); output = socket.getOutputStream(); JSObject result = new JSObject(); result.put("name", target.getName()); result.put("address", target.getAddress()); call.resolve(result);
  } catch (Exception e) { call.reject("Bluetooth connection failed: " + e.getMessage(), e); }
 }
 @PluginMethod public void print(PluginCall call) { try { if (output == null) throw new Exception("Printer is not connected."); JSArray data = call.getArray("data"); byte[] bytes = new byte[data.length()]; for (int i=0;i<data.length();i++) bytes[i]=(byte)data.getInt(i); output.write(bytes); output.flush(); call.resolve(); } catch(Exception e) { call.reject(e.getMessage(),e); } }
 @PluginMethod public void disconnect(PluginCall call) { try { if(output!=null)output.close();if(socket!=null)socket.close();output=null;socket=null;call.resolve(); } catch(Exception e){call.reject(e.getMessage(),e);} }
}
