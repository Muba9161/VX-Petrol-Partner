import {
  asksForExpiry,
  expiryInput,
  expiryText,
  fileProblem,
  fileSize,
  filterDocuments,
  MAX_FILE_BYTES,
  needsUpload,
  parseExpiry,
  summarizeChecklist,
  uploadLabel,
} from "@/features/documents/documents-model";
import { mimeFor } from "@/features/documents/pickers";
import { makeDocument } from "../helpers/fake-documents";

jest.mock("expo-document-picker", () => ({}));
jest.mock("expo-image-picker", () => ({}));

const DOCS = [
  makeDocument({ id: "a", status: "verified" }),
  makeDocument({ id: "b", status: "missing" }),
  makeDocument({ id: "c", status: "manual_review", requirementLevel: "conditional" }),
  makeDocument({ id: "d", status: "missing", requirementLevel: "optional" }),
  makeDocument({ id: "e", status: "verified", requirementLevel: "optional" }),
];

describe("summarizeChecklist", () => {
  it("measures progress on mandatory records only, as the web page does", () => {
    const summary = summarizeChecklist(DOCS);
    expect(summary.mandatoryVerified).toBe(1);
    expect(summary.mandatoryTotal).toBe(2);
  });

  it("leaves optional records out of the attention count", () => {
    expect(summarizeChecklist(DOCS).counts).toEqual({ all: 5, attention: 2, verified: 2 });
  });

  it("handles an empty checklist", () => {
    expect(summarizeChecklist([])).toEqual({
      mandatoryVerified: 0,
      mandatoryTotal: 0,
      counts: { all: 0, attention: 0, verified: 0 },
    });
  });
});

describe("filterDocuments", () => {
  it("splits verified from everything else", () => {
    expect(filterDocuments(DOCS, "verified").map((d) => d.id)).toEqual(["a", "e"]);
    expect(filterDocuments(DOCS, "attention").map((d) => d.id)).toEqual(["b", "c", "d"]);
    expect(filterDocuments(DOCS, "all")).toHaveLength(5);
  });
});

describe("upload wording", () => {
  it("asks for an upload only when the owner has to act", () => {
    expect(needsUpload("missing")).toBe(true);
    expect(needsUpload("rejected")).toBe(true);
    expect(needsUpload("expired")).toBe(true);
    expect(needsUpload("manual_review")).toBe(false);
    expect(needsUpload("verified")).toBe(false);
  });

  it("names the button for a first upload, a renewal or another try", () => {
    expect(uploadLabel("missing")).toBe("Upload");
    expect(uploadLabel("verified")).toBe("Renew");
    expect(uploadLabel("rejected")).toBe("Upload again");
  });

  it("asks for an expiry date only on renewable records", () => {
    expect(asksForExpiry("PESO_EXPLOSIVE_LICENCE")).toBe(true);
    expect(asksForExpiry("FIRE_SAFETY_NOC")).toBe(true);
    expect(asksForExpiry("GST_CERTIFICATE")).toBe(false);
  });
});

describe("expiryText", () => {
  const NOW = new Date("2026-12-16T06:30:00.000Z");
  const at = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000).toISOString();

  it("counts whole days ahead, rounding part days up", () => {
    expect(expiryText(at(24 * 12), NOW)).toBe("Expires in 12 days");
    expect(expiryText(at(5), NOW)).toBe("Expires in 1 day");
  });

  it("says today and expired", () => {
    expect(expiryText(NOW.toISOString(), NOW)).toBe("Expires today");
    expect(expiryText(at(-30), NOW)).toBe("Expired");
  });
});

describe("fileProblem", () => {
  it("accepts the four allowed types up to 5 MB", () => {
    expect(fileProblem({ mimeType: "application/pdf", size: MAX_FILE_BYTES })).toBeNull();
    expect(fileProblem({ mimeType: "image/webp", size: null })).toBeNull();
  });

  it("rejects other types, oversized and empty files", () => {
    expect(fileProblem({ mimeType: "image/heic", size: 10 })).toBe("Use a PDF, JPG, PNG or WebP file.");
    expect(fileProblem({ mimeType: "image/png", size: MAX_FILE_BYTES + 1 })).toMatch(/larger than 5 MB/);
    expect(fileProblem({ mimeType: "image/png", size: 0 })).toMatch(/empty/);
  });
});

describe("parseExpiry", () => {
  it("reads DD/MM/YYYY into an ISO date, and allows no date", () => {
    expect(parseExpiry("31/03/2027")).toEqual({ iso: "2027-03-31" });
    expect(parseExpiry(" 1-4-2027 ")).toEqual({ iso: "2027-04-01" });
    expect(parseExpiry("")).toEqual({ iso: null });
  });

  it("explains a wrong format and a date that does not exist", () => {
    expect(parseExpiry("2027-03-31")).toEqual({ error: expect.stringMatching(/DD\/MM\/YYYY/) });
    expect(parseExpiry("31/02/2027")).toEqual({ error: expect.stringMatching(/does not exist/) });
  });

  it("round-trips with the prefilled field", () => {
    expect(expiryInput("2027-03-31T00:00:00.000Z")).toBe("31/03/2027");
    expect(expiryInput(null)).toBe("");
  });
});

describe("file details", () => {
  it("shows sizes in KB and MB", () => {
    expect(fileSize(200)).toBe("1 KB");
    expect(fileSize(300 * 1024)).toBe("300 KB");
    expect(fileSize(2.5 * 1024 * 1024)).toBe("2.5 MB");
  });

  it("works out the type from the name when the picker does not say", () => {
    expect(mimeFor("licence.PDF", null)).toBe("application/pdf");
    expect(mimeFor("photo.jpg", undefined)).toBe("image/jpeg");
    expect(mimeFor("scan", null)).toBe("application/octet-stream");
    expect(mimeFor("x.bin", "IMAGE/PNG")).toBe("image/png");
  });
});
