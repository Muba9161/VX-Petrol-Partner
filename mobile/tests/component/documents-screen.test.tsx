import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { documentsApi } from "@/features/documents/api";
import { pickDocument } from "@/features/documents/pickers";
import type { DocumentDetail } from "@/features/documents/schemas";
import { DocumentsScreen } from "@/features/documents/screens/DocumentsScreen";
import { listOutlets } from "@/features/outlets/api";
import { ApiClientError } from "@/lib/api/errors";
import { renderSignedIn } from "../helpers/app-harness";
import { makeOutlet } from "../helpers/fake-outlets";
import { makeDocument } from "../helpers/fake-documents";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));
jest.mock("@/features/documents/api", () => ({
  documentsApi: {
    list: jest.fn(),
    detail: jest.fn(),
    requestUpload: jest.fn(),
    confirmUpload: jest.fn(),
    downloadLink: jest.fn(),
  },
}));
jest.mock("@/features/documents/pickers", () => ({ pickDocument: jest.fn() }));

const docs = documentsApi as jest.Mocked<typeof documentsApi>;
const pick = pickDocument as jest.MockedFunction<typeof pickDocument>;
const fetchMock = jest.fn();

const PDF = { uri: "file:///cache/peso.pdf", name: "peso.pdf", mimeType: "application/pdf", size: 2048 };

const DETAIL: DocumentDetail = {
  document: {
    id: "d2",
    title: "Trade licence",
    requirementLevel: "mandatory",
    status: "rejected",
    needsReviewer: true,
    rejectionReason: "The copy is blurred",
  },
  versions: [
    {
      id: "v1",
      versionNumber: 1,
      originalFilename: "trade.jpg",
      byteSize: 300 * 1024,
      sha256Checksum: "abc",
      mismatchFlags: [
        { field: "GSTIN", severity: "critical", expectedMasked: "27AB…9Z", extractedMasked: "27AC…9Z", message: "Does not match" },
      ],
      createdAt: "2026-12-10T05:00:00.000Z",
    },
  ],
  reviews: [
    { id: "r1", decision: "rejected", notes: "Retake in daylight", reviewerName: "Meera K.", createdAt: "2026-12-11T05:00:00.000Z" },
  ],
};

const API_URL = "http://192.168.1.5:3000";

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = API_URL;
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    makeOutlet({ id: "outlet-1", name: "City Outlet · Pune", label: "City Outlet", hours: "Open · 24 hours", isOpen: true }),
  ]);
  docs.list.mockResolvedValue([
    makeDocument({ id: "d1", docCode: "PESO_EXPLOSIVE_LICENCE", title: "PESO licence", status: "missing", needsReviewer: true }),
    makeDocument({
      id: "d2",
      title: "Trade licence",
      status: "rejected",
      rejectionReason: "The copy is blurred",
      versionCount: 1,
      activeVersion: { versionNumber: 1, originalFilename: "trade.jpg", mismatchFlags: [] },
    }),
    makeDocument({ id: "d3", title: "GST certificate", status: "verified", versionCount: 2 }),
    makeDocument({ id: "d4", title: "Shop photo", status: "missing", requirementLevel: "optional" }),
  ]);
  docs.detail.mockResolvedValue(DETAIL);
  docs.requestUpload.mockResolvedValue({ uploadUrl: "/api/v1/documents/local-upload?key=k1", storageKey: "k1" });
  docs.confirmUpload.mockResolvedValue({ document: { id: "d1", status: "uploaded" } });
  docs.downloadLink.mockResolvedValue({ downloadUrl: "/api/v1/documents/local-file?key=v1", filename: "trade.jpg" });
  pick.mockResolvedValue({ file: PDF });
  fetchMock.mockImplementation((_url: string, init?: { method?: string }) =>
    Promise.resolve(init?.method === "PUT" ? { ok: true } : { blob: () => Promise.resolve({ size: 2048 }) }),
  );
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("Documents for the owner", () => {
  it("shows mandatory progress, filter counts and each row's state", async () => {
    await renderSignedIn(<DocumentsScreen />, { role: "Owner" });

    expect(await screen.findByText("2 mandatory documents still to finish.")).toBeTruthy();
    expect(screen.getByLabelText("1 of 3 documents verified")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "All 4" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Attention 2" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Verified 1" })).toBeTruthy();
    expect(screen.getByText("Mandatory · v1 · trade.jpg")).toBeTruthy();
    expect(screen.getByText("The copy is blurred")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Renew" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Upload again" })).toBeTruthy();
  });

  it("filters to verified records and back to all from the empty view", async () => {
    docs.list.mockResolvedValue([makeDocument({ id: "d1", title: "PESO licence", status: "missing" })]);
    await renderSignedIn(<DocumentsScreen />, { role: "Owner" });

    await fireEvent.press(await screen.findByRole("tab", { name: "Verified 0" }));
    expect(screen.getByText("Nothing in this view")).toBeTruthy();
    expect(screen.queryByText("PESO licence")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Show all documents" }));
    expect(screen.getByText("PESO licence")).toBeTruthy();
  });

  it("uploads a PDF with its expiry date and says so", async () => {
    await renderSignedIn(<DocumentsScreen />, { role: "Owner" });
    await fireEvent.press((await screen.findAllByRole("button", { name: "Upload" }))[0]!);

    expect(await screen.findByText("Upload PESO licence")).toBeTruthy();
    expect(screen.getByText(/never approved on OCR alone\. A reviewer/)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Choose PDF or file" }));
    expect(await screen.findByText("peso.pdf")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Expiry date (if applicable)"), "31/03/2027");
    docs.list.mockClear();

    const sheetUpload = screen.getAllByRole("button", { name: "Upload" }).at(-1)!;
    await fireEvent.press(sheetUpload);

    expect(await screen.findByText("Document uploaded")).toBeTruthy();
    expect(docs.requestUpload).toHaveBeenCalledWith("outlet-1", "d1", {
      filename: "peso.pdf",
      mimeType: "application/pdf",
      byteSize: 2048,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/api/v1/documents/local-upload?key=k1`,
      expect.objectContaining({ method: "PUT", headers: { "Content-Type": "application/pdf" } }),
    );
    expect(docs.confirmUpload).toHaveBeenCalledWith("outlet-1", "d1", {
      storageKey: "k1",
      filename: "peso.pdf",
      mimeType: "application/pdf",
      expiresAt: "2027-03-31T00:00:00.000Z",
    });
    await waitFor(() => expect(docs.list).toHaveBeenCalled());
  });

  it("will not upload with a date that does not exist", async () => {
    await renderSignedIn(<DocumentsScreen />, { role: "Owner" });
    await fireEvent.press((await screen.findAllByRole("button", { name: "Upload" }))[0]!);
    await fireEvent.press(await screen.findByRole("button", { name: "Choose PDF or file" }));
    await screen.findByText("peso.pdf");
    await fireEvent.changeText(screen.getByLabelText("Expiry date (if applicable)"), "31/02/2027");

    await fireEvent.press(screen.getAllByRole("button", { name: "Upload" }).at(-1)!);

    expect(await screen.findByText("That date does not exist. Check the day and month.")).toBeTruthy();
    expect(docs.requestUpload).not.toHaveBeenCalled();
  });

  it("asks for a file first, and turns away a type the server will not take", async () => {
    await renderSignedIn(<DocumentsScreen />, { role: "Owner" });
    await fireEvent.press((await screen.findAllByRole("button", { name: "Upload" }))[0]!);
    await screen.findByText("Upload PESO licence");

    await fireEvent.press(screen.getAllByRole("button", { name: "Upload" }).at(-1)!);
    expect(await screen.findByText("Choose a file to upload.")).toBeTruthy();

    pick.mockResolvedValue({ file: { ...PDF, name: "scan.heic", mimeType: "image/heic" } });
    await fireEvent.press(screen.getByRole("button", { name: "Take photo" }));
    expect(await screen.findByText("Use a PDF, JPG, PNG or WebP file.")).toBeTruthy();
    expect(pick).toHaveBeenCalledWith("camera");
  });

  it("explains when camera access is turned off", async () => {
    pick.mockResolvedValue({ denied: "Allow camera access in your phone's settings to photograph documents." });
    await renderSignedIn(<DocumentsScreen />, { role: "Owner" });
    await fireEvent.press((await screen.findAllByRole("button", { name: "Upload" }))[0]!);
    await fireEvent.press(await screen.findByRole("button", { name: "Take photo" }));
    expect(await screen.findByText(/Allow camera access/)).toBeTruthy();
  });

  it("keeps the sheet open and shows the server's reason when the upload is refused", async () => {
    docs.requestUpload.mockRejectedValue(
      new ApiClientError(403, "FORBIDDEN", "You do not have permission for this outlet action."),
    );
    await renderSignedIn(<DocumentsScreen />, { role: "Owner" });
    await fireEvent.press((await screen.findAllByRole("button", { name: "Upload" }))[0]!);
    await fireEvent.press(await screen.findByRole("button", { name: "From photos" }));
    await screen.findByText("peso.pdf");

    await fireEvent.press(screen.getAllByRole("button", { name: "Upload" }).at(-1)!);

    expect(await screen.findByText("You do not have permission for this outlet action.")).toBeTruthy();
    expect(screen.getByText("Upload PESO licence")).toBeTruthy();
    expect(docs.confirmUpload).not.toHaveBeenCalled();
  });

  it("shows a document's versions, mismatch flags and reviewer log, and opens a file", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderSignedIn(<DocumentsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "History (1)" }));

    expect(await screen.findByText("v1 · trade.jpg")).toBeTruthy();
    expect(screen.getByText("Reviewer sign-off required")).toBeTruthy();
    expect(screen.getByText("GSTIN: Does not match (27AB…9Z vs 27AC…9Z)")).toBeTruthy();
    expect(screen.getByText("Rejected · by Meera K.")).toBeTruthy();
    expect(screen.getByText("Retake in daylight")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "View file" }));
    expect(docs.downloadLink).toHaveBeenCalledWith("d2", "v1");
    await waitFor(() => expect(openURL).toHaveBeenCalledWith(`${API_URL}/api/v1/documents/local-file?key=v1`));
  });

  it("shows an error with a retry when the list cannot load", async () => {
    docs.list.mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."));
    await renderSignedIn(<DocumentsScreen />, { role: "Owner" });

    expect(await screen.findByText("Can't reach the server.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("PESO licence")).toBeTruthy();
  });
});

describe("Documents limited by role", () => {
  it("lets the outlet manager upload", async () => {
    await renderSignedIn(<DocumentsScreen />, { role: "Outlet manager" });
    expect(await screen.findByText("PESO licence")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Upload" }).length).toBeGreaterThan(0);
  });

  it("keeps the checklist from a supervisor and never asks the server", async () => {
    await renderSignedIn(<DocumentsScreen />, { role: "Supervisor" });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
    expect(screen.queryByText("PESO licence")).toBeNull();
    expect(screen.queryByRole("button", { name: "Upload" })).toBeNull();
    expect(docs.list).not.toHaveBeenCalled();
  });
});
