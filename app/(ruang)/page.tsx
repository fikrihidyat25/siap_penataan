import Link from "next/link";
import { PackageCount } from "@/components/work-activity";
import { ArrowRight, ClipboardList, HardHat, ReceiptText } from "lucide-react";
import { packageListUrl } from "@/lib/packages";

export const metadata = { title: "Beranda · SIAP Penataan" };

const stages = [
  {
    name: "Perencanaan",
    icon: ClipboardList,
    summary: "Usulan dan dokumen rencana paket.",
  },
  {
    name: "Pelaksanaan",
    icon: HardHat,
    summary: "Paket pekerjaan APBD dan APBD-P.",
  },
  {
    name: "Pencairan",
    icon: ReceiptText,
    summary: "Pengajuan dan berkas pendukung.",
  },
] as const;

export default function Dashboard() {
  return (
    <>
      <div className="page-heading">
        <h1>Beranda</h1>
      </div>
      <nav aria-labelledby="tahap-title">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 id="tahap-title" className="section-title">
            Tahap pekerjaan
          </h2>
          <PackageCount />
        </div>
        <div className="stage-grid">
          {stages.map(({ name, icon: Icon, summary }) => (
            <Link
              key={name}
              className="stage"
              href={packageListUrl(name)}
              aria-labelledby={`tahap-${name}`}
              aria-describedby={`ringkasan-${name}`}
            >
              <span className="stage-icon">
                <Icon size={23} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <span id={`tahap-${name}`} className="stage-name">
                {name}
                <ArrowRight size={17} aria-hidden="true" />
              </span>
              <span id={`ringkasan-${name}`} className="stage-summary">
                {summary}
              </span>
            </Link>
          ))}
        </div>
      </nav>
      <nav
        aria-label="Tindak lanjut"
        className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-3 text-sm"
      >
        <Link className="action-link py-2" href="/surat?daftar=tindakan">
          Surat menunggu tindakan Anda
        </Link>
        <Link className="action-link py-2" href="/aktivitas">
          Aktivitas terbaru
        </Link>
      </nav>
    </>
  );
}
