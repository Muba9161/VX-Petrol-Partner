import { z } from "zod";
import { createApiClient } from "@/lib/api/client";
import { ApiClientError } from "@/lib/api/errors";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeClient(fetchImpl: jest.Mock, token: string | null = null, onUnauthorized?: () => void) {
  return createApiClient({
    baseUrl: "http://api.test",
    getToken: () => token,
    onUnauthorized,
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });
}

describe("api client", () => {
  it("unwraps the data envelope and marks the client as mobile", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse({ data: { ok: true } }));
    const result = await makeClient(fetchMock).request<{ ok: boolean }>("/api/v1/auth/me");

    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://api.test/api/v1/auth/me");
    expect(init.method).toBe("GET");
    expect(init.headers["X-Client"]).toBe("mobile");
    expect(init.headers.Authorization).toBeUndefined();
  });

  it("sends the Bearer token and a JSON body", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse({ data: {} }, 201));
    await makeClient(fetchMock, "session-token").request("/api/v1/auth/devices", {
      body: { name: "Pixel 8" },
    });

    const init = fetchMock.mock.calls[0]![1];
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer session-token");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe(JSON.stringify({ name: "Pixel 8" }));
  });

  it("turns an error envelope into an ApiClientError with field errors", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse(
        { error: { code: "VALIDATION_ERROR", message: "Bad input", fieldErrors: { email: "Invalid" } } },
        400,
      ),
    );

    const error = await makeClient(fetchMock)
      .request("/api/v1/auth/login")
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Bad input",
      fieldErrors: { email: "Invalid" },
    });
  });

  it("uses a safe message when an error response has no body", async () => {
    const fetchMock = jest.fn().mockResolvedValue(new Response("<html>", { status: 502 }));
    const error = await makeClient(fetchMock).request("/x").catch((e: unknown) => e);
    expect(error).toMatchObject({
      status: 502,
      code: "REQUEST_FAILED",
      message: "Request failed. Please try again.",
    });
  });

  it("reports a network failure without leaking details", async () => {
    const fetchMock = jest.fn().mockRejectedValue(new TypeError("Network request failed"));
    const error = await makeClient(fetchMock).request("/x").catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 0, code: "NETWORK_ERROR" });
    expect((error as Error).message).not.toContain("Network request failed");
  });

  it("rejects a success response without the data envelope", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse({ nope: 1 }));
    const error = await makeClient(fetchMock).request("/x").catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("validates data against a schema", async () => {
    const schema = z.object({ id: z.string() });
    const good = jest.fn().mockResolvedValue(jsonResponse({ data: { id: "a" } }));
    expect(await makeClient(good).request("/x", { schema })).toEqual({ id: "a" });

    const bad = jest.fn().mockResolvedValue(jsonResponse({ data: { id: 5 } }));
    const error = await makeClient(bad).request("/x", { schema }).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("reports an ended session only when a token was sent", async () => {
    const reject = () =>
      jest.fn().mockResolvedValue(
        jsonResponse({ error: { code: "UNAUTHORIZED", message: "Please sign in." } }, 401),
      );

    const withToken = jest.fn();
    await makeClient(reject(), "old-token", withToken).request("/x").catch(() => undefined);
    expect(withToken).toHaveBeenCalledTimes(1);

    const withoutToken = jest.fn();
    await makeClient(reject(), null, withoutToken).request("/x").catch(() => undefined);
    expect(withoutToken).not.toHaveBeenCalled();
  });
});
