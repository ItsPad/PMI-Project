# PMI-Project — สมุดสุขภาพครอบครัว (Family Health & Notification App)

แอปบันทึกความดันและพื้นที่ห่วงใยสำหรับคนในครอบครัว มาพร้อม:
- 🏡 **กระดานบ้านเรา**: ดูสถานะการเช็คอิน อารมณ์ และความดันของทุกคนในบ้าน พร้อมส่งกำลังใจ (`❤️`, `👏`, `💧`, `🫂`) และฝากข้อความห่วงใย
- 🎨 **ห้องแต่งตัวอวตาร & ตั้งชื่อเล่นเอง**: ปรับแต่งตัวละคร (สีผิว, ทรงผม, ชุด, แว่น, หมวก, กรอบ) และเปลี่ยน Username/สถานะได้เอง พร้อมปลดล็อกของแต่งตัวพิเศษจาก Streak
- 🩺 **บันทึกความดัน + ชีพจร + สถานะทานยา + รายงานสรุปพบแพทย์**
- ⚙️ **ระบบหลังบ้านแจ้งเตือน (`/admin`)**: ส่งแจ้งเตือนทันที, ตั้งเวลาเตือนอัตโนมัติ (Smart Reminder เฉพาะคนที่ยังไม่วัด), ดูประวัติการส่ง และรองรับหลายช่องทาง (**In-App, Discord, LINE Messaging API, Web Push PWA**)

---

## การติดตั้งและรันบนเครื่อง (Local Development)

```bash
# 1. Backend
cd backend
npm install
node index.js

# 2. Frontend
cd frontend/pmi-project
npm install
npm run dev
```

---

## การตั้งค่า Environment Variables (`backend/.env` หรือบน Render)

```env
PORT=3000

# 1. Firebase Firestore (เลือกอย่างใดอย่างหนึ่ง)
# สำหรับ Render (ใส่ JSON string ทั้งก้อน)
FIREBASE_SERVICE_ACCOUNT='{"type":"service_account",...}'
# หรือสำหรับ Local (วางไฟล์ .json ไว้ในโฟลเดอร์ backend/)
FIREBASE_SERVICE_ACCOUNT_FILENAME='your-firebase-adminsdk-key.json'

# 2. ความปลอดภัยระบบหลังบ้าน & Cron
ADMIN_PIN='123456'
ADMIN_TOKEN_SECRET='change-this-to-a-long-random-secret'
CRON_SECRET='change-this-to-cron-secret'

# 3. ช่องทางแจ้งเตือน (ตั้งค่าเฉพาะช่องทางที่ต้องการเปิดใช้)
DISCORD_WEBHOOK_URL='https://discord.com/api/webhooks/...'

# LINE Messaging API (จาก LINE Official Account)
LINE_CHANNEL_ACCESS_TOKEN='your_line_channel_access_token'
LINE_FAMILY_GROUP_ID='Cxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'

# Web Push (สร้างได้ด้วยคำสั่ง: npx web-push generate-vapid-keys)
VAPID_PUBLIC_KEY='your_vapid_public_key'
VAPID_PRIVATE_KEY='your_vapid_private_key'
VAPID_SUBJECT='mailto:family@example.com'
```

## การตั้งเวลาแจ้งเตือนอัตโนมัติบน Render Free Tier
โปรเจกต์มีไฟล์ `.github/workflows/notification-cron.yml` ที่รันทุก 30 นาทีเพื่อปลุกเซิร์ฟเวอร์และประมวลผลตารางแจ้งเตือนตามเวลาไทย (`Asia/Bangkok`) เพียงเพิ่ม Repository Secrets ใน GitHub:
- `PMI_BACKEND_URL` (เช่น `https://pmi-project.onrender.com`)
- `PMI_CRON_SECRET` (ให้ตรงกับ `CRON_SECRET` บน Render)
