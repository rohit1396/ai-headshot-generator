
import {
  uploadImage,
  getOptimizedImageUrl,
} from "../services/cloudinary.service.js";

export async function uploadTestImage(
  req,
  res
) {
  const image = await uploadImage(
    req.file.buffer,
    {
      folder: "headshot-ai/originals",

      tags: [
        "headshot-ai",
        "original",
      ],
    }
  );

  const optimizedUrl =
    getOptimizedImageUrl(image.publicId);

  return res.status(201).json({
    success: true,

    message: "Image uploaded successfully",

    data: {
      ...image,

      optimizedUrl,

      imageMetadata: req.file.imageMetadata,
    },
  });
}
