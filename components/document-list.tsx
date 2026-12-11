"use client";

import { useEffect, useState } from "react";
import { notifyDataChange, useDataRevision } from "./use-data-revision";
import Link from "next/link";
import { DocumentTable } from "@/components/document-table";
import { DocumentUpload } from "@/components/document-upload";
import { useWorkspaceUser, useWorkspaceAdmin } from "@/components/workspace";
import {
  listDocuments,
  PAGE_SIZE,
  type DocumentRecord,
  type DocumentStatus,
} from "@/lib/documents";

type Props = {
  status: DocumentStatus;
  query?: string;
  openUpload?: boolean;
  folderId?: string;
  archiveFolderId?: string | null;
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
  openUpload = false,
  folderId,
  archiveFolderId,
}: Props) {
  const sharedRevision = useDataRevision();
  const admin = useWorkspaceAdmin();
  const user = useWorkspaceUser();
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [notice, setNotice] = useState("");
  const key = JSON.stringify([
    user.id,
    status,
    query,
    page,
    revision,
    sharedRevision,
    folderId,
    archiveFolderId,
  ]);
  const refresh = () => setRevision((value) => value + 1);

  useEffect(() => {
    let active = true;
    listDocuments(status, query, page, PAGE_SIZE, folderId, archiveFolderId)
      .then(({ documents, count }) => {
        if (!active) return;
        const last = Math.max(0, Math.ceil(count / PAGE_SIZE) - 1);
        if (page > last) setPage(last);
        else setResult({ key, documents, count, failed: false });
      })
      .catch(() => {
        if (active) setResult({ key, documents: [], count: 0, failed: true });
      });
    return () => {
      active = false;
    };
  }, [key, page, query, status, folderId, archiveFolderId]);

  const current = result?.key === key ? result : null;
  const section = status === "archived" ? "/arsip" : "/dokumen";
  return (
    <>
      {(status === "active" || (admin && archiveFolderId)) && (
        <DocumentUpload
          userId={user.id}
          archiveFolderId={archiveFolderId ?? undefined}
          folderId={folderId}
          initiallyOpen={openUpload}
          onUploaded={() => {
            setPage(0);
            notifyDataChange();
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
      <p role="status" className="mt-3 text-sm text-success empty:hidden">
        {notice}
      </p>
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
          onChanged={(message) => {
            setNotice(message ?? "");
            notifyDataChange();
          }}
        />
      )}
      {current && !current.failed && current.count > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-muted">
            {page * PAGE_SIZE + 1}–{page * PAGE_SIZE + current.documents.length}{" "}
            dari {current.count} dokumen
          </span>
          {current.count > PAGE_SIZE && (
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
                disabled={(page + 1) * PAGE_SIZE >= current.count}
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
