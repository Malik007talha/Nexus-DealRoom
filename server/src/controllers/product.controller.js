import * as productService from '../services/product.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) =>
  res.json({ products: await productService.listProducts(req.user, req.query) }),
);
export const create = asyncHandler(async (req, res) =>
  res.status(201).json({ product: await productService.createProduct(req.user, req.body) }),
);
export const update = asyncHandler(async (req, res) =>
  res.json({ product: await productService.updateProduct(req.params.id, req.body) }),
);
