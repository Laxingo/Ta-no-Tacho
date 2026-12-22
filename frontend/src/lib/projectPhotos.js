// Drop photographs in src/assets/receitas with one of the filenames in README.md.
const photos = import.meta.glob("../assets/receitas/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}", {
    eager: true,
    query: "?url",
    import: "default"
});
const names = {
    "demo-1": "salada",
    "demo-2": "massa",
    "demo-3": "sopa",
    "demo-4": "arroz",
    "demo-5": "ovos",
    "demo-6": "aveia",
    hero: "capa"
};
export function projectPhoto(id) {
    const name = names[id];
    if (!name) return "";
    const match = Object.keys(photos).find(
        (path) =>
            path
                .split("/")
                .pop()
                .replace(/\.[^.]+$/, "")
                .toLowerCase() === name
    );
    return match ? photos[match] : "";
}
