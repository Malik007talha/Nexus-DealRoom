import { api } from './api.js';

export const proposalsService = {
  /** Returns { proposal, link }. The link is only ever returned by this one call. */
  create: (quotation) => api.post('/proposals', { quotation }).then((r) => r.data),
  list: (quotation) => api.get('/proposals', { params: { quotation } }).then((r) => r.data.proposals),
  revoke: (id) => api.post(`/proposals/${id}/revoke`).then((r) => r.data.proposal),
  /** The PDF route checks your login cookie, so a plain link in a new tab works. */
  pdfUrl: (id, signed = false) => `${api.defaults.baseURL}/proposals/${id}/pdf${signed ? '?signed=true' : ''}`,
};