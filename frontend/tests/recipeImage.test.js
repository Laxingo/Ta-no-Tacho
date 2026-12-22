import test from "node:test";
import assert from "node:assert/strict";
import { validPhoto } from "../src/lib/recipeImage.js";
test("optional JPEG images and safe URLs", () => {
    assert.equal(validPhoto(""), true);
    assert.equal(validPhoto("https://example.com/photo.jpg"), true);
    assert.equal(validPhoto("data:image/jpeg;base64,/9j/2Q=="), true);
    assert.equal(validPhoto("javascript:alert(1)"), false);
    assert.equal(validPhoto("data:image/svg+xml;base64,AAAA"), false);
    assert.equal(validPhoto("https://user:pass@example.com/"), false);
});
