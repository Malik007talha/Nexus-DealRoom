import PDFDocument from 'pdfkit';

const COLOR = { primary: '#1F6F5C', text: '#14201D', muted: '#5B6B67', border: '#E1E6E4' };
const LEFT = 50;
const RIGHT = 545;
const WIDTH = RIGHT - LEFT;
const BOTTOM_LIMIT = 740; // leave room for the footer

/** Table columns: [x, width, alignment]. */
const COLS = {
  item: [50, 155, 'left'],
  qty: [205, 35, 'right'],
  unit: [240, 80, 'right'],
  discount: [320, 75, 'right'],
  tax: [395, 70, 'right'],
  total: [465, 80, 'right'],
};

const number = (minor) =>
  (minor / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const longDate = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const longDateTime = (iso) =>
  `${new Date(iso).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' })} UTC`;

function drawHeader(doc, s) {
  doc.fillColor(COLOR.primary).font('Helvetica-Bold').fontSize(18).text(s.company.name, LEFT, 50, { width: 280 });
  const contact = [s.company.address, s.company.email, s.company.phone].filter(Boolean).join('\n');
  if (contact) doc.fillColor(COLOR.muted).font('Helvetica').fontSize(9).text(contact, LEFT, doc.y + 2, { width: 280 });

  doc.fillColor(COLOR.text).font('Helvetica-Bold').fontSize(20).text('PROPOSAL', 330, 50, { width: 215, align: 'right' });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(COLOR.muted)
    .text(`${s.number} · version ${s.version}`, 330, 76, { width: 215, align: 'right' })
    .text(`Issued ${longDate(s.issuedAt)}`, 330, 90, { width: 215, align: 'right' })
    .text(`Valid until ${longDate(s.validUntil)}`, 330, 104, { width: 215, align: 'right' });

  const y = Math.max(doc.y, 125) + 10;
  doc.moveTo(LEFT, y).lineTo(RIGHT, y).strokeColor(COLOR.border).lineWidth(1).stroke();
  return y + 16;
}

function drawParties(doc, s, y) {
  const label = (text, x) => doc.fillColor(COLOR.muted).font('Helvetica-Bold').fontSize(8).text(text.toUpperCase(), x, y, { width: 230 });
  label('Prepared for', LEFT);
  label('Deal', 310);

  const clientLines = [s.client.name, s.client.company, s.client.email].filter(Boolean).join('\n');
  doc.fillColor(COLOR.text).font('Helvetica').fontSize(10).text(clientLines, LEFT, y + 13, { width: 230 });
  const leftEnd = doc.y;
  doc.text(`${s.dealTitle}\nPrepared by ${s.preparedBy}`, 310, y + 13, { width: 235 });
  return Math.max(leftEnd, doc.y) + 20;
}

function drawTableHeader(doc, y) {
  doc.rect(LEFT, y, WIDTH, 20).fill('#F0F3F2');
  doc.fillColor(COLOR.muted).font('Helvetica-Bold').fontSize(8);
  const heads = { item: 'ITEM', qty: 'QTY', unit: 'UNIT PRICE', discount: 'DISCOUNT', tax: 'TAX', total: 'TOTAL' };
  Object.entries(COLS).forEach(([key, [x, w, align]]) => {
    doc.text(heads[key], x + (key === 'item' ? 6 : 0), y + 6, { width: w - (key === 'total' ? 6 : 0), align, lineBreak: false });
  });
  return y + 26;
}

function drawLines(doc, s, startY) {
  let y = drawTableHeader(doc, startY);
  doc.fontSize(9);
  s.lines.forEach((l) => {
    doc.font('Helvetica-Bold').fontSize(9);
    const nameH = doc.heightOfString(l.name, { width: COLS.item[1] - 6 });
    doc.font('Helvetica').fontSize(8);
    const descH = l.description ? doc.heightOfString(l.description, { width: COLS.item[1] - 6 }) : 0;
    const rowH = Math.max(nameH + descH, 12) + 12;

    if (y + rowH > BOTTOM_LIMIT) {
      doc.addPage();
      y = drawTableHeader(doc, 50);
    }

    doc.fillColor(COLOR.text).font('Helvetica-Bold').fontSize(9).text(l.name, COLS.item[0] + 6, y, { width: COLS.item[1] - 6 });
    if (l.description) {
      doc.fillColor(COLOR.muted).font('Helvetica').fontSize(8).text(l.description, COLS.item[0] + 6, y + nameH + 1, { width: COLS.item[1] - 6 });
    }
    doc.fillColor(COLOR.text).font('Helvetica').fontSize(8.5);
    const cell = (key, text, dx = 0) =>
      doc.text(text, COLS[key][0], y, { width: COLS[key][1] - dx, align: COLS[key][2], lineBreak: false });
    cell('qty', String(l.quantity));
    cell('unit', number(l.unitPrice));
    cell('discount', number(l.discount));
    cell('tax', `${number(l.tax)}`);
    cell('total', number(l.total), 6);
    doc.fillColor(COLOR.muted).fontSize(7).text(`${l.taxBps / 100}%`, COLS.tax[0], y + 11, { width: COLS.tax[1], align: 'right', lineBreak: false });

    y += rowH;
    doc.moveTo(LEFT, y - 4).lineTo(RIGHT, y - 4).strokeColor(COLOR.border).lineWidth(0.5).stroke();
  });
  return y + 6;
}

function drawTotals(doc, s, startY) {
  let y = startY;
  if (y + 100 > BOTTOM_LIMIT) { doc.addPage(); y = 50; }
  const row = (label, value, bold = false) => {
    doc.fillColor(bold ? COLOR.text : COLOR.muted).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9.5);
    doc.text(label, 330, y, { width: 110, lineBreak: false });
    doc.fillColor(COLOR.text).text(value, 440, y, { width: 105, align: 'right', lineBreak: false });
    y += bold ? 20 : 16;
  };
  row('Subtotal', `${s.currency} ${number(s.totals.subtotal)}`);
  row('Discount', s.totals.discount ? `- ${s.currency} ${number(s.totals.discount)}` : `${s.currency} ${number(0)}`);
  row('Tax', `${s.currency} ${number(s.totals.tax)}`);
  doc.moveTo(330, y - 2).lineTo(RIGHT, y - 2).strokeColor(COLOR.border).lineWidth(1).stroke();
  y += 4;
  row('Total', `${s.currency} ${number(s.totals.total)}`, true);
  return y + 14;
}

function drawTerms(doc, s, y) {
  doc.x = LEFT;
  doc.y = y;
  doc.fillColor(COLOR.text).font('Helvetica-Bold').fontSize(10).text('Validity', LEFT, doc.y, { width: WIDTH });
  doc.font('Helvetica').fontSize(9).fillColor(COLOR.text)
    .text(`This proposal is valid until ${longDate(s.validUntil)}.`, LEFT, doc.y + 2, { width: WIDTH });
  if (s.terms) {
    doc.moveDown(0.8);
    doc.font('Helvetica-Bold').fontSize(10).text('Terms and conditions', LEFT, doc.y, { width: WIDTH });
    doc.font('Helvetica').fontSize(9).text(s.terms, LEFT, doc.y + 2, { width: WIDTH });
  }
  return doc.y + 24;
}

function drawSignature(doc, s, signature, y, unsignedSha256) {
  if (y + 150 > BOTTOM_LIMIT) { doc.addPage(); y = 50; }
  doc.fillColor(COLOR.text).font('Helvetica-Bold').fontSize(10).text('Acceptance', LEFT, y, { width: WIDTH });
  doc.font('Helvetica').fontSize(9).fillColor(COLOR.muted)
    .text('By signing below, the client accepts this proposal and its terms.', LEFT, y + 14, { width: WIDTH });

  const boxY = y + 38;
  doc.rect(LEFT, boxY, 240, 70).strokeColor(COLOR.border).lineWidth(1).stroke();
  if (signature) {
    doc.image(signature.image, LEFT + 10, boxY + 5, { fit: [220, 60], align: 'center', valign: 'center' });
  }
  doc.fillColor(COLOR.muted).font('Helvetica').fontSize(8).text('Signature', LEFT, boxY + 74, { width: 240 });

  doc.fillColor(COLOR.text).font('Helvetica').fontSize(10);
  doc.text(signature ? signature.signerName : '______________________________', 310, boxY + 28, { width: 235 });
  doc.fillColor(COLOR.muted).fontSize(8).text('Name', 310, boxY + 44, { width: 235 });
  doc.fillColor(COLOR.text).fontSize(10).text(signature ? longDate(signature.signedAt) : '______________________________', 310, boxY + 56, { width: 235 });
  doc.fillColor(COLOR.muted).fontSize(8).text('Date', 310, boxY + 72, { width: 235 });

  if (signature) {
    doc.fillColor(COLOR.muted).font('Helvetica').fontSize(7.5).text(
      `Signed electronically on ${longDateTime(signature.signedAt)}.\nFingerprint of the proposal that was signed (SHA-256): ${unsignedSha256}`,
      LEFT, boxY + 92, { width: WIDTH },
    );
  }
}

function drawFooters(doc, s) {
  const { start, count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i += 1) {
    doc.switchToPage(start + i);
    const saved = doc.page.margins.bottom;
    doc.page.margins.bottom = 0; // allow drawing in the bottom margin without starting a new page
    doc.fillColor(COLOR.muted).font('Helvetica').fontSize(8)
      .text(`${s.company.name} · ${s.number} v${s.version} · Page ${i + 1} of ${count}`, LEFT, 800, { width: WIDTH, align: 'center', lineBreak: false });
    doc.page.margins.bottom = saved;
  }
}

/**
 * Builds the proposal PDF from a frozen snapshot. Pass `signature` ({ image, signerName, signedAt })
 * and the fingerprint of the original PDF to produce the signed version.
 */
export function buildProposalPdf(snapshot, { signature = null, unsignedSha256 = '' } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      bufferPages: true,
      info: { Title: `Proposal ${snapshot.number}`, Author: snapshot.company.name },
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      let y = drawHeader(doc, snapshot);
      y = drawParties(doc, snapshot, y);
      y = drawLines(doc, snapshot, y);
      y = drawTotals(doc, snapshot, y);
      y = drawTerms(doc, snapshot, y);
      drawSignature(doc, snapshot, signature, y, unsignedSha256);
      drawFooters(doc, snapshot);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}