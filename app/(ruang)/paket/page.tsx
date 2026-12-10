import { PackageList } from "@/components/package-list";
import { readPackageMenu, type PackageFilters } from "@/lib/packages";
export const metadata = { title: "Paket pekerjaan · SIAP Penataan" };

export default async function Packages({ searchParams }: PageProps<"/paket">) {
  const params = await searchParams;
  const field = (key: string) =>
    typeof params[key] === "string" ? params[key].trim() : "";
  const menu = readPackageMenu(params.tahap, params.anggaran) ?? {
    stage: "Perencanaan",
    budget: null,
  };
  const filters: PackageFilters = {
    completeness: menu.stage === "Perencanaan" ? field("folder") : "",
    ...menu,
    query: field("q").slice(0, 200),
    status: field("status").slice(0, 100),
    year: /^\d{4}$/.test(field("tahun")) ? Number(field("tahun")) : null,
    page: Math.max(
      1,
      Math.min(1000000, Number.parseInt(field("hal"), 10) || 1),
    ),
  };
  return <PackageList key={JSON.stringify(filters)} filters={filters} />;
}
