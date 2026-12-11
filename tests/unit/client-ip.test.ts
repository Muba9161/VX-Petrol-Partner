import { describe, expect, it } from "vitest";
import { getClientIp } from "@/server/lib/http";

function requestWithHeaders(headers: Record<string, string>): Request {
  return new Request("http://localhost/api/v1/auth/login", { method: "POST", headers });
}

describe("getClientIp", () => {
  it("ignores a spoofed leftmost X-Forwarded-For entry and uses the hop added by the proxy", () => {
    const req = requestWithHeaders({ "x-forwarded-for": "1.2.3.4, 10.0.0.9, 203.0.113.7" });
    expect(getClientIp(req)).toBe("203.0.113.7");
  });

  it("uses the only X-Forwarded-For entry when there is a single hop", () => {
    expect(getClientIp(requestWithHeaders({ "x-forwarded-for": " 203.0.113.7 " }))).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip when X-Forwarded-For is absent or empty", () => {
    expect(getClientIp(requestWithHeaders({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(
      getClientIp(requestWithHeaders({ "x-forwarded-for": "1.2.3.4, ", "x-real-ip": "198.51.100.4" })),
    ).toBe("198.51.100.4");
  });

  it("returns null when no proxy headers are present", () => {
    expect(getClientIp(requestWithHeaders({}))).toBeNull();
  });
});
