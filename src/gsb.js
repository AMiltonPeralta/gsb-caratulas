/**
 * Definiciones fijas de la carátula de ingreso de Grúas San Blas (GSB).
 * Se usan en el PDF, en la vista de firma y en el formulario del panel para
 * que los tres lugares muestren exactamente el mismo documento.
 */

import { computeValueAdded, parseSelectedBy } from './catalogs.js';

export const GSB_COMPANY = 'GRÚAS SAN BLAS';
export const GSB_COMPANY_SUB = 'Selección & Desarrollo · Onboarding Digital';
export const GSB_DOC_TITLE = 'Carátula de Ingreso';
export const GSB_DOC_SUB = 'Aprobación de incorporación · Uso interno';
export const GSB_RED = '#C8102E';

export const GSB_SOURCES = [
  'Base de Datos',
  'Página Web',
  'Portal de Empleo',
  'Pres. Espontánea',
  'Referido',
  'Consultora',
  'Formulario QR',
  'Sucursal',
  'Institutos Educativos',
  'Cesión',
];

export const GSB_BRANCHES = [
  'Añelo',
  'Buenos Aires',
  'Casa Central',
  'Centenario',
  'Chaco',
  'Chaco Resistencia',
  'Comodoro Rivadavia',
  'Córdoba',
  'Entre Ríos',
  'Jujuy',
  'Maquinar',
  'Mendoza',
  'Misiones',
  'Rosario',
  'San Juan',
];

/** Orden y ámbito de los bloques de firma de la carátula. */
export const GSB_SIGNATURE_GROUPS = [
  {
    scope: 'sucursal',
    label: 'Sucursal',
    roles: ['Líder de Sector', 'Coordinador'],
  },
  {
    scope: 'central',
    label: 'Casa Central',
    roles: ['Recursos Humanos', 'Líder de Sector', 'Gerente', 'Directorio'],
  },
];

/** Opciones para el select del panel: "ámbito|rol". */
export const GSB_ROLE_OPTIONS = GSB_SIGNATURE_GROUPS.flatMap((group) =>
  group.roles.map((role) => ({
    value: `${group.scope}|${role}`,
    scope: group.scope,
    scopeLabel: group.label,
    role,
    label: `${group.label} — ${role}`,
  })),
);

export function normalizeRole(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function scopeLabel(scope) {
  return scope === 'sucursal' ? 'Sucursal' : 'Casa Central';
}

/** Sólo el rol Directorio de Casa Central puede rechazar un candidato. */
export function isDirectorio(signer) {
  return (signer?.scope || 'central') === 'central' && normalizeRole(signer?.role) === 'directorio';
}

/** Determina si el firmante es el Líder directo / Tutor / Coordinador (quien completa Valor Agregado al firmar). */
export function isLeaderSigner(signer, candidate = null) {
  const role = normalizeRole(signer?.role);
  if (['lider', 'tutor', 'coordinador', 'jefe', 'supervisor', 'encargado'].some((k) => role.includes(k))) {
    return true;
  }
  const directLeader = normalizeRole(candidate?.direct_leader);
  const signerName = normalizeRole(signer?.name);
  if (directLeader && signerName && signerName.length >= 4) {
    const tokens = signerName.split(/\s+/).filter((t) => t.length >= 3);
    if (tokens.length > 0 && tokens.every((t) => directLeader.includes(t))) {
      return true;
    }
  }
  return false;
}

/** Busca la solicitud que ocupa cada bloque fijo de la carátula. */
export function matchSignatureBlocks(requests = []) {
  const used = new Set();
  const groups = GSB_SIGNATURE_GROUPS.map((group) => ({
    ...group,
    blocks: group.roles.map((role) => {
      const request =
        requests.find(
          (r) =>
            !used.has(r.id) &&
            (r.signer?.scope || 'central') === group.scope &&
            normalizeRole(r.signer?.role) === normalizeRole(role),
        ) ?? null;
      if (request) used.add(request.id);
      return { scope: group.scope, role, request };
    }),
  }));
  return { groups, extras: requests.filter((r) => !used.has(r.id)) };
}

export function parseSources(value) {
  let raw = value;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = raw.split(',').map((item) => item.trim());
    }
  }
  if (!Array.isArray(raw)) return [];
  const mapped = raw.map((item) => {
    const s = String(item ?? '').trim();
    if (/^pasant[ií]a$|^pasante$|^institutos\s+educativos$/i.test(s)) return 'Institutos Educativos';
    return s;
  });
  return [...new Set(mapped.filter((item) => GSB_SOURCES.includes(item)))];
}

export function sourcesOf(candidate) {
  if (!candidate) return [];
  return parseSources(candidate.recruitment_sources ?? candidate.cover_data_json?.recruitment_sources);
}

export function positionTypeLabel(value) {
  if (value === 'nuevo') return 'Puesto nuevo';
  if (value === 'reemplazo') return 'Reemplazo';
  return '';
}

export function isPasanteRole(value) {
  return normalizeRole(value) === 'pasante';
}

/**
 * Datos mínimos que pide la carátula a Selección antes de generar links de firma.
 * Nota: el Valor Agregado Esperado en USD lo completa el Líder directo al momento de firmar.
 */
export function coverCompleteness(candidate) {
  if (!candidate) return { required: [], recommended: [], complete: false };
  const required = [];
  const recommended = [];
  if (!String(candidate.full_name ?? '').trim()) required.push('Postulante (apellido, nombre)');
  if (!String(candidate.branch ?? '').trim()) required.push('Sucursal / Localidad');
  if (!sourcesOf(candidate).length) required.push('Al menos una fuente de reclutamiento');
  if (!['nuevo', 'reemplazo'].includes(candidate.position_type)) required.push('Tipo de puesto (nuevo o reemplazo)');

  const func = String(candidate.job_function ?? candidate.position ?? '').trim();
  const pasante = isPasanteRole(func);

  if (!String(candidate.age ?? '').trim()) recommended.push('Edad');
  if (!func) recommended.push('Función');
  if (!String(candidate.sector ?? '').trim()) recommended.push('Sector');
  if (!String(candidate.area ?? '').trim()) recommended.push('Área');
  if (!String(candidate.selected_by ?? '').trim()) recommended.push('Seleccionado por');
  if (!String(candidate.direct_leader ?? '').trim()) recommended.push('Líder / Tutor directo');
  if (!pasante && !String(candidate.gross_salary ?? candidate.salary ?? '').trim()) recommended.push('Sueldo bruto');

  return { required, recommended, complete: required.length === 0 };
}

/** Texto corto para listados y mensajes de WhatsApp. */
export function displayPosition(candidate) {
  return String(candidate?.job_function || candidate?.position || '').trim();
}

function text(value) {
  return String(value ?? '').trim();
}

function cleanVaText(raw) {
  let s = text(raw);
  if (!s) return '';
  // Ajuste 03: eliminar repetición "Proyección inicial:" y convertir "(Detalle)" a "— Detalle"
  s = s.replace(/^proyecci[oó]n\s+inicial\s*:\s*/i, '').trim();
  const parenMatch = /^(USD\s+[\d.,]+\s*\/?\s*mes)\s*\(([\s\S]+)\)$/i.exec(s);
  if (parenMatch) {
    s = `${parenMatch[1]} — ${parenMatch[2].trim()}`;
  }
  return s;
}

/**
 * Normaliza los datos del candidato a los campos fijos de la carátula GSB.
 * Lo usan la vista de firma y el PDF para que ambos muestren lo mismo.
 */
export function coverView(candidate) {
  const c = candidate ?? {};
  const jobFunc = text(c.job_function || c.position);
  const pasante = isPasanteRole(jobFunc);
  const rawGross = text(c.gross_salary || c.salary);
  const va = computeValueAdded(c.va_json);
  const legacyVa = cleanVaText(c.value_added);
  const vaDisplay = va.valid
    ? va.summary_text
    : legacyVa
      ? (legacyVa.toUpperCase().includes('USD') ? legacyVa : `${legacyVa} %`)
      : '';

  return {
    full_name: text(c.full_name),
    age: text(c.age),
    branch: text(c.branch),
    selected_by: text(c.selected_by),
    selected_by_list: parseSelectedBy(c.selected_by),
    technical_test: text(c.technical_test),
    cultural_fit: text(c.cultural_fit),
    job_function: jobFunc,
    is_pasante: pasante,
    sector: text(c.sector),
    area: text(c.area),
    national_manager: text(c.national_manager),
    branch_manager: text(c.branch_manager),
    direct_leader: text(c.direct_leader),
    sources: sourcesOf(c),
    position_type: text(c.position_type),
    position_type_label: positionTypeLabel(c.position_type),
    replaces_name: text(c.replaces_name),
    agreement_category: text(c.agreement_category),
    gsb_category: text(c.gsb_category),
    schedule: text(c.schedule),
    cct: text(c.cct),
    overtime: text(c.overtime),
    corporate_card: text(c.corporate_card),
    gross_salary: pasante ? '' : rawGross,
    gross_salary_display: pasante ? 'No aplica' : (rawGross ? formatMoney(rawGross) : ''),
    net_salary: text(c.net_salary),
    value_added: va.valid ? va.summary_text : legacyVa,
    va,
    va_display: vaDisplay,
    academic_degree: text(c.academic_degree),
    observations: text(c.observations),
    summary: text(c.summary_text),
  };
}

/** Formatea importes en pesos sin decimales. Acepta "1500000" o "$ 1.500.000". */
export function formatMoney(value) {
  const raw = text(value);
  if (!raw) return '';
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits || digits.length > 12) return raw;
  return `$ ${Number(digits).toLocaleString('es-AR')}`;
}
