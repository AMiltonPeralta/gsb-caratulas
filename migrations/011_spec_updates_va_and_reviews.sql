-- Especificaciones técnicas Selección & Desarrollo GSB:
-- Parametrización (Valor Hora Estándar, Tipo de Cambio USD, Nómina, Catálogo de Carreras),
-- Valor Agregado Esperado + seguimiento 30/60/90 días, carrera en ficha y flujo de revisión con observaciones.

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS review_observations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  candidate_id INTEGER NOT NULL,
  request_id INTEGER,
  author_name TEXT NOT NULL,
  author_role TEXT,
  observation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  resolved_by TEXT
);

ALTER TABLE candidates ADD COLUMN va_json TEXT;
ALTER TABLE candidates ADD COLUMN va_followup_json TEXT;
ALTER TABLE candidates ADD COLUMN academic_degree TEXT;
ALTER TABLE candidates ADD COLUMN review_status TEXT;
