import { api } from './api.js';

const path = (token) => `/sign/${encodeURIComponent(token)}`;

/** Public endpoints: no login needed, the secret token in the URL is the only credential. */
export const signingService = {
  get: (token) => api.get(path(token)).then((r) => r.data),
  sign: (token, payload) => api.post(path(token), payload).then((r) => r.data),
  pdfUrl: (token, signed = false) => `${api.defaults.baseURL}${path(token)}/pdf${signed ? '?signed=true' : ''}`,
};