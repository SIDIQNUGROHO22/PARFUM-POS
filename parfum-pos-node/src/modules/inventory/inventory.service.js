const { z } = require('zod');
const { prisma } = require('../../config/prisma');
const { resolveAccessibleStoreId, resolveStoreIdForWrite } = require('../../middleware/auth');

const adjustmentSchema = z.object({
  storeId: z.string().optional(),
  itemId: z.string().min(1, 'Produk wajib dipilih'),
  reason: z.enum(['OPNAME', 'DAMAGE', 'LOSS', 'FOUND', 'OTHER']).default('OPNAME'),
  qtyDelta: z.coerce
    .number()
    .refine((v) => v !== 0, 'Jumlah penyesuaian tidak boleh 0'),
  notes: z.string().trim().max(500).optional().default(''),
});

/**
 * Helper atomik (wajib dipanggil di dalam prisma.$transaction) untuk mengubah stok
 * dengan row-level lock (FOR UPDATE) agar stok tidak pernah negatif saat terjadi konkurensi.
 */
async function adjustStockInTx(
  tx,
  { storeId, itemId, documentType, documentNo, documentId, transactionDate, qtyDelta, unitCost, description }
) {
  const lockedRows = await tx.$queryRaw`
    SELECT id, buy_price, stock_qty_ml
    FROM item_store_prices
    WHERE item_id = ${BigInt(itemId)} AND store_id = ${BigInt(storeId)}
    FOR UPDATE
  `;

  let currentStock = 0;
  let buyPrice = Number(unitCost || 0);

  if (!lockedRows || lockedRows.length === 0) {
    if (qtyDelta < 0) {
      throw new Error('Stok produk pada cabang ini belum tersedia dan tidak boleh negatif.');
    }
    await tx.itemStorePrice.create({
      data: {
        itemId: BigInt(itemId),
        storeId: BigInt(storeId),
        buyPrice,
        sellPrice: 0,
        stockQtyMl: qtyDelta,
        minStockMl: 5,
      },
    });
    currentStock = qtyDelta;
  } else {
    const row = lockedRows[0];
    const prevStock = Number(row.stock_qty_ml || 0);
    if (buyPrice <= 0) buyPrice = Number(row.buy_price || 0);
    currentStock = prevStock + Number(qtyDelta);

    if (currentStock < 0) {
      throw new Error(`Stok tidak mencukupi / tidak boleh negatif (tersedia: ${prevStock}, perubahan: ${qtyDelta}).`);
    }

    await tx.itemStorePrice.update({
      where: { id: row.id },
      data: { stockQtyMl: currentStock },
    });
  }

  const totalCost = Math.abs(Number(qtyDelta)) * buyPrice;

  return tx.itemLedger.create({
    data: {
      storeId: BigInt(storeId),
      itemId: BigInt(itemId),
      documentType,
      documentNo,
      documentId: documentId ? BigInt(documentId) : null,
      transactionDate: transactionDate || new Date(),
      qtyMl: qtyDelta,
      unitCost: buyPrice,
      totalCost,
      balanceQtyMl: currentStock,
      description: description || null,
    },
  });
}

async function getInventoryPageData({ user, requestedStoreId }) {
  const effectiveStoreId = resolveAccessibleStoreId(user, requestedStoreId);
  const storeWhere = effectiveStoreId ? { storeId: effectiveStoreId } : {};

  const [ledgers, storePrices, lowStockItems, stores] = await Promise.all([
    prisma.itemLedger.findMany({
      where: storeWhere,
      orderBy: [{ transactionDate: 'desc' }, { id: 'desc' }],
      take: 100,
      include: { item: true, store: true },
    }),
    prisma.itemStorePrice.findMany({
      where: { ...storeWhere, item: { isActive: true } },
      orderBy: { item: { name: 'asc' } },
      include: { item: true, store: true },
    }),
    prisma.$queryRaw`
      SELECT isp.id, isp.stock_qty_ml, isp.min_stock_ml, i.code, i.name, i.perfume_type, i.size_ml, s.name AS store_name
      FROM item_store_prices isp
      JOIN items i ON i.id = isp.item_id
      JOIN stores s ON s.id = isp.store_id
      WHERE i.is_active = true
        AND isp.stock_qty_ml <= COALESCE(isp.min_stock_ml, 0)
        AND (${effectiveStoreId}::bigint IS NULL OR isp.store_id = ${effectiveStoreId}::bigint)
      ORDER BY isp.stock_qty_ml ASC
    `,
    prisma.store.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
  ]);

  return { ledgers, storePrices, lowStockItems, stores, effectiveStoreId };
}

async function createStockAdjustment(body, user) {
  const parsed = adjustmentSchema.parse(body);
  const storeId = await resolveStoreIdForWrite(user, parsed.storeId, prisma);

  return prisma.$transaction(async (tx) => {
    const seq = await tx.sequence.upsert({
      where: { name: 'IJ' },
      update: { currentValue: { increment: 1 } },
      create: { name: 'IJ', prefix: 'IJ', currentValue: 1 },
    });
    const docNo = `${seq.prefix}${String(seq.currentValue).padStart(4, '0')}`;

    const sp = await tx.itemStorePrice.findUnique({
      where: { itemId_storeId: { itemId: BigInt(parsed.itemId), storeId } },
    });
    const unitCost = sp ? Number(sp.buyPrice || 0) : 0;
    const absTotalCost = Math.abs(parsed.qtyDelta) * unitCost;

    const journal = await tx.itemJournal.create({
      data: {
        storeId,
        documentNo: docNo,
        journalDate: new Date(),
        status: 'POSTED',
        reason: parsed.reason,
        notes: parsed.notes || null,
        postedAt: new Date(),
        createdBy: user.username,
        items: {
          create: {
            itemId: BigInt(parsed.itemId),
            qtyMlAdjustment: parsed.qtyDelta,
            unitCost,
            totalCost: absTotalCost,
            notes: parsed.notes || null,
          },
        },
      },
    });

    await adjustStockInTx(tx, {
      storeId,
      itemId: parsed.itemId,
      documentType: 'ADJUSTMENT',
      documentNo: docNo,
      documentId: journal.id,
      transactionDate: new Date(),
      qtyDelta: parsed.qtyDelta,
      unitCost,
      description: `${parsed.reason}${parsed.notes ? ': ' + parsed.notes : ''}`,
    });

    // Auto-posting double-entry GL jika akun CoA 1301 dan 5901/5902 tersedia
    if (absTotalCost > 0) {
      const [persediaanCoa, adjExpenseCoa, adjIncomeCoa] = await Promise.all([
        tx.chartOfAccount.findUnique({ where: { accountCode: '1301' } }),
        tx.chartOfAccount.findUnique({ where: { accountCode: '5901' } }),
        tx.chartOfAccount.findUnique({ where: { accountCode: '5902' } }),
      ]);

      if (persediaanCoa && adjExpenseCoa && adjIncomeCoa) {
        const isIncrease = parsed.qtyDelta > 0;
        await tx.generalLedger.createMany({
          data: [
            {
              storeId,
              coaId: isIncrease ? persediaanCoa.id : adjExpenseCoa.id,
              documentType: 'ITEM_JOURNAL',
              documentNo: docNo,
              documentId: journal.id,
              transactionDate: new Date(),
              debit: absTotalCost,
              credit: 0,
              description: `Penyesuaian stok (${parsed.reason}) ${docNo}`,
            },
            {
              storeId,
              coaId: isIncrease ? adjIncomeCoa.id : persediaanCoa.id,
              documentType: 'ITEM_JOURNAL',
              documentNo: docNo,
              documentId: journal.id,
              transactionDate: new Date(),
              debit: 0,
              credit: absTotalCost,
              description: `Penyesuaian stok (${parsed.reason}) ${docNo}`,
            },
          ],
        });
      }
    }

    return journal;
  });
}

module.exports = {
  adjustStockInTx,
  getInventoryPageData,
  createStockAdjustment,
};
