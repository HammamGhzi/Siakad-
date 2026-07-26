import { useEffect, useState } from "react";
import Logo from "../assets/Logo.png";

export default function SplashScreen({ onDone }) {
  // fase: "enter" → logo muncul, "hold" → diam sebentar, "exit" → fade out
  const [fase, setFase] = useState("enter");

  useEffect(() => {
    // 1) setelah logo muncul (700ms), tahan sebentar
    const t1 = setTimeout(() => setFase("hold"), 700);
    // 2) mulai fade-out
    const t2 = setTimeout(() => setFase("exit"), 1800);
    // 3) panggil onDone setelah animasi keluar selesai
    const t3 = setTimeout(() => onDone(), 2500);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onDone]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #064e3b 0%, #065f46 50%, #047857 100%)",
        transition: "opacity 0.6s ease",
        opacity: fase === "exit" ? 0 : 1,
      }}
    >
      {/* Lingkaran dekorasi belakang */}
      <div
        style={{
          position: "absolute",
          width: 400,
          height: 400,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.04)",
          top: -80,
          right: -80,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 300,
          height: 300,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.04)",
          bottom: -60,
          left: -60,
        }}
      />

      {/* Konten tengah */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 24,
          animation: fase === "enter" ? "splashFadeUp 0.7s ease forwards" : "none",
        }}
      >
        {/* Logo bulat */}
        <img
          src={Logo}
          alt="Logo"
          style={{
            width: 120,
            height: 120,
            borderRadius: "50%",
            objectFit: "cover",
            boxShadow: "0 8px 32px rgba(0,0,0,0.35)",
            border: "4px solid rgba(255,255,255,0.3)",
          }}
        />

        {/* Nama aplikasi */}
        <div style={{ textAlign: "center" }}>
          <h1
            style={{
              color: "white",
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "0.05em",
              margin: 0,
              fontFamily: "sans-serif",
            }}
          >
            SIAKAD
          </h1>
          <p
            style={{
              color: "rgba(167,243,208,1)",
              fontSize: 13,
              margin: "4px 0 0",
              letterSpacing: "0.15em",
              textTransform: "uppercase",
              fontFamily: "sans-serif",
            }}
          >
            Sistem Informasi Akademik
          </p>
        </div>

        {/* Loading dots */}
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "rgba(167,243,208,0.8)",
                animation: `splashDot 1.2s ease-in-out ${i * 0.2}s infinite`,
              }}
            />
          ))}
        </div>
      </div>

      {/* CSS keyframes inline */}
      <style>{`
        @keyframes splashFadeUp {
          from { opacity: 0; transform: translateY(24px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes splashDot {
          0%, 80%, 100% { transform: scale(0.7); opacity: 0.4; }
          40%            { transform: scale(1.1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
