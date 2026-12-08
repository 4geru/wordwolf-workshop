import { describe, it, expect } from "vitest";
import { normalizeName } from "./vote.js";

describe("normalizeName", () => {
    it("人間を指す書き方は「あなた」にそろえる", () => {
        expect(normalizeName("あなた（人間）")).toBe("あなた");
        expect(normalizeName("人間")).toBe("あなた");
    });
    it("かっこ・空白・さんを取る", () => {
        expect(normalizeName("「ハル」")).toBe("ハル");
        expect(normalizeName(" ナツさん")).toBe("ナツ");
    });
});
