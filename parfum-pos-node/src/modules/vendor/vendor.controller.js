const vendorService = require('./vendor.service');
const { prisma } = require('../../config/prisma');

async function list(req, res, next) {
  try {
    const user = req.session.user;
    const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'OWNER';
    const data = await vendorService.listVendors({
      user,
      requestedStoreId: req.query.storeId || null,
    });

    res.render('vendors/list', {
      title: 'Supplier — PARFUM POS',
      pageTitle: 'Manajemen Supplier',
      vendors: data.vendors,
      totalMap: data.totalMap,
      stores: isPrivileged ? data.stores : [],
      isPrivileged,
      isAdminUp: ['SUPER_ADMIN', 'OWNER', 'ADMIN'].includes(user.role),
      selectedStoreId: data.effectiveStoreId ? data.effectiveStoreId.toString() : '',
    });
  } catch (err) {
    next(err);
  }
}

async function detail(req, res, next) {
  try {
    const data = await vendorService.getVendorDetail(req.params.id, req.session.user);
    res.render('vendors/detail', {
      title: `${data.vendor.name} — PARFUM POS`,
      pageTitle: `Detail Supplier: ${data.vendor.name}`,
      vendor: data.vendor,
      totalPurchase: data.totalPurchase,
    });
  } catch (err) {
    next(err);
  }
}

async function form(req, res, next) {
  try {
    const user = req.session.user;
    const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'OWNER';
    const [vendorData, stores] = await Promise.all([
      req.params.id ? vendorService.getVendorDetail(req.params.id, user) : null,
      isPrivileged ? prisma.store.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }) : [],
    ]);
    res.render('vendors/form', {
      title: (vendorData ? 'Edit' : 'Tambah') + ' Supplier — PARFUM POS',
      pageTitle: vendorData ? 'Edit Supplier' : 'Tambah Supplier',
      vendor: vendorData ? vendorData.vendor : null,
      stores,
      isPrivileged,
    });
  } catch (err) {
    next(err);
  }
}

async function save(req, res) {
  try {
    await vendorService.saveVendor(req.body, req.session.user);
    req.session.flash = { type: 'success', message: 'Data supplier berhasil disimpan.' };
    res.redirect('/vendors');
  } catch (err) {
    const msg = err.issues ? err.issues.map((i) => i.message).join(', ') : err.message;
    req.session.flash = { type: 'error', message: msg };
    res.redirect(req.body.id ? `/vendors/${req.body.id}/edit` : '/vendors/new');
  }
}

module.exports = {
  list,
  detail,
  form,
  save,
};
