exports.create = (req, res) => res.status(201).json({ url: `/uploads/${req.file.filename}` });
