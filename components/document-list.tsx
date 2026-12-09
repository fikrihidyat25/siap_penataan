"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DocumentTable } from "@/components/document-table";
import { DocumentUpload } from "@/components/document-upload";
import { useWorkspaceUser } from "@/components/workspace";
import {
  listDocuments,
  PAGE_SIZE,
  type DocumentRecord,
  type DocumentStatus,
} from "@/lib/documents";

type Props = {
  status: DocumentStatus;
  query?: string;
  recent?: boolean;
  openUpload?: boolean;
  folderId?: string;
  onFolderChanged?: () => void;
};
type Result = {
  key: string;
  documents: DocumentRecord[];
  count: number;
  failed: boolean;
};

export function DocumentList({
  status,
  query = "",
  recent = false,
  openUpload = false,
  folderId,
  onFolderChanged,
}: Props) {
  const user = useWorkspaceUser();
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const pageSize = recent ? 5 : PAGE_SIZE;
  const key = JSON.stringify([
    user.id,
    status,
    query,
    page,
    pageSize,
    revision,
    folderId,
  ]);
  const refresh = () => setRevision((value) => value + 1);

  useEffect(() => {
    let active = true;
    listDocuments(status, query, page, pageSize, folderId)
      .then(({ documents, count }) => {
        if (!active) return;
        const last = Math.max(0, Math.ceil(count / pageSize) - 1);
        if (page > last) setPage(last);
        else setResult({ key, documents, count, failed: false });
      })
      .catch(() => {
        if (active) setResult({ key, documents: [], count: 0, failed: true });
      });
    return () => {
      active = false;
    };
  }, [key, page, pageSize, query, status, folderId]);

  const current = result?.key === key ? result : null;
  const section = status === "archived" ? "/arsip" : "/dokumen";
  return (
    <>
      {status === "active" && !recent && (
        <DocumentUpload
          userId={user.id}
          folderId={folderId}
          initiallyOpen={openUpload}
          onUploaded={() => {
            setPage(0);
            refresh();
            onFolderChanged?.();
          }}
        />
      )}
      {query && (
        <p className="mt-5 break-words text-sm">
          Hasil pencarian “{query}”{" "}
          <Link className="action-link ml-2" href={section}>
            Hapus pencarian
          </Link>
        </p>
      )}
      {current?.failed ? (
        <div role="alert" className="notice mt-4">
          Daftar dokumen gagal dimuat.{" "}
          <button className="action-link ml-2" onClick={refresh}>
            Coba lagi
          </button>
        </div>
      ) : (
        <DocumentTable
          documents={current?.documents ?? []}
          loading={!current}
          status={status}
          filtered={Boolean(query)}
          currentUserId={user.id}
          onChanged={() => {
            refresh();
            onFolderChanged?.();
          }}
        />
      )}
      {!recent && current && !current.failed && current.count > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-muted">
            {page * pageSize + 1}–{page * pageSize + current.documents.length}{" "}
            dari {current.count} dokumen
          </span>
          {current.count > pageSize && (
            <div className="flex gap-2">
              <button
                className="button-secondary"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Sebelumnya
              </button>
              <button
                className="button-secondary"
                disabled={(page + 1) * pageSize >= current.count}
                onClick={() => setPage(page + 1)}
              >
                Berikutnya
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
