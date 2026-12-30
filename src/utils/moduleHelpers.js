const escapeRegExp = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildPagedQuery = async (Model, { clauses = [], page = 1, limit = 15, sort = { createdAt: -1, _id: -1 }, select, populate } = {}) => {
  const validClauses = clauses.filter((c) => c && Object.keys(c).length > 0);
  const finalQuery = validClauses.length === 0 ? {} : (validClauses.length === 1 ? validClauses[0] : { $and: validClauses });

  const requestedPage = Math.max(parseInt(page, 10) || 1, 1);
  const requestedLimit = parseInt(limit, 10);
  const safeLimit = Math.min(Math.max(Number.isFinite(requestedLimit) ? requestedLimit : 15, 1), 500);

  const total = await Model.countDocuments(finalQuery);
  const totalPages = Math.max(Math.ceil(total / safeLimit), 1);
  const currentPage = Math.min(requestedPage, totalPages);

  let q = Model.find(finalQuery).sort(sort);
  if (select) q = q.select(select);
  if (populate) q = q.populate(populate);
  const items = await q.skip((currentPage - 1) * safeLimit).limit(safeLimit).lean();

  return {
    items,
    pagination: {
      total,
      page: currentPage,
      currentPage,
      limit: safeLimit,
      totalPages,
      hasPrevPage: currentPage > 1,
      hasNextPage: currentPage < totalPages
    }
  };
};

const buildSearchClause = (search, fields = []) => {
  const raw = String(search || '').trim();
  if (!raw || !fields.length) return null;
  const tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length === 1) {
    const regex = new RegExp(escapeRegExp(tokens[0]), 'i');
    return { $or: fields.map((f) => ({ [f]: regex })) };
  }
  return {
    $and: tokens.map((token) => {
      const regex = new RegExp(escapeRegExp(token), 'i');
      return { $or: fields.map((f) => ({ [f]: regex })) };
    })
  };
};

const nextSequentialCode = async (Model, field, prefix, startAt = 1001) => {
  const pattern = new RegExp(`^${escapeRegExp(prefix)}-(\\d+)$`);
  const docs = await Model.find({ [field]: pattern }).select(field).lean();
  const maxNum = docs.reduce((max, d) => {
    const match = String(d[field] || '').match(pattern);
    const num = match ? Number(match[1]) : 0;
    return Number.isFinite(num) && num > max ? num : max;
  }, startAt - 1);
  return `${prefix}-${maxNum + 1}`;
};

const fileUrlFromReq = (req, field = 'image', fallback = '') => {
  if (req.file) return `/uploads/${req.file.filename}`;
  if (req.files) {
    const list = Array.isArray(req.files) ? req.files : (req.files[field] || []);
    if (list[0]) return `/uploads/${list[0].filename}`;
  }
  if (req.body?.remove_image === 'true' || req.body?.remove_image === true || req.body?.[`remove_${field}`] === 'true' || req.body?.[`remove_${field}`] === true) {
    return '';
  }
  return req.body?.[field] || req.body?.image || fallback || '';
};

const computeAgeFromDob = (dob) => {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age -= 1;
  return age >= 0 && age <= 120 ? age : null;
};

module.exports = {
  escapeRegExp,
  buildPagedQuery,
  buildSearchClause,
  nextSequentialCode,
  fileUrlFromReq,
  computeAgeFromDob
};
