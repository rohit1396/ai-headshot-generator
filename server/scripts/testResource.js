
import "dotenv/config";
import cloudinary from "../src/config/cloudinary.js";

async function main() {
  const publicId = process.argv[2];

  if (!publicId) {
    throw new Error(
      "Please provide the complete Cloudinary public ID, including its folder."
    );
  }

  try {
    const asset = await cloudinary.api.resource(
      publicId,
      {
        resource_type: "image",
        type: "upload",
      }
    );

    console.log("Image retrieved successfully!");

    console.log({
      publicId: asset.public_id,
      assetId: asset.asset_id,
      assetFolder: asset.asset_folder,
      folder: asset.folder,
      secureUrl: asset.secure_url,
      width: asset.width,
      height: asset.height,
      format: asset.format,
    });
  } catch (error) {
    console.error("Cloudinary lookup failed:", {
      message: error.message,
      httpCode: error.http_code,
      nestedError: error.error?.message,
    });

    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
