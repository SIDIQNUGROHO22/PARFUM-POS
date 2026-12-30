const { z } = require('zod');

const PERFUME_TYPES = ['EDP', 'EDT', 'Extrait', 'EDC', 'Body Mist', 'Lainnya'];
const PRODUCT_KINDS = ['ORIGINAL', 'REFILL'];

const productSchema = z.object({
  id: z.string().optional(),
  storeId: z.string().optional(),
  code: z.string().trim().min(1, 'SKU / Kode produk wajib diisi').max(30),
  barcode: z.string().trim().max(100).optional().default(''),
  name: z.string().trim().min(1, 'Nama parfum wajib diisi').max(150),
  brandId: z.string().optional().default(''),
  categoryId: z.string().optional().default(''),
  perfumeType: z.enum(PERFUME_TYPES).default('EDP'),
  productKind: z.enum(PRODUCT_KINDS).default('ORIGINAL'),
  sizeMl: z.coerce.number().positive('Ukuran (ml) harus lebih dari 0').max(100000),
  buyPrice: z.coerce.number().min(0, 'Harga modal tidak boleh negatif'),
  sellPrice: z.coerce.number().min(0, 'Harga jual tidak boleh negatif'),
  initialStock: z.coerce.number().min(0, 'Stok awal tidak boleh negatif').optional().default(0),
  minStock: z.coerce.number().min(0, 'Stok minimum tidak boleh negatif').optional().default(5),
  description: z.string().trim().max(2000).optional().default(''),
  isActive: z.union([z.literal('on'), z.literal('true'), z.boolean()]).optional(),
});

module.exports = {
  PERFUME_TYPES,
  PRODUCT_KINDS,
  productSchema,
};
