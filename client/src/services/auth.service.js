
import { api } from './api.js';

export const authService = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.user),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.user),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me').then((r) => r.data.user),

  forgotPassword: (payload) =>
    api.post('/auth/forgot-password', payload).then((r) => r.data),

  resetPassword: (payload) =>
    api.post('/auth/reset-password', payload).then((r) => r.data),
};
