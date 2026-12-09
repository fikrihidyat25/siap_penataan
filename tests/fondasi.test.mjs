import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import test from "node:test";

const require = createRequire(import.meta.url);

test(
  "Build produksi melayani halaman publik di loopback",
  { timeout: 60000 },
  async (t) => {
    const server = spawn(
      process.execPath,
      [
        require.resolve("next/dist/bin/next"),
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        "0",
      ],
      {
        env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NO_COLOR: "1" },
        stdio: ["ignore", "pipe", "inherit"],
        windowsHide: true,
      },
    );
    const closed = once(server, "close");
    t.after(async () => {
      server.kill();
      await closed;
    });
    t.signal.addEventListener("abort", () => server.kill(), { once: true });

    const lines = createInterface({ input: server.stdout });
    let origin;
    for await (const line of lines) {
      origin = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (origin) break;
    }
    assert.ok(
      origin,
      "Server gagal dimulai. Jalankan npm run build sebelum npm test.",
    );

    const request = (path) =>
      fetch(new URL(path, origin), {
        signal: AbortSignal.timeout(15000),
        redirect: "manual",
      });
    await t.test("Halaman masuk tersedia dalam Bahasa Indonesia", async () => {
      const response = await request("/login");
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.ok(html.includes('lang="id"'));
      assert.ok(html.includes("Masuk ke akun"));
      assert.ok(
        (html.includes('name="email"') && html.includes('type="password"')) ||
          html.includes("Koneksi Supabase belum disiapkan"),
        "Halaman harus menampilkan formulir masuk atau status konfigurasi.",
      );
    });
    await t.test(
      "Permintaan awal tanpa sesi mendapat halaman pemeriksaan akses",
      async () => {
        for (const path of ["/", "/dokumen", "/arsip"]) {
          const response = await request(path);
          assert.equal(response.status, 200, path);
          const html = await response.text();
          assert.ok(
            html.includes("Memeriksa akun") ||
              html.includes("Isi variabel Supabase"),
            path,
          );
          assert.ok(!html.includes("<table"), path);
        }
      },
    );
  },
);
