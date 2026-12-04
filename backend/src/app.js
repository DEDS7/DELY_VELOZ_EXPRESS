const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { testConnection } = require('./config/db');
const { ensureSchemaAndDirs } = require('./config/schemaInit');
const authRoutes = require('./routes/authRoutes');
const trackingRoutes = require('./routes/trackingRoutes');
const consultasRoutes = require('./routes/consultasRoutes');
const usuariosRoutes = require('./routes/usuariosRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const comercialRoutes = require('./routes/comercialRoutes');
const encomiendasRoutes = require('./routes/encomiendasRoutes');
const operacionesRoutes = require('./routes/operacionesRoutes');
const finanzasRoutes = require('./routes/finanzasRoutes');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'Dely Veloz Express API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/tracking', trackingRoutes);
app.use('/api/consultas', consultasRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/comercial', comercialRoutes);
app.use('/api/encomiendas', encomiendasRoutes);
app.use('/api/operaciones', operacionesRoutes);
app.use('/api/finanzas', finanzasRoutes);

app.use((err, req, res, next) => {
  console.error('❌ Error en API:', err);
  res.status(err.status || 500).json({
    ok: false,
    message: err.message || 'Error interno del servidor',
  });
});

const PORT = process.env.PORT || 4000;

testConnection()
  .then(() => ensureSchemaAndDirs())
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('❌ No se pudo iniciar por error en MariaDB:', err.message);
    process.exit(1);
  });