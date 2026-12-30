const catalogService = require('./catalog.service');

async function index(req, res, next) {
  try {
    const data = await catalogService.listBrandsAndCategories();
    res.render('catalog/index', {
      title: 'Merek & Kategori — PARFUM POS',
      pageTitle: 'Merek & Kategori Parfum',
      brands: data.brands,
      categories: data.categories,
    });
  } catch (err) {
    next(err);
  }
}

async function saveBrand(req, res) {
  try {
    await catalogService.saveBrand(req.body);
    req.session.flash = { type: 'success', message: 'Data merek berhasil disimpan.' };
  } catch (err) {
    req.session.flash = { type: 'error', message: err.issues ? err.issues[0].message : err.message };
  }
  res.redirect('/catalog/brands');
}

async function saveCategory(req, res) {
  try {
    await catalogService.saveCategory(req.body);
    req.session.flash = { type: 'success', message: 'Data kategori berhasil disimpan.' };
  } catch (err) {
    req.session.flash = { type: 'error', message: err.issues ? err.issues[0].message : err.message };
  }
  res.redirect('/catalog/brands');
}

module.exports = {
  index,
  saveBrand,
  saveCategory,
};
