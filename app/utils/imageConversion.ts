/**
 * Converts an image file to a JPG file.
 * Handles transparency by filling the background with white.
 * @param file The original image file (PNG, BMP, JPG, etc.)
 * @returns A Promise that resolves to a new File object in JPG format.
 */
export const convertImageToJpg = (file: File): Promise<File> => {
    return new Promise((resolve, reject) => {
        // If it's already a JPG, we might still want to re-encode to ensure consistency,
        // or we could just return it. The user requirement is "always upload them after converted to jpg",
        // implying a process. Re-encoding ensures standard structure.

        // Create a FileReader to read the file
        const reader = new FileReader();

        reader.onload = (event) => {
            const img = new Image();

            img.onload = () => {
                // Create a canvas to draw the image
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;

                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('Could not get canvas context'));
                    return;
                }

                // Fill with white background (important for converting PNGs with transparency)
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, canvas.width, canvas.height);

                // Draw the image onto the canvas
                ctx.drawImage(img, 0, 0);

                // Convert canvas to Blob as JPEG
                canvas.toBlob((blob) => {
                    if (blob) {
                        // Create a new File object
                        // Replace extension with .jpg
                        const newName = file.name.replace(/\.[^/.]+$/, "") + ".jpg";
                        const newFile = new File([blob], newName, { type: 'image/jpeg', lastModified: Date.now() });
                        resolve(newFile);
                    } else {
                        reject(new Error('Canvas to Blob conversion failed'));
                    }
                }, 'image/jpeg', 0.9); // 0.9 quality
            };

            img.onerror = () => {
                reject(new Error('Failed to load image for conversion'));
            };

            // Load the image data into the Image object
            if (typeof event.target?.result === 'string') {
                img.src = event.target.result;
            } else {
                reject(new Error('FileReader result is not a string'));
            }
        };

        reader.onerror = () => {
            reject(new Error('Failed to read file'));
        };

        // Read the file as a Data URL
        reader.readAsDataURL(file);
    });
};
