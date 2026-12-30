import { ExpenseEntry, ReceiptAttachment } from "./finance";

export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024; // 10 Mo

const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".heic", ".heif", ".pdf"];
const ALLOWED_MIMES = [
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "application/pdf",
];

export function validateReceiptFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  if (file.size > MAX_RECEIPT_BYTES) {
    return {
      ok: false,
      error: "Ce fichier dépasse 10 Mo. Choisis un fichier plus léger.",
    };
  }
  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime = ALLOWED_MIMES.includes(file.type.toLowerCase());
  if (!hasValidExt && !hasValidMime) {
    return {
      ok: false,
      error: "Format non accepté. Utilise JPG, PNG, HEIC ou PDF.",
    };
  }
  return { ok: true };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Lecture du fichier impossible."));
    };
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(
  dataUrl: string,
  mimeType: string
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outMime = mimeType === "image/png" ? "image/png" : "image/jpeg";
      const compressed = canvas.toDataURL(outMime, 0.82);
      resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function processReceiptFile(
  file: File,
  salonId: string
): Promise<ReceiptAttachment> {
  const check = validateReceiptFile(file);
  if (!check.ok) {
    throw new Error(check.error);
  }

  let dataUrl = await readFileAsDataUrl(file);
  const mime = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg");
  if (mime === "image/jpeg" || mime === "image/png") {
    dataUrl = await compressImageDataUrl(dataUrl, mime);
  }

  return {
    id: `rcp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    salonId,
    originalName: file.name,
    mimeType: mime,
    sizeBytes: file.size,
    dataUrl,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * Formate le nom du fichier reçu pour l'export comptable :
 * ex. 2026-12-23_Produits_75,00_001.jpg
 */
export function formatReceiptExportFilename(
  expense: ExpenseEntry,
  sequenceIndex: number
): string {
  const safeCat = (expense.category || "Autre")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  const dollars = Math.floor(expense.amountCents / 100);
  const cents = String(expense.amountCents % 100).padStart(2, "0");
  const amountPart = `${dollars},${cents}`;
  const seqPart = String(sequenceIndex).padStart(3, "0");

  let ext = "jpg";
  if (expense.receipt) {
    const m = expense.receipt.mimeType.toLowerCase();
    const n = expense.receipt.originalName.toLowerCase();
    if (m === "application/pdf" || n.endsWith(".pdf")) ext = "pdf";
    else if (m === "image/png" || n.endsWith(".png")) ext = "png";
    else if (m === "image/heic" || n.endsWith(".heic")) ext = "heic";
    else if (m === "image/heif" || n.endsWith(".heif")) ext = "heif";
  }

  return `${expense.date}_${safeCat}_${amountPart}_${seqPart}.${ext}`;
}

/**
 * Vérifie qu'un reçu appartient bien au salon actif (isolation stricte).
 */
export function canAccessReceipt(
  currentSalonId: string,
  receipt: ReceiptAttachment | null | undefined
): boolean {
  if (!receipt) return false;
  return receipt.salonId === currentSalonId;
}
