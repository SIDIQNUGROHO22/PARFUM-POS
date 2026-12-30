const { resolveAccessibleStoreId } = require('../../middleware/auth');
const reportingService = require('./reporting.service');

async function showDashboard(req, res, next) {
  try {
    const user = req.session.user;
    const requestedStoreId = req.query.storeId ? String(req.query.storeId).trim() : null;
    const effectiveStoreId = resolveAccessibleStoreId(user, requestedStoreId);

    const data = await reportingService.getDashboardData(effectiveStoreId);
    const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'OWNER';

    res.render('dashboard', {
      title: 'Dashboard — PARFUM POS',
      pageTitle: 'Dashboard',
      kpi: data.kpi,
      recentOrders: data.recentOrders,
      stores: isPrivileged ? data.stores : [],
      isPrivileged,
      selectedStoreId: effectiveStoreId ? effectiveStoreId.toString() : '',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  showDashboard,
};
