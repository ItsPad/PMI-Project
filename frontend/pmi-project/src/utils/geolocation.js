/**
 * ดึงพิกัด GPS ปัจจุบันจากเบราว์เซอร์/มือถือ พร้อมข้อความแจ้งเตือนภาษาไทยที่เข้าใจง่าย
 */
export function getCurrentCoords() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('อุปกรณ์นี้ไม่รองรับการระบุตำแหน่ง GPS (สามารถพิมพ์ชื่อจังหวัด/เขตแทนได้จ้า)'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
      },
      (err) => {
        if (err.code === 1) {
          reject(
            new Error('ยังไม่ได้อนุญาตตำแหน่งที่ตั้ง — กดอนุญาต GPS หรือพิมพ์ชื่อเขต/จังหวัดด้านล่างแทนได้เลยจ้า')
          );
        } else if (err.code === 3) {
          reject(new Error('ค้นหาสัญญาณ GPS นานเกินไป ลองกดอีกครั้งหรือเลือกชื่อพื้นที่แทนนะจ๊ะ'));
        } else {
          reject(new Error('ไม่สามารถหาตำแหน่ง GPS ได้ ลองพิมพ์ชื่อเขต/จังหวัดแทนได้เลยจ้า'));
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 9000,
        maximumAge: 5 * 60 * 1000,
      }
    );
  });
}
