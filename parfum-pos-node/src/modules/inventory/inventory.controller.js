const inventoryService = require('./inventory.service');

async function index(req, res, next) {
  try {
    const user = req.session.user;
    const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'OWNER';
    const data = await inventoryService.getInventoryPageData({
      user,
      requestedStoreId: req.query.storeId || null,
    });

    res.render('inventory/index', {
      title: 'Stok & Mutasi — PARFUM POS',
      pageTitle: 'Manajemen Stok & Riwayat Mutasi',
      ledgers: data.ledgers,
      storePrices: data.storePrices,
      lowStockItems: data.lowStockItems,
      stores: isPrivileged ? data.stores : [],
      isPrivileged,
      isAdminUp: ['SUPER_ADMIN', 'OWNER', 'ADMIN'].includes(user.role),
      selectedStoreId: data.effectiveStoreId ? data.effectiveStoreId.toString() : '',
    });
  } catch (err) {
    next(err);
  }
}

async function adjust(req, res) {
  try {
    await inventoryService.createStockAdjustment(req.body, req.session.user);
    req.session.flash = { type: 'success', message: 'Penyesuaian stok berhasil diposting.' };
  } catch (err) {
    const msg = err.issues ? err.issues.map((i) => i.message).join(', ') : err.message;
    req.session.flash = { type: 'error', message: msg };
  }
  res.redirect('/inventory');
}

module.exports = {
  index,
  adjust,
};
