import './style.css';
import { PrinterManager } from './printer.js';

const $ = id => document.getElementById(id);
const printer = new PrinterManager();

// Fixed demo data: intentionally no form, save, submit, or order workflow.
const demoReceipt = {
  businessName: 'SAMPLE STORE',
  orderNo: 'CS-000128',
  date: new Date().toLocaleDateString('en-IN'),
  amount: 125.000,
  discount: 5.000,
  total: 120.000,
  vat: 6.000,
  netAmount: 126.000,
  returnAmount: 0.000,
  payMode: 'CASH',
  netTotal: 126.000,
  notes: 'Demo receipt - thank you for your visit.'
};

function toast(message) {
  const element = $('toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 3200);
}

function setConnected() {
  const connected = printer.connected;
  $('statusDot').classList.toggle('connected', connected);
  $('connectionText').textContent = connected ? `Connected: ${printer.name}` : 'No printer connected';
  $('printerName').textContent = connected ? printer.name : 'No printer selected';
  $('printerDetail').textContent = connected ? `Connection: ${printer.kind}` : 'Choose a connection method below';
}

async function connect(operation) {
  try {
    const name = await operation();
    setConnected();
    if (name) toast(`Connected to ${name}`);
  } catch (error) {
    toast(error.message || 'Printer connection failed');
  }
}

// Internal defaults; paper width and character columns are intentionally hidden from users.
// Adjust these defaults or add printer-specific profiles when validating new models.
const printOptions = () => ({ columns: 48, paperWidth: 80 });

function renderPreview() {
  const money = value => Number(value || 0).toFixed(3);
  const r = demoReceipt;
  $('receiptPreview').textContent = [
    r.businessName,
    '             CASH SALE',
    '--------------------------------',
    `Order No.  ${r.orderNo}`,
    `Date      ${r.date}`,
    '--------------------------------',
    `Amount           ${money(r.amount)}`,
    `Disc/Rebate      ${money(r.discount)}`,
    `Total            ${money(r.total)}`,
    `VAT Amount       ${money(r.vat)}`,
    `Net Amount       ${money(r.netAmount)}`,
    `Return Amount    ${money(r.returnAmount)}`,
    `Pay Mode         ${r.payMode}`,
    '--------------------------------',
    `NET TOTAL        ${money(r.netTotal)}`,
    '--------------------------------',
    '',
    r.notes,
    '           THANK YOU!'
  ].join('\n');
}

$('bleConnect').onclick = () => connect(() => printer.connectBLE());
$('classicConnect').onclick = () => connect(() => printer.connectClassic($('comPort').value.trim() || null));
$('usbConnect').onclick = () => connect(() => printer.connectSerial($('comPort').value.trim() || null));
$('networkConnect').onclick = () => connect(() => printer.connectNetwork($('networkHost').value.trim(), $('networkPort').value));
$('printerSettings').onclick = () => $('printerDialog').showModal();
$('disconnectBtn').onclick = async () => {
  try {
    await printer.disconnect();
    setConnected();
    $('printerDialog').close();
    toast('Printer disconnected');
  } catch (error) {
    toast(error.message || 'Could not disconnect printer');
  }
};
$('printReceipt').onclick = async () => {
  try {
    await printer.printSale(demoReceipt, printOptions());
    toast('Dummy receipt sent to printer');
  } catch (error) {
    toast(error.message || 'Printing failed');
  }
};

renderPreview();
setConnected();
