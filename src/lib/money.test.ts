import { describe, expect, it } from "vitest";
import { colones, dollars, formatScaled, percentText, rateText } from "./money";

describe("money", () => {
  it("writes colones with dot thousands and decimals only when there are any", () => {
    expect(colones(4800000)).toBe("₡48.000");
    expect(colones(4513700)).toBe("₡45.137");
    expect(colones(50)).toBe("₡0,50");
    expect(colones(123456789)).toBe("₡1.234.567,89");
  });

  it("writes dollars, rates and percentages", () => {
    expect(dollars(10000)).toBe("$100");
    expect(dollars(1250)).toBe("$12,50");
    expect(rateText(4513700)).toBe("₡451,37");
    expect(rateText(4800000)).toBe("₡480");
    expect(rateText(4612345)).toBe("₡461,2345");
    expect(rateText(4612300)).toBe("₡461,23");
    expect(percentText(634)).toBe("6,34%");
    expect(percentText(200)).toBe("2%");
    expect(formatScaled(-1250, 2)).toBe("−12,50");
  });
});
