import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import {
  canAccessReceipt,
  formatReceiptExportFilename,
  validateReceiptFile,
} from "./receipts";
import { buildAccountantZipBuffer } from "./accountant-xlsx";
import { ExpenseEntry } from "./finance";

describe("Fonction 1 : Photo du reçu et Export ZIP", () => {
  it("valide le format et la taille max de 10 Mo", () => {
    expect(
      validateReceiptFile({ name: "recu.jpg", type: "image/jpeg", size: 500000 })
        .ok
    ).toBe(true);
    expect(
      validateReceiptFile({
        name: "gros.pdf",
        type: "application/pdf",
        size: 11 * 1024 * 1024,
      }).ok
    ).toBe(false);
    expect(
      validateReceiptFile({ name: "virus.exe", type: "application/octet-stream", size: 100 })
        .ok
    ).toBe(false);
  });

  it("nomme le reçu selon le format exact et le place dans le ZIP en correspondance avec Excel", async () => {
    const exp: ExpenseEntry = {
      id: "e1",
      date: "2026-12-23",
      category: "Produits",
      description: "Mèches pour tresses",
      amountCents: 7500,
      hasReceipt: true,
      receipt: {
        id: "r1",
        salonId: "test-no-tax",
        originalName: "photo.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 1024,
        dataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==",
        uploadedAt: "2026-12-23T12:00:00.000Z",
      },
    };

    const expectedName = formatReceiptExportFilename(exp, 1);
    expect(expectedName).toBe("2026-12-23_Produits_75,00_001.jpg");

    const zipBytes = await buildAccountantZipBuffer(
      [],
      [exp],
      [],
      2026,
      2500,
      "Salon Ma Chaise"
    );
    const zip = await JSZip.loadAsync(zipBytes);
    const receiptInZip = zip.file(`Reçus/${expectedName}`);
    expect(receiptInZip).not.toBeNull();

    const xlsxFile = zip.file("Salon_Ma_Chaise-Comptable-2026.xlsx");
    expect(xlsxFile).not.toBeNull();
    const xlsxBuf = await xlsxFile!.async("arraybuffer");
    const wb = XLSX.read(xlsxBuf, { type: "array" });
    const rows = XLSX.utils.sheet_to_json<{ Reçu: string }>(
      wb.Sheets["Dépenses"]
    );
    expect(rows[0]["Reçu"]).toBe(expectedName);
  });

  it("empêche un deuxième salon d'accéder au reçu du premier salon", () => {
    const receipt = {
      id: "r1",
      salonId: "salon-A",
      originalName: "recu.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 500,
      dataUrl: "data:image/jpeg;base64,abc",
      uploadedAt: "2026-12-23T12:00:00.000Z",
    };
    expect(canAccessReceipt("salon-A", receipt)).toBe(true);
    expect(canAccessReceipt("salon-B", receipt)).toBe(false);
  });
});
