import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const COLORS = {
  navy: rgb(8 / 255, 27 / 255, 47 / 255),
  slateDark: rgb(30 / 255, 41 / 255, 59 / 255),
  muted: rgb(100 / 255, 116 / 255, 139 / 255),
  gold: rgb(240 / 255, 180 / 255, 41 / 255),
  rowAlt: rgb(246 / 255, 248 / 255, 251 / 255),
  border: rgb(226 / 255, 232 / 255, 240 / 255),
  white: rgb(1, 1, 1),
  pillBg: rgb(255 / 255, 248 / 255, 225 / 255),
  pillText: rgb(146 / 255, 64 / 255, 14 / 255),
};

const PAGE_W = 595.28; // A4 width (pt)
const PAGE_H = 841.89; // A4 height (pt)
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BRAND_NAME = 'LevelUp Consultancy';
const SUPPORT_LINE =
  'LevelUp Consultancy  |  Puduchatram, Namakkal, Tamil Nadu  |  +91 90033 24560 / +91 87786 35855  |  info@levelup-consultancy.org';

const pdfSafe = (value, fallback = '—') => {
  const raw = String(value ?? '').trim();
  if (!raw) return fallback;
  const cleaned = raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022|\u00B7/g, '|')
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
  return cleaned || fallback;
};

const formatDateIN = (iso) => {
  if (!iso) return new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const safeFilePart = (raw, fallback) => {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .slice(0, 60);
  return cleaned || fallback;
};

function wrapText(text, font, size, maxWidth) {
  const words = pdfSafe(text, '—').split(' ');
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // Hard-break very long single tokens (e.g. emails/URLs)
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, size) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ['—'];
}

async function tryEmbedLogo(pdfDoc) {
  try {
    const res = await fetch('/levelup-logo-horizontal.png');
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return await pdfDoc.embedPng(bytes);
  } catch {
    return null;
  }
}

function triggerDownload(pdfBytes, fileName) {
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function drawFooter(page, font) {
  const y = 34;
  page.drawLine({
    start: { x: MARGIN, y: y + 12 },
    end: { x: PAGE_W - MARGIN, y: y + 12 },
    thickness: 1,
    color: COLORS.gold,
  });
  const text = pdfSafe(SUPPORT_LINE);
  const textW = font.widthOfTextAtSize(text, 7.5);
  page.drawText(text, {
    x: Math.max(MARGIN, (PAGE_W - textW) / 2),
    y,
    size: 7.5,
    font,
    color: COLORS.muted,
  });
}

async function buildBrandedPdf({ docTitle, subtitle, referenceLabel, referenceId, sections }) {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const logoImage = await tryEmbedLogo(pdfDoc);

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);

  // Top navy hero banner
  const headerH = 92;
  page.drawRectangle({
    x: 0,
    y: PAGE_H - headerH,
    width: PAGE_W,
    height: headerH,
    color: COLORS.navy,
  });
  // Gold accent stripe
  page.drawRectangle({
    x: 0,
    y: PAGE_H - headerH - 4,
    width: PAGE_W,
    height: 4,
    color: COLORS.gold,
  });

  if (logoImage) {
    const scale = 30 / logoImage.height;
    const drawW = logoImage.width * scale;
    page.drawImage(logoImage, {
      x: MARGIN,
      y: PAGE_H - 48,
      width: Math.min(drawW, 145),
      height: 30,
    });
  } else {
    page.drawText(BRAND_NAME, {
      x: MARGIN,
      y: PAGE_H - 40,
      size: 16,
      font: fontBold,
      color: COLORS.white,
    });
  }

  page.drawText(pdfSafe(docTitle), {
    x: MARGIN,
    y: PAGE_H - 68,
    size: 13.5,
    font: fontBold,
    color: COLORS.white,
  });
  page.drawText(pdfSafe(subtitle), {
    x: MARGIN,
    y: PAGE_H - 82,
    size: 8.5,
    font: fontRegular,
    color: rgb(203 / 255, 213 / 255, 225 / 255),
  });

  // Right-side Reference ID pill
  const refText = pdfSafe(referenceId, 'PENDING');
  const pillLabel = pdfSafe(referenceLabel, 'REFERENCE ID');
  const refW = fontBold.widthOfTextAtSize(refText, 10.5);
  const labelW = fontBold.widthOfTextAtSize(pillLabel, 7);
  const pillW = Math.max(refW, labelW) + 26;
  const pillH = 42;
  const pillX = PAGE_W - MARGIN - pillW;
  const pillY = PAGE_H - 68;

  page.drawRectangle({
    x: pillX,
    y: pillY,
    width: pillW,
    height: pillH,
    color: COLORS.pillBg,
    borderColor: COLORS.gold,
    borderWidth: 1,
  });
  page.drawText(pillLabel, {
    x: pillX + (pillW - labelW) / 2,
    y: pillY + 26,
    size: 7,
    font: fontBold,
    color: COLORS.pillText,
  });
  page.drawText(refText, {
    x: pillX + (pillW - refW) / 2,
    y: pillY + 11,
    size: 10.5,
    font: fontBold,
    color: COLORS.navy,
  });

  let cursorY = PAGE_H - headerH - 28;
  const labelColW = 158;
  const valueColW = CONTENT_W - labelColW - 22;

  const ensureSpace = (neededH) => {
    if (cursorY - neededH < 64) {
      drawFooter(page, fontRegular);
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      // Compact continuation bar
      page.drawRectangle({
        x: 0,
        y: PAGE_H - 36,
        width: PAGE_W,
        height: 36,
        color: COLORS.navy,
      });
      page.drawRectangle({
        x: 0,
        y: PAGE_H - 39,
        width: PAGE_W,
        height: 3,
        color: COLORS.gold,
      });
      page.drawText(pdfSafe(`${BRAND_NAME} — ${docTitle} (${referenceId})`), {
        x: MARGIN,
        y: PAGE_H - 23,
        size: 9,
        font: fontBold,
        color: COLORS.white,
      });
      cursorY = PAGE_H - 60;
    }
  };

  for (const section of sections) {
    ensureSpace(54);

    // Section heading bar
    page.drawRectangle({
      x: MARGIN,
      y: cursorY - 20,
      width: CONTENT_W,
      height: 20,
      color: COLORS.rowAlt,
      borderColor: COLORS.border,
      borderWidth: 0.75,
    });
    page.drawRectangle({
      x: MARGIN,
      y: cursorY - 20,
      width: 4,
      height: 20,
      color: COLORS.gold,
    });
    page.drawText(pdfSafe(section.title).toUpperCase(), {
      x: MARGIN + 12,
      y: cursorY - 13.5,
      size: 8.5,
      font: fontBold,
      color: COLORS.navy,
    });
    cursorY -= 24;

    section.rows.forEach(([label, value], idx) => {
      const lines = wrapText(value, fontRegular, 9.2, valueColW);
      const rowH = Math.max(20, lines.length * 12.5 + 8);
      ensureSpace(rowH + 6);

      if (idx % 2 === 1) {
        page.drawRectangle({
          x: MARGIN,
          y: cursorY - rowH,
          width: CONTENT_W,
          height: rowH,
          color: COLORS.rowAlt,
        });
      }
      page.drawLine({
        start: { x: MARGIN, y: cursorY - rowH },
        end: { x: PAGE_W - MARGIN, y: cursorY - rowH },
        thickness: 0.5,
        color: COLORS.border,
      });

      page.drawText(pdfSafe(label), {
        x: MARGIN + 10,
        y: cursorY - 13.5,
        size: 8.5,
        font: fontBold,
        color: COLORS.muted,
      });

      lines.forEach((line, lineIdx) => {
        page.drawText(line, {
          x: MARGIN + labelColW + 12,
          y: cursorY - 13.5 - lineIdx * 12.5,
          size: 9.2,
          font: fontRegular,
          color: COLORS.slateDark,
        });
      });

      cursorY -= rowH;
    });

    cursorY -= 16;
  }

  // Disclaimer note
  ensureSpace(44);
  page.drawRectangle({
    x: MARGIN,
    y: cursorY - 34,
    width: CONTENT_W,
    height: 34,
    color: COLORS.pillBg,
    borderColor: COLORS.gold,
    borderWidth: 0.75,
  });
  page.drawText('Note: Please keep this receipt and reference ID handy for counselling and admission verification.', {
    x: MARGIN + 12,
    y: cursorY - 15,
    size: 8.2,
    font: fontBold,
    color: COLORS.navy,
  });
  page.drawText('Sensitive identification numbers (such as Aadhaar) are intentionally excluded from downloaded receipts.', {
    x: MARGIN + 12,
    y: cursorY - 26,
    size: 7.5,
    font: fontRegular,
    color: COLORS.pillText,
  });

  drawFooter(page, fontRegular);
  return await pdfDoc.save();
}

/**
 * Generates and automatically downloads a styled A4 PDF receipt for a
 * submitted student admission application (never includes aadhar_number).
 */
export async function downloadApplicationPdf(record) {
  const safe = { ...(record || {}) };
  delete safe.aadhar_number;
  const appId = safe.application_id || `APP-${new Date().toISOString().slice(0, 10)}`;
  const fullName = [safe.first_name, safe.last_name].filter(Boolean).join(' ') || 'Applicant';
  const fullAddress = [safe.address_line1, safe.address_line2, safe.city, safe.pincode]
    .filter(Boolean)
    .join(', ');

  const pdfBytes = await buildBrandedPdf({
    docTitle: 'Admission Application Receipt',
    subtitle: `Submitted on ${formatDateIN(safe.created_at)} | Official Acknowledgement`,
    referenceLabel: 'APPLICATION ID',
    referenceId: appId,
    sections: [
      {
        title: '1. Selected Institution & Course',
        rows: [
          ['Institution Name', safe.college_name],
          ['District / City', safe.college_city],
          ['Course Selected', safe.course_name],
          ['Category', safe.selected_category],
          ['Degree Type', safe.selected_degree_type],
          ['Status', String(safe.status || 'new').toUpperCase()],
        ],
      },
      {
        title: '2. Student Bio-Data',
        rows: [
          ['Applicant Name', fullName],
          ['Gender', safe.gender],
          ['Date of Birth', safe.date_of_birth],
          ['Mobile Number', safe.mobile_number ? `+91 ${safe.mobile_number}` : ''],
          ['Email Address', safe.email_id],
          ['Community', safe.community],
          ['Blood Group', safe.blood_group],
        ],
      },
      {
        title: '3. Parents & Address',
        rows: [
          ['Father Name', safe.father_name],
          ['Father Mobile', safe.father_mobile ? `+91 ${safe.father_mobile}` : ''],
          ['Mother Name', safe.mother_name],
          ['Mother Mobile', safe.mother_mobile ? `+91 ${safe.mother_mobile}` : ''],
          ['Address', fullAddress],
        ],
      },
      {
        title: '4. Academic Details',
        rows: [
          ['10th Marks (%)', safe.tenth_marks_percentage != null && safe.tenth_marks_percentage !== '' ? `${safe.tenth_marks_percentage}%` : ''],
          ['12th Marks (%)', safe.twelfth_marks_percentage != null && safe.twelfth_marks_percentage !== '' ? `${safe.twelfth_marks_percentage}%` : ''],
          ['Reference Name', safe.reference_name || 'Direct'],
        ],
      },
    ],
  });

  const fileName = `LevelUp_Application_${safeFilePart(appId, 'Receipt')}.pdf`;
  triggerDownload(pdfBytes, fileName);
  return fileName;
}

/**
 * Generates and automatically downloads a styled A4 PDF receipt for a
 * submitted contact enquiry.
 */
export async function downloadContactPdf(record) {
  const safe = record || {};
  const refId = safe.reference_id || `MSG-${new Date().toISOString().slice(0, 10)}`;

  const pdfBytes = await buildBrandedPdf({
    docTitle: 'Consultation Enquiry Receipt',
    subtitle: `Submitted on ${formatDateIN(safe.created_at)} | Official Acknowledgement`,
    referenceLabel: 'ENQUIRY REF ID',
    referenceId: refId,
    sections: [
      {
        title: 'Enquiry Details',
        rows: [
          ['Reference ID', refId],
          ['Full Name', safe.name || safe.full_name],
          ['Phone Number', safe.phone ? `+91 ${safe.phone}` : ''],
          ['Email Address', safe.email],
          ['Subject', safe.subject],
          ['Message', safe.message],
        ],
      },
    ],
  });

  const fileName = `LevelUp_Enquiry_${safeFilePart(refId, 'Receipt')}.pdf`;
  triggerDownload(pdfBytes, fileName);
  return fileName;
}
