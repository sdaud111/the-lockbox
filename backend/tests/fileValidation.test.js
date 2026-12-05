import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_FILENAME_LENGTH,
  MAX_UPLOAD_SIZE_BYTES,
  sanitizeFilename,
  validateUploadedFile,
} from "../services/fileValidation.service.js";

function makeZip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;

  for (const [name, content] of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt32LE(content.length, 18);
    lfh.writeUInt32LE(content.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    parts.push(lfh, nameBuf, content);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt32LE(content.length, 20);
    cd.writeUInt32LE(content.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, nameBuf);

    offset += lfh.length + nameBuf.length + content.length;
  }

  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cdBuf, eocd]);
}

function makeOoxml(mainContentType) {
  return makeZip([
    [
      "[Content_Types].xml",
      Buffer.from(
        `<Types><Override ContentType="${mainContentType}"/></Types>`,
      ),
    ],
  ]);
}

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);
const JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const WEBP_BYTES = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([12, 0, 0, 0]),
  Buffer.from("WEBPVP8 "),
  Buffer.from([4, 0, 0, 0]),
]);
const GIF_BYTES = Buffer.from("GIF89a\x01\x00\x01\x00\x80\x00\x00", "latin1");
const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
const CFB_BYTES = Buffer.from([
  0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00,
]);

describe("sanitizeFilename", () => {
  it("strips POSIX and Windows path traversal and control characters", () => {
    assert.equal(sanitizeFilename("../../etc/passwd"), "passwd");
    assert.equal(sanitizeFilename("C:\\Users\\test\\report.pdf"), "report.pdf");
    assert.equal(sanitizeFilename("hello\x00\x1fworld.txt"), "helloworld.txt");
  });

  it("rejects non-strings, empty strings, and dot segments", () => {
    assert.equal(sanitizeFilename(null), null);
    assert.equal(sanitizeFilename("   "), null);
    assert.equal(sanitizeFilename("."), null);
    assert.equal(sanitizeFilename(".."), null);
    assert.equal(sanitizeFilename("a/b/.."), null);
  });

  it("truncates names longer than 255 characters while keeping extension", () => {
    const longName = `${"a".repeat(300)}.pdf`;
    const sanitized = sanitizeFilename(longName);
    assert.equal(sanitized.length, MAX_FILENAME_LENGTH);
    assert.ok(sanitized.endsWith(".pdf"));
  });
});

describe("validateUploadedFile", () => {
  it("accepts all 13 allowed file types with matching content", async () => {
    const cases = [
      ["report.pdf", PDF_BYTES, "application/pdf"],
      ["legacy.doc", CFB_BYTES, "application/msword"],
      [
        "modern.docx",
        makeOoxml(
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
        ),
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ],
      ["sheet.xls", CFB_BYTES, "application/vnd.ms-excel"],
      [
        "sheet.xlsx",
        makeOoxml(
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",
        ),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ],
      ["deck.ppt", CFB_BYTES, "application/vnd.ms-powerpoint"],
      [
        "deck.pptx",
        makeOoxml(
          "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml",
        ),
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ],
      ["notes.txt", Buffer.from("Hello, Lockbox!\n", "utf8"), "text/plain"],
      ["data.csv", Buffer.from("id,name\n1,Alice\n", "utf8"), "text/csv"],
      ["photo.jpg", JPEG_BYTES, "image/jpeg"],
      ["photo.jpeg", JPEG_BYTES, "image/jpeg"],
      ["image.png", PNG_BYTES, "image/png"],
      ["pic.webp", WEBP_BYTES, "image/webp"],
      ["anim.gif", GIF_BYTES, "image/gif"],
    ];

    for (const [originalname, buffer, expectedMime] of cases) {
      const result = await validateUploadedFile({ originalname, buffer });
      assert.deepEqual(
        result,
        {
          valid: true,
          originalName: originalname,
          mimeType: expectedMime,
          sizeBytes: buffer.length,
        },
        `failed for ${originalname}`,
      );
    }
  });

  it("rejects missing, empty, and oversized files", async () => {
    const missing = await validateUploadedFile(undefined);
    assert.equal(missing.valid, false);
    assert.equal(missing.status, 400);

    const empty = await validateUploadedFile({
      originalname: "a.txt",
      buffer: Buffer.alloc(0),
    });
    assert.equal(empty.valid, false);
    assert.equal(empty.status, 400);
    assert.equal(empty.reason, "empty_file");

    const huge = await validateUploadedFile({
      originalname: "a.pdf",
      buffer: Buffer.alloc(MAX_UPLOAD_SIZE_BYTES + 1),
    });
    assert.equal(huge.valid, false);
    assert.equal(huge.status, 413);
    assert.equal(huge.reason, "file_too_large");
  });

  it("rejects disallowed extensions and spoofed magic bytes", async () => {
    const disallowed = await validateUploadedFile({
      originalname: "script.exe",
      buffer: Buffer.from("MZ"),
    });
    assert.equal(disallowed.valid, false);
    assert.equal(disallowed.status, 400);
    assert.equal(disallowed.reason, "unsupported_extension");

    const pngAsPdf = await validateUploadedFile({
      originalname: "fake.pdf",
      buffer: PNG_BYTES,
    });
    assert.equal(pngAsPdf.valid, false);
    assert.equal(pngAsPdf.status, 400);
    assert.equal(pngAsPdf.reason, "mime_mismatch");

    const fakeDoc = await validateUploadedFile({
      originalname: "fake.doc",
      buffer: Buffer.from("plain text pretending to be word doc"),
    });
    assert.equal(fakeDoc.valid, false);
    assert.equal(fakeDoc.status, 400);
    assert.equal(fakeDoc.reason, "mime_mismatch");
  });

  it("rejects binary content, null bytes, and invalid UTF-8 in text/csv files", async () => {
    const pngAsTxt = await validateUploadedFile({
      originalname: "fake.txt",
      buffer: PNG_BYTES,
    });
    assert.equal(pngAsTxt.valid, false);
    assert.equal(pngAsTxt.reason, "mime_mismatch");

    const nullByteTxt = await validateUploadedFile({
      originalname: "null.txt",
      buffer: Buffer.from([0x61, 0x00, 0x62]),
    });
    assert.equal(nullByteTxt.valid, false);
    assert.equal(nullByteTxt.reason, "invalid_text_content");

    const badUtf8Csv = await validateUploadedFile({
      originalname: "bad.csv",
      buffer: Buffer.from([0xff, 0xfe, 0x61]),
    });
    assert.equal(badUtf8Csv.valid, false);
    assert.equal(badUtf8Csv.reason, "invalid_utf8");
  });
});
