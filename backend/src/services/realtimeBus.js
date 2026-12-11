const { EventEmitter } = require('events');

const realtimeBus = new EventEmitter();
realtimeBus.setMaxListeners(150);

function emitirActualizacion(payload = {}) {
  realtimeBus.emit('actualizacion', {
    ...payload,
    timestamp: new Date().toISOString(),
  });
}

module.exports = { realtimeBus, emitirActualizacion };
