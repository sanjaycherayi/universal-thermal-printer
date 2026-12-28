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
