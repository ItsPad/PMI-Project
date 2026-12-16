# PMI-Project — แอปสื่อสารและเชื่อมความสัมพันธ์ครอบครัว (Family Hub)

แอปสำหรับครอบครัวที่เน้นการสื่อสารและความอบอุ่นเป็นหลัก พร้อมมุมดูแลสุขภาพและระบบหลังบ้านแจ้งเตือน:
- 🏡 **หน้าบ้านครอบครัว (Home-First & Modular สำหรับ Dev)**: เปิดแอปมาเจอหน้าบ้านเสมอ พร้อมอวตารทุกคน สถานะฟองคำพูด ปุ่มส่งความคิดถึง คำถามประจำวัน อัลบั้มรูป และนับถอยหลังวันสำคัญ (Dev แต่งบ้าน/เปลี่ยนธีมได้ที่ `frontend/pmi-project/src/components/house/houseTheme.js`)
- 💬 **แชทกลุ่มครอบครัว + แชทส่วนตัว 1-ต่อ-1 (Real-time SSE)**: ส่งข้อความ ส่งรูปภาพ ปุ่มทักด่วน 1 แตะ รีแอคชัน และตอบกลับ
- 🎁 **ของขวัญ & คูปองความรักใช้ได้จริง (ส่งฟรีทุกชิ้น ไม่มีระบบแต้ม)**: ส่งช่อดอกไม้ กาแฟ หรือคูปองนวดไหล่/เลี้ยงข้าว พร้อมปุ่มกดใช้คูปองจริง
- 🎨 **ห้องแต่งตัวอวตาร & ตั้งชื่อเล่นเอง**
- 🩺 **มุมสุขภาพ (ฟีเจอร์รอง)**: บันทึกความดัน, ชีพจร, ทานยา, กราฟ และรายงานสรุปพบแพทย์
- ⚙️ **ระบบหลังบ้านแจ้งเตือน (`/admin`)**: ส่งแจ้งเตือนทันที, ตั้งเวลาเตือนอัตโนมัติ (Smart Reminder) และรองรับ In-App, Discord, LINE Messaging API, Web Push (PWA)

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
FIREBASE_SERVICE_ACCOUNT='{"type":"service_account",...}'
FIREBASE_SERVICE_ACCOUNT_FILENAME='your-firebase-adminsdk-key.json'

# 2. ความปลอดภัยระบบหลังบ้าน & Cron
ADMIN_PIN=123456
ADMIN_TOKEN_SECRET=change-this-to-a-long-random-secret
CRON_SECRET=change-this-to-cron-secret

# 3. ช่องทางแจ้งเตือน (ตั้งเฉพาะที่ใช้งาน)
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...
LINE_CHANNEL_ACCESS_TOKEN=your_line_channel_access_token
LINE_FAMILY_GROUP_ID=Cxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
VAPID_PUBLIC_KEY=your_vapid_public_key
VAPID_PRIVATE_KEY=your_vapid_private_key
VAPID_SUBJECT=mailto:family@example.com

# 4. (Optional) ขยายพื้นที่เก็บรูปภาพเป็น 25GB ฟรีด้วย Cloudinary
# หากไม่ได้ตั้งค่า ระบบจะบีบอัดรูปและเก็บใน Firestore (chat_media) ให้อัตโนมัติ
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

## คู่มือ Dev แต่งบ้าน (Modular House Component)
ไฟล์ทั้งหมดของหน้าบ้านแยกไว้ที่ `frontend/pmi-project/src/components/house/`:
- `houseTheme.js` — ตั้งชื่อป้ายหน้าบ้าน, **พิกัดบ้าน (`location`) สำหรับดึงอากาศจริง**, โหมดฉาก (`sceneMode: '3d' | 'flat'`), **ตารางวันเทศกาล (`FESTIVALS`)** — เทศกาลตามจันทรคติ (ตรุษจีน, ลอยกระทง) ต้องเติมวันที่ของปีใหม่ๆ ในตารางนี้
- `lowPolyWorld.js` — ฉากบ้าน 3D low-poly (Three.js) ปรับตามช่วงเวลา (เช้า/กลางวัน/เย็น/กลางคืน), อากาศ (แจ่มใส/เมฆ/ฝน/พายุ/หมอก/ฝุ่น/หิมะ) และเทศกาล (ปีใหม่/ตรุษจีน/วาเลนไทน์/สงกรานต์/ลอยกระทง/คริสต์มาส) — เพิ่มของแต่งเทศกาลใหม่ได้ที่ `FESTIVAL_BUILDERS`
- `useHouseAtmosphere.js` — รวมเวลา + อากาศจริง (แคช 30 นาที) + เทศกาล และค่าที่ผู้ใช้เลือกดูเอง
- `HouseLayers.jsx` — ภาพบ้าน SVG แบบเดิม (ใช้ตอนโหลดบ้าน 3D, เครื่องไม่รองรับ WebGL หรือผู้ใช้เลือก "ภาพนิ่ง")
- `FamilyHouseScene.jsx` — Composite หลักของฉากบ้านที่รวมอวตารและปุ่มโต้ตอบ
