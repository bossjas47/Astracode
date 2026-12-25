export function saveFile(name: string, mime: string, body: { data: string } | { text: string }): void {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['text' in body ? body.text : Uint8Array.from(atob(body.data), x => x.charCodeAt(0))], { type: mime })); a.download = name; a.click();
}
