THERMAL PRINTER — HTML / CSS / JAVASCRIPT

Project files:
- index.html: page markup
- styles.css: application styling
- app.js: receipt generation, Web Serial connection and page behaviour

No Node.js, npm, Vite, React, Capacitor or build step is required.

Run:
1. Serve this folder from localhost or an HTTPS website.
2. Open index.html through that local/HTTPS address in current desktop Chrome or Edge.
3. Click Print receipt.
4. Select the USB/Serial printer from the browser's native port chooser.

Note:
Web Serial requires a secure context (localhost or HTTPS) and a Chromium-based desktop browser.
The printer connection uses 9600 baud, 8 data bits, no parity and 1 stop bit by default.
If the printer uses a different serial configuration, update the open() options in app.js.

Receipt header image:
- assets/receipt-header.webp is displayed in the preview and printed at the top.
- The image is converted in-browser to a monochrome ESC/POS raster image before sending.
- The default print width is 576 pixels for 80mm paper and 384 pixels for 58mm paper.
- Some printer models use different raster-image support; verify ESC/POS compatibility.

Image-printing compatibility update:
- Receipt header now uses ESC/POS ESC * 24-dot double-density bit-image mode instead of GS v 0 raster mode.
- This is often supported by older ESC/POS printers. Compatibility still depends on the printer model/firmware.

4-inch printer profile:
- Default paper profile is now 4 inches (101.6mm).
- Header image is rasterized to 832 dots wide for common 203-DPI 4-inch printers.
- Receipt text uses 64 columns as a starting point for the wider paper.
- Actual printable dot width and character columns vary by printer model; adjust imageWidthDots and columns if your model specifies a different print width.
