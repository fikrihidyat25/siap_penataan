import { WorkActivity } from "@/components/work-activity";

export const metadata = { title: "Aktivitas terbaru · SIAP Penataan" };

export default function ActivityPage() {
  return (
    <>
      <div className="page-heading">
        <h1>Aktivitas terbaru</h1>
      </div>
      <WorkActivity />
    </>
  );
}
