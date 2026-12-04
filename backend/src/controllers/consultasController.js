const { consultarDocumento } = require('../services/reniecSunatService');

async function getDni(req, res, next) {
  try {
    const resultado = await consultarDocumento('DNI', req.params.dni);
    return res.json({ ok: true, ...resultado });
  } catch (error) {
    next(error);
  }
}

async function getRuc(req, res, next) {
  try {
    const resultado = await consultarDocumento('RUC', req.params.ruc);
    return res.json({ ok: true, ...resultado });
  } catch (error) {
    next(error);
  }
}

module.exports = { getDni, getRuc };