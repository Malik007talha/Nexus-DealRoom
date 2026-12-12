
import { api } from './api.js';

export const productsService = {
  list: (all = false) =>
    api.get('/products', { params: { all } }).then((r) => r.data.products),

  create: (payload) =>
    api.post('/products', payload).then((r) => r.data.product),

  update: (id, payload) =>
    api.patch(`/products/${id}`, payload).then((r) => r.data.product),
};
