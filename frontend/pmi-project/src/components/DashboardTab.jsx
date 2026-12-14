import React, { useState, useMemo } from 'react';
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { api } from '../services/api';
import {
  getPressureAssessment,
  getAssessmentMeta,
  safeSplitDateTime,
  FEELING_OPTIONS,
} from '../utils/pressure';

export default function DashboardTab({
  profile,
  stats,
  history,
  isLoading,
  onDataChanged,
  onUnlockedItems,
}) {
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
  const [feeling, setFeeling] = useState('');
  const [note, setNote] = useState('');
  const [tookMedication, setTookMedication] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // สรุปสำหรับพบแพทย์
  const [showSummary, setShowSummary] = useState(false);
  const [summaryDays, setSummaryDays] = useState(30);
  const [summaryData, setSummaryData] = useState(null);
  const [isSummaryLoading, setIsSummaryLoading] = useState(false);

  const openDoctorSummary = async (days = 30) => {
    setShowSummary(true);
    setSummaryDays(days);
    setIsSummaryLoading(true);
    try {
      const data = await api.getSummary(profile.id, days);
      setSummaryData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSummaryLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const sysVal = parseInt(systolic, 10);
    const diaVal = parseInt(diastolic, 10);
    const pulseVal = pulse ? parseInt(pulse, 10) : null;

    if (!systolic || !diastolic) {
      setMessage({ type: 'error', text: 'กรอกตัวบนและตัวล่างให้ครบ 2 ช่องด้วยน้า ✌️' });
      return;
    }
    if (sysVal <= 0 || diaVal <= 0 || sysVal > 300 || diaVal > 200) {
      setMessage({ type: 'error', text: 'ตัวเลขดูแปลกๆ ลองเช็คอีกทีน้า 🧐' });
      return;
    }
    if (pulseVal !== null && (pulseVal < 30 || pulseVal > 220)) {
      setMessage({ type: 'error', text: 'ค่าชีพจรควรอยู่ระหว่าง 30 - 220 นะคะ 💓' });
      return;
    }

    setIsSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const res = await api.submitPressure({
        userId: profile.id,
        systolic: sysVal,
        diastolic: diaVal,
        pulse: pulseVal,
        feeling: feeling || null,
        note: note.trim() || null,
        tookMedication,
      });

      let successText = res.message || 'บันทึกเรียบร้อย เก่งมากเลย! 💚';
      if (res.newlyUnlocked && res.newlyUnlocked.length > 0) {
        successText += ` 🎉 ปลดล็อกของแต่งตัวใหม่ ${res.newlyUnlocked.length} ชิ้น!`;
        if (onUnlockedItems) onUnlockedItems(res.newlyUnlocked);
      }

      setMessage({ type: 'success', text: successText });
      setSystolic('');
      setDiastolic('');
      setPulse('');
      setFeeling('');
      setNote('');
      setTookMedication(false);
      onDataChanged();
      setTimeout(() => setMessage({ type: '', text: '' }), 4500);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'บันทึกไม่ได้ เช็คเน็ตนิดนึงน้า 📶' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('ลบรายการนี้ทิ้งใช่ไหมคะ? 🗑️')) return;
    try {
      await api.deletePressure(id);
      onDataChanged();
    } catch {
      alert('ลบข้อมูลไม่สำเร็จค่ะ');
    }
  };

  const chartData = useMemo(() => {
    return [...history].reverse();
  }, [history]);

  const assessmentText = stats.assessment || getPressureAssessment(stats.avgSys, stats.avgDia);
  const assessmentMeta = getAssessmentMeta(assessmentText);

  return (
    <div className="space-y-6">
      {/* การ์ดสถิติเฉลี่ย + Streak */}
      <div className="p-6 bg-white border-4 border-white rounded-[2.5rem] text-center shadow-lg shadow-emerald-100/50 relative overflow-hidden">
        <div className="flex justify-between items-center mb-3">
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-700">
            🔥 ต่อเนื่อง {stats.streak || 0} วัน
          </span>
          <button
            type="button"
            onClick={() => openDoctorSummary(30)}
            className="text-xs font-bold px-3 py-1 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-600 transition-colors"
          >
            🩺 สรุปพบแพทย์
          </button>
        </div>

        {isLoading ? (
          <p className="text-emerald-400 font-medium py-6 animate-pulse">กำลังคิดเลขให้จ้า... 🧮</p>
        ) : stats.count === 0 ? (
          <div className="py-4">
            <div className="text-5xl mb-2">🌱</div>
            <p className="text-lg text-emerald-600 font-medium">ยังไม่มีบันทึก มาเริ่มจดกันเถอะ!</p>
          </div>
        ) : (
          <>
            <h2 className="text-emerald-500 text-sm font-bold mb-2 tracking-wide">
              ค่าเฉลี่ยความดัน {stats.count} ครั้งล่าสุด
            </h2>
            <div className="flex items-baseline justify-center gap-3 mb-3">
              <span className={`text-6xl font-black ${assessmentMeta.textClass}`}>
                {stats.avgSys}
              </span>
              <span className="text-4xl text-emerald-200 font-light">/</span>
              <span className={`text-6xl font-black ${assessmentMeta.textClass}`}>
                {stats.avgDia}
              </span>
            </div>
            {stats.avgPulse > 0 && (
              <div className="text-sm text-gray-500 font-medium mb-3">
                💓 ชีพจรเฉลี่ย {stats.avgPulse} ครั้ง/นาที
              </div>
            )}
            <div
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-full ${assessmentMeta.bgClass} ${assessmentMeta.textClass} font-bold text-base shadow-sm`}
            >
              <span>{assessmentMeta.icon}</span>
              <span>{assessmentMeta.label}</span>
            </div>
          </>
        )}
      </div>

      {/* ฟอร์มบันทึกความดัน */}
      <div className="bg-white p-6 sm:p-7 rounded-[2.5rem] shadow-lg shadow-emerald-100/40 border-4 border-white relative">
        <div className="absolute -top-4 -right-2 text-4xl transform rotate-12 pointer-events-none">
          🪴
        </div>
        <h2 className="text-2xl font-bold text-gray-700 mb-5 flex items-center gap-2">
          บันทึกของวันนี้ 📝
        </h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-bold text-emerald-600 mb-1.5 pl-1">
                ตัวบน (SYS)
              </label>
              <input
                type="number"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="120"
                value={systolic}
                onChange={(e) => setSystolic(e.target.value)}
                className="w-full p-4 bg-emerald-50/50 border-2 border-emerald-100 rounded-[1.8rem] focus:border-emerald-400 focus:bg-white focus:outline-none text-center text-4xl font-black text-gray-700 placeholder-emerald-200"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-emerald-600 mb-1.5 pl-1">
                ตัวล่าง (DIA)
              </label>
              <input
                type="number"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="80"
                value={diastolic}
                onChange={(e) => setDiastolic(e.target.value)}
                className="w-full p-4 bg-emerald-50/50 border-2 border-emerald-100 rounded-[1.8rem] focus:border-emerald-400 focus:bg-white focus:outline-none text-center text-4xl font-black text-gray-700 placeholder-emerald-200"
              />
            </div>
          </div>

          {/* ชีพจร + ทานยาแล้ว */}
          <div className="grid grid-cols-2 gap-3.5 items-end">
            <div>
              <label className="block text-sm font-bold text-emerald-600 mb-1.5 pl-1">
                💓 ชีพจร (ไม่บังคับ)
              </label>
              <input
                type="number"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="เช่น 72"
                value={pulse}
                onChange={(e) => setPulse(e.target.value)}
                className="w-full p-3.5 bg-emerald-50/50 border-2 border-emerald-100 rounded-2xl focus:border-emerald-400 focus:bg-white focus:outline-none text-center text-2xl font-bold text-gray-700 placeholder-emerald-200"
              />
            </div>
            <button
              type="button"
              onClick={() => setTookMedication((prev) => !prev)}
              className={`p-3.5 rounded-2xl border-2 font-bold text-base flex items-center justify-center gap-2 transition-all active:scale-95 h-[58px] ${
                tookMedication
                  ? 'bg-emerald-500 border-emerald-500 text-white shadow-md shadow-emerald-200'
                  : 'bg-emerald-50/50 border-emerald-100 text-gray-600 hover:border-emerald-300'
              }`}
            >
              <span>💊</span>
              <span>{tookMedication ? 'ทานยาแล้ว ✅' : 'ทานยาแล้ว?'}</span>
            </button>
          </div>

          {/* ปุ่มการ์ดเลือกความรู้สึกขนาดใหญ่ กดง่ายสำหรับผู้ใหญ่ */}
          <div>
            <label className="block text-sm font-bold text-emerald-600 mb-2 pl-1">
              ความรู้สึกวันนี้เป็นไงบ้าง?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {FEELING_OPTIONS.map((opt) => {
                const active = feeling === opt.value;
                return (
                  <button
                    type="button"
                    key={opt.value}
                    onClick={() => setFeeling(active ? '' : opt.value)}
                    className={`p-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                      active
                        ? 'bg-emerald-100 border-emerald-400 text-emerald-800 font-bold shadow-sm'
                        : 'bg-emerald-50/40 border-emerald-100 text-gray-600 hover:bg-white font-medium'
                    }`}
                  >
                    <span className="text-3xl">{opt.emoji}</span>
                    <span className="text-sm">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* โน้ตฝากถึงคนในครอบครัว */}
          <div>
            <label className="block text-sm font-bold text-emerald-600 mb-1.5 pl-1">
              💌 ฝากข้อความถึงคนในบ้าน (ไม่บังคับ)
            </label>
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น วันนี้ไปเดินออกกำลังกายมา สดชื่นจ้า"
              className="w-full p-3.5 bg-emerald-50/50 border-2 border-emerald-100 rounded-2xl text-base text-gray-700 focus:border-emerald-400 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-emerald-400 disabled:bg-emerald-200 text-white py-4 rounded-[2rem] hover:bg-emerald-500 active:scale-95 transition-all font-bold text-2xl shadow-lg shadow-emerald-200"
          >
            {isSubmitting ? 'กำลังบันทึกให้จ้า... ⏳' : 'บันทึกเลย! ✨'}
          </button>
        </form>

        {message.text && (
          <div
            className={`mt-5 p-4 rounded-2xl text-base text-center font-bold ${
              message.type === 'success'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-rose-100 text-rose-700'
            }`}
          >
            {message.text}
          </div>
        )}
      </div>

      {/* กราฟเส้นทางความดัน */}
      {history.length > 0 && (
        <div className="bg-white p-6 rounded-[2.5rem] shadow-sm border-4 border-white">
          <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
            <span className="text-2xl">🎢</span> เส้นทางความดัน
          </h2>
          <div className="h-48 w-full bg-gray-50/60 rounded-2xl p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="date" hide />
                <YAxis
                  domain={[50, 190]}
                  width={32}
                  fontSize={12}
                  stroke="#9ca3af"
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: '14px',
                    borderRadius: '16px',
                    border: 'none',
                    boxShadow: '0 4px 12px rgb(0 0 0 / 0.08)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="systolic"
                  name="ตัวบน"
                  stroke="#f43f5e"
                  strokeWidth={4}
                  dot={{ r: 4, fill: '#f43f5e', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="diastolic"
                  name="ตัวล่าง"
                  stroke="#10b981"
                  strokeWidth={4}
                  dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-6 mt-3 text-sm font-bold">
            <span className="text-rose-500 bg-rose-50 px-3 py-1 rounded-full">● ค่าบน</span>
            <span className="text-emerald-500 bg-emerald-50 px-3 py-1 rounded-full">● ค่าล่าง</span>
          </div>
        </div>
      )}

      {/* ประวัติที่จดไว้ */}
      <div>
        <h2 className="text-xl font-bold text-gray-700 mb-3 px-2 flex items-center gap-2">
          🗂️ ประวัติที่จดไว้
        </h2>
        {isLoading ? (
          <div className="text-center py-10 bg-white rounded-[2.2rem] text-emerald-400 animate-pulse">
            กำลังเปิดสมุดประวัติ...
          </div>
        ) : history.length > 0 ? (
          <ul className="space-y-3.5">
            {history.map((item) => {
              const { datePart, timePart } = safeSplitDateTime(item.date);
              return (
                <li
                  key={item.id}
                  className="bg-white p-4 rounded-[2rem] shadow-sm border-4 border-white hover:border-emerald-100 transition-colors"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="bg-emerald-50 px-3 py-2 rounded-2xl text-center min-w-[66px] shrink-0">
                        <div className="text-xs text-emerald-600 font-bold">{datePart}</div>
                        <div className="text-sm font-bold text-gray-600">{timePart}</div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-2xl font-black text-gray-700 tracking-tight flex items-center flex-wrap gap-1.5">
                          <span className={item.systolic > 130 ? 'text-rose-500' : ''}>
                            {item.systolic}
                          </span>
                          <span className="text-gray-300 font-light">/</span>
                          <span className={item.diastolic > 85 ? 'text-rose-500' : ''}>
                            {item.diastolic}
                          </span>
                          {item.pulse && (
                            <span className="text-xs font-bold text-rose-500 bg-rose-50 px-2 py-0.5 rounded-full">
                              💓 {item.pulse}
                            </span>
                          )}
                          {item.tookMedication && (
                            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                              💊 ทานยาแล้ว
                            </span>
                          )}
                        </div>
                        {item.feeling && (
                          <div className="text-sm text-gray-500 font-medium mt-0.5">
                            รู้สึก: {item.feeling}
                          </div>
                        )}
                        {item.note && (
                          <div className="text-sm text-emerald-700 bg-emerald-50/70 px-3 py-1.5 rounded-xl mt-1.5">
                            “{item.note}”
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full bg-rose-50 text-rose-400 hover:bg-rose-500 hover:text-white transition-all text-lg"
                      title="ลบรายการนี้"
                    >
                      🗑️
                    </button>
                  </div>

                  {/* แสดงกำลังใจที่คนในบ้านส่งมาให้ */}
                  {item.reactions && item.reactions.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-emerald-50 flex flex-wrap gap-1.5">
                      {item.reactions.map((r, idx) => (
                        <span
                          key={r.id || idx}
                          className="text-xs bg-pink-50 text-pink-700 px-2.5 py-1 rounded-full font-medium"
                        >
                          {r.label} {r.message ? `— "${r.message}"` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="text-center py-12 bg-white rounded-[2.5rem] border-4 border-dashed border-emerald-100">
            <div className="text-4xl mb-2 opacity-50">🍃</div>
            <p className="text-emerald-400 font-medium text-lg">สมุดยังว่างอยู่เลย</p>
          </div>
        )}
      </div>

      {/* Modal สรุปรายงานพบแพทย์ */}
      {showSummary && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4 no-print">
              <h3 className="text-xl font-bold text-gray-800">🩺 สรุปความดันสำหรับพบแพทย์</h3>
              <button
                type="button"
                onClick={() => setShowSummary(false)}
                className="w-9 h-9 rounded-full bg-gray-100 hover:bg-rose-100 text-gray-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="flex gap-2 mb-4 no-print">
              {[7, 30, 60].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => openDoctorSummary(d)}
                  className={`px-4 py-1.5 rounded-full text-sm font-bold ${
                    summaryDays === d
                      ? 'bg-emerald-500 text-white'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  ย้อนหลัง {d} วัน
                </button>
              ))}
              <button
                type="button"
                onClick={() => window.print()}
                className="ml-auto px-4 py-1.5 rounded-full text-sm font-bold bg-sky-500 text-white"
              >
                🖨️ พิมพ์รายงาน
              </button>
            </div>

            {isSummaryLoading ? (
              <div className="py-10 text-center text-emerald-500 animate-pulse">กำลังจัดทำรายงาน...</div>
            ) : !summaryData || summaryData.count === 0 ? (
              <div className="py-10 text-center text-gray-400">ไม่มีข้อมูลในช่วง {summaryDays} วันที่ผ่านมา</div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                  <div className="font-bold text-gray-700">
                    ผู้บันทึก: {profile.displayName || profile.name} (ย้อนหลัง {summaryData.days} วัน)
                  </div>
                  <div className="grid grid-cols-2 gap-3 mt-3 text-sm">
                    <div className="bg-white p-3 rounded-xl">
                      <div className="text-gray-400">ค่าเฉลี่ย</div>
                      <div className="text-2xl font-black text-emerald-600">
                        {summaryData.avgSys}/{summaryData.avgDia}
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-xl">
                      <div className="text-gray-400">จำนวนครั้งที่วัด</div>
                      <div className="text-2xl font-black text-gray-700">
                        {summaryData.count} ครั้ง
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-xl">
                      <div className="text-gray-400">ตัวบน ต่ำสุด - สูงสุด</div>
                      <div className="font-bold text-gray-700">
                        {summaryData.minSys} - {summaryData.maxSys} mmHg
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-xl">
                      <div className="text-gray-400">ครั้งที่สูงกว่า 140/90</div>
                      <div className="font-bold text-rose-500">{summaryData.highCount} ครั้ง</div>
                    </div>
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto border border-gray-100 rounded-2xl divide-y divide-gray-100 text-sm">
                  {summaryData.entries.map((entry) => (
                    <div key={entry.id} className="p-2.5 flex justify-between items-center">
                      <span className="text-gray-500">{entry.date}</span>
                      <span className="font-bold text-gray-800">
                        {entry.systolic}/{entry.diastolic}
                        {entry.pulse ? ` (💓${entry.pulse})` : ''}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        {entry.assessment}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
