/**
 * บีบอัดและย่อขนาดรูปภาพบนเบราว์เซอร์ด้วย Canvas ก่อนอัปโหลด
 * ช่วยให้รูปโหลดไวและประหยัดพื้นที่เก็บ (เป้าหมาย ~50-150 KB/รูป)
 */
export function compressImageFile(file, { maxWidth = 900, maxHeight = 900, quality = 0.76 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไม่สามารถโหลดรูปภาพนี้ได้'));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // พยายามบีบอัดเป็น WebP ก่อน ถ้าเบราว์เซอร์ไม่รองรับจะใช้ JPEG
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        // ถ้ายังใหญ่เกิน 650KB ให้ลด quality อีกรอบอัตโนมัติ
        if (dataUrl.length > 850000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.58);
        }

        resolve({ dataUrl, width, height });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
