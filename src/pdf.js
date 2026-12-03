import fs from 'node:fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { config } from './config.js';
import { formatDateTime } from './util.js';
import {
  GSB_COMPANY,
  GSB_COMPANY_SUB,
  GSB_DOC_SUB,
  GSB_DOC_TITLE,
  GSB_SOURCES,
  coverView,
  formatMoney,
  matchSignatureBlocks,
  scopeLabel,
} from './gsb.js';
import { extractDocxTextFromBuffer } from './ai.js';

const A4 = [595.28, 841.89];
const MARGIN = 26;
const CONTENT_W = A4[0] - MARGIN * 2;

const RED = rgb(200 / 255, 16 / 255, 46 / 255);
const RED_SOFT = rgb(251 / 255, 234 / 255, 236 / 255);
const INK = rgb(0.102, 0.102, 0.102);
const MUTED = rgb(0.353, 0.373, 0.416);
const LINE = rgb(241 / 255, 201 / 255, 207 / 255);
const HAIR = rgb(0.86, 0.87, 0.89);
const FIELD_BG = rgb(1, 0.965, 0.969);
const WHITE = rgb(1, 1, 1);
const EMPTY = rgb(0.64, 0.65, 0.67);

function sanitize(text) {
  return String(text ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '-')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF\n]/g, '');
}

function oneLine(text) {
  return sanitize(text).replace(/\s*\n+\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

function wrap(text, font, size, maxWidth) {
  const lines = [];
  const paragraphs = sanitize(text).split('\n');
  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }
    const words = paragraph.split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) <= maxWidth) {
        line = test;
      } else {
        if (line) lines.push(line);
        if (font.widthOfTextAtSize(word, size) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, size) > maxWidth) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          line = chunk;
        } else {
          line = word;
        }
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function fit(text, font, size, maxWidth) {
  let value = oneLine(text);
  if (!value) return '';
  if (font.widthOfTextAtSize(value, size) <= maxWidth) return value;
  while (value.length > 1 && font.widthOfTextAtSize(`${value}...`, size) > maxWidth) {
    value = value.slice(0, -1);
  }
  return `${value.trimEnd()}...`;
}

function shortHash(hash) {
  return hash ? `${hash.slice(0, 10)}...${hash.slice(-6)}` : '—';
}

class Layout {
  constructor(pdf, font, bold, createInitialPage = true) {
    this.pdf = pdf;
    this.font = font;
    this.bold = bold;
    this.page = null;
    this.y = 0;
    if (createInitialPage) this.newPage();
  }

  newPage() {
    this.page = this.pdf.addPage(A4);
    this.page.font = this.font;
    this.page.bold = this.bold;
    this.y = A4[1] - MARGIN;
    return this.page;
  }

  runningHeader() {
    this.page.drawText(sanitize(GSB_COMPANY), {
      x: MARGIN,
      y: A4[1] - 26,
      size: 9,
      font: this.bold,
      color: RED,
    });
    this.page.drawText(sanitize(`${GSB_DOC_TITLE} · uso interno`), {
      x: A4[0] - MARGIN - 92,
      y: A4[1] - 26,
      size: 6.4,
      font: this.font,
      color: MUTED,
    });
    this.page.drawLine({
      start: { x: MARGIN, y: A4[1] - 33 },
      end: { x: A4[0] - MARGIN, y: A4[1] - 33 },
      thickness: 1,
      color: LINE,
    });
    this.y = A4[1] - 46;
  }

  ensure(height) {
    if (this.y - height < MARGIN) {
      this.newPage();
      this.runningHeader();
    }
  }
}

function drawCoverHeader(layout) {
  const { page, font, bold } = layout;
  const top = A4[1];

  page.drawText(sanitize(GSB_COMPANY), {
    x: MARGIN,
    y: top - 32,
    size: 18,
    font: bold,
    color: RED,
  });
  page.drawText(sanitize(GSB_COMPANY_SUB.toUpperCase()), {
    x: MARGIN,
    y: top - 42,
    size: 5.9,
    font,
    color: MUTED,
  });

  const title = sanitize(GSB_DOC_TITLE.toUpperCase());
  const titleSize = 11.8;
  page.drawText(title, {
    x: A4[0] - MARGIN - bold.widthOfTextAtSize(title, titleSize),
    y: top - 31,
    size: titleSize,
    font: bold,
    color: INK,
  });
  const sub = sanitize(GSB_DOC_SUB);
  page.drawText(sub, {
    x: A4[0] - MARGIN - font.widthOfTextAtSize(sub, 6.4),
    y: top - 41,
    size: 6.4,
    font,
    color: MUTED,
  });

  page.drawLine({
    start: { x: MARGIN, y: top - 49 },
    end: { x: A4[0] - MARGIN, y: top - 49 },
    thickness: 2.0,
    color: RED,
  });
  layout.y = top - 56;
}

/** Franja roja de rechazo: deja el motivo y el autor dentro del documento. */
function drawRejectionBanner(layout, candidate) {
  const { page, font, bold } = layout;
  const reason = oneLine(candidate.rejection_reason || '');
  const lines = wrap(reason || 'Sin motivo registrado', font, 6.4, CONTENT_W - 20).slice(0, 2);
  const height = 30 + lines.length * 8;
  layout.ensure(height + 6);
  const top = layout.y;

  page.drawRectangle({ x: MARGIN, y: top - height, width: CONTENT_W, height, color: RED });
  page.drawText('CANDIDATO RECHAZADO', {
    x: MARGIN + 10,
    y: top - 13,
    size: 9,
    font: bold,
    color: WHITE,
  });
  const meta = `Rechazado por ${candidate.rejected_by || 'Directorio'} · ${formatDateTime(candidate.rejected_at)}`;
  page.drawText(fit(meta, font, 6.4, CONTENT_W - 20), {
    x: MARGIN + 10,
    y: top - 23,
    size: 6.4,
    font,
    color: WHITE,
  });
  lines.forEach((line, index) => {
    page.drawText(fit(`Motivo: ${line}`, font, 6.4, CONTENT_W - 20), {
      x: MARGIN + 10,
      y: top - 33 - index * 8,
      size: 6.4,
      font,
      color: WHITE,
    });
  });

  layout.y = top - height - 7;
}

function section(layout, num, title, height, drawBody) {
  layout.ensure(height + 4);
  const { page, bold } = layout;
  const top = layout.y;
  const width = CONTENT_W;

  page.drawRectangle({
    x: MARGIN,
    y: top - height,
    width,
    height,
    color: WHITE,
    borderColor: LINE,
    borderWidth: 0.7,
  });
  page.drawRectangle({ x: MARGIN, y: top - 16, width, height: 16, color: RED });

  page.drawCircle({ x: MARGIN + 11.5, y: top - 8, size: 4.8, color: WHITE });
  page.drawText(String(num), {
    x: MARGIN + (num > 9 ? 8.3 : 10.1),
    y: top - 10.4,
    size: 6.8,
    font: bold,
    color: RED,
  });
  page.drawText(sanitize(title.toUpperCase()), {
    x: MARGIN + 21,
    y: top - 11,
    size: 7.7,
    font: bold,
    color: WHITE,
  });

  drawBody({ page, x: MARGIN + 8, y: top - 22.5, w: width - 16, top, height });
  layout.y = top - height - 4.5;
}

function drawField(page, { x, y, w, label, value, accent = false }) {
  const { font, bold } = page;
  page.drawText(fit(label.toUpperCase(), bold, 5.0, w), {
    x,
    y,
    size: 5.0,
    font: bold,
    color: MUTED,
  });
  page.drawRectangle({
    x,
    y: y - 13.5,
    width: w,
    height: 11,
    color: accent ? RED_SOFT : FIELD_BG,
    borderColor: rgb(0.93, 0.93, 0.93),
    borderWidth: 0.4,
  });
  const display = value ? fit(value, font, 7.2, w - 6) : '—';
  page.drawText(display, {
    x: x + 3,
    y: y - 11.1,
    size: 7.2,
    font,
    color: value ? (accent ? RED : INK) : EMPTY,
  });
}

function drawCheck(page, x, y, checked) {
  page.drawRectangle({
    x,
    y,
    width: 7,
    height: 7,
    color: checked ? RED : WHITE,
    borderColor: checked ? RED : rgb(0.72, 0.75, 0.78),
    borderWidth: 0.5,
  });
  if (checked) {
    page.drawLine({ start: { x: x + 1.5, y: y + 3.5 }, end: { x: x + 2.9, y: y + 1.7 }, thickness: 0.8, color: WHITE });
    page.drawLine({ start: { x: x + 2.9, y: y + 1.7 }, end: { x: x + 5.4, y: y + 5.4 }, thickness: 0.8, color: WHITE });
  }
}

function drawToggle(page, { x, y, width, label, on }) {
  page.drawRectangle({
    x,
    y,
    width,
    height: 15,
    color: on ? RED : FIELD_BG,
    borderColor: on ? RED : rgb(0.81, 0.83, 0.85),
    borderWidth: 0.6,
  });
  const text = fit(label.toUpperCase(), page.bold, 6.4, width - 6);
  page.drawText(text, {
    x: x + (width - page.bold.widthOfTextAtSize(text, 6.4)) / 2,
    y: y + 5,
    size: 6.4,
    font: page.bold,
    color: on ? WHITE : MUTED,
  });
}

/** Campo de opciones fijas (NO / SI) con la elegida resaltada. */
function drawChoice(page, { x, y, w, label, value, options = ['NO', 'SI'] }) {
  page.drawText(fit(label.toUpperCase(), page.bold, 5.0, w), {
    x,
    y,
    size: 5.0,
    font: page.bold,
    color: MUTED,
  });
  const gap = 3;
  const boxW = (w - gap * (options.length - 1)) / options.length;
  const selected = oneLine(value).toUpperCase();
  options.forEach((option, index) => {
    const bx = x + index * (boxW + gap);
    const on = selected === option;
    page.drawRectangle({
      x: bx,
      y: y - 13.5,
      width: boxW,
      height: 11,
      color: on ? RED : FIELD_BG,
      borderColor: on ? RED : rgb(0.81, 0.83, 0.85),
      borderWidth: 0.6,
    });
    const text = sanitize(option);
    page.drawText(text, {
      x: bx + (boxW - page.bold.widthOfTextAtSize(text, 6.2)) / 2,
      y: y - 11.0,
      size: 6.2,
      font: page.bold,
      color: on ? WHITE : MUTED,
    });
  });
}

function drawSignatureBlock(page, { x, y, w, h, role, request, image, highlight }) {
  const { font, bold } = page;
  page.drawRectangle({
    x,
    y: y - h,
    width: w,
    height: h,
    color: WHITE,
    borderColor: highlight ? RED : LINE,
    borderWidth: highlight ? 1.2 : 0.7,
  });
  page.drawText(fit(role.toUpperCase(), bold, 6.1, w - 10), {
    x: x + 5,
    y: y - 9.5,
    size: 6.1,
    font: bold,
    color: INK,
  });
  page.drawLine({
    start: { x: x + 5, y: y - 12.5 },
    end: { x: x + w - 5, y: y - 12.5 },
    thickness: 1.2,
    color: RED,
  });

  if (request) {
    page.drawText(fit(request.signer?.name || '', font, 6.6, w - 10), {
      x: x + 5,
      y: y - 21,
      size: 6.6,
      font,
      color: INK,
    });

    if (request.signature) {
      if (image) {
        const maxW = w - 14;
        const maxH = 19;
        const scale = Math.min(maxW / image.width, maxH / image.height);
        page.drawImage(image, {
          x: x + (w - image.width * scale) / 2,
          y: y - 42,
          width: image.width * scale,
          height: image.height * scale,
        });
      }
      const dniVal = request.signature.dni || request.signer?.dni;
      const signedLine = dniVal
        ? `Firmado ${sanitize(formatDateTime(request.signature.signed_at))} · DNI ${sanitize(dniVal)}`
        : `Firmado ${sanitize(formatDateTime(request.signature.signed_at))}`;
      page.drawText(fit(signedLine, font, 4.9, w - 10), {
        x: x + 5,
        y: y - h + 10.5,
        size: 4.9,
        font,
        color: MUTED,
      });
      page.drawText(`SHA-256 ${shortHash(request.signature.signature_hash || request.signature.document_hash)}`, {
        x: x + 5,
        y: y - h + 4.5,
        size: 4.6,
        font,
        color: MUTED,
      });
    } else {
      const label =
        request.id === highlight
          ? 'Pendiente de tu firma'
          : request.status === 'expired'
            ? 'Link vencido'
            : request.status === 'revoked'
              ? 'Solicitud anulada'
              : 'Pendiente de firma';
      page.drawRectangle({
        x: x + 5,
        y: y - h + 8,
        width: w - 10,
        height: 20,
        color: highlight ? RED_SOFT : rgb(0.985, 0.985, 0.99),
        borderColor: highlight ? RED : HAIR,
        borderWidth: 0.5,
        borderDashArray: [2, 2],
      });
      page.drawText(fit(label, bold, 5.8, w - 16), {
        x: x + 8,
        y: y - h + 16,
        size: 5.8,
        font: bold,
        color: highlight ? RED : MUTED,
      });
    }
  }
}

async function embedPhoto(pdf, candidate) {
  let bytes = null;
  let isPng = false;

  if (candidate.photo_data) {
    try {
      bytes = Buffer.from(candidate.photo_data, 'base64');
      isPng = candidate.photo_mime === 'image/png';
    } catch {}
  } else if (candidate.photo_path && fs.existsSync(candidate.photo_path)) {
    try {
      bytes = fs.readFileSync(candidate.photo_path);
      isPng = candidate.photo_path.toLowerCase().endsWith('.png');
    } catch {}
  }

  if (!bytes) return null;

  try {
    return isPng
      ? await pdf.embedPng(bytes)
      : await pdf.embedJpg(bytes);
  } catch (err) {
    console.warn('[pdf] no se pudo leer la foto del ingreso:', err.message);
    return null;
  }
}

async function embedSignatures(pdf, requests) {
  const map = new Map();
  for (const request of requests) {
    const signature = request.signature;
    if (!signature) continue;
    let bytes = null;
    if (signature.signature_image_data) {
      try {
        bytes = Buffer.from(signature.signature_image_data, 'base64');
      } catch {}
    } else if (signature.signature_image_path && fs.existsSync(signature.signature_image_path)) {
      try {
        bytes = fs.readFileSync(signature.signature_image_path);
      } catch {}
    }
    if (!bytes) continue;
    try {
      map.set(request.id, await pdf.embedPng(bytes));
    } catch {
      /* firma ilegible */
    }
  }
  return map;
}

function drawSection1(layout, candidate, gsb, photo) {
  section(layout, 1, 'Datos del postulante', 148, ({ page, x, y, w }) => {
    const photoW = 86;
    const photoH = 118;
    page.drawRectangle({
      x,
      y: y - photoH + 4,
      width: photoW,
      height: photoH,
      color: FIELD_BG,
      borderColor: LINE,
      borderWidth: 0.7,
    });
    if (photo) {
      const scale = Math.min((photoW - 4) / photo.width, (photoH - 4) / photo.height);
      page.drawImage(photo, {
        x: x + (photoW - photo.width * scale) / 2,
        y: y - photoH + 4 + (photoH - photo.height * scale) / 2,
        width: photo.width * scale,
        height: photo.height * scale,
      });
    } else {
      const label = 'FOTO DEL INGRESO';
      page.drawText(label, {
        x: x + (photoW - page.bold.widthOfTextAtSize(label, 5.0)) / 2,
        y: y - photoH / 2 + 2,
        size: 5.0,
        font: page.bold,
        color: EMPTY,
      });
    }

    const fx = x + photoW + 10;
    const fw = w - photoW - 10;
    const gap = 7;
    const colW = (fw - gap) / 2;
    const rows = [
      [['Postulante (apellido, nombre)', gsb.full_name, 'full']],
      [
        ['Edad', gsb.age],
        ['Sucursal / Localidad', gsb.branch],
      ],
      [
        ['Seleccionado por', gsb.selected_by],
        ['Prueba técnica', gsb.technical_test],
      ],
      [
        ['Fit cultural', gsb.cultural_fit],
        ['Función', gsb.job_function],
      ],
      [
        ['Sector', gsb.sector],
        ['Área', gsb.area],
      ],
      [
        ['Responsable nacional', gsb.national_manager],
        ['Responsable sector / sucursal', gsb.branch_manager],
      ],
      [['Líder / Tutor directo', gsb.direct_leader, 'full']],
    ];

    let rowY = y;
    for (const row of rows) {
      if (row.length === 1 && row[0][2] === 'full') {
        drawField(page, { x: fx, y: rowY, w: fw, label: row[0][0], value: row[0][1] });
      } else {
        row.forEach((field, index) => {
          drawField(page, {
            x: fx + index * (colW + gap),
            y: rowY,
            w: colW,
            label: field[0],
            value: field[1],
          });
        });
      }
      rowY -= 17.8;
    }
  });
}

function drawSection2(layout, gsb) {
  section(layout, 2, 'Fuentes de reclutamiento', 80, ({ page, x, y, w }) => {
    const leftW = w * 0.59;
    const colW = (leftW - 10) / 2;
    GSB_SOURCES.forEach((source, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const cx = x + col * (colW + 10);
      const cy = y - row * 12;
      drawCheck(page, cx, cy - 1, (gsb.sources || []).includes(source));
      page.drawText(fit(source, page.font, 6.1, colW - 12), {
        x: cx + 10,
        y: cy,
        size: 6.1,
        font: page.font,
        color: INK,
      });
    });

    const rx = x + leftW + 12;
    const rw = w - leftW - 12;
    page.drawText('TIPO DE PUESTO', {
      x: rx,
      y,
      size: 5.0,
      font: page.bold,
      color: MUTED,
    });
    const toggleW = (rw - 6) / 2;
    drawToggle(page, { x: rx, y: y - 18, width: toggleW, label: 'Puesto nuevo', on: gsb.position_type === 'nuevo' });
    drawToggle(page, {
      x: rx + toggleW + 6,
      y: y - 18,
      width: toggleW,
      label: 'Reemplazo',
      on: gsb.position_type === 'reemplazo',
    });

    if (gsb.position_type === 'reemplazo' && gsb.replaces_name) {
      drawField(page, { x: rx, y: y - 34, w: rw, label: 'Reemplaza a (apellido, nombre)', value: gsb.replaces_name });
    }
  });
}

function drawSection3(layout, gsb) {
  const vaText = gsb.va_display || gsb.value_added || '—';
  const vaLines = wrap(vaText, layout.bold, 6.6, CONTENT_W - 16 - 8).slice(0, 4);
  const vaBoxH = Math.max(13.5, 5 + vaLines.length * 7.8);

  const obsAll = wrap(gsb.observations || '—', layout.font, 6.4, CONTENT_W - 16 - 6).slice(0, 4);
  const obsBoxH = Math.max(13, 4 + obsAll.length * 7.4);
  const totalH = 74 + vaBoxH + obsBoxH;

  section(layout, 3, 'Condiciones de contratación', totalH, ({ page, x, y, w }) => {
    const gap = 6;
    const colW = (w - gap * 3) / 4;
    const grossDisplay = gsb.is_pasante ? 'No aplica' : (gsb.gross_salary ? formatMoney(gsb.gross_salary) : '');
    const fields = [
      ['Categoría convenio', gsb.agreement_category],
      ['Categoría Grúas San Blas', gsb.gsb_category],
      ['Horario', gsb.schedule],
      ['CCT', gsb.cct],
      ['Horas extra', gsb.overtime, 'choice'],
      ['Tarjeta corporativa', gsb.corporate_card, 'choice'],
      ['Sueldo bruto ($)', grossDisplay],
      [gsb.is_pasante ? 'Asignación estímulo neta ($)' : 'Sueldo neto ($)', gsb.net_salary ? formatMoney(gsb.net_salary) : ''],
    ];
    fields.forEach((field, index) => {
      const col = index % 4;
      const row = Math.floor(index / 4);
      const box = {
        x: x + col * (colW + gap),
        y: y - row * 18,
        w: colW,
        label: field[0],
        value: field[1],
      };
      if (field[2] === 'choice') drawChoice(page, box);
      else drawField(page, box);
    });

    // Ajuste 03: título sin duplicación "Proyección inicial:" dentro de la caja
    const vaY = y - 2 * 18 - 1;
    page.drawText('VALOR AGREGADO ESPERADO · PROYECCIÓN INICIAL', {
      x,
      y: vaY,
      size: 5.0,
      font: page.bold,
      color: RED,
    });
    page.drawRectangle({
      x,
      y: vaY - 3 - vaBoxH,
      width: w,
      height: vaBoxH,
      color: RED_SOFT,
      borderColor: LINE,
      borderWidth: 0.7,
    });
    vaLines.forEach((line, idx) => {
      page.drawText(line, {
        x: x + 4,
        y: vaY - 10.5 - idx * 7.8,
        size: 6.6,
        font: page.bold,
        color: gsb.va_display || gsb.value_added ? RED : EMPTY,
      });
    });

    const obsY = vaY - 3 - vaBoxH - 6;
    page.drawText('OBSERVACIONES', { x, y: obsY, size: 5.0, font: page.bold, color: MUTED });
    page.drawRectangle({
      x,
      y: obsY - 3 - obsBoxH,
      width: w,
      height: obsBoxH,
      color: FIELD_BG,
      borderColor: rgb(0.93, 0.93, 0.93),
      borderWidth: 0.4,
    });
    obsAll.forEach((line, index) => {
      page.drawText(line, {
        x: x + 3,
        y: obsY - 10 - index * 7.4,
        size: 6.4,
        font: page.font,
        color: gsb.observations ? INK : EMPTY,
      });
    });
  });
}

function signatureBlocksFlat(requests) {
  const matched = matchSignatureBlocks(requests);
  const flat = [];
  for (const group of matched.groups) {
    for (const b of group.blocks) {
      if (!b.request) continue; // Ajuste 10: ocultar todos los bloques "Sin asignar"
      const scopeTxt = scopeLabel(b.scope);
      flat.push({
        role: `${scopeTxt} · ${b.role}`,
        request: b.request,
      });
    }
  }
  for (const request of matched.extras) {
    const scopeTxt = scopeLabel(request.signer?.scope || 'central');
    flat.push({
      role: `${scopeTxt} · ${request.signer?.role || 'Firma'}`,
      request,
    });
  }
  return flat;
}

async function drawSection4(layout, requests, images, highlightId) {
  const blocks = signatureBlocksFlat(requests);
  if (blocks.length === 0) {
    section(layout, 4, 'Aprobaciones y firmas', 38, ({ page, x, y }) => {
      page.drawText(
        'Pendiente de asignación de firmantes por Selección & Desarrollo.',
        { x, y: y - 6, size: 6.5, font: page.font, color: MUTED },
      );
    });
    return;
  }

  const cols = 2;
  const rowsCount = Math.ceil(blocks.length / cols);
  const blockH = 56;
  const rowGap = 4.5;
  const introH = 10;
  const padding = 24;
  const height = padding + introH + rowsCount * blockH + Math.max(0, rowsCount - 1) * rowGap;

  section(layout, 4, 'Aprobaciones y firmas', height, ({ page, x, y, w }) => {
    page.drawText(
      'Cada aprobador firma electrónicamente en su bloque. La fecha, la hora y el código SHA-256 quedan registrados.',
      { x, y, size: 5.5, font: page.font, color: MUTED },
    );

    const cursor = y - introH;
    const blockW = (w - 8) / cols;
    blocks.forEach((block, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      drawSignatureBlock(page, {
        x: x + col * (blockW + 8),
        y: cursor - row * (blockH + rowGap),
        w: blockW,
        h: blockH,
        role: block.role,
        request: block.request,
        image: block.request ? images.get(block.request.id) : null,
        highlight: Boolean(block.request && block.request.id === highlightId),
      });
    });
  });
}

function drawLegal(layout, template) {
  const { page, font, bold } = layout;
  const lines = wrap(template.legalText || '', font, 5.1, CONTENT_W).slice(0, 4);
  const needed = lines.length * 6.4 + 16;
  layout.ensure(needed);
  let legalY = layout.y - 2;
  for (const line of lines) {
    page.drawText(line, { x: MARGIN, y: legalY, size: 5.1, font, color: MUTED });
    legalY -= 6.4;
  }
  page.drawLine({ start: { x: MARGIN, y: legalY - 1 }, end: { x: A4[0] - MARGIN, y: legalY - 1 }, thickness: 0.5, color: LINE });
  page.drawText(fit(template.footerNote || '', font, 5.2, CONTENT_W - 90), {
    x: MARGIN,
    y: legalY - 9.5,
    size: 5.2,
    font,
    color: MUTED,
  });
  page.drawText(`CAR-${String(layout.candidateId ?? 0).padStart(5, '0')}`, {
    x: A4[0] - MARGIN - 66,
    y: legalY - 9.5,
    size: 5.2,
    font: bold,
    color: MUTED,
  });
  layout.y = legalY - 14;
}

function drawAnexo(layout, candidate, template) {
  layout.newPage();
  layout.runningHeader();
  const { page, bold, font } = layout;
  const top = layout.y;

  page.drawRectangle({ x: MARGIN, y: top - 20, width: CONTENT_W, height: 20, color: RED });
  const title = sanitize((template.summaryTitle || 'ANEXO · RESUMEN DEL CANDIDATO').toUpperCase());
  page.drawText(title, { x: MARGIN + 10, y: top - 13.4, size: 8.3, font: bold, color: WHITE });
  layout.y = top - 34;

  const identity = [
    ['Postulante', candidate.full_name],
    ['Sucursal', candidate.branch],
    ['Función', candidate.job_function || candidate.position],
    ['Sector', candidate.sector],
  ].filter((item) => item[1]);

  if (identity.length) {
    const gap = 10;
    const colW = (CONTENT_W - gap * (identity.length - 1)) / identity.length;
    identity.forEach((item, index) => {
      drawField(page, {
        x: MARGIN + index * (colW + gap),
        y: layout.y,
        w: colW,
        label: item[0],
        value: item[1],
      });
    });
    layout.y -= 28;
  }

  const lines = candidate.summary_text
    ? wrap(candidate.summary_text, font, 8.6, CONTENT_W)
    : ['Sin resumen cargado.'];

  let lastPage = page;
  for (const line of lines) {
    if (layout.y < MARGIN + 18) {
      layout.newPage();
      layout.runningHeader();
      layout.page.drawText(sanitize(`${title} (continuación)`), {
        x: MARGIN,
        y: layout.y,
        size: 7,
        font: bold,
        color: RED,
      });
      layout.y -= 16;
    }
    if (line) {
      layout.page.drawText(line, { x: MARGIN, y: layout.y, size: 8.6, font, color: INK });
    }
    layout.y -= 11.6;
    lastPage = layout.page;
  }

  // Nota de verificación del anexo.
  if (layout.y > MARGIN + 30) {
    layout.y -= 10;
    lastPage.drawText(
      'El resumen es de consulta. La firma se estampa sobre la carátula y el PDF completo queda sellado con SHA-256.',
      { x: MARGIN, y: layout.y, size: 5.8, font, color: MUTED },
    );
  }
}

const COMP_NAMES = {
  C1: 'Orientación al Cliente — Todos somos ATC',
  C2: 'Dinamismo y Ejecución',
  C3: 'Adaptabilidad y Flexibilidad',
  C4: 'Orientación a la Rentabilidad',
  C5: 'Criterio Profesional',
  E1: 'Comunicación e Influencia',
  E2: 'Negociación',
  E3: 'Planificación y Organización',
  E4: 'Resolución y Pensamiento Lateral',
  E5: 'Eficiencia Tecnológica',
  L1: 'Gestión y Desarrollo de Personas',
  L2: 'Toma de Decisiones Basada en Datos',
  L3: 'Gestión del Cambio y Pensamiento Estratégico',
};

function drawInterviewReport(layout, candidate) {
  let report = null;
  const rawJson = candidate.interview_report_json || candidate.draft_data_json;
  if (rawJson) {
    try {
      report = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    } catch {
      report = null;
    }
  }
  if (!report || (!report.fields && !report.comps)) return;

  const f = report.fields || report;
  const comps = report.comps || {};

  layout.newPage();
  layout.runningHeader();
  const { bold, font } = layout;
  const top = layout.y;

  layout.page.drawRectangle({ x: MARGIN, y: top - 20, width: CONTENT_W, height: 20, color: RED });
  layout.page.drawText('INFORME DE ENTREVISTA · MODELO DE TALENTO GSB', {
    x: MARGIN + 10,
    y: top - 13.4,
    size: 8.3,
    font: bold,
    color: WHITE,
  });
  layout.y = top - 32;

  const fitDisplay = String(f.fitNA) === 'true' && !f.fitResult ? 'N/A' : (f.fitResult || candidate.cultural_fit || (String(f.fitNA) === 'true' ? 'N/A' : '—'));
  const rawTestVal = f.testResult && String(f.testResult) !== '0' ? String(f.testResult) : (candidate.technical_test && candidate.technical_test !== 'N/A' ? candidate.technical_test : '');
  const testDisplay = String(f.testNA) === 'true' ? 'N/A' : (rawTestVal ? (rawTestVal.includes('%') || rawTestVal.includes('/') ? rawTestVal : `${rawTestVal}%`) : '—');
  const candFunc = (candidate.job_function && candidate.job_function !== 'A definir')
    ? candidate.job_function
    : (candidate.position && candidate.position !== 'A definir' ? candidate.position : '');
  const funcVal = (f.function && f.function !== 'Otra / Especificar') ? f.function : (candFunc || '—');
  const careerVal = [f.career || f.educationDetail || candidate.academic_degree, f.education].filter(Boolean).join(' · ') || '—';
  const gsbInfo = coverView(candidate);
  const rawSrc = f.source || gsbInfo.sources?.[0] || '';
  const sourceVal = (/^pasant[ií]a$|^pasante$|^institutos\s+educativos$/i.test(rawSrc) ? 'INSTITUTOS EDUCATIVOS' : rawSrc) || '—';

  const rawCh = String(f.childrenHas || f.children || '').trim();
  const childrenVal = /^si$|^sí$/i.test(rawCh)
    ? `SI${f.childrenDetail ? ` (${f.childrenDetail})` : ''}`
    : (/^no$/i.test(rawCh) ? 'NO' : (rawCh ? `SI (${rawCh})` : ''));

  // Cabecera de datos
  const idRows = [
    [['Candidato', f.name || candidate.full_name], ['Empresa', f.company || 'Grúas San Blas'], ['Función', funcVal]],
    [['Sucursal', f.branch || candidate.branch || '—'], ['Sector / Área', `${f.sector || candidate.sector || '—'} · ${f.area || candidate.area || '—'}`], ['Fecha/Hora', `${f.date || '—'} ${f.time || ''}`]],
    [['Entrevistador', f.interviewer || '—'], ['Fuente', sourceVal], ['Formación académica', careerVal]],
    [['Transporte / Traslado', `${f.transport || '—'} (${f.commute || '—'})`], ['Pretensión / Disp.', `${f.salary || '—'} · ${f.availability || '—'}`], ['Fit Cultural / Técnica', `${fitDisplay} · ${testDisplay}`]],
  ];

  const personalItems = [
    ['Edad', f.age || candidate.age],
    ['Hijos', childrenVal],
    ['Contexto familiar', f.family],
  ].filter((x) => x[1] && String(x[1]).trim());
  if (personalItems.length) {
    idRows.push(personalItems);
  }

  const colW = (CONTENT_W - 16) / 3;
  for (const row of idRows) {
    layout.ensure(22);
    row.forEach((item, idx) => {
      drawField(layout.page, {
        x: MARGIN + idx * (colW + 8),
        y: layout.y,
        w: colW,
        label: item[0],
        value: item[1],
      });
    });
    layout.y -= 19.5;
  }

  // Perfil general y ajuste técnico (Ajustes 07 y 08: PERFIL GENERAL, sin Resultados obtenidos)
  layout.ensure(22);
  layout.y -= 3;
  layout.page.drawText('PERFIL GENERAL Y AJUSTE TÉCNICO', { x: MARGIN, y: layout.y, size: 7.4, font: bold, color: RED });
  layout.y -= 11;

  const techItems = [
    ['PERFIL GENERAL', f.requirements],
    ['Conocimientos técnicos', f.technical],
    ['Aclaraciones', f.clarifications],
  ].filter((i) => i[1] && String(i[1]).trim());

  for (const [label, body] of techItems) {
    const textLines = wrap(`${label}: ${String(body).trim()}`, font, 7.3, CONTENT_W);
    for (const tl of textLines) {
      layout.ensure(12);
      layout.page.drawText(tl, { x: MARGIN, y: layout.y, size: 7.3, font, color: INK });
      layout.y -= 9.6;
    }
    layout.y -= 2;
  }

  // Competencias evaluadas (Ajuste 08: ocultar cualquier competencia sin observaciones cargadas)
  layout.ensure(26);
  layout.y -= 3;
  layout.page.drawText('COMPETENCIAS EVALUADAS', { x: MARGIN, y: layout.y, size: 7.4, font: bold, color: RED });
  layout.y -= 12;

  const compEntries = Object.entries(comps).filter(
    ([_, c]) => Boolean(c && c.answer && String(c.answer).trim()),
  );
  if (compEntries.length) {
    for (const [k, c] of compEntries) {
      const g = c.grade || 'PV';
      const compTitle = COMP_NAMES[k] ? `${k} · ${COMP_NAMES[k]}` : k;
      const headerText = sanitize(`${compTitle}  —  Grado: ${g}`);
      const rawAns = String(c.answer).trim();
      const ansLines = wrap(rawAns, font, 7.2, CONTENT_W - 14);
      const blockH = 12 + ansLines.length * 9.4 + 5;

      layout.ensure(Math.min(blockH + 4, 140));
      if (layout.y - blockH < MARGIN) {
        layout.newPage();
        layout.runningHeader();
      }
      layout.page.drawRectangle({
        x: MARGIN,
        y: layout.y - blockH + 7,
        width: CONTENT_W,
        height: blockH,
        color: rgb(0.985, 0.986, 0.99),
        borderColor: HAIR,
        borderWidth: 0.5,
      });
      layout.page.drawLine({
        start: { x: MARGIN, y: layout.y + 7 },
        end: { x: MARGIN, y: layout.y - blockH + 7 },
        thickness: 2,
        color: RED,
      });
      layout.page.drawText(fit(headerText, bold, 7.3, CONTENT_W - 14), {
        x: MARGIN + 7,
        y: layout.y - 2,
        size: 7.3,
        font: bold,
        color: INK,
      });
      ansLines.forEach((line, idx) => {
        layout.page.drawText(line, {
          x: MARGIN + 7,
          y: layout.y - 12 - idx * 9.4,
          size: 7.2,
          font,
          color: MUTED,
        });
      });
      layout.y -= blockH + 4;
    }
  } else {
    layout.page.drawText('Sin competencias con observaciones registradas.', { x: MARGIN, y: layout.y, size: 7.2, font, color: MUTED });
    layout.y -= 12;
  }

  // Síntesis y resultado final (Ajuste 07: sin Autonomía ni Conclusión; Ajuste 09: crecimiento dinámico completo sin truncar)
  layout.ensure(34);
  layout.y -= 3;
  layout.page.drawText('SÍNTESIS Y DECISIÓN', { x: MARGIN, y: layout.y, size: 7.4, font: bold, color: RED });
  layout.y -= 11;

  const synthItems = [
    ['Fortalezas', f.strengths],
    ['Oportunidades de mejora', f.risks],
    ['Mentalidad digital / IA', f.digital],
  ].filter((i) => i[1] && String(i[1]).trim());

  for (const [label, textVal] of synthItems) {
    layout.ensure(22);
    layout.page.drawText(sanitize(`${label.toUpperCase()}:`), {
      x: MARGIN,
      y: layout.y,
      size: 6.8,
      font: bold,
      color: INK,
    });
    layout.y -= 9.2;
    const lines = wrap(String(textVal).trim(), font, 7.3, CONTENT_W);
    for (const line of lines) {
      layout.ensure(11);
      layout.page.drawText(line, { x: MARGIN, y: layout.y, size: 7.3, font, color: INK });
      layout.y -= 9.5;
    }
    layout.y -= 3;
  }

  const decisionText = sanitize(`Resultado: ${f.decision || 'Pendiente de definir'}`);
  const resBoxH = 20;
  layout.ensure(resBoxH + 8);
  layout.y -= 2;
  layout.page.drawRectangle({
    x: MARGIN,
    y: layout.y - resBoxH,
    width: CONTENT_W,
    height: resBoxH,
    color: FIELD_BG,
    borderColor: LINE,
    borderWidth: 0.8,
  });
  layout.page.drawText(decisionText, {
    x: MARGIN + 8,
    y: layout.y - 13,
    size: 7.6,
    font: bold,
    color: INK,
  });
  layout.y -= resBoxH + 8;
}

function attachCv(pdf, candidate, width, height) {
  if (!candidate.cv_file_path || !fs.existsSync(candidate.cv_file_path)) return;
  const ext = candidate.cv_file_path.toLowerCase().split('.').pop();
  try {
    if (ext === 'pdf') {
      const cvBytes = fs.readFileSync(candidate.cv_file_path);
      // El CV se agrega sincrónicamente mediante una carga previa en buildCaratulaPdf.
      return cvBytes;
    }
    if (['png', 'jpg', 'jpeg'].includes(ext)) {
      return fs.readFileSync(candidate.cv_file_path);
    }
  } catch (err) {
    console.warn('[pdf] no se pudo leer el CV:', err.message);
  }
  return null;
}

function drawDocxCvPages(layout, candidate, cvBytes) {
  const text = extractDocxTextFromBuffer(cvBytes);
  if (!text) return;
  layout.newPage();
  layout.runningHeader();
  const drawHeaderBar = (label) => {
    const top = layout.y;
    layout.page.drawRectangle({ x: MARGIN, y: top - 20, width: CONTENT_W, height: 20, color: RED });
    layout.page.drawText(sanitize(label), { x: MARGIN + 10, y: top - 13.4, size: 8.3, font: layout.bold, color: WHITE });
    layout.y = top - 34;
  };
  drawHeaderBar(`CURRÍCULUM VITAE (WORD) · ${candidate.cv_original_name || 'CV.docx'}`);

  const paragraphs = text.split(/\r?\n/);
  for (const rawLine of paragraphs) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      layout.y -= 5;
      continue;
    }
    const wrapped = wrap(trimmed, layout.font, 8.2, CONTENT_W - 12);
    for (const ln of wrapped) {
      if (layout.y < MARGIN + 26) {
        layout.newPage();
        layout.runningHeader();
        drawHeaderBar('CURRÍCULUM VITAE (CONTINUACIÓN)');
      }
      layout.page.drawText(ln, {
        x: MARGIN + 6,
        y: layout.y,
        size: 8.2,
        font: layout.font,
        color: INK,
      });
      layout.y -= 11;
    }
  }
}

export async function buildCaratulaPdf({ candidate, requests, template = config.coverTemplate }) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  pdf.setTitle(`${GSB_DOC_TITLE} — ${candidate.full_name}`);
  pdf.setAuthor(template.company || config.companyName);
  pdf.setSubject(`Carátula de ingreso de ${candidate.full_name} — Grúas San Blas`);
  pdf.setProducer('Firma de carátulas · Grúas San Blas');
  pdf.setCreationDate(new Date());

  const gsb = coverView(candidate);

  const layout = new Layout(pdf, font, bold);
  layout.candidateId = candidate.id;

  drawCoverHeader(layout);
  if (candidate.rejected_at) drawRejectionBanner(layout, candidate);
  const photo = await embedPhoto(pdf, candidate);
  drawSection1(layout, candidate, gsb, photo);
  drawSection2(layout, gsb);
  drawSection3(layout, gsb);

  const images = await embedSignatures(pdf, requests);
  await drawSection4(layout, requests, images, null);
  drawLegal(layout, template);

  // 1. CARÁTULA (Página 1 ya dibujada arriba)
  // 2. CV ENTERO (PDF, Imagen o Word .docx)
  let cvBytes = null;
  let cvExt = (candidate.cv_file_path || candidate.cv_original_name || '').toLowerCase().split('.').pop();
  if (candidate.cv_file_data) {
    try {
      cvBytes = Buffer.from(candidate.cv_file_data, 'base64');
      if (candidate.cv_mime === 'application/pdf') cvExt = 'pdf';
      else if (candidate.cv_mime === 'image/png') cvExt = 'png';
      else if (candidate.cv_mime === 'image/jpeg') cvExt = 'jpg';
      else if (candidate.cv_mime && candidate.cv_mime.includes('wordprocessingml')) cvExt = 'docx';
    } catch {}
  } else if (candidate.cv_file_path && fs.existsSync(candidate.cv_file_path)) {
    try {
      cvBytes = fs.readFileSync(candidate.cv_file_path);
    } catch {}
  }

  if (cvBytes) {
    try {
      if (cvExt === 'pdf') {
        const cvDoc = await PDFDocument.load(cvBytes, { ignoreEncryption: true });
        const pages = await pdf.copyPages(cvDoc, cvDoc.getPageIndices());
        for (const p of pages) pdf.addPage(p);
      } else if (['png', 'jpg', 'jpeg'].includes(cvExt)) {
        const img = cvExt === 'png' ? await pdf.embedPng(cvBytes) : await pdf.embedJpg(cvBytes);
        const imgPage = pdf.addPage(A4);
        const scale = Math.min((A4[0] - MARGIN * 2) / img.width, (A4[1] - MARGIN * 2) / img.height, 1);
        imgPage.drawImage(img, {
          x: (A4[0] - img.width * scale) / 2,
          y: (A4[1] - img.height * scale) / 2,
          width: img.width * scale,
          height: img.height * scale,
        });
      } else if (cvExt === 'docx') {
        drawDocxCvPages(layout, candidate, cvBytes);
      }
    } catch (err) {
      console.warn('[pdf] no se pudo adjuntar el CV:', err.message);
    }
  }

  // 3. INFORME DE ENTREVISTA (Modelo de talento GSB)
  drawInterviewReport(layout, candidate);

  // 4. ANEXO RESUMEN (Ajuste 10: no generar hoja Anexo cuando no exista resumen cargado)
  const hasLoadedSummary = Boolean(String(candidate.summary_text || '').trim()) && candidate.summary_source !== 'mock';
  if (hasLoadedSummary) {
    drawAnexo(layout, candidate, template);
  }

  // Numeración general.
  const total = pdf.getPageCount();
  pdf.getPages().forEach((page, index) => {
    page.drawText(`Página ${index + 1} de ${total}`, {
      x: A4[0] - MARGIN - 58,
      y: 13,
      size: 5.4,
      font,
      color: MUTED,
    });
  });

  return pdf.save();
}

export async function buildInterviewReportPdf({ candidate, template = config.coverTemplate }) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  pdf.setTitle(`INFORME DE ENTREVISTA — ${candidate.full_name}`);
  pdf.setAuthor(template.company || config.companyName);
  pdf.setSubject(`Informe de Entrevista · Modelo de Talento GSB — ${candidate.full_name}`);
  pdf.setProducer('Firma de carátulas · Grúas San Blas');
  pdf.setCreationDate(new Date());

  const layout = new Layout(pdf, font, bold, false);
  layout.candidateId = candidate.id;
  const candidateForReport = candidate.interview_report_json
    ? candidate
    : { ...candidate, interview_report_json: JSON.stringify({ fields: {}, competencies: {} }) };

  drawInterviewReport(layout, candidateForReport);

  const total = pdf.getPageCount();
  pdf.getPages().forEach((page, index) => {
    page.drawText(`Página ${index + 1} de ${total}`, {
      x: A4[0] - MARGIN - 58,
      y: 13,
      size: 5.4,
      font,
      color: MUTED,
    });
  });

  return pdf.save();
}

export async function buildSinglePagePreview(pdfBytes) {
  const doc = await PDFDocument.load(pdfBytes);
  const out = await PDFDocument.create();
  const [first] = await out.copyPages(doc, [0]);
  out.addPage(first);
  return out.save();
}
