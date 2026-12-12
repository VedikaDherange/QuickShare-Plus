import axios from 'axios';
// Use the same-origin API path in production. Vite proxies this path to the
// local API during development, while Caddy routes it to the API container.
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });
api.interceptors.request.use((config) => { const token = localStorage.getItem('qsp_token'); if (token) config.headers.Authorization = `Bearer ${token}`; return config; });
export default api;
