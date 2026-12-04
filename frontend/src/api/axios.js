import axios from 'axios';

const defaultApiUrl = `${window.location.protocol}//${window.location.hostname}:4000/api`;

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || defaultApiUrl,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('dv_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('dv_token');
      localStorage.removeItem('dv_user');
      localStorage.removeItem('dv_permisos');
      localStorage.removeItem('dv_convenio');
      const ruta = window.location.pathname;
      if (ruta !== '/' && ruta !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;