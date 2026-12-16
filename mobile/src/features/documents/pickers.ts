import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { ALLOWED_MIMES } from "./documents-model";
import type { PickedFile } from "./upload";

export type PickSource = "file" | "camera" | "library";

/** The result of a pick: a file, nothing (the person cancelled) or a reason it could not start. */
export type PickResult = { file: PickedFile } | { cancelled: true } | { denied: string };

const EXTENSION_MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** The file type from the picker, or from the name when the picker does not say. */
export function mimeFor(name: string, reported: string | null | undefined): string {
  if (reported) return reported.toLowerCase();
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_MIME[extension] ?? "application/octet-stream";
}

async function pickFile(): Promise<PickResult> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [...ALLOWED_MIMES],
    copyToCacheDirectory: true,
    multiple: false,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return { cancelled: true };
  return {
    file: { uri: asset.uri, name: asset.name, mimeType: mimeFor(asset.name, asset.mimeType), size: asset.size ?? null },
  };
}

async function pickPhoto(source: "camera" | "library"): Promise<PickResult> {
  const permission =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return {
      denied:
        source === "camera"
          ? "Allow camera access in your phone's settings to photograph documents."
          : "Allow photo access in your phone's settings to upload a saved photo.",
    };
  }

  // A JPEG at 70% quality keeps a clear, readable page well under the 5 MB limit.
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.7, exif: false };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return { cancelled: true };

  const name = asset.fileName ?? `document-photo-${Date.now()}.jpg`;
  return {
    file: { uri: asset.uri, name, mimeType: mimeFor(name, asset.mimeType), size: asset.fileSize ?? null },
  };
}

export function pickDocument(source: PickSource): Promise<PickResult> {
  return source === "file" ? pickFile() : pickPhoto(source);
}
