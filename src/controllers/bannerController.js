const Banner = require('../models/bannerModel');
const { apiResponse, publicUrl } = require('../utils/apiResponse');
const {
  findRecordById,
  nextPublicId,
  imageFromRequest,
  listHandler,
  getByIdHandler,
  deleteHandler
} = require('../utils/crudHelper');

const formatBanner = (req, item = {}) => ({
  id: item.id || String(item._id),
  _id: String(item._id),
  title: item.title || '',
  subtitle: item.subtitle || '',
  image: publicUrl(req, item.image || ''),
  link: item.link || '',
  order: Number(item.order ?? 0),
  status: Number(item.status ?? 1),
  createdAt: item.createdAt || ''
});

const saveBanner = async (req, res) => {
  try {
    const existing = req.params.id ? await findRecordById(Banner, req.params.id) : null;
    if (req.params.id && !existing) {
      return apiResponse(res, 404, 'Banner not found');
    }

    const image = imageFromRequest(req, existing?.image || '');
    if (!image) {
      return apiResponse(res, 400, 'Banner image is required');
    }

    const doc = existing || new Banner();
    if (!doc.id) doc.id = await nextPublicId(Banner, 'BAN');

    doc.title = req.body.title !== undefined ? String(req.body.title).trim() : (existing?.title || '');
    doc.subtitle = req.body.subtitle !== undefined ? String(req.body.subtitle).trim() : (existing?.subtitle || '');
    doc.image = image;
    doc.link = req.body.link !== undefined ? String(req.body.link).trim() : (existing?.link || '');
    doc.order = req.body.order !== undefined ? Number(req.body.order) : (existing?.order ?? 0);
    doc.status = req.body.status !== undefined ? Number(req.body.status) : (existing?.status ?? 1);

    await doc.save();
    return apiResponse(
      res,
      existing ? 200 : 201,
      'Banner saved successfully',
      formatBanner(req, doc.toObject())
    );
  } catch (error) {
    return apiResponse(res, 500, 'Error saving banner', { error: error.message });
  }
};

module.exports = {
  formatBanner,
  getBanners: listHandler(Banner, formatBanner, 'Banners', {
    searchFields: ['title', 'subtitle', 'link'],
    defaultSort: { order: 1, _id: -1 },
    defaultLimit: 50
  }),
  getBannerById: getByIdHandler(Banner, formatBanner, 'Banner'),
  saveBanner,
  deleteBanner: deleteHandler(Banner, 'Banner')
};
