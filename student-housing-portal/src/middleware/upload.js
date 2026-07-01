const multer = require('multer');
const ApiError = require('../utils/ApiError');

// Use memory storage - buffer is streamed directly to Cloudinary,
// nothing is written to local disk (important for stateless/containerized servers).
const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'Only JPEG, JPG, PNG and WEBP images are allowed'), false);
  }
};

const limits = {
  fileSize: 5 * 1024 * 1024, // 5 MB per file
};

const upload = multer({ storage, fileFilter, limits });

// Single profile photo
const uploadSingle = upload.single('photo');

// Multiple listing images (max 10)
const uploadMultiple = upload.array('images', 10);

// Single chat image
const uploadChatImage = upload.single('image');

// Owner verification documents
const uploadVerificationDocs = upload.array('documents', 5);

module.exports = { uploadSingle, uploadMultiple, uploadChatImage, uploadVerificationDocs };
