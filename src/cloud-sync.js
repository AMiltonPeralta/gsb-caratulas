import fs from 'node:fs';
import path from 'node:path';
import { q, nowIso } from './db.js';
import { config } from './config.js';

const GITHUB_TOKEN = process.env.GITHUB_TOKEN || '';
const GITHUB_REPO = process.env.GITHUB_REPO || 'AMiltonPeralta/gsb-caratulas';
const BACKUP_PATH = 'data/cloud_backup.json';

let syncTimer = null;
let cachedSha = null;

/**
 * Obtiene el SHA actual del archivo en GitHub para poder actualizarlo.
 */
async function getRemoteFileSha(filePath) {
  if (cachedSha) return cachedSha;
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${filePath}`, {
      headers: {
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'User-Agent': 'GSB-CloudSync',
        'Accept': 'application/vnd.github.v3+json'
      }
    });
    if (res.ok) {
      const data = await res.json();
      cachedSha = data.sha;
      return data.sha;
    }
  } catch (err) {
    console.warn('[cloud-sync] Error consultando SHA remoto:', err.message);
  }
  return null;
}

/**
 * Genera un volcado completo y fiel de todas las tablas de la base de datos en JSON.
 */
export function exportSnapshot() {
  try {
    const tables = ['users', 'app_settings', 'candidates', 'signers', 'signature_requests', 'signatures', 'review_observations', 'documents', 'audit_log'];
    const snapshot = {
      version: 2,
      exported_at: nowIso(),
      tables: {}
    };

    for (const table of tables) {
      try {
        snapshot.tables[table] = q.all(`SELECT * FROM ${table}`);
      } catch (e) {
        snapshot.tables[table] = [];
      }
    }

    // Compatibilidad retroactiva
    snapshot.candidates = snapshot.tables.candidates || [];
    snapshot.users = snapshot.tables.users || [];
    snapshot.signers = snapshot.tables.signers || [];
    snapshot.signatures = snapshot.tables.signatures || [];

    return snapshot;
  } catch (err) {
    console.warn('[cloud-sync] No se pudo exportar snapshot:', err.message);
    return null;
  }
}

/**
 * Restaura un snapshot JSON en las tablas de SQLite con inserción genérica por columnas.
 */
export function importSnapshot(snapshot) {
  if (!snapshot) return 0;

  const tablesData = snapshot.tables || {
    users: snapshot.users,
    app_settings: snapshot.app_settings,
    candidates: snapshot.candidates,
    signers: snapshot.signers,
    signature_requests: snapshot.signature_requests,
    signatures: snapshot.signatures,
    review_observations: snapshot.review_observations,
    documents: snapshot.documents,
    audit_log: snapshot.audit_log
  };

  const importOrder = ['users', 'app_settings', 'candidates', 'signers', 'signature_requests', 'signatures', 'review_observations', 'documents', 'audit_log'];

  q.exec('PRAGMA foreign_keys = OFF');
  q.exec('BEGIN TRANSACTION');
  let candidateCount = 0;
  try {
    for (const table of importOrder) {
      const rows = tablesData[table];
      if (!Array.isArray(rows) || rows.length === 0) continue;

      for (const row of rows) {
        const keys = Object.keys(row);
        if (keys.length === 0) continue;
        const placeholders = keys.map(() => '?').join(',');
        const values = keys.map(k => row[k]);
        q.run(
          `INSERT OR REPLACE INTO ${table} (${keys.join(',')}) VALUES (${placeholders})`,
          ...values
        );
      }
      if (table === 'candidates') candidateCount = rows.length;
    }
    q.exec('COMMIT');
    q.exec('PRAGMA foreign_keys = ON');
    console.log(`[cloud-sync] Snapshot restaurado con éxito: ${candidateCount} candidatos recuperados.`);
    return candidateCount;
  } catch (err) {
    q.exec('ROLLBACK');
    q.exec('PRAGMA foreign_keys = ON');
    console.error('[cloud-sync] Error aplicando snapshot:', err);
    return 0;
  }
}

/**
 * Se ejecuta al iniciar el servidor:
 * Si la base de datos local está vacía o recién inicializada (como ocurre en Render free tier),
 * descarga automáticamente el respaldo persistente desde GitHub para recuperar todos los datos de Yohita.
 */
function snapshotTime(snapshot) {
  const t = Date.parse(snapshot?.exported_at || '');
  return Number.isFinite(t) ? t : 0;
}

function snapshotCandidateCount(snapshot) {
  return snapshot?.candidates?.length || snapshot?.tables?.candidates?.length || 0;
}

/** Fecha del dato más reciente que tiene la base de datos actual. */
function dbLatestTime() {
  try {
    const a = Date.parse(q.get('SELECT MAX(updated_at) AS t FROM candidates')?.t || '') || 0;
    const b = Date.parse(q.get('SELECT MAX(created_at) AS t FROM audit_log')?.t || '') || 0;
    return Math.max(a, b);
  } catch {
    return 0;
  }
}

export async function initCloudSync() {
  let count = 0;
  try {
    const row = q.get('SELECT COUNT(*) as c FROM candidates');
    count = Number(row?.c || 0);
  } catch {
    count = 0;
  }

  // 1. Reunir los respaldos disponibles: el archivo que viajó con el despliegue y el de GitHub.
  const candidates = [];

  const localBackupFile = path.join(config.root, 'data', 'cloud_backup.json');
  if (fs.existsSync(localBackupFile)) {
    try {
      const localJson = JSON.parse(fs.readFileSync(localBackupFile, 'utf8'));
      candidates.push({ source: 'local', snapshot: localJson });
    } catch (err) {
      console.warn('[cloud-sync] Error leyendo backup local:', err.message);
    }
  }

  if (GITHUB_TOKEN) {
    try {
      const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${BACKUP_PATH}`, {
        headers: {
          'Authorization': `Bearer ${GITHUB_TOKEN}`,
          'User-Agent': 'GSB-CloudSync',
          'Accept': 'application/vnd.github.raw'
        }
      });
      if (res.ok) {
        candidates.push({ source: 'github', snapshot: JSON.parse(await res.text()) });
      } else {
        console.log('[cloud-sync] No se pudo obtener respaldo remoto (Status:', res.status, ').');
      }
    } catch (err) {
      console.warn('[cloud-sync] Aviso al inicializar sync remoto:', err.message);
    }
  } else {
    console.log('[cloud-sync] GITHUB_TOKEN no configurado; persistencia remota desactivada.');
  }

  // 2. Aplicar SOLO el respaldo más reciente (nunca uno viejo encima de uno nuevo).
  const usable = candidates.filter((c) => snapshotCandidateCount(c.snapshot) > 0);
  if (usable.length === 0) return;
  usable.sort((a, b) => snapshotTime(b.snapshot) - snapshotTime(a.snapshot) || (b.source === 'github' ? 1 : -1));
  const best = usable[0];
  const bestTime = snapshotTime(best.snapshot);
  const bestCount = snapshotCandidateCount(best.snapshot);

  if (count === 0 || bestTime > dbLatestTime() + 1000 || count < bestCount) {
    const restored = importSnapshot(best.snapshot);
    console.log(`[cloud-sync] Restauración desde ${best.source}: ${restored} candidatos recuperados (respaldo del ${best.snapshot.exported_at || 'sin fecha'}).`);
  } else {
    console.log(`[cloud-sync] Base al día (${count} candidatos locales).`);
  }
}

/**
 * Programa una sincronización con GitHub (con debounce de 2 segundos)
 * para no saturar la API si se hacen múltiples cambios seguidos.
 */
let syncChain = Promise.resolve(false);

export function scheduleCloudSync() {
  if (!GITHUB_TOKEN) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    performCloudSync().catch(() => {});
  }, 1500);
}

/**
 * Descarga el respaldo más reciente de GitHub bajo demanda (por ejemplo si
 * un link recién generado llegó a otra instancia o tras un reinicio).
 */
let lastPullAt = 0;
export async function pullLatestFromCloud() {
  if (!GITHUB_TOKEN) return false;
  if (Date.now() - lastPullAt < 3000) return false;
  lastPullAt = Date.now();
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${BACKUP_PATH}?t=${Date.now()}`, {
      headers: {
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'User-Agent': 'GSB-CloudSync',
        'Accept': 'application/vnd.github.raw',
        'Cache-Control': 'no-cache',
      },
    });
    if (!res.ok) return false;
    const remoteJson = JSON.parse(await res.text());
    if (snapshotCandidateCount(remoteJson) > 0) {
      importSnapshot(remoteJson);
      return true;
    }
  } catch (err) {
    console.warn('[cloud-sync] pullLatestFromCloud aviso:', err.message);
  }
  return false;
}

/**
 * Realiza la subida inmediata y encolada del snapshot a GitHub.
 */
export function performCloudSync() {
  if (!GITHUB_TOKEN) return Promise.resolve(false);
  clearTimeout(syncTimer);
  syncChain = syncChain.catch(() => false).then(() => doPerformCloudSync());
  return syncChain;
}

async function doPerformCloudSync() {
  if (!GITHUB_TOKEN) return false;
  try {
    const snapshot = exportSnapshot();
    if (!snapshot) return false;

    const candCount = snapshot.candidates?.length || 0;

    // Guardar copia local también
    const localBackupFile = path.join(config.root, 'data', 'cloud_backup.json');
    try {
      fs.writeFileSync(localBackupFile, JSON.stringify(snapshot, null, 2), 'utf8');
    } catch {}

    // Protección crítica: si la base local tiene 0 candidatos, nunca sobreescribir el backup remoto
    if (candCount === 0) {
      console.warn('[cloud-sync] Protección: evitando sobreescribir backup remoto con 0 candidatos.');
      return false;
    }

    const contentB64 = Buffer.from(JSON.stringify(snapshot)).toString('base64');

    // Hasta 3 intentos: si GitHub responde conflicto (sha viejo) se vuelve a pedir el sha y se reintenta.
    // Incluye [skip render] [skip ci] para que Render NO reinicie el servidor en cada respaldo automático.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const sha = await getRemoteFileSha(BACKUP_PATH);
      const body = {
        message: `respaldo automático [${nowIso()}] · ${candCount} candidatos [skip render] [skip ci]`,
        content: contentB64,
        ...(sha ? { sha } : {})
      };

      const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${BACKUP_PATH}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${GITHUB_TOKEN}`,
          'User-Agent': 'GSB-CloudSync',
          'Content-Type': 'application/json',
          'Accept': 'application/vnd.github.v3+json'
        },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        const data = await res.json();
        cachedSha = data.content?.sha || null;
        console.log(`[cloud-sync] Sincronización a la nube OK: ${candCount} candidatos respaldados.`);
        return true;
      }
      const errText = await res.text();
      console.warn(`[cloud-sync] Error subiendo respaldo a GitHub (HTTP ${res.status}, intento ${attempt + 1}/3):`, errText.slice(0, 150));
      cachedSha = null;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
    return false;
  } catch (err) {
    console.warn('[cloud-sync] Error en performCloudSync:', err.message);
    return false;
  }
}
