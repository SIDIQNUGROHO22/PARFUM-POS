const customerService = require('./customer.service');
const { prisma } = require('../../config/prisma');

async function list(req, res, next) {
  try {
    const user = req.session.user;
    const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'OWNER';
    const data = await customerService.listCustomers({
      user,
      requestedStoreId: req.query.storeId || null,
    });
    res.render('customers/list', {
      title: 'Pelanggan — PARFUM POS',
      pageTitle: 'Manajemen Pelanggan',
      customers: data.customers,
      stores: isPrivileged ? data.stores : [],
      isPrivileged,
      selectedStoreId: data.effectiveStoreId ? data.effectiveStoreId.toString() : '',
    });
  } catch (err) {
    next(err);
  }
}

async function form(req, res, next) {
  try {
    const user = req.session.user;
    const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'OWNER';
    const [customer, stores] = await Promise.all([
      req.params.id ? customerService.getCustomerById(req.params.id, user) : null,
      isPrivileged ? prisma.store.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }) : [],
    ]);
    res.render('customers/form', {
      title: (customer ? 'Edit' : 'Tambah') + ' Pelanggan — PARFUM POS',
      pageTitle: customer ? 'Edit Pelanggan' : 'Tambah Pelanggan',
      customer,
      stores,
      isPrivileged,
    });
  } catch (err) {
    next(err);
  }
}

async function save(req, res) {
  try {
    await customerService.saveCustomer(req.body, req.session.user);
    req.session.flash = { type: 'success', message: 'Data pelanggan berhasil disimpan.' };
    res.redirect('/customers');
  } catch (err) {
    const msg = err.issues ? err.issues.map((i) => i.message).join(', ') : err.message;
    req.session.flash = { type: 'error', message: msg };
    res.redirect(req.body.id ? `/customers/${req.body.id}/edit` : '/customers/new');
  }
}

module.exports = {
  list,
  form,
  save,
};
