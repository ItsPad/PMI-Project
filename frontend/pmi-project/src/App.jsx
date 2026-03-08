import React, { useState, useEffect } from "react";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// --- 🌐 Global Styles ---
const GlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Kanit:wght@300;400;500;600&display=swap');
    .font-Kanit { font-family: 'Kanit', sans-serif; }
    
    /* ซ่อนลูกศรขึ้นลงในช่อง input number เพื่อความสะอาดตา */
    input[type=number]::-webkit-inner-spin-button, 
    input[type=number]::-webkit-outer-spin-button { 
      -webkit-appearance: none; 
      margin: 0; 
    }
  `}</style>
);

// --- ⏳ Loading Screen (ธีมสุขภาพ) ---
const BackendLoadingScreen = () => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-blue-50 text-blue-900 p-4 font-Kanit">
    <GlobalStyles />
    <div className="bg-white p-10 rounded-3xl shadow-xl border border-blue-100 text-center max-w-sm w-full">
      <div className="text-7xl mb-6 animate-pulse">🩺</div>
      <div className="w-16 h-16 border-4 border-blue-100 border-t-blue-500 rounded-full animate-spin mx-auto mb-6"></div>
      <h1 className="text-2xl font-bold mb-2">กำลังเตรียมข้อมูล...</h1>
      <p className="text-gray-500 text-lg">โปรดรอสักครู่</p>
    </div>
  </div>
);

// --- ❌ Error Screen ---
const BackendErrorScreen = ({ onRetry }) => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-red-50 text-gray-800 p-4 font-Kanit">
    <GlobalStyles />
    <div className="bg-white p-10 rounded-3xl shadow-xl text-center max-w-sm w-full border border-red-200">
      <div className="text-7xl mb-4">📶</div>
      <h1 className="text-3xl font-bold mb-2 text-red-600">เชื่อมต่อไม่ได้</h1>
      <p className="text-gray-600 mb-8 text-lg">
        รบกวนตรวจสอบอินเทอร์เน็ต
        <br />
        แล้วลองใหม่อีกครั้งนะครับ
      </p>
      <button
        onClick={onRetry}
        className="w-full py-4 bg-red-500 hover:bg-red-600 text-white rounded-2xl font-bold text-xl shadow-lg active:scale-95 transition-all"
      >
        ลองใหม่อีกครั้ง
      </button>
    </div>
  </div>
);

// --- 👥 Profile Selection ---
const ProfileSelection = ({ onSelectProfile }) => {
  const profiles = [
    { id: "Pad", name: "ปัด", emoji: "👨🏻", role: "ลูกชาย" },
    { id: "Mom", name: "คุณแม่", emoji: "👩🏻‍🦳", role: "ผู้ใช้งานหลัก" },
    { id: "Dad", name: "คุณพ่อ", emoji: "👨🏻‍🦳", role: "ผู้ใช้งาน" },
  ];

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100 text-gray-800 p-4 font-Kanit">
      <GlobalStyles />
      <div className="w-full max-w-md">
        <h1 className="text-4xl font-bold mb-2 text-blue-700 text-center">
          สมุดบันทึกความดัน
        </h1>
        <h2 className="text-xl mb-8 text-gray-600 text-center">
          เลือกผู้ใช้งานเพื่อเริ่มต้น
        </h2>

        <div className="flex flex-col gap-4">
          {profiles.map((profile) => (
            <button
              key={profile.id}
              onClick={() => onSelectProfile(profile)}
              className="flex items-center p-4 bg-white rounded-2xl shadow-sm hover:shadow-md border-2 border-transparent hover:border-blue-400 transition-all active:bg-blue-50 text-left"
            >
              <div className="text-5xl bg-blue-50 w-20 h-20 rounded-full flex items-center justify-center mr-4 shrink-0">
                {profile.emoji}
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-800">
                  {profile.name}
                </div>
                <div className="text-lg text-gray-500">{profile.role}</div>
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
  const cardStyle =
    "mb-6 p-6 bg-white border border-gray-200 rounded-3xl text-center shadow-sm";

  if (isLoading) {
    return (
      <div className={cardStyle}>
        <p className="text-xl text-gray-500 animate-pulse">
          กำลังคำนวณค่าเฉลี่ย...
        </p>
      </div>
    );
  }

  if (stats.count === 0) {
    return (
      <div className={cardStyle}>
        <div className="text-4xl mb-2">📝</div>
        <p className="text-xl text-gray-600">
          ยังไม่มีข้อมูลของวันนี้ เริ่มบันทึกได้เลยครับ
        </p>
      </div>
    );
  }

  let colorClass = "text-green-600";
  let bgBadge = "bg-green-100";
  let icon = "✅";

  if (stats.assessment.includes("สูง")) {
    colorClass = "text-red-600";
    bgBadge = "bg-red-100";
    icon = "⚠️";
  } else if (stats.assessment.includes("ต่ำ")) {
    colorClass = "text-blue-600";
    bgBadge = "bg-blue-100";
    icon = "🔽";
  }

  return (
    <div className={cardStyle}>
      <h2 className="text-gray-500 text-lg mb-2">ค่าเฉลี่ยความดันล่าสุด</h2>
      <div className="flex items-baseline justify-center gap-2 mb-4">
        <span className={`text-6xl font-bold ${colorClass}`}>
          {stats.avgSys}
        </span>
        <span className="text-4xl text-gray-400">/</span>
        <span className={`text-6xl font-bold ${colorClass}`}>
          {stats.avgDia}
        </span>
      </div>
      <div
        className={`inline-flex items-center gap-2 px-6 py-3 rounded-full ${bgBadge} ${colorClass} font-bold text-xl`}
      >
        <span>{icon}</span>
        <span>{stats.assessment}</span>
      </div>
    </div>
  );
};

const getPressureAssessment = (sys, dia) => {
  if (sys === 0 || dia === 0) return "";
  if (sys < 90 || dia < 60) return "ความดันต่ำ";
  if (sys > 140 || dia > 90) return "ความดันสูง (ควรพักผ่อน)";
  if (sys >= 130 || dia >= 85) return "เริ่มสูง (คอยเฝ้าระวัง)";
  return "ความดันปกติ";
};

// --- 📋 Dashboard ---
const Dashboard = ({ profile, onLogout }) => {
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [feeling, setFeeling] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    avgSys: 0,
    avgDia: 0,
    count: 0,
    assessment: "",
  });
  const [isStatsLoading, setIsStatsLoading] = useState(true);

  const BACKEND_API_URL = "https://pmi-project.onrender.com";

  const fetchStats = async () => {
    /* Logic เดิม */
    setIsStatsLoading(true);
    try {
      const response = await fetch(
        `${BACKEND_API_URL}/api/stats/${profile.id}`,
      );
      if (!response.ok) throw new Error("Failed to fetch stats");
      const data = await response.json();
      setStats({
        avgSys: data.avgSys,
        avgDia: data.avgDia,
        count: data.count,
        assessment: getPressureAssessment(data.avgSys, data.avgDia),
      });
    } catch (error) {
      console.error(error);
    } finally {
      setIsStatsLoading(false);
    }
  };

  const fetchHistory = async () => {
    /* Logic เดิม */
    setIsLoading(true);
    setMessage({ type: "", text: "" });
    try {
      const response = await fetch(
        `${BACKEND_API_URL}/api/pressures/${profile.id}`,
      );
      if (!response.ok) throw new Error("Error");
      const data = await response.json();
      setHistory(data);
    } catch (error) {
      setMessage({ type: "error", text: "ดึงข้อมูลไม่ได้ ลองใหม่อีกครั้ง" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
    fetchStats();
  }, [profile.id]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!systolic || !diastolic) {
      setMessage({
        type: "error",
        text: "กรุณากรอกตัวเลขให้ครบทั้งสองช่องครับ",
      });
      setTimeout(() => setMessage({ type: "", text: "" }), 3000);
      return;
    }
    try {
      const response = await fetch(`${BACKEND_API_URL}/api/submit-pressure`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: profile.id,
          systolic: parseInt(systolic),
          diastolic: parseInt(diastolic),
          feeling: feeling || null,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setMessage({ type: "success", text: "บันทึกข้อมูลเรียบร้อยแล้วครับ" });
        setSystolic("");
        setDiastolic("");
        setFeeling("");
        setHistory((prev) => [
          data.newEntry,
          ...prev.filter((item) => item.id !== data.newEntry.id),
        ]);
        fetchStats();
        setTimeout(() => setMessage({ type: "", text: "" }), 3000);
      } else {
        setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการบันทึก" });
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: "บันทึกไม่ได้ ตรวจสอบอินเทอร์เน็ตครับ",
      });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("ต้องการลบข้อมูลนี้ใช่ไหมครับ?")) return;
    try {
      const response = await fetch(`${BACKEND_API_URL}/api/pressures/${id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setHistory((prev) => prev.filter((item) => item.id !== id));
        fetchStats();
      }
    } catch (err) {
      alert("ลบข้อมูลไม่ได้ครับ");
    }
  };

  const chartData = [...history]
    .map((item) => ({ ...item, date: item.date }))
    .reverse();

  return (
    <div className="min-h-screen bg-slate-50 font-Kanit pb-10">
      <GlobalStyles />

      {/* 🟢 Header */}
      <div className="bg-blue-600 text-white p-4 shadow-md sticky top-0 z-20 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="text-3xl bg-white text-blue-600 rounded-full w-12 h-12 flex items-center justify-center">
            {profile.emoji}
          </div>
          <div>
            <div className="text-sm opacity-80">ผู้ใช้งานปัจจุบัน</div>
            <div className="text-xl font-bold">{profile.name}</div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="px-4 py-2 bg-blue-700 hover:bg-blue-800 rounded-xl text-lg transition-colors"
        >
          เปลี่ยนผู้ใช้
        </button>
      </div>

      <div className="max-w-xl mx-auto p-4 mt-4">
        <StatsDisplay stats={stats} isLoading={isStatsLoading} />

        {/* 📝 Form Section */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-200 mb-6">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
            <span className="text-blue-500">➕</span> เพิ่มข้อมูลวันนี้
          </h2>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-lg font-bold text-gray-700 mb-2">
                  ค่าบน (SYS)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="เช่น 120"
                  value={systolic}
                  onChange={(e) => setSystolic(e.target.value)}
                  className="w-full p-4 border-2 border-gray-300 rounded-2xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 text-center text-4xl font-bold text-gray-800"
                />
              </div>
              <div>
                <label className="block text-lg font-bold text-gray-700 mb-2">
                  ค่าล่าง (DIA)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="เช่น 80"
                  value={diastolic}
                  onChange={(e) => setDiastolic(e.target.value)}
                  className="w-full p-4 border-2 border-gray-300 rounded-2xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 text-center text-4xl font-bold text-gray-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-lg font-bold text-gray-700 mb-2">
                อาการเบื้องต้น (ถ้ามี)
              </label>
              <select
                value={feeling}
                onChange={(e) => setFeeling(e.target.value)}
                className="w-full p-4 border-2 border-gray-300 rounded-2xl text-xl text-gray-700 focus:border-blue-500 bg-white"
              >
                <option value="">-- เลือกอาการ --</option>
                <option value="ปกติ">😊 ปกติดี</option>
                <option value="ปวดหัว">🤕 ปวดหัว / มึนงง</option>
                <option value="ใจสั่น">💓 อ่อนเพลีย / ใจสั่น</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-4 rounded-2xl hover:bg-blue-700 active:bg-blue-800 transition-all font-bold text-2xl shadow-lg"
            >
              บันทึกข้อมูล
            </button>
          </form>

          {message.text && (
            <div
              className={`mt-6 p-4 rounded-2xl text-xl text-center font-bold ${
                message.type === "success"
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {message.text}
            </div>
          )}
        </div>

        {/* 📈 Chart Section */}
        {history.length > 0 && (
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-200 mb-6">
            <h2 className="text-xl font-bold text-gray-800 mb-4">
              กราฟความดันย้อนหลัง
            </h2>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e5e7eb"
                  />
                  <XAxis dataKey="date" hide={true} />
                  <YAxis
                    domain={[60, 180]}
                    width={30}
                    fontSize={14}
                    stroke="#9ca3af"
                  />
                  <Tooltip
                    contentStyle={{ fontSize: "18px", borderRadius: "12px" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="systolic"
                    stroke="#ef4444"
                    strokeWidth={4}
                    dot={{ r: 5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="diastolic"
                    stroke="#3b82f6"
                    strokeWidth={4}
                    dot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-2 text-lg">
              <span className="text-red-500 font-bold">● ค่าบน</span>
              <span className="text-blue-500 font-bold">● ค่าล่าง</span>
            </div>
          </div>
        )}

        {/* 📜 History List */}
        <div>
          <h2 className="text-2xl font-bold text-gray-800 mb-4 px-2">
            ประวัติการบันทึก
          </h2>
          {history.length > 0 ? (
            <ul className="space-y-3">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex justify-between items-center"
                >
                  <div className="flex items-center gap-4">
                    <div className="bg-gray-100 px-3 py-2 rounded-xl text-center">
                      <div className="text-sm text-gray-500">
                        {item.date.split(" ")[0]}
                      </div>
                      <div className="text-lg font-bold text-gray-700">
                        {item.date.split(" ")[1].slice(0, 5)}
                      </div>
                    </div>
                    <div>
                      <div className="text-3xl font-bold text-gray-800">
                        <span
                          className={item.systolic > 130 ? "text-red-500" : ""}
                        >
                          {item.systolic}
                        </span>
                        <span className="text-gray-300 mx-1">/</span>
                        <span
                          className={item.diastolic > 85 ? "text-red-500" : ""}
                        >
                          {item.diastolic}
                        </span>
                      </div>
                      {item.feeling && (
                        <div className="text-lg text-gray-500 mt-1">
                          อาการ: {item.feeling}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="w-12 h-12 flex items-center justify-center rounded-xl bg-red-50 text-red-500 hover:bg-red-100 text-xl transition-all"
                  >
                    ลบ
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-center py-10 text-gray-400 text-lg">
              ยังไม่มีข้อมูล
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- 🚀 Main App ---
function HealthTrackApp() {
  const [loggedInProfile, setLoggedInProfile] = useState(null);
  const [backendStatus, setBackendStatus] = useState("checking");
  const BACKEND_API_URL = "https://pmi-project.onrender.com";

  const checkBackendStatus = async () => {
    setBackendStatus("checking");
    try {
      const response = await fetch(BACKEND_API_URL + "/");
      if (!response.ok) throw new Error("Backend not healthy");
      setBackendStatus("ready");
    } catch (err) {
      setBackendStatus("error");
    }
  };

  useEffect(() => {
    checkBackendStatus();
  }, []);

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
  if (backendStatus === "error")
    return <BackendErrorScreen onRetry={checkBackendStatus} />;

  return loggedInProfile ? (
    <Dashboard profile={loggedInProfile} onLogout={handleLogout} />
  ) : (
    <ProfileSelection onSelectProfile={handleSelectProfile} />
  );
}

export default HealthTrackApp;
