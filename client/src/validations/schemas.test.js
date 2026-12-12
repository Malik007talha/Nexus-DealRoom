import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './auth.schema.js';
import { dealSchema } from './deal.schema.js';
import { productSchema } from './product.schema.js';

const messages = (result) => result.error.issues.map((i) => i.message);

describe('registerSchema', () => {
  const valid = { name: 'Ayesha Khan', email: 'ayesha@example.com', password: 'Passw0rdOK' };

  it('accepts a valid account', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['short', 'Use at least 8 characters'],
    ['abcdefgh', 'Include at least one number'],
    ['12345678', 'Include at least one letter'],
    ['a1'.repeat(37), 'Use 72 characters or fewer'],
  ])('rejects the password "%s"', (password, message) => {
    const result = registerSchema.safeParse({ ...valid, password });
    expect(result.success).toBe(false);
    expect(messages(result)).toContain(message);
  });

  it('rejects a bad email and a one-letter name', () => {
    expect(messages(registerSchema.safeParse({ ...valid, email: 'nope' }))).toContain('Enter a valid email address');
    expect(messages(registerSchema.safeParse({ ...valid, name: 'A' }))).toContain('Enter your full name');
  });
});

describe('loginSchema', () => {
  it('requires an email and a password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(messages(loginSchema.safeParse({ email: '', password: '' }))).toEqual(
      expect.arrayContaining(['Enter your email', 'Enter your password']),
    );
  });
});

describe('dealSchema', () => {
  const valid = { title: 'Website redesign', clientName: 'Bilal Ahmed', clientCompany: '', clientEmail: '', value: '250000' };

  it('turns the typed value into a number', () => {
    const result = dealSchema.safeParse(valid);
    expect(result.success).toBe(true);
    expect(result.data.value).toBe(250000);
    expect(dealSchema.safeParse({ ...valid, value: '19.99' }).data.value).toBe(19.99);
  });

  it.each([
    ['empty (never a silent 0)', '', 'Enter the deal value'],
    ['not a number', 'abc', 'Enter the deal value'],
    ['negative', '-5', 'Value cannot be negative'],
    ['more than 2 decimals', '1.005', 'Use at most 2 decimal places'],
    ['too large', '100000001', 'Value is too large'],
  ])('rejects a value that is %s', (_label, value, message) => {
    const result = dealSchema.safeParse({ ...valid, value });
    expect(result.success).toBe(false);
    expect(messages(result)).toContain(message);
  });

  it('allows a missing client email but not an invalid one', () => {
    expect(dealSchema.safeParse({ ...valid, clientEmail: '' }).success).toBe(true);
    expect(messages(dealSchema.safeParse({ ...valid, clientEmail: 'nope' }))).toContain('Enter a valid email address');
  });
});

describe('productSchema', () => {
  const valid = { name: 'Widget', description: '', unitPrice: '500', taxPercent: '16', active: true };

  it('accepts a valid product, including a zero tax rate', () => {
    expect(productSchema.safeParse(valid).success).toBe(true);
    expect(productSchema.safeParse({ ...valid, taxPercent: '0' }).success).toBe(true);
  });

  it('rejects empty, negative and out-of-range amounts', () => {
    expect(messages(productSchema.safeParse({ ...valid, unitPrice: '' }))).toContain('Enter a price');
    expect(messages(productSchema.safeParse({ ...valid, taxPercent: '' }))).toContain('Enter a tax rate');
    expect(messages(productSchema.safeParse({ ...valid, unitPrice: '-1' }))).toContain('Price cannot be negative');
    expect(messages(productSchema.safeParse({ ...valid, taxPercent: '101' }))).toContain('Tax cannot exceed 100%');
  });
});