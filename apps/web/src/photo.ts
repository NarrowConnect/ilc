/** Foto de câmera passa fácil do limite de envio (8 MB): acima disto, ela é reduzida no aparelho. */
const BIG = 1_500_000;
const SIDE = 2000;

/** Reduz fotos grandes antes de enviar. GIF segue como está, para não perder a animação. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.type === 'image/gif' || file.size <= BIG) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, SIDE / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.88));
    return blob && blob.size < file.size ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    // Formato que o navegador não abre: o servidor decide.
    return file;
  }
}
