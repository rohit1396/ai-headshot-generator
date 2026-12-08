
import cloudinary from "../src/config/cloudinary.js";

async function testDelete() {
  const publicId = process.argv[2];

  if (!publicId) {
    throw new Error(
      "Usage: node scripts/testDelete.js <public-id>"
    );
  }

  const result = await cloudinary.uploader.destroy(
    publicId,
    {
      resource_type: "image",
      invalidate: true,
    }
  );

  console.log("Deletion response:", result);
}

testDelete().catch((error) => {
  console.error("Deletion failed:", error.message);
  process.exitCode = 1;
});
