exports.notFound = (req, res) => res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
exports.errorHandler = (err, req, res, next) => { // eslint-disable-line
  let status = err.status || 500, message = err.message;
  if (err.name === 'ValidationError') { status = 400; message = Object.values(err.errors).map((e) => e.message).join(', '); }
  else if (err.code === 'LIMIT_FILE_SIZE') { status = 413; message = 'Picture is too large (max 6 MB)'; }
  else if (err.name === 'MulterError') { status = 400; message = 'Upload failed: send one picture in the "image" field'; }
  else if (err.name === 'CastError') { status = 400; message = `Invalid ${err.path}`; }
  else if (err.code === 11000) { status = 409; message = `Duplicate value for ${Object.keys(err.keyPattern || {}).join(', ')}`; }
  if (status === 500) console.error(err);
  res.status(status).json({ message });
};
