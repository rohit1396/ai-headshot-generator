
import cloudinary from "../src/config/cloudinary.js";
import { randomUUID } from "node:crypto";
import { access } from "node:fs/promises";

async function testUpload() {
  const filePath = process.argv[2];

  if (!filePath) {
    throw new Error(
      "Usage: node scripts/testUpload.js <image-path>"
    );
  }

  // Check whether the local file exists.
  await access(filePath);

  const result = await cloudinary.uploader.upload(
    filePath,
    {
      resource_type: "image",
      asset_folder: "headshot-ai/testing",
      public_id: `test-${randomUUID()}`,
      overwrite: false,
      tags: ["headshot-ai", "testing"],
    }
  );

  console.log("Image uploaded successfully");

  const optimizedUrl = cloudinary.url(
    result.public_id,
    {
      secure: true,
      transformation: [
        {
          width: 400,
          height: 400,
          crop: "fill",
          gravity: "auto",
        },
        {
          quality: "auto",
          fetch_format: "auto",
        },
      ],
    }
  );
  
  console.log("Optimized URL:", optimizedUrl);

  console.log({
    assetId: result.asset_id,
    publicId: result.public_id,
    imageUrl: result.secure_url,
    width: result.width,
    height: result.height,
    format: result.format,
    sizeKB: (result.bytes / 1024).toFixed(2),
  });
}

testUpload().catch((error) => {
  console.error("Upload failed:", error.message);
  process.exitCode = 1;
});
