import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { uid } from "@/lib/db";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "application/zip",
  "application/x-zip-compressed",
]);

const EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.ms-powerpoint": ".ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
  "text/plain": ".txt",
  "application/zip": ".zip",
  "application/x-zip-compressed": ".zip",
};

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { dataUrl, fileName } = body as { dataUrl?: string; fileName?: string };
  if (!dataUrl || typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    return NextResponse.json({ error: "dataUrl required" }, { status: 400 });
  }

  const match = /^data:([^;]+);base64,([\s\S]+)$/.exec(dataUrl);
  if (!match) {
    return NextResponse.json({ error: "Invalid data URL" }, { status: 400 });
  }
  const mime = match[1].toLowerCase();
  if (!ALLOWED.has(mime)) {
    return NextResponse.json(
      { error: "Тип файла не поддерживается. PDF, Office, изображения, txt, zip." },
      { status: 400 }
    );
  }

  const buf = Buffer.from(match[2], "base64");
  if (buf.length > MAX_BYTES) {
    return NextResponse.json({ error: "Файл больше 8 МБ" }, { status: 400 });
  }

  const isServerless = !!(
    process.env.VERCEL || process.env.RENDER || process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  // Prefer public/uploads locally; on serverless store under /tmp and serve via data URL fallback path
  const dir = isServerless
    ? path.join("/tmp", "ush-uploads")
    : path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(dir, { recursive: true });

  const safeBase = (fileName || "file")
    .replace(/[^a-zA-Z0-9._\-\u0400-\u04FF]/g, "_")
    .slice(0, 80);
  const ext = EXT[mime] || path.extname(safeBase) || ".bin";
  const stored = `${uid("f")}-${safeBase.endsWith(ext) ? safeBase : safeBase + ext}`;
  await fs.writeFile(path.join(dir, stored), buf);

  // Local: static file. Serverless: embed as data URL so download still works without public FS
  const url = isServerless
    ? `data:${mime};base64,${buf.toString("base64")}`
    : `/uploads/${stored}`;
  return NextResponse.json({
    url,
    fileName: fileName || stored,
    size: buf.length,
    mime,
  });
}
