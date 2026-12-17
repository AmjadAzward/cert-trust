import QRCode from 'qrcode';
import { PDFDocument } from 'pdf-lib';
import { standardDesign, type Design } from './design';

// Browser fonts preserve names in Sinhala and Tamil without embedding separate font files.
export async function downloadCertificate(cert: {
  title: string;
  recipient_name: string;
  institute_name: string;
  certificate_code: string;
  issuer_name: string;
  summary: string;
  issued_at: string;
  expires_at: string | null;
  design?: Design | null;
  status: string;
}) {
  const design = cert.design || standardDesign;
  const canvas = document.createElement('canvas');
  canvas.width = 1684;
  canvas.height = 1190;
  const c = canvas.getContext('2d')!;
  const classic = design.layout === 'classic';
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 1684, 1190);
  c.strokeStyle = c.fillStyle = design.accent;
  c.lineWidth = 8;
  if (classic) {
    c.strokeRect(40, 40, 1604, 1110);
    c.lineWidth = 2;
    c.strokeRect(60, 60, 1564, 1070);
  } else c.fillRect(0, 0, 56, 1190);
  c.textAlign = classic ? 'center' : 'left';
  const x = classic ? 842 : 132;
  const pos = design.positions;
  if (pos) {
    const qr = new Image();
    qr.src = await QRCode.toDataURL(location.origin + '/verify');
    await qr.decode();
    c.drawImage(qr, pos.qr.x * 16.84 - 64, pos.qr.y * 11.9 - 64, 128, 128);
  }
  if (design.logo) {
    const image = new Image();
    image.src = design.logo;
    await image.decode();
    const scale = 110 / Math.max(image.width, image.height);
    c.drawImage(
      image,
      pos ? pos.logo.x * 16.84 - (image.width * scale) / 2 : classic ? x - (image.width * scale) / 2 : x,
      pos ? pos.logo.y * 11.9 - (image.height * scale) / 2 : 96,
      image.width * scale,
      image.height * scale,
    );
  }
  c.fillStyle = '#151632';
  const text = (value: string, y: number, font: string, pt?: { x: number; y: number }) => {
    if (pt) {
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = font;
      c.fillText(value, pt.x * 16.84, pt.y * 11.9, Math.min(pt.x, 100 - pt.x) * 33.68 - 140);
      c.restore();
      return;
    }
    c.font = font;
    c.fillText(value, x, y, 1420);
  };
  const face = classic ? 'serif' : 'sans-serif';
  text(cert.institute_name, 264, 'bold 38px sans-serif');
  text(cert.title, 390, 'bold 76px ' + face, pos?.title);
  text('AWARDED TO', 480, '28px sans-serif');
  text(cert.recipient_name, 578, 'bold 70px ' + face);
  c.font = '29px sans-serif';
  const lines = cert.summary.match(/.{1,85}(?:\s|$)|.{1,85}/gu) ?? [];
  lines
    .slice(0, 5)
    .forEach((line, i) => text(line + (i === 4 && lines.length > 5 ? '…' : ''), 654 + i * 40, c.font));
  text(design.signer || cert.issuer_name, 922, 'italic 44px serif', pos?.signer);
  const expiry = cert.expires_at
    ? '   ·   Expires ' + new Date(cert.expires_at).toLocaleDateString()
    : '';
  text('Issued ' + new Date(cert.issued_at).toLocaleDateString() + expiry, 992, '28px sans-serif');
  text(
    cert.certificate_code +
      '   ·   ' +
      cert.status.toUpperCase() +
      '   ·   Check current status via the holder’s verification link',
    1064,
    '26px sans-serif',
  );
  const pdf = await PDFDocument.create();
  const png = await pdf.embedPng(canvas.toDataURL());
  pdf.addPage([842, 595]).drawImage(png, { x: 0, y: 0, width: 842, height: 595 });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' }),
  );
  link.download = cert.certificate_code + '.pdf';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
