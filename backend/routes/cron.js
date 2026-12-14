const express = require('express');
const { requireCronSecret } = require('../middleware/adminAuth');
const { processDueSchedules } = require('../services/scheduleService');

const router = express.Router();

// Endpoint สำหรับ External Cron (เช่น GitHub Actions หรือ cron-job.org) เรียกทุก 15-30 นาที
router.post('/process-schedules', requireCronSecret, async (req, res) => {
  try {
    const report = await processDueSchedules();
    console.log(
      `⏰ [Cron] ตรวจสอบตารางแจ้งเตือนเวลา ${report.checkedAtThai} — ประมวลผล ${report.processedCount} รายการ`
    );
    res.status(200).json(report);
  } catch (error) {
    console.error('❌ [Cron] ประมวลผลตารางแจ้งเตือนไม่สำเร็จ:', error.message);
    res.status(500).json({ message: '❌ เกิดข้อผิดพลาดในการรัน Cron' });
  }
});

module.exports = router;
