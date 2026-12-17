
import {
    uploadImage,
    getOptimizedImageUrl,
  } from "../services/cloudinary.service.js";
  
  export async function uploadTestImage(req, res) {
    const image = await uploadImage(
      req.file.buffer,
      {
        // Uploads from the application are reference/original images.
        // Keep test-only scripts in the separate testing folder.
        folder: "headshot-ai/originals",
      }
    );
  
    const optimizedUrl = getOptimizedImageUrl(
      image.publicId
    );
  
    return res.status(201).json({
      success: true,
      message: "Image uploaded successfully",
  
      data: {
        ...image,
        optimizedUrl,
      },
    });
  }
