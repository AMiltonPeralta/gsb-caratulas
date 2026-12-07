/**
 * Catálogos oficiales, nómina vigente y parametrización editable desde el panel
 * (Valor Agregado Esperado en USD, Convenios/Categorías, Formación Académica y Nómina GSB).
 */
import { q, nowIso } from './db.js';

export const GSB_SELECTORS = [
  'COHEN YOHA',
  'FRANZONI CATA',
  'PALMIERI STEFI',
  'DIRECTORIO',
];

export const GSB_CULTURAL_FIT_OPTIONS = ['ALTO', 'MEDIO', 'BAJO'];

export const GSB_TECHNICAL_TEST_OPTIONS = [
  'N/A',
  ...Array.from({ length: 100 }, (_, i) => `${i + 1}%`),
];

export const GSB_SCHEDULES = [
  '08:00 a 12:00 hs',
  '13:00 a 17:00 hs',
  '08:00 a 18:00 hs',
  '08:30 a 18:00 hs',
  '08:30 a 17:30 hs',
];

/** Maestro oficial de Convenios y Categorías (Observación 10). */
export const DEFAULT_CONVENIOS = [
  {
    convenio: 'ALIMENTICIO',
    categorias: ['OPERARIO CALIFICADO'],
  },
  {
    convenio: 'AOMA',
    categorias: ['CAT. B MECANICO', 'CAT. C MECANICO', 'CAT. D MECANICO', 'CAT. E MECANICO'],
  },
  {
    convenio: 'CAMIONEROS',
    categorias: ['CONDUCTOR 1'],
  },
  {
    convenio: 'COMERCIO',
    categorias: ['ADMINISTRATIVO A', 'AUXILIAR A', 'AUXILIAR B', 'AUXILIAR C', 'VENDEDOR A', 'VENDEDOR B'],
  },
  {
    convenio: 'EXCLUIDO DE CONVENIO',
    categorias: ['SIN CATEGORIA'],
  },
  {
    convenio: 'FUERA DE CONVENIO',
    categorias: ['FUERA DE CONVENIO'],
  },
  {
    convenio: 'PETROLEROS CHUBUT',
    categorias: [
      'MEDIO OFICIAL CAT. F',
      'PETCHU 001 - CAT N - B',
      'OFICIAL MECANICO CAT. 1',
      'MAESTRO MECANICO CAT. IX TORRES',
    ],
  },
  {
    convenio: 'PETROLEROS CHUBUT JERÁRQUICOS',
    categorias: ['PETROLERO JERARQUICO'],
  },
  {
    convenio: 'PETROLEROS NEUQUÉN',
    categorias: [
      'CATEGORIA I',
      'CATEGORIA XI B',
      'CATEGORIA M TURNO B. (OPERADOR PRINCIPAL DE GRUPO DE TRABAJO (LIDER))',
      'OFICIAL MECANICO CAT. 1',
      'OFICIAL ESPECIALIZADO MECANICO CAT. L',
      'MAESTRO MECANICO IX SERVICIOS TORRES',
      'MAESTRO MECANICO CAT. IX TORRES',
    ],
  },
  {
    convenio: 'PETROLEROS NEUQUÉN JERÁRQUICOS',
    categorias: ['COORDINADOR DE OPERACIONES', 'SUPERVISOR DE MANTENIMIENTO MECANICO'],
  },
  {
    convenio: 'SMATA',
    categorias: ['OFICIAL MECANICO', 'AUX. MECANICO'],
  },
  {
    convenio: 'NO APLICA',
    categorias: ['PASANTE', 'NO APLICA'],
  },
];

/** Catálogo oficial de Formación Académica (Observación 19). */
export const DEFAULT_CAREERS_GROUPS = [
  {
    group: '1. Técnicas y secundarias',
    items: [
      'Técnico Mecánico',
      'Técnico Electromecánico',
      'Técnico Electricista',
      'Técnico Electrónico',
      'Técnico Automotor',
      'Técnico en Informática',
      'Técnico en Programación',
      'Técnico en Construcciones / Maestro Mayor de Obras',
      'Técnico Químico',
      'Técnico en Administración',
      'Técnico en Seguridad e Higiene',
    ],
  },
  {
    group: '2. Ingenierías',
    items: [
      'Ingeniería Mecánica',
      'Ingeniería Electromecánica',
      'Ingeniería Industrial',
      'Ingeniería Eléctrica',
      'Ingeniería Electrónica',
      'Ingeniería Civil',
      'Ingeniería en Sistemas',
      'Ingeniería Informática',
      'Ingeniería en Petróleo',
      'Ingeniería Química',
      'Ingeniería Ambiental',
      'Ingeniería en Minas',
    ],
  },
  {
    group: '3. Licenciaturas y carreras universitarias',
    items: [
      'Licenciatura en Comercio Exterior',
      'Licenciatura en Comercio Internacional',
      'Licenciatura en Administración',
      'Licenciatura en Recursos Humanos',
      'Licenciatura en Relaciones del Trabajo',
      'Licenciatura en Comercialización',
      'Licenciatura en Marketing',
      'Licenciatura en Logística',
      'Licenciatura en Sistemas',
      'Licenciatura en Informática',
      'Licenciatura en Ciencia de Datos',
      'Licenciatura en Economía',
      'Licenciatura en Seguridad e Higiene',
      'Licenciatura en Organización Industrial',
      'Contador Público',
      'Abogacía',
    ],
  },
  {
    group: '4. Tecnicaturas superiores',
    items: [
      'Tecnicatura en Mantenimiento Industrial',
      'Tecnicatura en Mecatrónica',
      'Tecnicatura en Automatización',
      'Tecnicatura en Logística',
      'Tecnicatura en Administración',
      'Tecnicatura en Recursos Humanos',
      'Tecnicatura en Marketing',
      'Tecnicatura en Comercio Exterior',
      'Tecnicatura en Programación',
      'Tecnicatura en Seguridad e Higiene',
      'Tecnicatura en Gestión de la Industria Automotriz',
    ],
  },
  {
    group: '5. Otras opciones',
    items: [
      'Secundario completo',
      'Secundario incompleto',
    ],
  },
];

/** Nómina base GSB (Funciones incluyen PASANTE y TÉCNICO SEGURIDAD E HIGIENE). */
export const DEFAULT_NOMINA = {
  functions: [
    'ADMINISTRADOR',
    'ADMINISTRATIVO',
    'ANALISTA',
    'ASESOR',
    'ASISTENTE',
    'AUDITOR',
    'AUXILIAR',
    'CADETE',
    'CAPACITADOR',
    'CHOFER',
    'COLIDER',
    'COORDINADOR',
    'DESARROLLADOR',
    'DIBUJANTE TÉCNICO',
    'DIRECTOR',
    'DISEÑADOR',
    'EDITOR',
    'ELECTRICISTA',
    'ESPECIALISTA',
    'GERENTE',
    'HERRERO',
    'INGENIERO DE SERVICIO',
    'LÍDER DE EQUIPO',
    'OPERARIO',
    'PASANTE',
    'PINTOR',
    'PROGRAMADOR',
    'RESPONSABLE',
    'TÉCNICO',
    'TÉCNICO SEGURIDAD E HIGIENE',
    'TORNERO',
  ],
  sectors: [
    'ADMINISTRACIÓN',
    'ATC',
    'CAPACITACIÓN',
    'COMERCIAL',
    'COMPRAS',
    'CONTROL DE CALIDAD',
    'COORDINACIÓN',
    'DEPÓSITO',
    'DIRECCIÓN',
    'LOGÍSTICA',
    'MANTENIMIENTO',
    'MAQUINAR',
    'MARKETING',
    'MARKETPLACE',
    'OFICINA TÉCNICA',
    'OPERACIONES',
    'PRODUCCIÓN',
    'RECURSOS HUMANOS',
    'RENTAL',
    'SEGURIDAD E HIGIENE',
    'SERVICIO TÉCNICO',
    'SISTEMAS',
    'TÉCNICO',
    'VENTAS',
  ],
  active_personnel: [
    'COHEN YOHA',
    'FRANZONI CATA',
    'PALMIERI STEFI',
    'QUARGNENTI SANTIAGO',
    'SANTIN GABRIELA',
    'TRUSSI CÉSAR',
  ],
  national_managers: [
    'COHEN YOHA',
    'FRANZONI CATA',
    'PALMIERI STEFI',
    'QUARGNENTI SANTIAGO',
    'SANTIN GABRIELA',
    'TRUSSI CÉSAR',
  ],
  branch_managers: [
    'COHEN YOHA',
    'FRANZONI CATA',
    'PALMIERI STEFI',
    'QUARGNENTI SANTIAGO',
    'SANTIN GABRIELA',
    'TRUSSI CÉSAR',
  ],
  direct_leaders: [
    'COHEN YOHA',
    'FRANZONI CATA',
    'PALMIERI STEFI',
    'QUARGNENTI SANTIAGO',
    'SANTIN GABRIELA',
    'TRUSSI CÉSAR',
  ],
};

/** Tabla base de Valor Hora Estándar por nivel y Tipo de Cambio USD (Observación 14). */
export const DEFAULT_VA_CONFIG = {
  usd_rate: 1200,
  employer_multiplier: 1.7,
  levels: [
    { id: 'pasante', label: 'Pasante (4 hs/día)', net_ars: 650000, multiplier: 1.0, hours_month: 88 },
    { id: 'tecnico', label: 'Técnico / Depósito', net_ars: 1800000, multiplier: 1.7, hours_month: 198 },
    { id: 'administrativo', label: 'Administrativo', net_ars: 2000000, multiplier: 1.7, hours_month: 198 },
    { id: 'lider', label: 'Líder', net_ars: 2500000, multiplier: 1.7, hours_month: 198 },
    { id: 'gerente', label: 'Gerente', net_ars: 3000000, multiplier: 1.7, hours_month: 198 },
  ],
};

function normKey(str) {
  return String(str ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function dedupList(items = []) {
  const seen = new Set();
  const out = [];
  for (const raw of items) {
    const clean = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const key = normKey(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out.sort((a, b) => a.localeCompare(b, 'es'));
}

export function getSetting(key, fallback) {
  try {
    const row = q.get('SELECT value_json FROM app_settings WHERE key = ?', key);
    if (!row?.value_json) return fallback;
    return JSON.parse(row.value_json);
  } catch {
    return fallback;
  }
}

export function setSetting(key, value) {
  q.run(
    `INSERT INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
    key,
    JSON.stringify(value),
    nowIso(),
  );
}

/** Devuelve la escala de Valor Hora Estándar con cálculos en ARS y USD actualizados. */
export function getVaConfig() {
  const saved = getSetting('va_config', null);
  const usdRate = Math.max(1, Number(saved?.usd_rate) || DEFAULT_VA_CONFIG.usd_rate);
  const rawLevels = Array.isArray(saved?.levels) && saved.levels.length ? saved.levels : DEFAULT_VA_CONFIG.levels;

  const levels = rawLevels.map((lvl) => {
    const netArs = Math.max(0, Number(lvl.net_ars) || 0);
    const mult = Number(lvl.multiplier) > 0 ? Number(lvl.multiplier) : (lvl.id === 'pasante' ? 1.0 : 1.7);
    const hours = Math.max(1, Number(lvl.hours_month) || 198);
    const companyCostArs = Math.round(netArs * mult);
    const hourlyArs = Math.round(companyCostArs / hours);
    const hourlyUsdExact = (companyCostArs / hours) / usdRate;
    const hourlyUsd = Math.max(1, Math.round(hourlyUsdExact));
    return {
      id: String(lvl.id || normKey(lvl.label).toLowerCase()),
      label: String(lvl.label || '').trim(),
      net_ars: netArs,
      multiplier: mult,
      hours_month: hours,
      company_cost_ars: companyCostArs,
      hourly_ars: hourlyArs,
      hourly_usd_exact: Number(hourlyUsdExact.toFixed(2)),
      hourly_usd: hourlyUsd,
    };
  });

  return { usd_rate: usdRate, levels };
}

/** Devuelve la nómina vigente completa sin duplicados (combinando nómina activa + parámetros + responsables reales). */
export function getNomina() {
  const saved = getSetting('nomina', {});
  const dbPeople = [];
  const isTestName = (v) => !v || /test|prueba|^pablo$|^marta$|^juan$|milton peralta/i.test(String(v).trim());
  try {
    const rows = q.all('SELECT national_manager, branch_manager, direct_leader FROM candidates');
    for (const r of rows) {
      if (!isTestName(r.national_manager)) dbPeople.push(String(r.national_manager).toUpperCase());
      if (!isTestName(r.branch_manager)) dbPeople.push(String(r.branch_manager).toUpperCase());
      if (!isTestName(r.direct_leader)) dbPeople.push(String(r.direct_leader).toUpperCase());
    }
    const signers = q.all('SELECT name FROM signers');
    for (const s of signers) {
      if (!isTestName(s.name)) dbPeople.push(String(s.name).toUpperCase());
    }
  } catch {}

  const basePeople = dedupList([
    ...(DEFAULT_NOMINA.active_personnel || []),
    ...DEFAULT_NOMINA.national_managers,
    ...DEFAULT_NOMINA.branch_managers,
    ...DEFAULT_NOMINA.direct_leaders,
    ...(saved.active_personnel || []),
    ...(saved.national_managers || []),
    ...(saved.branch_managers || []),
    ...(saved.direct_leaders || []),
  ].map((s) => String(s ?? '').toUpperCase()));

  const tokenSig = (name) => normKey(name).split(/\s+/).filter(Boolean).sort().join('|');
  const seenTokenSigs = new Set(basePeople.map(tokenSig));
  const extraDbPeople = [];
  for (const p of dbPeople) {
    const sig = tokenSig(p);
    if (!sig || seenTokenSigs.has(sig)) continue;
    seenTokenSigs.add(sig);
    extraDbPeople.push(p);
  }

  const unifiedActive = dedupList([...basePeople, ...extraDbPeople]);

  return {
    functions: dedupList([...DEFAULT_NOMINA.functions, ...(saved.functions || [])].map((s) => String(s ?? '').toUpperCase())),
    sectors: dedupList([...DEFAULT_NOMINA.sectors, ...(saved.sectors || [])].map((s) => String(s ?? '').toUpperCase())),
    active_personnel: unifiedActive,
    national_managers: unifiedActive,
    branch_managers: unifiedActive,
    direct_leaders: unifiedActive,
  };
}

/** Devuelve el catálogo de carreras agrupado + cualquier carrera extra agregada desde el panel. */
export function getCareersCatalog() {
  const custom = getSetting('careers_extra', []);
  const groups = DEFAULT_CAREERS_GROUPS.map((g) => ({ group: g.group, items: [...g.items] }));
  if (Array.isArray(custom) && custom.length) {
    const cleaned = dedupList(custom);
    if (cleaned.length) {
      groups.push({ group: '6. Carreras incorporadas por Selección', items: cleaned });
    }
  }
  const flat = dedupList(groups.flatMap((g) => g.items));
  return { groups, flat };
}

export function getConveniosCatalog() {
  const extra = getSetting('convenios_extra', []);
  const list = [...DEFAULT_CONVENIOS];
  if (Array.isArray(extra)) {
    for (const item of extra) {
      if (item?.convenio && Array.isArray(item?.categorias)) {
        list.push({ convenio: String(item.convenio).trim().toUpperCase(), categorias: dedupList(item.categorias) });
      }
    }
  }
  return list;
}

/** Opciones desplegables sugeridas para "¿Qué resultado concreto esperamos de esta incorporación?" */
export const VA_RESULT_PRESETS = {
  genera: [
    'Ventas incrementales de equipos y unidades en zona asignada',
    'Recupero, fidelización y ampliación de cartera activa de clientes',
    'Incremento de facturación mensual en alquileres de flota (Rental)',
    'Atención ágil de consultas y mayor conversión de cierres (ATC)',
    'Venta incremental de repuestos, accesorios y servicios postventa',
    'Desarrollo comercial de nuevas cuentas corporativas e industriales',
  ],
  apoya: [
    'Liberación de horas operativas y administrativas al líder del sector',
    'Confección de RMX, registros fotográficos y seguimiento de movimientos TRX / RTX',
    'Gestión de órdenes de servicio, planificación y soporte en Oficina Técnica',
    'Optimización de control de stock, recepción y despachos en Depósito / Logística',
    'Automatización de procesos, soporte de Sistemas y mejora de tableros / reportes',
    'Registración contable, facturación, cobranzas y seguimiento administrativo',
    'Gestión integral de búsquedas, legajos, inducción y desarrollo en RRHH',
    'Ejecución de campañas, generación de leads y posicionamiento en Marketing',
  ],
};

/** Sugiere la modalidad según el área de la carátula. */
export function suggestVaModality(areaOrSector = '') {
  const n = normKey(areaOrSector);
  if (['VENTAS', 'COMERCIAL', 'ATC', 'RENTAL', 'MAQUINAR', 'MARKETPLACE'].some((k) => n.includes(k))) {
    return 'genera';
  }
  return 'apoya';
}

/** Infiere el nivel de escala GSB correspondiente al puesto contratado (para alerta informativa en Apoya Resultados). */
export function inferHiredLevel(jobFunction = '') {
  const n = normKey(jobFunction);
  if (!n) return '';
  if (n.includes('PASANTE')) return 'pasante';
  if (n.includes('GERENTE') || n.includes('DIRECTOR')) return 'gerente';
  if (['LIDER', 'COORDINADOR', 'SUPERVISOR', 'JEFE', 'RESPONSABLE', 'COLIDER'].some((k) => n.includes(k))) return 'lider';
  if (['ADMINISTRATIVO', 'ADMINISTRADOR', 'ANALISTA', 'ASISTENTE', 'AUXILIAR', 'CADETE', 'COMPRAS', 'CAPACITADOR', 'AUDITOR'].some((k) => n.includes(k))) {
    return 'administrativo';
  }
  if (['TECNICO', 'MECANICO', 'OPERARIO', 'ELECTRICISTA', 'HERRERO', 'PINTOR', 'TORNERO', 'CHOFER', 'DEPOSITO', 'INGENIERO DE SERVICIO', 'DIBUJANTE'].some((k) => n.includes(k))) {
    return 'tecnico';
  }
  return '';
}

/**
 * Calcula y valida el bloque de Valor Agregado Esperado (Observación 14 / Ajuste 03).
 * Formato ejecutivo sin repetición: "USD XXX/mes — [Detalle del resultado esperado]"
 */
export function computeValueAdded(rawVa, vaConfig = null) {
  const cfg = vaConfig || getVaConfig();
  let v = rawVa;
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v);
    } catch {
      v = {};
    }
  }
  v = v && typeof v === 'object' ? v : {};

  const modality = v.modality === 'genera' ? 'genera' : (v.modality === 'apoya' ? 'apoya' : '');
  const expectedResult = String(v.expected_result ?? '').replace(/\s+/g, ' ').trim().slice(0, 600);
  const monthlyUsdInput = Math.max(0, Number(String(v.monthly_usd ?? '').replace(/[^\d.]/g, '')) || 0);
  const freedLevel = String(v.freed_level ?? '').trim();
  const hoursSaved = Math.max(0, Number(String(v.hours_saved ?? '').replace(/[^\d.]/g, '')) || 0);

  let computedUsd = 0;
  let hourlyUsdUsed = Number(v.hourly_usd_snapshot) || 0;
  let levelLabel = String(v.level_label || '');

  if (modality === 'genera') {
    computedUsd = Math.round(monthlyUsdInput);
  } else if (modality === 'apoya') {
    const levelObj = cfg.levels.find((l) => l.id === freedLevel || normKey(l.label) === normKey(freedLevel));
    if (levelObj) {
      hourlyUsdUsed = levelObj.hourly_usd;
      levelLabel = levelObj.label;
    }
    computedUsd = Math.round(hoursSaved * hourlyUsdUsed);
  }

  const valid = Boolean(modality && expectedResult && computedUsd > 0 && (modality === 'genera' || (freedLevel && hoursSaved > 0)));
  const formattedUsd = computedUsd > 0 ? computedUsd.toLocaleString('es-AR') : '0';
  const summaryText = valid
    ? `USD ${formattedUsd}/mes — ${expectedResult}`
    : '';

  return {
    modality,
    expected_result: expectedResult,
    monthly_usd: modality === 'genera' ? (monthlyUsdInput || '') : '',
    freed_level: modality === 'apoya' ? freedLevel : '',
    level_label: modality === 'apoya' ? levelLabel : '',
    hours_saved: modality === 'apoya' ? (hoursSaved || '') : '',
    hourly_usd_snapshot: hourlyUsdUsed || null,
    usd_rate_snapshot: cfg.usd_rate,
    computed_usd: computedUsd,
    valid,
    summary_text: summaryText,
  };
}

export function parseSelectedBy(value) {
  if (Array.isArray(value)) {
    return dedupList(value);
  }
  const raw = String(value ?? '').trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return dedupList(parsed);
  } catch {}
  return raw
    .split(/\s*(?:&|,|·|\/|\by\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function formatSelectedBy(listOrStr) {
  const arr = parseSelectedBy(listOrStr);
  return arr.join(' · ');
}
