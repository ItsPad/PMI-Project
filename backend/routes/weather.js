const express = require('express');
const {
  getWeatherAndAirByCoords,
  getWeatherByPlaceQuery,
} = require('../services/weatherService');

const router = express.Router();

// ดึงสภาพอากาศและค่าฝุ่น PM2.5 จากพิกัด GPS ปัจจุบัน
router.get('/weather/current', async (req, res) => {
  const { lat, lon } = req.query;
  if (lat === undefined || lon === undefined) {
    return res.status(400).json({ message: '⚠️ กรุณาระบุพิกัด lat และ lon' });
  }

  try {
    const snapshot = await getWeatherAndAirByCoords(lat, lon);
    res.status(200).json(snapshot);
  } catch (error) {
    console.error('❌ ดึงข้อมูลอากาศ/ฝุ่นไม่สำเร็จ:', error.message);
    const status = error.isClientError ? 400 : 502;
    res.status(status).json({ message: `⚠️ ${error.message}` });
  }
});

// ค้นหาสภาพอากาศและค่าฝุ่นจากชื่อจังหวัด/เขต (กรณีไม่เปิด GPS)
router.get('/weather/search', async (req, res) => {
  const { q } = req.query;
  try {
    const snapshot = await getWeatherByPlaceQuery(q);
    res.status(200).json(snapshot);
  } catch (error) {
    console.error('❌ ค้นหาสภาพอากาศตามชื่อสถานที่ไม่สำเร็จ:', error.message);
    const status = error.isClientError ? 400 : 502;
    res.status(status).json({ message: `⚠️ ${error.message}` });
  }
});

module.exports = router;
