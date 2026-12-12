import { api } from './api.js';

const q = (promise) => promise.then((r) => r.data.quotation);

export const quotesService = {
  list: (params) => api.get('/quotations', { params }).then((r) => r.data),
  get: (id) => api.get(`/quotations/${id}`).then((r) => r.data),
  preview: (payload) => api.post('/quotations/preview', payload).then((r) => r.data),
  create: (payload) => q(api.post('/quotations', payload)),
  update: (id, payload) => q(api.patch(`/quotations/${id}`, payload)),
  remove: (id) => api.delete(`/quotations/${id}`),
  submit: (id) => q(api.post(`/quotations/${id}/submit`)),
  revise: (id) => q(api.post(`/quotations/${id}/revise`)),
  approve: (id, comment) => q(api.post(`/quotations/${id}/approve`, { comment })),
  reject: (id, comment) => q(api.post(`/quotations/${id}/reject`, { comment })),
};
