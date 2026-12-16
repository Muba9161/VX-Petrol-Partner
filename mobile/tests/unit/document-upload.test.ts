import { resolveFileUrl, uploadDocument, type UploadDeps, type UploadInput } from "@/features/documents/upload";
import { ApiClientError } from "@/lib/api/errors";

const BASE = "http://192.168.1.5:3000";

const INPUT: UploadInput = {
  outletId: "outlet-1",
  docId: "doc-1",
  file: { uri: "file:///cache/licence.pdf", name: "licence.pdf", mimeType: "application/pdf", size: 4 },
  expiresOn: "2027-03-31",
};

function fakeDeps(overrides: Partial<UploadDeps> = {}) {
  const blob = { size: 1234 } as Blob;
  const deps: jest.Mocked<UploadDeps> = {
    requestUpload: jest.fn().mockResolvedValue({ uploadUrl: "/api/v1/documents/local-upload?key=k1", storageKey: "k1" }),
    confirmUpload: jest.fn().mockResolvedValue({ document: { id: "doc-1", status: "uploaded" } }),
    readFile: jest.fn().mockResolvedValue(blob),
    put: jest.fn().mockResolvedValue({ ok: true }),
    baseUrl: jest.fn().mockReturnValue(BASE),
    ...overrides,
  } as jest.Mocked<UploadDeps>;
  return { deps, blob };
}

async function failureOf(promise: Promise<unknown>): Promise<ApiClientError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  if (!(error instanceof ApiClientError)) throw new Error("Expected the upload to fail with an ApiClientError");
  return error;
}

describe("resolveFileUrl", () => {
  it("keeps cloud links and joins server paths to the backend", () => {
    expect(resolveFileUrl("https://bucket.s3.amazonaws.com/x?sig=1", BASE)).toBe("https://bucket.s3.amazonaws.com/x?sig=1");
    expect(resolveFileUrl("/api/v1/documents/local-file?k=1", BASE)).toBe(`${BASE}/api/v1/documents/local-file?k=1`);
    expect(resolveFileUrl("api/v1/x", BASE)).toBe(`${BASE}/api/v1/x`);
  });
});

describe("uploadDocument", () => {
  it("asks with the real byte size, sends the file and confirms with the expiry", async () => {
    const { deps, blob } = fakeDeps();
    const result = await uploadDocument(INPUT, deps);

    expect(deps.requestUpload).toHaveBeenCalledWith("outlet-1", "doc-1", {
      filename: "licence.pdf",
      mimeType: "application/pdf",
      byteSize: 1234,
    });
    expect(deps.put).toHaveBeenCalledWith(`${BASE}/api/v1/documents/local-upload?key=k1`, blob, "application/pdf");
    expect(deps.confirmUpload).toHaveBeenCalledWith("outlet-1", "doc-1", {
      storageKey: "k1",
      filename: "licence.pdf",
      mimeType: "application/pdf",
      expiresAt: "2027-03-31T00:00:00.000Z",
    });
    expect(result).toEqual({ document: { id: "doc-1", status: "uploaded" } });
  });

  it("sends no expiry when there is none, and uses cloud links as given", async () => {
    const { deps } = fakeDeps({
      requestUpload: jest.fn().mockResolvedValue({ uploadUrl: "https://s3.example/put?sig=1", storageKey: "k2" }),
    });
    await uploadDocument({ ...INPUT, expiresOn: null }, deps);
    expect(deps.put.mock.calls[0]?.[0]).toBe("https://s3.example/put?sig=1");
    expect(deps.confirmUpload.mock.calls[0]?.[2]).toMatchObject({ expiresAt: null });
  });

  it("stops before asking the server when the file cannot be read", async () => {
    const { deps } = fakeDeps({ readFile: jest.fn().mockRejectedValue(new Error("gone")) });
    const error = await failureOf(uploadDocument(INPUT, deps));
    expect(error.code).toBe("FILE_UNREADABLE");
    expect(deps.requestUpload).not.toHaveBeenCalled();
  });

  it("checks the size actually read, not the picker's guess", async () => {
    const { deps } = fakeDeps({ readFile: jest.fn().mockResolvedValue({ size: 6 * 1024 * 1024 } as Blob) });
    const error = await failureOf(uploadDocument(INPUT, deps));
    expect(error.code).toBe("INVALID_FILE");
    expect(error.message).toMatch(/larger than 5 MB/);
    expect(deps.requestUpload).not.toHaveBeenCalled();
  });

  it("rejects a type the server will not take", async () => {
    const { deps } = fakeDeps();
    const error = await failureOf(
      uploadDocument({ ...INPUT, file: { ...INPUT.file, name: "a.heic", mimeType: "image/heic" } }, deps),
    );
    expect(error.code).toBe("INVALID_FILE");
  });

  it("does not confirm when the file could not be sent", async () => {
    const { deps } = fakeDeps({ put: jest.fn().mockResolvedValue({ ok: false }) });
    expect((await failureOf(uploadDocument(INPUT, deps))).code).toBe("UPLOAD_FAILED");
    expect(deps.confirmUpload).not.toHaveBeenCalled();
  });

  it("says when the network drops during the send", async () => {
    const { deps } = fakeDeps({ put: jest.fn().mockRejectedValue(new TypeError("Network request failed")) });
    expect((await failureOf(uploadDocument(INPUT, deps))).code).toBe("NETWORK_ERROR");
    expect(deps.confirmUpload).not.toHaveBeenCalled();
  });

  it("passes on the server's own refusal", async () => {
    const refusal = new ApiClientError(403, "FORBIDDEN", "You do not have permission for this outlet action.");
    const { deps } = fakeDeps({ requestUpload: jest.fn().mockRejectedValue(refusal) });
    expect(await failureOf(uploadDocument(INPUT, deps))).toBe(refusal);
  });
});
