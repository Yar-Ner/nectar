export async function uploadFile(file: File): Promise<{ url: string; fileName: string }> {
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Файл больше 8 МБ");
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Не удалось прочитать файл"));
    r.readAsDataURL(file);
  });
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataUrl, fileName: file.name }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Ошибка загрузки");
  return { url: data.url, fileName: data.fileName || file.name };
}
