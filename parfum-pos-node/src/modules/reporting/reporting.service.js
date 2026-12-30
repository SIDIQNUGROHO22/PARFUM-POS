const { prisma } = require('../../config/prisma');

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function endOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

async function getDashboardData(storeId) {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

  const storeFilter = storeId ? { storeId } : {};

  const [
    todayAgg,
    monthAgg,
    todayCogsRows,
    monthCogsRows,
    totalItems,
    lowStockRows,
    recentOrders,
    stores,
  ] = await Promise.all([
    prisma.salesOrder.aggregate({
      where: {
        ...storeFilter,
        status: 'COMPLETED',
        orderDate: { gte: todayStart, lte: todayEnd },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    prisma.salesOrder.aggregate({
      where: {
        ...storeFilter,
        status: 'COMPLETED',
        orderDate: { gte: monthStart, lte: todayEnd },
      },
      _sum: { totalAmount: true },
    }),
    prisma.salesOrderItem.aggregate({
      where: {
        salesOrder: {
          ...storeFilter,
          status: 'COMPLETED',
          orderDate: { gte: todayStart, lte: todayEnd },
        },
      },
      _sum: { totalCost: true },
    }),
    prisma.salesOrderItem.aggregate({
      where: {
        salesOrder: {
          ...storeFilter,
          status: 'COMPLETED',
          orderDate: { gte: monthStart, lte: todayEnd },
        },
      },
      _sum: { totalCost: true },
    }),
    storeId
      ? prisma.itemStorePrice.count({
          where: { storeId, item: { isActive: true } },
        })
      : prisma.item.count({ where: { isActive: true } }),
    prisma.$queryRaw`
      SELECT COUNT(*)::int AS cnt
      FROM item_store_prices
      WHERE stock_qty_ml <= COALESCE(min_stock_ml, 0)
        AND (${storeId}::bigint IS NULL OR store_id = ${storeId}::bigint)
    `,
    prisma.salesOrder.findMany({
      where: { ...storeFilter },
      orderBy: { orderDate: 'desc' },
      take: 5,
      include: { store: true, customer: true },
    }),
    prisma.store.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    }),
  ]);

  const todaySales = Number(todayAgg._sum.totalAmount || 0);
  const todayCogs = Number(todayCogsRows._sum.totalCost || 0);
  const monthSales = Number(monthAgg._sum.totalAmount || 0);
  const monthCogs = Number(monthCogsRows._sum.totalCost || 0);
  const lowStockCount =
    Array.isArray(lowStockRows) && lowStockRows[0] ? Number(lowStockRows[0].cnt || 0) : 0;

  return {
    kpi: {
      todaySales,
      todaySalesCount: todayAgg._count.id || 0,
      todayProfit: todaySales - todayCogs,
      monthSales,
      monthProfit: monthSales - monthCogs,
      totalItems,
      lowStockCount,
    },
    recentOrders,
    stores,
  };
}

module.exports = {
  getDashboardData,
};
