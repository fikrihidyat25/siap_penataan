import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import {
  act,
  fileName,
  letterDetail,
  rabBytes,
  start,
  verify,
} from "./data.mjs";
import { detail, errorPage, home, page, verification } from "./page.mjs";

const port = 3181;
const host = "127.0.0.1";
const origin = "http://" + host + ":" + port;
const wifi = process.argv.find((arg) => arg.startsWith("--wifi="))?.slice(7);
if (
  wifi &&
  !(
    isIPv4(wifi) &&
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(wifi) &&
    Object.values(networkInterfaces())
      .flat()
      .some((i) => i.address === wifi)
  )
) {
  throw Error("Alamat Wi-Fi harus berupa IPv4 privat milik komputer ini.");
}
const verificationOrigin = wifi ? "http://" + wifi + ":" + port : origin;
const css = await readFile(new URL("./style.css", import.meta.url));
const bundle = await build({
  entryPoints: [fileURLToPath(new URL("./pdf.mjs", import.meta.url))],
  bundle: true,
  minify: true,
  write: false,
  platform: "browser",
  format: "iife",
  logLevel: "silent",
  define: {
    "process.env.NEXT_PUBLIC_SUPABASE_URL": '""',
    "process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY": '""',
  },
});
const js = bundle.outputFiles[0].contents;
const idPart = "([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})";
const verifyRoute = new RegExp("^/verifikasi/" + idPart + "$");
const letterRoute = new RegExp("^/surat/" + idPart + "(/pdf-data)?$");

function serve(address, readOnly) {
  const authority = address + ":" + port;
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    function send(status, content, type = "text/html; charset=utf-8") {
      res.writeHead(status, { "Content-Type": type });
      res.end(content);
    }
    function redirect(id) {
      res.writeHead(303, { Location: "/surat/" + id });
      res.end();
    }
    try {
      if (req.headers.host !== authority)
        return send(403, "Alamat tidak sesuai.", "text/plain");
      const pathname = new URL(req.url, "http://" + authority).pathname;
      const verificationId = verifyRoute.exec(pathname)?.[1];
      if (req.method === "GET" && pathname === "/style.css")
        return send(200, css, "text/css");
      if (req.method === "GET" && verificationId) {
        const record = await verify(verificationId);
        return send(record ? 200 : 404, verification(record));
      }
      if (readOnly)
        return send(
          404,
          page(
            "Halaman tidak ditemukan",
            "<p>Pindai QR pada PDF simulasi.</p>",
          ),
        );
      if (req.method === "GET" && pathname === "/") return send(200, home());
      if (req.method === "GET" && pathname === "/pdf.js")
        return send(200, js, "application/javascript");
      if (req.method === "GET" && pathname === "/rab.pdf") {
        res.setHeader(
          "Content-Disposition",
          'inline; filename="' + fileName + '"',
        );
        return send(200, rabBytes, "application/pdf");
      }
      const match = letterRoute.exec(pathname);
      if (req.method === "GET" && match) {
        const record = await letterDetail(match[1]);
        if (!record) return send(404, page("Surat tidak ditemukan", ""));
        if (match[2]) {
          if (!record.letter.final_record)
            return send(409, "Surat belum final.", "text/plain");
          return send(
            200,
            JSON.stringify({ letter: record.letter, verificationOrigin }),
            "application/json",
          );
        }
        return send(200, detail(record));
      }
      if (
        req.method === "POST" &&
        (pathname === "/mulai" || (match && !match[2]))
      ) {
        if (req.headers.origin !== origin)
          return send(403, "Gunakan formulir simulasi.", "text/plain");
        if (pathname === "/mulai") return redirect(await start());
        const parts = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 256000)
            return send(413, errorPage("Isi isian terlalu panjang."));
          parts.push(chunk);
        }
        await act(
          match[1],
          new URLSearchParams(Buffer.concat(parts).toString()),
        );
        return redirect(match[1]);
      }
      return send(404, page("Halaman tidak ditemukan", ""));
    } catch (e) {
      return send(400, errorPage(e.message));
    }
  });
  return new Promise((resolve, reject) =>
    server.once("error", reject).listen(port, address, resolve),
  );
}
await serve(host, false);
if (wifi) await serve(wifi, true);
console.log(
  "Simulasi siap di",
  origin,
  "· Alamat verifikasi:",
  verificationOrigin,
);
