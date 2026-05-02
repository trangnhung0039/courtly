import { cloudinary } from '../../lib/cloudinary.js';
import { AppError } from '../../lib/error.js';

export async function uploadIdCard(req, res, next) {
  try {
    if (!req.file) {
      throw new AppError(
        'Vui lòng chọn file ảnh CMND/CCCD',
        400,
        'FILE_REQUIRED',
      );
    }

    const userId = req.user.sub;
    const b64 = req.file.buffer.toString('base64');
    const dataUri = `data:${req.file.mimetype};base64,${b64}`;

    const result = await cloudinary.uploader.upload(dataUri, {
      folder: `courtly/verifications/${userId}/id-card`,
      resource_type: 'image',
    });

    res.json({
      data: {
        url: result.secure_url,
        public_id: result.public_id,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadCourtPhotos(req, res, next) {
  try {
    if (!req.files || req.files.length === 0) {
      throw new AppError(
        'Vui lòng chọn ít nhất 1 ảnh sân',
        400,
        'FILE_REQUIRED',
      );
    }

    const userId = req.user.sub;
    const uploads = await Promise.all(
      req.files.map((file) => {
        const b64 = file.buffer.toString('base64');
        const dataUri = `data:${file.mimetype};base64,${b64}`;
        return cloudinary.uploader.upload(dataUri, {
          folder: `courtly/verifications/${userId}/court-photos`,
          resource_type: 'image',
        });
      }),
    );

    res.json({
      data: uploads.map((r) => ({
        url: r.secure_url,
        public_id: r.public_id,
      })),
    });
  } catch (err) {
    next(err);
  }
}

/** Ảnh hero / marketing trang chủ web — chỉ ADMIN */
export async function uploadWebHomeImage(req, res, next) {
  try {
    if (!req.file) {
      throw new AppError('Vui lòng chọn file ảnh', 400, 'FILE_REQUIRED');
    }

    const adminId = req.user.sub;
    const b64 = req.file.buffer.toString('base64');
    const dataUri = `data:${req.file.mimetype};base64,${b64}`;

    const result = await cloudinary.uploader.upload(dataUri, {
      folder: `courtly/marketing/web-home/${adminId}`,
      resource_type: 'image',
    });

    res.json({
      data: {
        url: result.secure_url,
        public_id: result.public_id,
      },
    });
  } catch (err) {
    next(err);
  }
}
