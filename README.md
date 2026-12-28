# Universal Thermal Printer Demo

A small HTML/CSS/JavaScript demo for connecting a thermal printer and printing one fixed sample receipt. The demo intentionally has **no editable sale form, save action, form submission, order creation, or local sales storage**.

## Included

- Fixed dummy cash-sale receipt and on-screen receipt preview
- One **Print receipt** action
- Printer connection options for BLE, Bluetooth Classic/SPP bridge, USB/Serial, and network bridge
- ESC/POS receipt generation
- Internal default receipt layout (80mm / 48 columns); no paper-width or character-column controls are shown in the UI
- Capacitor Android and Electron Windows bridge starter code

## Run in browser

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal. Web Bluetooth and Web Serial require a supported browser (typically Chrome/Edge) and a secure context such as `localhost` or HTTPS.

## Windows desktop

```bash
npm install
npm run desktop:dev
```

For a packaged desktop build, configure Electron packaging and ensure the native serial dependencies are rebuilt for the target Electron version.

## Android

```bash
npm install
npx cap add android
npx cap sync android
npx cap open android
```

The `android-plugin/ThermalPrinterPlugin.java` file is a starter reference; it must be registered as a Capacitor plugin in the Android project before Bluetooth Classic/SPP is available. Android Bluetooth permissions and runtime permission handling must be completed for the target Android versions.

## Printer compatibility notes

The print engine emits common ESC/POS commands. Compatibility depends on the printer's command set, Bluetooth profile, transport, firmware, code page, and cutter support. The DPP-450L is the first target for testing, but its exact Bluetooth profile and ESC/POS support should be confirmed from the device/manual. BLE printers can use Web Bluetooth when they expose a writable GATT characteristic. Bluetooth Classic SPP is not directly accessible to ordinary browser JavaScript and requires the Android native plugin or a paired Windows COM port.

The browser cannot open arbitrary TCP sockets, so network printing uses the Electron bridge. USB/serial browser printing uses Web Serial where supported; desktop printing uses the Electron bridge.

## Sample receipt

Edit the `demoReceipt` constant in `src/main.js` to change the fixed sample values. No values are submitted or saved by the app.

## Production checklist

- Verify DPP-450L Bluetooth mode (BLE vs Classic SPP) and baud/transport settings.
- Validate internal paper-width and character-column profiles, print density, line feeds, and cutter behavior on each target model.
- Complete and register the Android Capacitor plugin; implement Android Bluetooth permissions.
- Test Electron serial-port lifecycle and package native dependencies for Windows.
- Add printer-specific code-page and command profiles where required.
