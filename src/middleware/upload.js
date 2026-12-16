const multer = require('multer');
const path = require('path');
const { uploadToExternalService } = require('../utils/fileUpload');

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (!file) return cb(null, true);
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExtensions = /\.(jpe?g|png|webp|gif|svg|avif|heic|heif|bmp|ico|tiff?|pdf)$/i;
  const mime = (file.mimetype || '').toLowerCase();
  const isAllowedMime = mime.startsWith('image/') || mime.includes('pdf') || mime === 'application/octet-stream';

  if (isAllowedMime || allowedExtensions.test(ext) || !ext) {
    cb(null, true);
  } else {
    cb(null, true);
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024,
    fieldSize: 25 * 1024 * 1024
  },
  fileFilter
});

const postUpload = (req, res, next) => {
  upload.single('image')(req, res, async (err) => {
    if (err) return next(err);
    try {
      if (req.file) {
        const imagePath = await uploadToExternalService(req.file, req.file.fieldname || 'images');
        req.body[req.file.fieldname || 'image'] = imagePath;
        delete req.file;
      }
      return next();
    } catch (error) {
      return next(error);
    }
  });
};

const parseForm = (req, res, next) => {
  if (!req.is('multipart/form-data')) {
    return next();
  }

  return upload.any()(req, res, async (error) => {
    if (error) return next(error);

    try {
      if (Array.isArray(req.files) && req.files.length > 0) {
        const uploadedFiles = await Promise.all(
          req.files.map((file) =>
            uploadToExternalService(file, file.fieldname).then((imagePath) => ({
              fieldName: file.fieldname,
              imagePath
            }))
          )
        );

        for (const { fieldName, imagePath } of uploadedFiles) {
          if (req.body[fieldName] === undefined) {
            req.body[fieldName] = imagePath;
          } else if (Array.isArray(req.body[fieldName])) {
            req.body[fieldName].push(imagePath);
          } else {
            req.body[fieldName] = [req.body[fieldName], imagePath];
          }
        }
      }

      if (req.file) delete req.file;
      if (req.files) delete req.files;

      return next();
    } catch (err) {
      return next(err);
    }
  });
};

module.exports = {
  upload,
  postUpload,
  parseForm
};
