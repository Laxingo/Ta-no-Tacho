export function validPhoto(value) {
    const image = String(value || "").trim();
    if (!image) return true;
    if (image.length <= 180000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))
        return true;
    if (image.length > 2048) return false;
    try {
        const u = new URL(image);
        return ["http:", "https:"].includes(u.protocol) && !u.username && !u.password;
    } catch {
        return false;
    }
}
export async function preparePhoto(file) {
    if (
        !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) ||
        file.size > 10 * 1024 * 1024
    )
        throw Error("Escolhe uma imagem JPG, PNG, WebP ou GIF com até 10 MB.");
    let bitmap;
    try {
        bitmap = await createImageBitmap(file);
    } catch {
        throw Error("Não foi possível abrir esta fotografia.");
    }
    try {
        const canvas = document.createElement("canvas"),
            ctx = canvas.getContext("2d");
        for (const max of [1000, 800, 600, 400]) {
            const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            ctx.fillStyle = "#fffef9";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            for (const q of [0.82, 0.68, 0.5]) {
                const image = canvas.toDataURL("image/jpeg", q);
                if (image.length <= 180000 && validPhoto(image)) return image;
            }
        }
        throw Error("A fotografia ficou demasiado grande. Experimenta outra imagem.");
    } finally {
        bitmap.close();
    }
}
