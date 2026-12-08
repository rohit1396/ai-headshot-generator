
import cloudinary from "../src/config/cloudinary.js";

async function testConnection() {
  try {
    const result = await cloudinary.api.ping();

    console.log("Cloudinary connection successful");
    console.log(result);
  } catch (error) {
    console.error(
      "Cloudinary connection failed:",
      error.message
    );

    process.exitCode = 1;
  }
}

testConnection();
