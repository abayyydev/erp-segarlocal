export interface PrintableInvoiceItem {
  description: string;
  qty: number;
  unit?: string | null;
  price: number;
  amount: number;
}

export interface PrintableBankAccount {
  bank_name: string;
  account_number: string;
  account_holder?: string;
}

export interface PrintableInvoiceData {
  invoiceNumber: string;
  invoiceDate: string;
  poNumber?: string;
  billToName: string;
  billToAddress?: string;
  billToRegional?: string;
  items: PrintableInvoiceItem[];
  subtotal: number;
  discount: number;
  shippingCost?: number;
  otherFee?: number;
  taxRate?: number;
  total: number;
  paidAmount?: number;
  balanceDue: number;
  termOfPayment?: string;
  notes?: string;
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  storeEmail?: string;
  logoUrl?: string;
  signatureUrl?: string;
  banks?: PrintableBankAccount[];
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatRpInvoice(amount: number): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp${num.toLocaleString('en-US')}`;
}

function formatInvoiceDate(raw: string): string {
  if (!raw) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (m) {
    return `${m[2]}/${m[3]}/${m[1]}`;
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

/**
 * Opens a clean A4 print/PDF window matching the official Segar Lokal.id Invoice template.
 */
export function printSegarLokalInvoice(data: PrintableInvoiceData): boolean {
  if (typeof window === 'undefined') return false;

  const printWin = window.open('', '_blank', 'width=900,height=1050');
  if (!printWin) {
    return false;
  }

  const origin = window.location.origin;
  const logoSrc = data.logoUrl || `${origin}/segar-lokal.jpeg`;
  const signatureSrc = data.signatureUrl || '';
  const storeAddressLines = (
    data.storeAddress ||
    'Almira Andalusia No.25\nKecamatan Ciomas, Kabupaten Bogor, Jawa Barat 16610'
  )
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const subtotalLessDiscount = Math.max(0, data.subtotal - data.discount);
  const taxRate = data.taxRate ?? 0;
  const totalTax = Math.round((subtotalLessDiscount * taxRate) / 100);
  const shipping = Math.max(0, data.shippingCost ?? 0);
  const otherFee = Math.max(0, data.otherFee ?? 0);

  const banks: PrintableBankAccount[] =
    data.banks && data.banks.length > 0
      ? data.banks
      : [
          {
            bank_name: 'Bank BSI',
            account_number: '7370868705',
            account_holder: 'Astri Kartika Sari',
          },
        ];

  const rowsHtml =
    data.items.length > 0
      ? data.items
          .map(
            (item, idx) => `
          <tr class="${idx % 2 === 1 ? 'zebra' : ''}">
            <td class="col-no">${idx + 1}</td>
            <td class="col-desc">${escapeHtml(item.description)}</td>
            <td class="col-qty">${escapeHtml(String(item.qty))}</td>
            <td class="col-unit">${escapeHtml((item.unit || 'PCS').toUpperCase())}</td>
            <td class="col-price">${formatRpInvoice(item.price)}</td>
            <td class="col-amount">${formatRpInvoice(item.amount)}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="6" style="text-align:center;color:#666;padding:16px;">Belum ada item produk</td></tr>`;

  const banksHtml = banks
    .map(
      (b) => `
      <div class="bank-block">
        <div>${escapeHtml(b.bank_name)}</div>
        <div>${escapeHtml(b.account_number)}</div>
        ${b.account_holder ? `<div>A.n ${escapeHtml(b.account_holder)}</div>` : ''}
      </div>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Invoice ${escapeHtml(data.invoiceNumber)} - Segar Lokal.id</title>
  <style>
    @page {
      size: A4;
      margin: 14mm 16mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Segoe UI', Calibri, Arial, Helvetica, sans-serif;
      color: #1A1A1A;
      background: #FFFFFF;
      font-size: 12px;
      line-height: 1.45;
    }
    .page {
      max-width: 780px;
      margin: 0 auto;
      padding: 12px 4px;
    }
    .invoice-title {
      text-align: center;
      font-size: 24px;
      font-weight: 800;
      letter-spacing: 1px;
      color: #1F4E15;
      margin: 0 0 18px 0;
    }
    .company-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 1.5px solid #222222;
    }
    .company-brand {
      font-size: 15px;
      font-weight: 800;
      margin: 0 0 4px 0;
    }
    .company-brand .green {
      color: #1F4E15;
    }
    .company-brand .tagline {
      color: #111111;
      font-weight: 700;
    }
    .company-info p {
      margin: 1px 0;
      font-size: 11.5px;
      color: #222222;
    }
    .logo-wrap {
      width: 96px;
      height: 96px;
      border-radius: 999px;
      border: 3px solid #E2D56B;
      background: #FBF9EA;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
      padding: 8px;
    }
    .logo-wrap img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      margin: 16px 0 18px 0;
    }
    .bill-to {
      max-width: 56%;
    }
    .bill-to-label {
      font-weight: 800;
      font-size: 11.5px;
      text-transform: uppercase;
      margin-bottom: 4px;
      color: #111111;
    }
    .bill-to-name {
      font-weight: 700;
      font-size: 12px;
      margin-bottom: 2px;
    }
    .bill-to p {
      margin: 1px 0;
      font-size: 11.5px;
      color: #222222;
    }
    .inv-meta {
      border-collapse: collapse;
      min-width: 230px;
    }
    .inv-meta td {
      padding: 2px 4px;
      font-size: 11.5px;
    }
    .inv-meta td.k {
      text-align: right;
      padding-right: 18px;
      color: #222222;
    }
    .inv-meta td.k.bold,
    .inv-meta td.v.bold {
      font-weight: 800;
    }
    .inv-meta td.v {
      text-align: right;
      color: #111111;
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    table.items th {
      background: #1F4E15;
      color: #FFFFFF;
      font-weight: 700;
      font-size: 11.5px;
      padding: 7px 8px;
      border: 1px solid #1F4E15;
      text-align: center;
    }
    table.items td {
      padding: 6px 8px;
      border: 1px solid #333333;
      font-size: 11.5px;
      vertical-align: middle;
    }
    table.items tr.zebra td {
      background: #EAF4E7;
    }
    .col-no { width: 38px; text-align: center; }
    .col-desc { text-align: left; }
    .col-qty { width: 64px; text-align: center; }
    .col-unit { width: 66px; text-align: center; }
    .col-price { width: 105px; text-align: right; }
    .col-amount { width: 118px; text-align: right; }

    .bottom-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      margin-top: 8px;
    }
    .left-notes {
      flex: 1;
      font-size: 11.5px;
    }
    .thank-you {
      font-weight: 800;
      margin-bottom: 24px;
    }
    .pay-title {
      font-weight: 800;
      margin-bottom: 4px;
    }
    .bank-block {
      margin-bottom: 8px;
      color: #222222;
      line-height: 1.5;
    }
    .extra-note {
      margin-top: 10px;
      font-size: 11px;
      color: #444444;
    }
    .right-totals {
      width: 280px;
      flex-shrink: 0;
    }
    table.summary {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.5px;
    }
    table.summary td {
      padding: 4px 8px;
    }
    table.summary td.lbl {
      text-align: right;
      color: #222222;
    }
    table.summary td.val {
      text-align: right;
      width: 118px;
      color: #111111;
    }
    table.summary tr.sub-row td {
      font-weight: 800;
      padding-bottom: 8px;
      border-bottom: 1.2px solid #222222;
    }
    table.summary tr.balance-row td.lbl {
      font-weight: 800;
      border-bottom: 1.2px solid #222222;
      padding-top: 6px;
      padding-bottom: 6px;
    }
    table.summary tr.balance-row td.val {
      font-weight: 800;
      background: #B8D9A8;
      border-bottom: 1.2px solid #222222;
      padding-top: 6px;
      padding-bottom: 6px;
    }
    .signature-box {
      margin-top: 28px;
      text-align: center;
      padding-left: 70px;
    }
    .signature-space {
      height: 62px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 4px;
    }
    .signature-space img {
      max-height: 58px;
      max-width: 170px;
      object-fit: contain;
    }
    .signature-label {
      font-weight: 800;
      font-size: 11.5px;
    }
    .no-print-bar {
      position: sticky;
      top: 0;
      background: #EDF7EE;
      border-bottom: 1px solid #CBE6CD;
      padding: 10px 16px;
      display: flex;
      justify-content: center;
      gap: 10px;
      margin-bottom: 12px;
    }
    .no-print-btn {
      background: #2E7D32;
      color: #FFFFFF;
      border: none;
      border-radius: 8px;
      padding: 8px 18px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .no-print-btn.secondary {
      background: #FFFFFF;
      color: #2E7D32;
      border: 1px solid #2E7D32;
    }
    @media print {
      .no-print-bar {
        display: none !important;
      }
      .page {
        padding: 0;
      }
    }
  </style>
</head>
<body>
  <div class="no-print-bar">
    <button class="no-print-btn" onclick="window.print()">Cetak / Simpan PDF</button>
    <button class="no-print-btn secondary" onclick="window.close()">Tutup</button>
  </div>

  <div class="page">
    <h1 class="invoice-title">INVOICE</h1>

    <div class="company-row">
      <div class="company-info">
        <p class="company-brand">
          <span class="green">${escapeHtml((data.storeName || 'SEGAR LOKAL.ID').toUpperCase())}</span>
          <span class="tagline"> Fresh &bull; Local &bull; Trusted</span>
        </p>
        ${storeAddressLines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}
        <p>Phone : ${escapeHtml(data.storePhone || '082111695640')}</p>
        <p>Email &nbsp;: ${escapeHtml(data.storeEmail || 'segarlokal.id@gmail.com')}</p>
      </div>
      <div class="logo-wrap">
        <img src="${logoSrc}" alt="Segar Lokal.id" />
      </div>
    </div>

    <div class="meta-row">
      <div class="bill-to">
        <div class="bill-to-label">BILL TO</div>
        <div class="bill-to-name">${escapeHtml(data.billToName || '-')}</div>
        ${data.billToAddress ? `<p>${escapeHtml(data.billToAddress)}</p>` : ''}
        ${data.billToRegional ? `<p>${escapeHtml(data.billToRegional)}</p>` : ''}
      </div>

      <table class="inv-meta">
        <tr>
          <td class="k bold">Invoice No:</td>
          <td class="v bold">${escapeHtml(data.invoiceNumber)}</td>
        </tr>
        <tr>
          <td class="k">Invoice Date:</td>
          <td class="v">${escapeHtml(formatInvoiceDate(data.invoiceDate))}</td>
        </tr>
        <tr>
          <td class="k">PO No:</td>
          <td class="v">${escapeHtml(data.poNumber || '-')}</td>
        </tr>
      </table>
    </div>

    <table class="items">
      <thead>
        <tr>
          <th class="col-no">No</th>
          <th class="col-desc">Description</th>
          <th class="col-qty">Qty</th>
          <th class="col-unit">Unit</th>
          <th class="col-price">Price</th>
          <th class="col-amount">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="bottom-row">
      <div class="left-notes">
        <div class="thank-you">Thank you for your business,</div>
        <div class="pay-title">Payment Instructions</div>
        ${banksHtml}
        ${
          data.termOfPayment
            ? `<div class="extra-note"><strong>Term of Payment:</strong> ${escapeHtml(data.termOfPayment)}</div>`
            : ''
        }
        ${
          data.notes
            ? `<div class="extra-note"><strong>Catatan:</strong> ${escapeHtml(data.notes)}</div>`
            : ''
        }
      </div>

      <div class="right-totals">
        <table class="summary">
          <tr class="sub-row">
            <td class="lbl">Subtotal</td>
            <td class="val">${formatRpInvoice(data.subtotal)}</td>
          </tr>
          <tr>
            <td class="lbl">Discount</td>
            <td class="val">${formatRpInvoice(data.discount)}</td>
          </tr>
          <tr>
            <td class="lbl">Subtotal Less Discount</td>
            <td class="val">${formatRpInvoice(subtotalLessDiscount)}</td>
          </tr>
          ${
            shipping > 0
              ? `<tr><td class="lbl">Shipping</td><td class="val">${formatRpInvoice(shipping)}</td></tr>`
              : ''
          }
          ${
            otherFee > 0
              ? `<tr><td class="lbl">Other Fee</td><td class="val">${formatRpInvoice(otherFee)}</td></tr>`
              : ''
          }
          <tr>
            <td class="lbl">Tax Rate (%)</td>
            <td class="val">${taxRate}</td>
          </tr>
          <tr>
            <td class="lbl">Total Tax</td>
            <td class="val">${formatRpInvoice(totalTax)}</td>
          </tr>
          <tr>
            <td class="lbl"><strong>Total</strong></td>
            <td class="val"><strong>${formatRpInvoice(data.total)}</strong></td>
          </tr>
          ${
            (data.paidAmount ?? 0) > 0
              ? `<tr><td class="lbl">Paid</td><td class="val">${formatRpInvoice(data.paidAmount ?? 0)}</td></tr>`
              : ''
          }
          <tr class="balance-row">
            <td class="lbl">Balance Due</td>
            <td class="val">${formatRpInvoice(data.balanceDue)}</td>
          </tr>
        </table>

        <div class="signature-box">
          <div class="signature-space">
            ${signatureSrc ? `<img src="${signatureSrc}" alt="Tanda Tangan" />` : ''}
          </div>
          <div class="signature-label">Authorized by,</div>
          <div class="signature-label">${escapeHtml(data.storeName || 'Segar Lokal.id')}</div>
        </div>
      </div>
    </div>
  </div>

  <script>
    window.addEventListener('load', function () {
      setTimeout(function () {
        window.print();
      }, 250);
    });
  </script>
</body>
</html>`;

  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  return true;
}
