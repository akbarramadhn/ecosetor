const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDir = path.join(
  process.cwd(),
  "uploads",
  "bukti-pencairan"
);

fs.mkdirSync(uploadDir, { recursive: true });

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const allowedTypes = {
  ".jpg": {
    mime: "image/jpeg",
    signature: (buffer) =>
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff,
  },
  ".jpeg": {
    mime: "image/jpeg",
    signature: (buffer) =>
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff,
  },
  ".png": {
    mime: "image/png",
    signature: (buffer) =>
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([
          0x89, 0x50, 0x4e, 0x47,
          0x0d, 0x0a, 0x1a, 0x0a,
        ])
      ),
  },
  ".pdf": {
    mime: "application/pdf",
    signature: (buffer) =>
      buffer.length >= 5 &&
      buffer.subarray(0, 5).toString() === "%PDF-",
  },
};

const storage = multer.memoryStorage();

const fileFilter = (req, file, callback) => {
  const extension = path.extname(file.originalname).toLowerCase();
  const type = allowedTypes[extension];

  if (!type || file.mimetype !== type.mime) {
    const error = new Error(
      "Format file harus JPG, JPEG, PNG, atau PDF yang valid."
    );
    error.status = 400;
    return callback(error);
  }

  callback(null, true);
};

const uploadBukti = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

const validasiBukti = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "File bukti transfer wajib diunggah.",
      });
    }

    const extension = path.extname(
      req.file.originalname
    ).toLowerCase();

    const type = allowedTypes[extension];

    if (!type || !type.signature(req.file.buffer)) {
      return res.status(400).json({
        success: false,
        message:
          "Isi file tidak sesuai dengan format JPG, PNG, atau PDF yang diizinkan.",
      });
    }

    const uniqueName = `bukti-${Date.now()}-${crypto.randomBytes(8).toString("hex")}${extension}`;

    await fs.promises.writeFile(
      path.join(uploadDir, uniqueName),
      req.file.buffer,
      { flag: "wx" }
    );

    req.file.filename = uniqueName;

    next();
  } catch (error) {
    console.error("Validasi Bukti Pencairan Error:", error);

    next(error);
  }
};

module.exports = {
  uploadBukti,
  validasiBukti,
};