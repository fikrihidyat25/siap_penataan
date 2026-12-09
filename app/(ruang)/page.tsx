import Link from "next/link";
import { LetterList } from "@/components/letter-list";
import { WorkActivity, StageCount } from "@/components/work-activity";
import {
  ArrowRight,
  ChevronDown,
  ClipboardList,
  HardHat,
  ReceiptText,
  Upload,
} from "lucide-react";
import { DocumentList } from "@/components/document-list";
import { packageListUrl } from "@/lib/packages";

export const metadata = { title: "Beranda · SIAP Penataan" };

const stages = [
  {
    name: "Perencanaan",
    icon: ClipboardList,
    summary: "Usulan dan dokumen rencana paket.",
    detail:
      "Folder standar paket mencakup Usulan, Data Survey, Dokumen, RAB, Gambar, RKS, dan EE.",
  },
  {
    name: "Pelaksanaan",
    icon: HardHat,
    summary: "Paket pekerjaan APBD dan APBD-P.",
    detail: "Paket pelaksanaan dikelompokkan menurut sumber anggaran.",
  },
  {
    name: "Pencairan",
    icon: ReceiptText,
    summary: "Pengajuan dan berkas pendukung.",
    detail:
      "Pengajuan pencairan menghubungkan paket, berkas pendukung, dan progres persetujuan.",
  },
] as const;

export default function Dashboard() {
  return (
    <>
      <div className="page-heading">
        <h1>Beranda</h1>
        <Link
          className="button-primary inline-flex items-center gap-2"
          href="/dokumen?unggah=1"
        >
          <Upload size={16} aria-hidden="true" />
          Unggah dokumen
        </Link>
      </div>
      <section aria-labelledby="tahap-title">
        <h2 id="tahap-title" className="section-title">
          Tahap pekerjaan
        </h2>
        <p className="section-note">
          Pilih tahap untuk membuka daftar paket pekerjaan.
        </p>
        <div className="stage-grid">
          {stages.map(({ name, icon: Icon, summary, detail }) => (
            <details key={name} className="stage">
              <summary aria-label={`Rincian tahap ${name}`}>
                <span className="stage-icon">
                  <Icon size={23} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span className="stage-name">
                  {name}
                  <ChevronDown size={17} aria-hidden="true" />
                </span>
                <span className="stage-summary">{summary}</span>
                <StageCount stage={name} />
              </summary>
              <div className="stage-detail">
                <p>{detail}</p>
                <div className="mt-2 flex flex-wrap gap-4">
                  {name === "Pelaksanaan" ? (
                    (["APBD", "APBD-P"] as const).map((group) => (
                      <Link
                        key={group}
                        className="action-link"
                        href={packageListUrl(name, group)}
                      >
                        {group}
                      </Link>
                    ))
                  ) : (
                    <Link className="action-link" href={packageListUrl(name)}>
                      Lihat paket {name.toLowerCase()}
                    </Link>
                  )}
                </div>
              </div>
            </details>
          ))}
        </div>
      </section>
      <div className="mt-8 grid gap-5 xl:grid-cols-2">
        <section>
          <h2 className="section-title mb-3">Surat menunggu tindakan Anda</h2>
          <LetterList inbox />
        </section>
        <section>
          <h2 className="section-title mb-3">Aktivitas terbaru</h2>
          <WorkActivity />
        </section>
      </div>
      <section aria-labelledby="recent-title" className="mt-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="recent-title" className="section-title">
            Dokumen aktif terbaru
          </h2>
          <Link
            className="action-link inline-flex items-center gap-2"
            href="/dokumen"
          >
            Lihat semua dokumen <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <DocumentList status="active" recent />
      </section>
    </>
  );
}
