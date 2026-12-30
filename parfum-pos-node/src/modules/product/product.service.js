const { prisma } = require('../../config/prisma');
const { resolveAccessibleStoreId } = require('../../middleware/auth');
const { productSchema } = require('./product.validator');

async function listProducts({ user, requestedStoreId, search, perfumeType, productKind, brandId }) {
  const effectiveStoreId = resolveAccessibleStoreId(user, requestedStoreId);

  const where = {};
  if (search) {
    where.OR = [
      { code: { contains: search, mode: 'insensitive' } },
      { name: { contains: search, mode: 'insensitive' } },
      { barcode: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (perfumeType) where.perfumeType = perfumeType;
  if (productKind) where.productKind = productKind;
  if (brandId) where.brandId = BigInt(brandId);

  const [items, brands, stores] = await Promise.all([
    prisma.item.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        brand: true,
        category: true,
        itemStorePrices: effectiveStoreId
          ? { where: { storeId: effectiveStoreId }, include: { store: true } }
          : { include: { store: true } },
      },
    }),
    prisma.brand.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
    prisma.store.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
  ]);

  return { items, brands, stores, effectiveStoreId };
}

async function getProductFormContext(itemId, user, requestedStoreId) {
  const effectiveStoreId = resolveAccessibleStoreId(user, requestedStoreId);

  const [item, brands, categories, stores] = await Promise.all([
    itemId
      ? prisma.item.findUnique({
          where: { id: BigInt(itemId) },
          include: { itemStorePrices: true },
        })
      : null,
    prisma.brand.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
    prisma.category.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
    prisma.store.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
  ]);

  const defaultStoreId = effectiveStoreId || (stores[0] ? stores[0].id : null);
  const storePrice =
    item && defaultStoreId
      ? item.itemStorePrices.find((p) => p.storeId === defaultStoreId) || null
      : null;

  return { item, storePrice, brands, categories, stores, defaultStoreId };
}

async function saveProduct({ body, file, user }) {
  const parsed = productSchema.parse(body);
  const targetStoreId = resolveAccessibleStoreId(user, parsed.storeId || null);

  let finalStoreId = targetStoreId;
  if (!finalStoreId) {
    const firstStore = await prisma.store.findFirst({ where: { isActive: true }, orderBy: { id: 'asc' } });
    if (!firstStore) {
      const err = new Error('Belum ada cabang aktif pada sistem.');
      err.status = 400;
      throw err;
    }
    finalStoreId = firstStore.id;
  }

  const uploadedImagePath = file ? `/uploads/products/${file.filename}` : undefined;

  return prisma.$transaction(async (tx) => {
    const itemData = {
      code: parsed.code.toUpperCase(),
      barcode: parsed.barcode || null,
      name: parsed.name,
      brandId: parsed.brandId ? BigInt(parsed.brandId) : null,
      categoryId: parsed.categoryId ? BigInt(parsed.categoryId) : null,
      perfumeType: parsed.perfumeType,
      productKind: parsed.productKind,
      sizeMl: parsed.sizeMl,
      unit: parsed.productKind === 'REFILL' ? 'ML' : 'BTL',
      description: parsed.description || null,
      isActive: parsed.id ? Boolean(parsed.isActive) : parsed.isActive !== false,
    };
    if (uploadedImagePath) {
      itemData.imagePath = uploadedImagePath;
    }

    let item;
    if (parsed.id) {
      item = await tx.item.update({
        where: { id: BigInt(parsed.id) },
        data: itemData,
      });

      await tx.itemStorePrice.upsert({
        where: {
          itemId_storeId: { itemId: item.id, storeId: finalStoreId },
        },
        update: {
          buyPrice: parsed.buyPrice,
          sellPrice: parsed.sellPrice,
          minStockMl: parsed.minStock,
        },
        create: {
          itemId: item.id,
          storeId: finalStoreId,
          buyPrice: parsed.buyPrice,
          sellPrice: parsed.sellPrice,
          stockQtyMl: parsed.initialStock,
          minStockMl: parsed.minStock,
        },
      });
    } else {
      item = await tx.item.create({ data: itemData });

      await tx.itemStorePrice.create({
        data: {
          itemId: item.id,
          storeId: finalStoreId,
          buyPrice: parsed.buyPrice,
          sellPrice: parsed.sellPrice,
          stockQtyMl: parsed.initialStock,
          minStockMl: parsed.minStock,
        },
      });

      if (parsed.initialStock > 0) {
        await tx.itemLedger.create({
          data: {
            storeId: finalStoreId,
            itemId: item.id,
            documentType: 'ADJUSTMENT',
            documentNo: `INIT-${item.code}`,
            documentId: item.id,
            transactionDate: new Date(),
            qtyMl: parsed.initialStock,
            unitCost: parsed.buyPrice,
            totalCost: parsed.initialStock * parsed.buyPrice,
            balanceQtyMl: parsed.initialStock,
            description: 'Stok awal produk parfum',
          },
        });
      }
    }

    return item;
  });
}

module.exports = {
  listProducts,
  getProductFormContext,
  saveProduct,
};
