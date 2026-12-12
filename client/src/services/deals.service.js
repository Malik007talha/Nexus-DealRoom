import { api } from './api.js';

export const dealsService = {
  list: (params) => api.get('/deals', { params }).then((r) => r.data),
  get: (id) => api.get(`/deals/${id}`).then((r) => r.data.deal),
  create: (payload) => api.post('/deals', payload).then((r) => r.data.deal),
  update: (id, payload) => api.patch(`/deals/${id}`, payload).then((r) => r.data.deal),
  changeStage: (id, payload) => api.patch(`/deals/${id}/stage`, payload).then((r) => r.data.deal),
  summary: () => api.get('/deals/summary').then((r) => r.data.stages),
  pipeline: () => api.get('/deals/pipeline').then((r) => r.data),
  reps: () => api.get('/users/reps').then((r) => r.data.users),
};
