import {
  EMAIL_RE,
  formatDate,
  formatMobile,
  formatTime,
  greeting,
  initials,
  inr,
  inrPlusGst,
  MOBILE_RE,
  mobileDigits,
} from "@/lib/format";

describe("money", () => {
  it("formats rupees with en-IN grouping and shows paise only when non-zero", () => {
    expect(inr(149900)).toBe("₹1,499");
    expect(inr(74950)).toBe("₹749.50");
    expect(inr(374750)).toBe("₹3,747.50");
    expect(inr(0)).toBe("₹0");
    expect(inr(12345678900)).toBe("₹12,34,56,789");
  });

  it("adds + GST to prices", () => {
    expect(inrPlusGst(149900)).toBe("₹1,499 + GST");
  });
});

describe("mobile numbers and email", () => {
  it("accepts 10 digits starting 6-9 only", () => {
    expect(MOBILE_RE.test("9811011223")).toBe(true);
    expect(MOBILE_RE.test("6000000000")).toBe(true);
    expect(MOBILE_RE.test("5811011223")).toBe(false);
    expect(MOBILE_RE.test("981101122")).toBe(false);
    expect(MOBILE_RE.test("98110112234")).toBe(false);
  });

  it("strips the country code and non-digits and caps at 10 digits", () => {
    expect(mobileDigits("+91 98110 11223")).toBe("9811011223");
    expect(mobileDigits("919811011223")).toBe("9811011223");
    expect(mobileDigits("98110-11223")).toBe("9811011223");
    expect(mobileDigits("98110112239999")).toBe("9811011223");
    expect(mobileDigits("abc")).toBe("");
  });

  it("formats with the fixed +91 prefix only for complete numbers", () => {
    expect(formatMobile("9811011223")).toBe("+91 98110 11223");
    expect(formatMobile("98110")).toBe("98110");
  });

  it("validates email addresses", () => {
    expect(EMAIL_RE.test("arjun@petrolpartner.in")).toBe(true);
    expect(EMAIL_RE.test("arjun@petrolpartner")).toBe(false);
    expect(EMAIL_RE.test("arjun @petrolpartner.in")).toBe(false);
  });
});

describe("names and greetings", () => {
  it("builds initials from the first two words", () => {
    expect(initials("Arjun R.")).toBe("AR");
    expect(initials("Suresh")).toBe("S");
    expect(initials("  ")).toBe("");
  });

  it("greets by time of day", () => {
    expect(greeting(6)).toBe("Good morning");
    expect(greeting(12)).toBe("Good afternoon");
    expect(greeting(18)).toBe("Good evening");
  });
});

describe("dates and times", () => {
  it("uses 12-hour lowercase time", () => {
    expect(formatTime(new Date(2026, 11, 3, 6, 2))).toBe("6:02 am");
    expect(formatTime(new Date(2026, 11, 3, 0, 5))).toBe("12:05 am");
    expect(formatTime(new Date(2026, 11, 3, 12, 0))).toBe("12:00 pm");
    expect(formatTime(new Date(2026, 11, 3, 23, 45))).toBe("11:45 pm");
  });

  it("writes dates as day month year without a leading zero", () => {
    expect(formatDate(new Date(2026, 11, 3))).toBe("3 December 2026");
    expect(formatDate(new Date(2027, 0, 21))).toBe("21 January 2027");
  });
});
