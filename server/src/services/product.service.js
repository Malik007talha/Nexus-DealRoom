import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { isManager } from '../utils/access.js';

export async function listProducts(user, { all } = {}) {
  const filter = isManager(user) && all === 'true' ? {} : { active: true };
  return Product.find(filter).sort({ name: 1 });
}

export const createProduct = (user, data) => Product.create({ ...data, createdBy: user._id });

export async function updateProduct(id, data) {
  const product = await Product.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true });
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}
