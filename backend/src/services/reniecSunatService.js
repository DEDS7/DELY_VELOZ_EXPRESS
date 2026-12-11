const { pool } = require('../config/db');

async function consultarDocumento(tipo, numero) {
  const tipoNorm = String(tipo || '').toUpperCase();
  const numNorm = String(numero || '').trim();

  if (tipoNorm === 'DNI' && !/^\d{8}$/.test(numNorm)) {
    const err = new Error('El DNI debe tener exactamente 8 dígitos');
    err.status = 400;
    throw err;
  }
  if (tipoNorm === 'RUC' && !/^\d{11}$/.test(numNorm)) {
    const err = new Error('El RUC debe tener exactamente 11 dígitos');
    err.status = 400;
    throw err;
  }

  // 1. Buscar primero en caché de MariaDB
  try {
    const [cached] = await pool.query(
      `SELECT respuesta_json
       FROM consultas_api_cache
       WHERE tipo_doc = ? AND numero_doc = ?
       LIMIT 1`,
      [tipoNorm, numNorm]
    );
    if (cached.length > 0 && cached[0].respuesta_json) {
      const parsed =
        typeof cached[0].respuesta_json === 'string'
          ? JSON.parse(cached[0].respuesta_json)
          : cached[0].respuesta_json;
      return { ...parsed, desde_cache: true };
    }
  } catch {
    // Continúa a la API externa si falla la lectura de caché
  }

  // 2. Consultar API externa configurada en .env
  const apiUrl = tipoNorm === 'DNI' ? process.env.RENIEC_API_URL : process.env.SUNAT_API_URL;
  const apiToken = process.env.API_DOC_TOKEN;

  if (!apiUrl || !apiToken) {
    const err = new Error(
      `Configura ${tipoNorm === 'DNI' ? 'RENIEC_API_URL' : 'SUNAT_API_URL'} y API_DOC_TOKEN en backend/.env`
    );
    err.status = 503;
    throw err;
  }

  const base = apiUrl.replace(/\/$/, '');
  const endpoint = base.includes('numero=') || base.includes('{numero}')
    ? base.replace('{numero}', encodeURIComponent(numNorm))
    : `${base}?numero=${encodeURIComponent(numNorm)}`;

  const response = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${apiToken}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    const err = new Error(`Error al consultar ${tipoNorm} (HTTP ${response.status})`);
    err.status = response.status === 404 ? 404 : 502;
    throw err;
  }

  const data = await response.json();

  const normalizado =
    tipoNorm === 'DNI'
      ? {
          tipo_documento: 'DNI',
          numero_documento: numNorm,
          nombres: data.nombres || '',
          apellido_paterno: data.apellidoPaterno || data.apellido_paterno || '',
          apellido_materno: data.apellidoMaterno || data.apellido_materno || '',
          nombre_completo:
            data.nombreCompleto ||
            data.nombre_completo ||
            data.full_name ||
            [data.nombres, data.apellidoPaterno || data.apellido_paterno, data.apellidoMaterno || data.apellido_materno]
              .filter(Boolean)
              .join(' ')
              .trim(),
          raw: data,
        }
      : {
          tipo_documento: 'RUC',
          numero_documento: numNorm,
          razon_social: data.razonSocial || data.razon_social || data.nombre_o_razon_social || data.nombre || '',
          direccion_fiscal: data.direccion || data.direccion_completa || '',
          estado_sunat: data.estado || '',
          condicion_sunat: data.condicion || '',
          ubigeo: data.ubigeo || '',
          raw: data,
        };

  try {
    await pool.query(
      `INSERT INTO consultas_api_cache (tipo_doc, numero_doc, respuesta_json)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE respuesta_json = VALUES(respuesta_json)`,
      [tipoNorm, numNorm, JSON.stringify(normalizado)]
    );
  } catch {
    // Ignorar error de caché
  }

  return { ...normalizado, desde_cache: false };
}

module.exports = { consultarDocumento };
