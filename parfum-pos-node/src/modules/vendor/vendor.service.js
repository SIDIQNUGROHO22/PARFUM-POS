const { z } = require('zod');
const { prisma } = require('../../config/prisma');
const { resolveAccessibleStoreId, resolveStoreIdForWrite } = require('../../middleware/auth');

const partySchema = z.object({
  id: z.string().optional(),
  storeId: z.string().optional(),
  code: z.string().trim().min(1, 'Kode wajib diisi').max(30),
  name: z.string().trim().min(1, 'Nama wajib diisi').max(150),
  phone: z.string().trim().max(30).optional().default(''),
  email: z.string().trim().max(190).optional().default(''),
  address: z.string().trim().max(1000).optional().default(''),
  isActive: z.union([z.literal('on'), z.literal('true'), z.boolean()]).optional(),
});

async function listVendors({ user, requestedStoreId }) {
  const effectiveStoreId = resolveAccessibleStoreId(user, requestedStoreId);
  const where = effectiveStoreId ? { storeId: effectiveStoreId } : {};

  const [vendors, stores, purchaseTotals] = await Promise.all([
    prisma.vendor.findMany({
      where,
      orderBy: { name: 'asc' },
      include: { store: true },
    }),
    prisma.store.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
    prisma.purchaseInvoice.groupBy({
      by: ['vendorId'],
      where: {
        ...where,
        status: { in: ['POSTED', 'PARTIAL_PAID', 'PAID'] },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
  ]);

  const totalMap = new Map(
    purchaseTotals.map((t) => [
      t.vendorId.toString(),
      {
        totalAmount: Number(t._sum.totalAmount || 0),
        invoiceCount: t._count.id || 0,
      },
    ])
  );

  return { vendors, stores, totalMap, effectiveStoreId };
}

async function getVendorDetail(id, user) {
  const vendor = await prisma.vendor.findUnique({
    where: { id: BigInt(id) },
    include: {
      store: true,
      purchaseInvoices: {
        orderBy: { invoiceDate: 'desc' },
        take: 30,
      },
    },
  });
  if (!vendor) {
    const err = new Error('Supplier tidak ditemukan.');
    err.status = 404;
    throw err;
  }
  resolveAccessibleStoreId(user, vendor.storeId.toString());

  const totalPurchase = vendor.purchaseInvoices
    .filter((pi) => ['POSTED', 'PARTIAL_PAID', 'PAID'].includes(pi.status))
    .reduce((sum, pi) => sum + Number(pi.totalAmount || 0), 0);

  return { vendor, totalPurchase };
}

async function saveVendor(body, user) {
  const parsed = partySchema.parse(body);
  const storeId = await resolveStoreIdForWrite(user, parsed.storeId, prisma);

  if (parsed.id) {
    const existing = await prisma.vendor.findUnique({ where: { id: BigInt(parsed.id) } });
    if (!existing) throw new Error('Supplier tidak ditemukan.');
    resolveAccessibleStoreId(user, existing.storeId.toString());

    return prisma.vendor.update({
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

  return prisma.vendor.create({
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
  listVendors,
  getVendorDetail,
  saveVendor,
};
