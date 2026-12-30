const { z } = require('zod');
const { prisma } = require('../../config/prisma');
const { resolveAccessibleStoreId, resolveStoreIdForWrite } = require('../../middleware/auth');

const customerSchema = z.object({
  id: z.string().optional(),
  storeId: z.string().optional(),
  code: z.string().trim().min(1, 'Kode pelanggan wajib diisi').max(30),
  name: z.string().trim().min(1, 'Nama pelanggan wajib diisi').max(150),
  phone: z.string().trim().max(30).optional().default(''),
  email: z.string().trim().max(190).optional().default(''),
  address: z.string().trim().max(1000).optional().default(''),
  isActive: z.union([z.literal('on'), z.literal('true'), z.boolean()]).optional(),
});

async function listCustomers({ user, requestedStoreId }) {
  const effectiveStoreId = resolveAccessibleStoreId(user, requestedStoreId);
  const where = effectiveStoreId ? { storeId: effectiveStoreId } : {};
  const [customers, stores] = await Promise.all([
    prisma.customer.findMany({ where, orderBy: { name: 'asc' }, include: { store: true } }),
    prisma.store.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
  ]);
  return { customers, stores, effectiveStoreId };
}

async function getCustomerById(id, user) {
  const cust = await prisma.customer.findUnique({ where: { id: BigInt(id) } });
  if (!cust) {
    const err = new Error('Pelanggan tidak ditemukan.');
    err.status = 404;
    throw err;
  }
  resolveAccessibleStoreId(user, cust.storeId.toString());
  return cust;
}

async function saveCustomer(body, user) {
  const parsed = customerSchema.parse(body);
  const storeId = await resolveStoreIdForWrite(user, parsed.storeId, prisma);

  if (parsed.id) {
    const existing = await getCustomerById(parsed.id, user);
    return prisma.customer.update({
      where: { id: existing.id },
      data: {
        code: parsed.code.toUpperCase(),
        name: parsed.name,
        phone: parsed.phone || null,
        email: parsed.email || null,
        address: parsed.address || null,
        isActive: Boolean(parsed.isActive),
      },
    });
  }

  return prisma.customer.create({
    data: {
      storeId,
      code: parsed.code.toUpperCase(),
      name: parsed.name,
      phone: parsed.phone || null,
      email: parsed.email || null,
      address: parsed.address || null,
      isActive: true,
    },
  });
}

module.exports = {
  listCustomers,
  getCustomerById,
  saveCustomer,
};
