const encoder = new TextEncoder();
const bytes = (...values) => new Uint8Array(values);
const concat = (...arrays) => { const out = new Uint8Array(arrays.reduce((n,a)=>n+a.length,0)); let p=0; for(const a of arrays){out.set(a,p);p+=a.length;} return out; };
const line = (s='') => encoder.encode(`${s}\n`);
const money = n => Number(n || 0).toFixed(3);
function wrap(text, width){ const words=String(text).split(/\s+/); const lines=[]; let current=''; for(const word of words){ if((current+' '+word).trim().length>width && current){lines.push(current);current=word;}else current=(current+' '+word).trim(); } if(current)lines.push(current); return lines; }
function center(s,w){s=String(s);return ' '.repeat(Math.max(0,Math.floor((w-s.length)/2)))+s;}
export function buildReceipt(data, {columns=48, paperWidth=80, cut=true}={}){
 const w=Number(columns)||48, rule='-'.repeat(w), out=[bytes(0x1b,0x40),bytes(0x1b,0x61,1),bytes(0x1b,0x45,1),line(data.businessName||'YOUR BUSINESS'),bytes(0x1b,0x45,0),line('CASH SALE'),bytes(0x1b,0x61,0),line(rule)];
 const pair=(a,b)=>{ const left=String(a),right=String(b); const gap=Math.max(1,w-left.length-right.length); out.push(line(left+' '.repeat(gap)+right)); };
 pair('Order No.',data.orderNo); pair('Date',data.date); out.push(line(rule));
 pair('Amount',money(data.amount)); pair('Disc / Rebate',money(data.discount)); pair('Total',money(data.total)); pair('VAT Amount',money(data.vat)); pair('Net Amount',money(data.netAmount)); pair('Return Amount',money(data.returnAmount)); pair('Pay Mode',data.payMode); out.push(line(rule),bytes(0x1b,0x45,1)); pair('NET TOTAL',money(data.netTotal)); out.push(bytes(0x1b,0x45,0),line(rule));
 if(data.notes){out.push(line('Notes:'));for(const s of wrap(data.notes,w))out.push(line(s));}
 out.push(bytes(0x1b,0x61,1),line('Thank you!'),bytes(0x1b,0x61,0),line(''),line(''),line(''));
 if(cut)out.push(bytes(0x1d,0x56,0));
 return concat(...out);
}
export function buildTestReceipt(opts={}){return buildReceipt({businessName:'UNIVERSAL THERMAL POS',orderNo:'TEST-0001',date:new Date().toLocaleString(),amount:12.5,discount:1,total:11.5,vat:0.575,netAmount:12.075,returnAmount:0,payMode:'CASH',netTotal:12.075,notes:`Test print • ${opts.paperWidth||80}mm paper`},opts);}
