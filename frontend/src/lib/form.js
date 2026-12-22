export const splitTags = (value) =>
    value
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
