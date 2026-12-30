const productService = require('./product.service');
const { PERFUME_TYPES, PRODUCT_KINDS } = require('./product.validator');

async function list(req, res, next) {
  try {
    const user = req.session.user;
    const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'OWNER';
    const data = await productService.listProducts({
      user,
      requestedStoreId: req.query.storeId || null,
      search: (req.query.q || '').trim(),
      perfumeType: req.query.type || '',
      productKind: req.query.kind || '',
      brandId: req.query.brandId || '',
    });

    res.render('products/list', {
      title: 'Produk Parfum — PARFUM POS',
      pageTitle: 'Manajemen Produk Parfum',
      items: data.items,
      brands: data.brands,
      stores: isPrivileged ? data.stores : [],
      isPrivileged,
      isAdminUp: ['SUPER_ADMIN', 'OWNER', 'ADMIN'].includes(user.role),
      selectedStoreId: data.effectiveStoreId ? data.effectiveStoreId.toString() : '',
      filters: {
        q: req.query.q || '',
        type: req.query.type || '',
        kind: req.query.kind || '',
        brandId: req.query.brandId || '',
      },
      perfumeTypes: PERFUME_TYPES,
      productKinds: PRODUCT_KINDS,
    });
  } catch (err) {
    next(err);
  }
}

async function form(req, res, next) {
  try {
    const user = req.session.user;
    const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'OWNER';
    const ctx = await productService.getProductFormContext(
      req.params.id || null,
      user,
      req.query.storeId || null
    );

    res.render('products/form', {
      title: (ctx.item ? 'Edit' : 'Tambah') + ' Produk Parfum — PARFUM POS',
      pageTitle: ctx.item ? 'Edit Produk Parfum' : 'Tambah Produk Parfum',
      item: ctx.item,
      storePrice: ctx.storePrice,
      brands: ctx.brands,
      categories: ctx.categories,
      stores: isPrivileged ? ctx.stores : [],
      isPrivileged,
      defaultStoreId: ctx.defaultStoreId ? ctx.defaultStoreId.toString() : '',
      perfumeTypes: PERFUME_TYPES,
      productKinds: PRODUCT_KINDS,
    });
  } catch (err) {
    next(err);
  }
}

async function save(req, res) {
  try {
    await productService.saveProduct({
      body: req.body,
      file: req.file,
      user: req.session.user,
    });
    req.session.flash = { type: 'success', message: 'Produk parfum berhasil disimpan.' };
    return res.redirect('/products');
  } catch (err) {
    const msg = err.issues ? err.issues.map((i) => i.message).join(', ') : err.message;
    req.session.flash = { type: 'error', message: msg };
    const redirectTarget = req.body.id ? `/products/${req.body.id}/edit` : '/products/new';
    return res.redirect(redirectTarget);
  }
}

module.exports = {
  list,
  form,
  save,
};
