// Receipt byte generation
const encoder = new TextEncoder();
const bytes = (...values) => new Uint8Array(values);
const concat = (...arrays) => { const out = new Uint8Array(arrays.reduce((n,a)=>n+a.length,0)); let p=0; for(const a of arrays){out.set(a,p);p+=a.length;} return out; };
const line = (s='') => encoder.encode(`${s}\n`);
const money = n => Number(n || 0).toFixed(3);
function wrap(text, width){ const words=String(text).split(/\s+/); const lines=[]; let current=''; for(const word of words){ if((current+' '+word).trim().length>width && current){lines.push(current);current=word;}else current=(current+' '+word).trim(); } if(current)lines.push(current); return lines; }
function center(s,w){s=String(s);return ' '.repeat(Math.max(0,Math.floor((w-s.length)/2)))+s;}

// Convert the receipt header into ESC/POS ESC * 24-dot bit-image commands.
// This legacy bit-image mode is supported by a wider range of receipt printers
// than GS v 0 raster mode. Each band contains up to 24 vertical pixels.
async function createHeaderBitImage(imageUrl, targetWidth = 576) {
 const image = new Image();
 image.src = imageUrl;
 await new Promise((resolve, reject) => {
  if (image.complete && image.naturalWidth) return resolve();
  image.onload = resolve;
  image.onerror = () => reject(new Error('Could not load the receipt header image.'));
 });
 const width = Math.min(targetWidth, image.naturalWidth);
 const height = Math.max(1, Math.round(image.naturalHeight * width / image.naturalWidth));
 const canvas = document.createElement('canvas');
 canvas.width = width;
 canvas.height = height;
 const ctx = canvas.getContext('2d', { willReadFrequently: true });
 ctx.fillStyle = '#fff';
 ctx.fillRect(0, 0, width, height);
 ctx.drawImage(image, 0, 0, width, height);
 const pixels = ctx.getImageData(0, 0, width, height).data;
 const chunks = [bytes(0x1b, 0x33, 24)]; // Set line spacing for 24-dot bands.

 for (let top = 0; top < height; top += 24) {
  // ESC * mode 33 = 24-dot, double-density bit image.
  chunks.push(bytes(0x1b, 0x2a, 33, width & 0xff, (width >> 8) & 0xff));
  const band = new Uint8Array(width * 3);
  for (let x = 0; x < width; x++) {
   for (let dy = 0; dy < 24; dy++) {
    const y = top + dy;
    if (y >= height) continue;
    const i = (y * width + x) * 4;
    const gray = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
    if (gray < 175) {
     band[x * 3 + Math.floor(dy / 8)] |= (0x80 >> (dy % 8));
    }
   }
  }
  chunks.push(band, bytes(0x0a));
 }
 chunks.push(bytes(0x1b, 0x32)); // Restore default line spacing.
 chunks.push(bytes(0x0a, 0x0a));
 return concat(...chunks);
}
async function buildReceipt(data, {columns=48, paperWidth=80, cut=true}={}) {
 const w=Number(columns)||48, rule='-'.repeat(w), out=[
  bytes(0x1b,0x40),
  bytes(0x1b,0x61,1)
 ];
 // Print the uploaded header as a real ESC/POS raster image, not raw image bytes.
 // Printable dot width for common 203-DPI thermal printers: 58mm=384, 80mm=576, 4in=832.\n const imageWidthDots = paperWidth >= 100 ? 832 : paperWidth >= 80 ? 576 : 384;\n out.push(await createHeaderBitImage('assets/receipt-header.webp', imageWidthDots));
 out.push(bytes(0x1b,0x61,1), bytes(0x1b,0x45,1), line('CASH RECEIPT'),
  bytes(0x1b,0x45,0), line(rule));
 const pair=(a,b)=>{ const left=String(a),right=String(b); const gap=Math.max(1,w-left.length-right.length); out.push(line(left+' '.repeat(gap)+right)); };
 pair('Order No.',data.orderNo); pair('Date',data.date); out.push(line(rule));
 pair('Amount',money(data.amount)); pair('Disc / Rebate',money(data.discount)); pair('Total',money(data.total)); pair('VAT Amount',money(data.vat)); pair('Net Amount',money(data.netAmount)); pair('Return Amount',money(data.returnAmount)); pair('Pay Mode',data.payMode); out.push(line(rule),bytes(0x1b,0x45,1)); pair('NET TOTAL',money(data.netTotal)); out.push(bytes(0x1b,0x45,0),line(rule));
 if(data.notes){out.push(line('Notes:'));for(const s of wrap(data.notes,w))out.push(line(s));}
 out.push(bytes(0x1b,0x61,1),line('Thank you!'),line(''),line(''),line(''));
 if(cut)out.push(bytes(0x1d,0x56,0));
 return concat(...out);
}
// Web Serial printer connection

class PrinterManager {
  constructor() {
    this.serialPort = null;
    this.name = '';
    this.printQueue = Promise.resolve();
    this.connecting = false;
    this.disconnecting = false;
  }

  get connected() {
    return Boolean(this.serialPort?.readable && this.serialPort?.writable);
  }

  async connectSerial() {
    if (!('serial' in navigator)) {
      throw new Error('Web Serial is not supported in this browser. Use the latest Chrome or Edge on desktop.');
    }
    if (this.connecting) {
      throw new Error('Printer connection is already in progress.');
    }
    if (this.connected) return this.name;

    this.connecting = true;
    try {
      // The browser displays its native serial-port chooser from this user action.
      this.serialPort = await navigator.serial.requestPort();
      await this.serialPort.open({
        baudRate: 9600,
        dataBits: 8,
        stopBits: 1,
        parity: 'none'
      });
      if (!this.serialPort.writable) {
        throw new Error('The selected serial port has no writable output stream.');
      }
      this.name = 'USB / Serial printer';
      return this.name;
    } catch (error) {
      if (this.serialPort && !this.serialPort.readable && !this.serialPort.writable) {
        this.serialPort = null;
      }
      throw error;
    } finally {
      this.connecting = false;
    }
  }

  async disconnect() {
    if (this.disconnecting) return;
    this.disconnecting = true;
    try {
      await this.printQueue.catch(() => {});
      if (this.serialPort?.writable?.locked) {
        throw new Error('Printing is still in progress. Try disconnecting again shortly.');
      }
      if (this.serialPort && (this.serialPort.readable || this.serialPort.writable)) {
        await this.serialPort.close();
      }
    } finally {
      this.serialPort = null;
      this.name = '';
      this.disconnecting = false;
    }
  }

  async send(data) {
    if (!this.connected) {
      throw new Error('Connect a USB / Serial printer before printing.');
    }
    const writable = this.serialPort.writable;
    if (writable.locked) {
      throw new Error('The printer is busy. Wait for the current print job to finish.');
    }
    const writer = writable.getWriter();
    try {
      await writer.write(data);
    } finally {
      writer.releaseLock();
    }
  }

  enqueuePrint(data) {
    const job = () => {
      if (this.disconnecting) throw new Error('Printer is disconnecting. Please wait.');
      return this.send(data);
    };
    const result = this.printQueue.then(job, job);
    this.printQueue = result.catch(() => {});
    return result;
  }

  async printSale(sale, options) {
    const receiptBytes = await buildReceipt(sale, options);
    return this.enqueuePrint(receiptBytes);
  }

}

// Page behaviour

const $ = id => document.getElementById(id);
const printer = new PrinterManager();

// Fixed demo data: intentionally no form, save, submit, or order workflow.
const demoReceipt = {
  businessName: 'NADAN GURUVAYOOR',
  orderNo: 'NG-2026-0128',
  date: new Date().toLocaleDateString('en-IN'),
  amount: 125.000,
  discount: 5.000,
  total: 120.000,
  vat: 6.000,
  netAmount: 126.000,
  returnAmount: 0.000,
  payMode: 'CASH',
  netTotal: 126.000,
  notes: 'Thank you for shopping with us!'
};

function toast(message) {
  const element = $('toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 3200);
}

// Internal defaults; paper width and character columns are intentionally hidden from users.
// Adjust these defaults or add printer-specific profiles when validating new models.
// 4-inch (approximately 101.6mm) paper; 832 printable dots at 203 DPI.\nconst printOptions = () => ({ columns: 64, paperWidth: 101.6 });

function renderPreview() {
  const money = value => Number(value || 0).toFixed(2);
  const r = demoReceipt;
  const preview = $('receiptPreview');
  preview.className = 'receipt';
  preview.replaceChildren();

  const header = document.createElement('div');
  header.className = 'receipt-header';
  const brandImage = document.createElement('img');
  brandImage.className = 'receipt-header-image';
  brandImage.src = 'assets/receipt-header.webp';
  brandImage.alt = 'Thani Nadan Guruvayoor Pappadam and Basmah Al-Sadar header';
  header.append(brandImage);
  const subtitle = document.createElement('div');
  subtitle.className = 'receipt-subtitle';
  subtitle.textContent = 'CASH RECEIPT';
  header.append(subtitle);

  const divider = () => {
    const el = document.createElement('div');
    el.className = 'receipt-divider';
    return el;
  };
  const makeRows = entries => {
    const group = document.createElement('div');
    group.className = 'receipt-totals';
    for (const [label, value] of entries) {
      const row = document.createElement('div');
      row.className = 'receipt-row';
      const key = document.createElement('span');
      key.textContent = label;
      const val = document.createElement('strong');
      val.textContent = value;
      row.append(key, val);
      group.append(row);
    }
    return group;
  };

  const meta = makeRows([['Receipt No.', r.orderNo], ['Date', r.date]]);
  const totals = makeRows([
    ['Subtotal', money(r.amount)],
    ['Discount', `− ${money(r.discount)}`],
    ['Total', money(r.total)],
    ['VAT', money(r.vat)],
    ['Net amount', money(r.netAmount)],
    ['Return amount', money(r.returnAmount)],
    ['Payment method', r.payMode]
  ]);

  const grand = document.createElement('div');
  grand.className = 'receipt-grand';
  const grandLabel = document.createElement('span');
  grandLabel.textContent = 'AMOUNT PAID';
  const grandValue = document.createElement('strong');
  grandValue.textContent = money(r.netTotal);
  grand.append(grandLabel, grandValue);

  const footer = document.createElement('div');
  footer.className = 'receipt-footer';
  const thanks = document.createElement('strong');
  thanks.textContent = 'Thank you!';
  const note = document.createElement('span');
  note.textContent = r.notes;
  footer.append(thanks, note);

  preview.append(header, divider(), meta, divider(), totals, grand, footer);
}

$('printReceipt').onclick = async event => {
  const button = event.currentTarget;
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = printer.connected ? 'Printing…' : 'Select printer…';
  try {
    // On first click, Web Serial opens the browser's native port chooser directly.
    // After the user selects a port, connectSerial opens it and this click prints.
    if (!printer.connected) {
      await printer.connectSerial();
    }
    button.textContent = 'Printing…';
    await printer.printSale(demoReceipt, printOptions());
    toast(`Receipt printed${printer.name ? ` on ${printer.name}` : ''}.`);
  } catch (error) {
    toast(error?.message || 'Printer connection or printing failed.');
  } finally {
    button.disabled = false;
    button.textContent = '▣  Print receipt';
  }
};

renderPreview();
