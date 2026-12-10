"use client";

import { useCallback } from "react";
import {
  getPackageFolder,
  packageDetailUrl,
  type PackageMenu,
} from "@/lib/packages";
import { DocumentList } from "./document-list";
import { useLoad } from "./use-load";
import { WorkspaceBreadcrumb } from "./workspace";

export function PackageFolder({
  packageId,
  folderId,
  openUpload,
  menu,
}: {
  packageId: string;
  folderId: string;
  openUpload: boolean;
  menu: PackageMenu | null;
}) {
  const {
    data: folder,
    error,
    reload,
  } = useLoad(
    useCallback(
      () => getPackageFolder(packageId, folderId),
      [packageId, folderId],
    ),
  );
  return (
    <>
      <WorkspaceBreadcrumb
        parent={{
          href: packageDetailUrl(packageId, menu),
          label: folder?.packageName ?? "Detail paket",
        }}
        section={folder?.name ?? "Folder dokumen"}
      />
      {error ? (
        <div role="alert" className="notice">
          Folder gagal dimuat.{" "}
          <button className="action-link" onClick={reload}>
            Coba lagi
          </button>
        </div>
      ) : folder === undefined ? (
        <p role="status">Memuat folder…</p>
      ) : folder === null ? (
        <h1 className="section-title">
          Folder tidak ditemukan atau akses dibatasi.
        </h1>
      ) : (
        <section id="dokumen-folder" aria-labelledby="nama-folder">
          <div className="page-heading">
            <h1 id="nama-folder" className="min-w-0 break-words">
              {folder.name}
            </h1>
          </div>
          <DocumentList
            status="active"
            folderId={folderId}
            openUpload={openUpload}
          />
        </section>
      )}
    </>
  );
}
