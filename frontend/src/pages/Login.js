import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GraduationCap, ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";
import api, { apiError } from "@/lib/api";
import { useAuth, roleHome } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";


import { SiteLogoIcon, SiteName } from "@/components/common/SiteBrand";
import { useSite, assetUrl } from "@/lib/site";

export default function Login() {
  const site = useSite();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const demoTo = useRef(null);

  useEffect(() => {
    if (user && user.role) {
      if (user.status && user.status !== "approved" && user.role !== "admin") navigate("/pending", { replace: true });
      else navigate(demoTo.current || roleHome(user.role), { replace: true });
    }
  }, [user, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      setUser(data);
      toast.success(`Selamat datang, ${data.name}!`);
      if (data.status && data.status !== "approved" && data.role !== "admin") navigate("/pending", { replace: true });
      else navigate(roleHome(data.role), { replace: true });
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    try {
      const { data } = await api.post("/auth/google/session", { token: credentialResponse.credential });
      setUser(data);
      toast.success(`Selamat datang, ${data.name}!`);
      if (data.status && data.status !== "approved" && data.role !== "admin") navigate("/pending", { replace: true });
      else navigate(roleHome(data.role), { replace: true });
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  const demoLogin = async (d) => {
    setEmail(d.email); setPassword(d.pass); setLoading(true); demoTo.current = d.to;
    try {
      const { data } = await api.post("/auth/login", { email: d.email, password: d.pass });
      setUser(data);
      toast.success(`Masuk sebagai ${data.name}`);
      navigate(d.to || roleHome(data.role), { replace: true });
    } catch (err) { toast.error(apiError(err)); } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Brand panel */}
      <div className="hidden lg:flex flex-col justify-between bg-[#0A1128] text-white p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[#0E7490]/30 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-[#C9A227]/20 blur-3xl" />
        {site.login_image_url && <img src={assetUrl(site.login_image_url)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" data-testid="login-side-image" />}
        <Link to="/" className="relative flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-[#0E7490] flex items-center justify-center"><SiteLogoIcon><GraduationCap className="h-5 w-5" /></SiteLogoIcon></div>
          <span className="font-head font-bold text-xl"><SiteName /></span>
        </Link>
        <div className="relative">
          <h2 className="text-4xl font-bold leading-tight">Wujudkan Versi Terbaik Dirimu.</h2>
          <p className="mt-4 text-white/70 max-w-md">Masuk ke portal Anda — Admin, Siswa, Tentor, atau Proktor. Semua terhubung dalam satu sistem yang aman.</p>
          <div className="mt-6 flex items-center gap-2 text-sm text-white/60"><ShieldCheck className="h-4 w-4 text-[#10B981]" /> Autentikasi berbasis peran (RBAC)</div>
        </div>
        <p className="relative text-xs text-white/40">© 2026 <SiteName /></p>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center p-6 sm:p-12 bg-[#EFF6F8]">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="h-9 w-9 rounded-xl bg-[#0E7490] flex items-center justify-center"><SiteLogoIcon><GraduationCap className="h-5 w-5 text-white" /></SiteLogoIcon></div>
            <span className="font-head font-bold text-lg text-[#0A1128]"><SiteName /></span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0A1128]">Masuk ke akun Anda</h1>
          <p className="mt-2 text-sm text-[#475569]">Belum punya akun siswa? <Link to="/register" className="text-[#0E7490] font-semibold hover:underline">Daftar di sini</Link> · <Link to="/register/proktor" className="text-[#10B981] font-semibold hover:underline" data-testid="login-link-proctor">Daftar Proktor</Link> · <Link to="/register/tentor" className="text-[#C9A227] font-semibold hover:underline" data-testid="login-link-tutor">Daftar Tentor</Link></p>

          <form onSubmit={submit} className="mt-8 space-y-4" data-testid="login-form">
            <div>
              <Label className="text-[#0A1128]">Email</Label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className="mt-1.5 h-11" data-testid="login-email" />
            </div>
            <div>
              <Label className="text-[#0A1128]">Kata Sandi</Label>
              <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="mt-1.5 h-11" data-testid="login-password" />
            </div>
            <Button type="submit" disabled={loading} className="w-full h-11 rounded-full bg-[#0E7490] hover:bg-[#0B5C74]" data-testid="login-submit">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Masuk <ArrowRight className="h-4 w-4" /></>}
            </Button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-[#94A3B8]"><div className="flex-1 h-px bg-[#E2E8F0]" />ATAU<div className="flex-1 h-px bg-[#E2E8F0]" /></div>

          <div className="flex justify-center w-full">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => toast.error("Gagal terhubung ke layanan Google")}
              useOneTap
              shape="pill"
              theme="outline"
              width="100%"
            />
          </div>

          <div className="mt-8 rounded-2xl border border-dashed border-[#C7D2FE] bg-white/70 p-4" data-testid="demo-login-box">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">Demo Pemetaan Kesiapan OSN</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" disabled={loading} onClick={() => demoLogin({ email: "siswa@lms.id", pass: "Siswa@12345", to: "/student/readiness" })} className="rounded-full border-[#4F46E5] text-[#4F46E5] hover:bg-[#EEF2FF]" data-testid="demo-login-student">Demo Siswa</Button>
              <Button type="button" variant="outline" disabled={loading} onClick={() => demoLogin({ email: "tutor@lms.id", pass: "Tutor@12345", to: "/tutor/readiness" })} className="rounded-full border-[#059669] text-[#047857] hover:bg-[#ECFDF5]" data-testid="demo-login-coach">Demo Guru Pembina</Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}