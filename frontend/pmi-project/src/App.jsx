import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// --- 🌐 Global Styles & Cuteness ---
const GlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Kanit:wght@300;400;500;600;700&display=swap');
    .font-Kanit { font-family: 'Kanit', sans-serif; }
    
    /* ซ่อนลูกศรขึ้นลงในช่อง input number */
    input[type=number]::-webkit-inner-spin-button, 
    input[type=number]::-webkit-outer-spin-button { 
      -webkit-appearance: none; 
      margin: 0; 
    }

    /* พื้นหลังลายจุดน่ารักๆ แบบบางเบา */
    .bg-polka {
      background-image: radial-gradient(#10b981 1px, transparent 1px);
      background-size: 20px 20px;
      background-color: #f8fafc;
    }
  `}</style>
);

// --- 🍵 Loading Screen (น่ารัก นุ่มฟู) ---
const BackendLoadingScreen = () => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-emerald-50 text-emerald-900 p-4 font-Kanit bg-polka">
    <GlobalStyles />
    <div className="bg-white/90 backdrop-blur-sm p-12 rounded-[3rem] shadow-xl shadow-emerald-200/50 border-4 border-white text-center max-w-sm w-full">
      <div className="text-7xl mb-6 animate-bounce">🥑</div>
      <div className="w-16 h-16 border-4 border-emerald-100 border-t-emerald-400 rounded-full animate-spin mx-auto mb-6"></div>
      <h1 className="text-2xl font-bold mb-2 text-emerald-700">กำลังเตรียมสมุดจด...</h1>
      <p className="text-emerald-500 font-medium mb-2">รอแป๊บนึงนะจ๊ะ 💚</p>
      <p className="text-emerald-400 text-sm">(ถ้าไม่ได้เข้าใช้นาน อาจรอปลุกเซิร์ฟเวอร์ประมาณ 1 นาที)</p>
    </div>
  </div>
);

// --- ❌ Error Screen ---
const BackendErrorScreen = ({ onRetry }) => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-rose-50 p-4 font-Kanit">
    <GlobalStyles />
    <div className="bg-white p-12 rounded-[3rem] shadow-xl border-4 border-white text-center max-w-sm w-full">
      <div className="text-7xl mb-4">🥺</div>
      <h1 className="text-3xl font-bold mb-2 text-rose-500">สะดุดนิดหน่อย</h1>
      <p className="text-gray-500 mb-8 font-medium">
        ดูเหมือนเน็ตจะหลุด<br/>ลองเชื่อมต่อใหม่อีกทีน้า
      </p>
      <button
        onClick={onRetry}
        className="w-full py-4 bg-emerald-400 hover:bg-emerald-500 text-white rounded-[2rem] font-bold text-xl shadow-lg shadow-emerald-200 active:scale-95 transition-all"
      >
        ลองใหม่อีกครั้ง 🔄
      </button>
    </div>
  </div>
);

// --- 👥 Profile Selection (📌 ปรับแก้ให้ตรงกับ Backend Map) ---
const ProfileSelection = ({ onSelectProfile }) => {
  // ID ต้องตรงกับ Key ใน backend: Nuch, Manun, Pong, Pad
  const profiles = [
    { id: "Nuch", name: "คุณนุช", emoji: "👩🏻‍🦳", role: "นางเอกของบ้าน" },
    { id: "Manun", name: "คุณมนูญ", emoji: "👨🏻‍🦳", role: "พระเอกของบ้าน" },
    { id: "Pong", name: "คุณป้อง", emoji: "👨🏻", role: "สมาชิกครอบครัว" },
    { id: "Pad", name: "คุณปัด", emoji: "🧑🏻", role: "คนทำแอปสุดเก่ง" },
  ];

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-polka p-4 font-Kanit">
      <GlobalStyles />
      <div className="w-full max-w-md mt-[-10vh]">
        <div className="text-center mb-10">
          <div className="text-6xl mb-4">📖🌿</div>
          <h1 className="text-4xl font-bold mb-2 text-emerald-600 drop-shadow-sm">สมุดสุขภาพ</h1>
          <h2 className="text-lg text-emerald-500 font-medium">เลือกคนเก่งที่จะจดความดันวันนี้เลย!</h2>
        </div>

        <div className="flex flex-col gap-4">
          {profiles.map((profile) => (
            <button
              key={profile.id}
              onClick={() => onSelectProfile(profile)}
              className="group flex items-center p-4 bg-white rounded-[2.5rem] shadow-sm hover:shadow-xl hover:shadow-emerald-100 border-4 border-white hover:border-emerald-200 transition-all active:scale-95 text-left overflow-hidden relative"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-50 rounded-bl-full -z-10 group-hover:bg-emerald-100 transition-colors"></div>
              
              <div className="text-5xl bg-emerald-100 group-hover:bg-white w-20 h-20 rounded-full flex items-center justify-center mr-5 shrink-0 shadow-inner transition-colors">
                {profile.emoji}
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-700">{profile.name}</div>
                <div className="text-base text-emerald-500 font-medium">{profile.role}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// --- 📊 Stats Display ---
const StatsDisplay = ({ stats, isLoading }) => {
  const cardStyle = "mb-6 p-6 bg-white border-4 border-white rounded-[2.5rem] text-center shadow-lg shadow-emerald-100/50 relative overflow-hidden";
  
  if (isLoading) {
    return <div className={cardStyle}><p className="text-emerald-400 font-medium animate-pulse">กำลังคิดเลขให้จ้า... 🧮</p></div>;
  }

  if (stats.count === 0) {
    return (
      <div className={cardStyle}>
        <div className="text-5xl mb-3">🌱</div>
        <p className="text-lg text-emerald-600 font-medium">วันนี้ยังไม่ได้จดเลย มาเริ่มกันเถอะ!</p>
      </div>
    );
  }

  let colorClass = "text-emerald-500";
  let bgBadge = "bg-emerald-100";
  let icon = "🌟";

  if (stats.assessment.includes("สูง")) { 
    colorClass = "text-rose-500"; 
    bgBadge = "bg-rose-100";
    icon = "🚨";
  } else if (stats.assessment.includes("ต่ำ")) { 
    colorClass = "text-sky-500"; 
    bgBadge = "bg-sky-100";
    icon = "❄️"; 
  }

  return (
    <div className={cardStyle}>
      <h2 className="text-emerald-400 font-bold mb-3 uppercase tracking-wide">ค่าเฉลี่ยความดันล่าสุด</h2>
      <div className="flex items-baseline justify-center gap-3 mb-5">
        <span className={`text-6xl font-black ${colorClass}`}>{stats.avgSys}</span>
        <span className="text-4xl text-emerald-200 font-light">/</span>
        <span className={`text-6xl font-black ${colorClass}`}>{stats.avgDia}</span>
      </div>
      <div className={`inline-flex items-center gap-2 px-6 py-2 rounded-full ${bgBadge} ${colorClass} font-bold text-lg shadow-sm`}>
        <span>{icon}</span>
        <span>{stats.assessment}</span>
      </div>
    </div>
  );
};

const getPressureAssessment = (sys, dia) => {
  if (sys === 0 || dia === 0) return "";
  if (sys < 90 || dia < 60) return "ความดันค่อนข้างต่ำ";
  if (sys > 140 || dia > 90) return "ความดันสูง (พักผ่อนเยอะๆน้า)";
  if (sys >= 130 || dia >= 85) return "เริ่มสูงนิดนึง";
  return "ปกติดีเยี่ยม เก่งมาก!";
};

// --- 📋 Dashboard ---
const Dashboard = ({ profile, onLogout }) => {
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [feeling, setFeeling] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({ avgSys: 0, avgDia: 0, count: 0, assessment: "" });
  const [isStatsLoading, setIsStatsLoading] = useState(true);

  const BACKEND_API_URL = import.meta.env.VITE_API_URL || "https://pmi-project.onrender.com";

  // ใช้ useCallback เพื่อป้องกันการสร้าง function ใหม่ทุกครั้งที่ re-render
  const fetchDashboardData = useCallback(async () => {
    setIsLoading(true);
    setIsStatsLoading(true);
    setMessage({ type: "", text: "" });
    
    try {
      // ใช้ Promise.all ดึงข้อมูลทั้ง 2 ส่วนพร้อมกัน (Parallel Fetching)
      const [statsRes, historyRes] = await Promise.all([
        fetch(`${BACKEND_API_URL}/api/stats/${profile.id}`),
        fetch(`${BACKEND_API_URL}/api/pressures/${profile.id}`)
      ]);

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats({
          avgSys: statsData.avgSys, avgDia: statsData.avgDia, count: statsData.count,
          assessment: getPressureAssessment(statsData.avgSys, statsData.avgDia),
        });
      }
      
      if (historyRes.ok) {
        const historyData = await historyRes.json();
        setHistory(historyData);
      } else {
        throw new Error("Failed to fetch history");
      }
    } catch (error) {
      console.error(error);
      setMessage({ type: "error", text: "ดึงข้อมูลไม่ได้ง่ะ 🥺 เช็คเน็ตนิดนึงน้า" });
    } finally {
      setIsLoading(false);
      setIsStatsLoading(false);
    }
  }, [profile.id, BACKEND_API_URL]);

  useEffect(() => { 
    fetchDashboardData(); 
  }, [fetchDashboardData]);

  // ฟังก์ชันแยกสำหรับอัปเดตสถิติหลังเพิ่ม/ลบข้อมูล
  const fetchStatsOnly = async () => {
    try {
      const response = await fetch(`${BACKEND_API_URL}/api/stats/${profile.id}`);
      if (response.ok) {
        const data = await response.json();
        setStats({
          avgSys: data.avgSys, avgDia: data.avgDia, count: data.count,
          assessment: getPressureAssessment(data.avgSys, data.avgDia),
        });
      }
    } catch (error) { console.error(error); }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const sysVal = parseInt(systolic);
    const diaVal = parseInt(diastolic);

    if (!systolic || !diastolic) {
      setMessage({ type: "error", text: "กรอกตัวเลขให้ครบ 2 ช่องด้วยน้า ✌️" });
      setTimeout(() => setMessage({ type: "", text: "" }), 3000);
      return;
    }

    if (sysVal <= 0 || diaVal <= 0) {
      setMessage({ type: "error", text: "ความดันต้องเป็นค่าบวกนะคะ 😅" });
      setTimeout(() => setMessage({ type: "", text: "" }), 3000);
      return;
    }

    if (sysVal > 300 || diaVal > 200) {
      setMessage({ type: "error", text: "ตัวเลขดูแปลกๆ ลองเช็คอีกทีน้า 🧐" });
      setTimeout(() => setMessage({ type: "", text: "" }), 3000);
      return;
    }

    try {
      const response = await fetch(`${BACKEND_API_URL}/api/submit-pressure`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: profile.id, systolic: sysVal, diastolic: diaVal, feeling: feeling || null,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setMessage({ type: "success", text: "บันทึกเรียบร้อย เก่งมากเลย! 💚" });
        setSystolic(""); setDiastolic(""); setFeeling("");
        setHistory((prev) => [data.newEntry, ...prev.filter((item) => item.id !== data.newEntry.id)]);
        fetchStatsOnly();
        setTimeout(() => setMessage({ type: "", text: "" }), 3000);
      } else {
        setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการบันทึก" });
      }
    } catch (err) { setMessage({ type: "error", text: "บันทึกไม่ได้ เช็คเน็ตนิดนึงน้า 📶" }); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("ลบอันนี้ทิ้งใช่ไหมคะ? 🗑️")) return;
    try {
      const response = await fetch(`${BACKEND_API_URL}/api/pressures/${id}`, { method: "DELETE" });
      if (response.ok) {
        setHistory((prev) => prev.filter((item) => item.id !== id));
        fetchStatsOnly();
      }
    } catch (err) { alert("ลบข้อมูลไม่ได้ค่ะ"); }
  };

  // ใช้ useMemo ป้องกันการ reverse และคำนวณกราฟใหม่ทุกครั้งที่ UI มีการ re-render (เช่น ตอนพิมพ์ตัวเลข)
  const chartData = useMemo(() => {
    return [...history].map((item) => ({ ...item, date: item.date })).reverse();
  }, [history]);

  return (
    <div className="min-h-screen bg-polka font-Kanit pb-10">
      <GlobalStyles />
      
      {/* 🌿 Header แบบมินิมอล */}
      <div className="bg-white/80 backdrop-blur-md p-4 shadow-sm sticky top-0 z-20 flex justify-between items-center rounded-b-[2rem] border-b border-emerald-50">
        <div className="flex items-center gap-3">
          <div className="text-3xl bg-emerald-100 rounded-full w-12 h-12 flex items-center justify-center border-2 border-white shadow-sm">
            {profile.emoji}
          </div>
          <div>
            <div className="text-xs text-emerald-500 font-bold">สวัสดีจ้า 🍵</div>
            <div className="text-xl font-bold text-gray-700">{profile.name}</div>
          </div>
        </div>
        <button onClick={onLogout} className="w-10 h-10 bg-emerald-50 hover:bg-rose-50 text-emerald-600 hover:text-rose-500 rounded-full flex items-center justify-center transition-colors font-bold shadow-inner">
          ✕
        </button>
      </div>

      <div className="max-w-xl mx-auto p-4 mt-2">
        <StatsDisplay stats={stats} isLoading={isStatsLoading} />

        {/* 📝 Form Section */}
        <div className="bg-white p-6 sm:p-8 rounded-[2.5rem] shadow-lg shadow-emerald-100/40 border-4 border-white mb-6 relative">
          <div className="absolute -top-4 -right-2 text-4xl transform rotate-12">🪴</div>
          <h2 className="text-2xl font-bold text-gray-700 mb-6 flex items-center gap-2">
            บันทึกของวันนี้ 📝
          </h2>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-base font-bold text-emerald-600 mb-2 pl-2">ตัวบน (SYS)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="เช่น 120"
                  value={systolic}
                  onChange={(e) => setSystolic(e.target.value)}
                  className="w-full p-4 bg-emerald-50/50 border-2 border-emerald-100 rounded-[2rem] focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100 text-center text-4xl font-black text-gray-700 transition-all placeholder-emerald-200"
                />
              </div>
              <div>
                <label className="block text-base font-bold text-emerald-600 mb-2 pl-2">ตัวล่าง (DIA)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="เช่น 80"
                  value={diastolic}
                  onChange={(e) => setDiastolic(e.target.value)}
                  className="w-full p-4 bg-emerald-50/50 border-2 border-emerald-100 rounded-[2rem] focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100 text-center text-4xl font-black text-gray-700 transition-all placeholder-emerald-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-base font-bold text-emerald-600 mb-2 pl-2">ความรู้สึกวันนี้เป็นไงบ้าง?</label>
              <select
                value={feeling}
                onChange={(e) => setFeeling(e.target.value)}
                className="w-full p-4 bg-emerald-50/50 border-2 border-emerald-100 rounded-[2rem] text-lg font-medium text-gray-600 focus:border-emerald-400 focus:bg-white appearance-none"
              >
                <option value="">-- กดเพื่อเลือกอาการ --</option>
                <option value="สดชื่น">🥰 สดชื่น อารมณ์ดี</option>
                <option value="ปกติ">🙂 ปกติดีจ้า</option>
                <option value="ปวดหัว">🤕 ปวดหัว มึนๆ</option>
                <option value="อ่อนเพลีย">🫠 อ่อนเพลีย อยากพัก</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full bg-emerald-400 text-white py-4 rounded-[2rem] hover:bg-emerald-500 active:scale-95 transition-all font-bold text-2xl shadow-lg shadow-emerald-200"
            >
              บันทึกเลย! ✨
            </button>
          </form>

          {message.text && (
            <div className={`mt-6 p-4 rounded-[1.5rem] text-lg text-center font-bold animate-bounce ${
              message.type === "success" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
            }`}>
              {message.text}
            </div>
          )}
        </div>

        {/* 📈 Chart Section (กราฟสีพาสเทล) */}
        {history.length > 0 && (
          <div className="bg-white p-6 rounded-[2.5rem] shadow-sm border-4 border-white mb-6">
            <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
              <span className="text-2xl">🎢</span> เส้นทางความดัน
            </h2>
            <div className="h-48 w-full bg-gray-50/50 rounded-2xl p-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="date" hide={true} />
                  <YAxis domain={[60, 180]} width={30} fontSize={12} stroke="#9ca3af" axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: '16px', borderRadius: '16px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  <Line type="monotone" dataKey="systolic" stroke="#f43f5e" strokeWidth={4} dot={{ r: 4, fill: '#f43f5e', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="diastolic" stroke="#10b981" strokeWidth={4} dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-3 text-sm font-bold">
              <span className="text-rose-500 bg-rose-50 px-3 py-1 rounded-full">● ค่าบน</span>
              <span className="text-emerald-500 bg-emerald-50 px-3 py-1 rounded-full">● ค่าล่าง</span>
            </div>
          </div>
        )}

        {/* 📜 History List */}
        <div>
          <h2 className="text-xl font-bold text-gray-700 mb-4 px-2 flex items-center gap-2">
            🗂️ ประวัติที่จดไว้
          </h2>
          {history.length > 0 ? (
            <ul className="space-y-4">
              {history.map((item) => (
                <li key={item.id} className="bg-white p-4 rounded-[2rem] shadow-sm border-4 border-white flex justify-between items-center hover:border-emerald-100 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="bg-emerald-50 px-3 py-2 rounded-2xl text-center min-w-[60px]">
                      <div className="text-xs text-emerald-500 font-bold">{item.date.split(' ')[0]}</div>
                      <div className="text-sm font-bold text-gray-600">{item.date.split(' ')[1].slice(0, 5)}</div>
                    </div>
                    <div>
                      <div className="text-2xl font-black text-gray-700 tracking-tight">
                        <span className={item.systolic > 130 ? "text-rose-500" : ""}>{item.systolic}</span>
                        <span className="text-gray-300 mx-1 font-light">/</span>
                        <span className={item.diastolic > 85 ? "text-rose-500" : ""}>{item.diastolic}</span>
                      </div>
                      {item.feeling && <div className="text-sm text-gray-400 font-medium mt-0.5">รู้สึก: {item.feeling}</div>}
                    </div>
                  </div>
                  <button onClick={() => handleDelete(item.id)} className="w-10 h-10 flex items-center justify-center rounded-full bg-rose-50 text-rose-400 hover:bg-rose-500 hover:text-white transition-all text-xl">
                    🗑️
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-center py-12 bg-white rounded-[2.5rem] border-4 border-dashed border-emerald-100">
              <div className="text-4xl mb-2 opacity-50">🍃</div>
              <p className="text-emerald-400 font-medium text-lg">สมุดยังว่างอยู่เลย</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- 🚀 Main App ---
function CuteHealthApp() {
  const [loggedInProfile, setLoggedInProfile] = useState(null);
  const [backendStatus, setBackendStatus] = useState("checking");
  const BACKEND_API_URL = import.meta.env.VITE_API_URL || "https://pmi-project.onrender.com";

  const checkBackendStatus = async () => {
    setBackendStatus("checking");
    try {
      const response = await fetch(BACKEND_API_URL + "/");
      if (!response.ok) throw new Error("Backend not healthy");
      setBackendStatus("ready");
    } catch (err) { setBackendStatus("error"); }
  };

  useEffect(() => { checkBackendStatus(); }, []);

  useEffect(() => {
    const stored = localStorage.getItem("pmiProfile");
    if (stored) setLoggedInProfile(JSON.parse(stored));
  }, []);

  const handleSelectProfile = (profile) => {
    setLoggedInProfile(profile);
    localStorage.setItem("pmiProfile", JSON.stringify(profile));
  };

  const handleLogout = () => {
    setLoggedInProfile(null);
    localStorage.removeItem("pmiProfile");
  };

  if (backendStatus === "checking") return <BackendLoadingScreen />;
  if (backendStatus === "error") return <BackendErrorScreen onRetry={checkBackendStatus} />;

  return loggedInProfile ? (
    <Dashboard profile={loggedInProfile} onLogout={handleLogout} />
  ) : (
    <ProfileSelection onSelectProfile={handleSelectProfile} />
  );
}

export default CuteHealthApp;