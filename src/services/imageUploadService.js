
import apiClient from "./apiClient";

export async function uploadImage(
  file,
  {
    signal,
    onProgress = () => {},
  } = {}
) {
  if (!file) {
    throw new Error("Image is required");
  }

  const formData = new FormData();

  formData.append("image", file);

  const response = await apiClient.post(
    "/uploads/test",
    formData,
    {
      signal,

      onUploadProgress: (event) => {
        if (!event.total) {
          onProgress(null);
          return;
        }

        const percentage = Math.round(
          (event.loaded / event.total) * 100
        );

        onProgress(
          Math.min(percentage, 100)
        );
      },
    }
  );

  const { success, data } = response.data;

  if (
    !success ||
    !data?.imageUrl ||
    !data?.publicId
  ) {
    throw new Error(
      "Invalid response from upload service"
    );
  }

  return {
    assetId: data.assetId,
    publicId: data.publicId,
    imageUrl: data.imageUrl,
    optimizedUrl: data.optimizedUrl,
    width: data.width,
    height: data.height,
    format: data.format,
    bytes: data.bytes,
  };
}
