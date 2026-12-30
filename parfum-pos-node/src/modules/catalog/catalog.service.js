const { z } = require('zod');
const { prisma } = require('../../config/prisma');

const nameSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, 'Nama wajib diisi').max(100),
  description: z.string().trim().max(500).optional().default(''),
  isActive: z.union([z.literal('on'), z.literal('true'), z.boolean()]).optional(),
});

async function listBrandsAndCategories() {
  const [brands, categories] = await Promise.all([
    prisma.brand.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { items: true } } } }),
    prisma.category.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { items: true } } } }),
  ]);
  return { brands, categories };
}

async function saveBrand(input) {
  const data = nameSchema.parse(input);
  const payload = {
    name: data.name,
    description: data.description || null,
    isActive: data.id ? Boolean(data.isActive) : true,
  };
  if (data.id) {
    return prisma.brand.update({ where: { id: BigInt(data.id) }, data: payload });
  }
  return prisma.brand.create({ data: payload });
}

async function saveCategory(input) {
  const data = nameSchema.parse(input);
  const payload = {
    name: data.name,
    description: data.description || null,
    isActive: data.id ? Boolean(data.isActive) : true,
  };
  if (data.id) {
    return prisma.category.update({ where: { id: BigInt(data.id) }, data: payload });
  }
  return prisma.category.create({ data: payload });
}

module.exports = {
  listBrandsAndCategories,
  saveBrand,
  saveCategory,
};
