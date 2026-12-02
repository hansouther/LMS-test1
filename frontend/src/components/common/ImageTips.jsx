import { Info } from "lucide-react";
import { Switch } from "@/components/ui/switch";

export default function ImageTips({ compress, onCompress }) {
  return (
    <div className="mt-2 rounded-lg border border-[#0E7490]/20 bg-[#F0F9FB] p-3 text-xs text-[#475569]" data-testid="image-tips">
      <label className="flex items-center justify-between gap-3 cursor-pointer">
        <span className="font-semibold text-[#0A1128]">Kompres otomatis (disarankan)</span>
        <Switch checked={compress} onCheckedChange={onCompress} data-testid="image-compress-toggle" />
      </label>
      <p className="mt-1">{compress ? "Gambar diubah ke WEBP (maks 1600 px, kualitas 85): tetap HD & jernih, ukuran file 70–90% lebih kecil." : "Gambar disimpan apa adanya (ukuran file sesuai aslinya)."}</p>
      <p className="mt-2 flex items-start gap-1.5"><Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#0E7490]" />
        <span><b>PNG</b> untuk diagram, grafik, tabel, tulisan & rumus · <b>JPG</b> untuk foto. Lebar ideal <b>800–1600 px</b>; lebih besar tidak menambah kejernihan di layar siswa.</span>
      </p>
    </div>
  );
}
