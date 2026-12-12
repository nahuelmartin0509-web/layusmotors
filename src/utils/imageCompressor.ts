/**
 * Comprime una imagen en el cliente usando Canvas (WebP con fallback a JPEG)
 * a un máximo de 800px en su lado mayor para guardar en Base64 dentro de Firestore
 * sin usar Firebase Storage.
 */
export async function compressImageToBase64(
  file: File,
  maxDimension = 800,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el contexto Canvas.'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Prefer WebP for smaller Base64 size; fallback to JPEG if unsupported
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        // If still large (> 250KB Base64), recompress more aggressively
        if (dataUrl.length > 250_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.62);
        }

        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
