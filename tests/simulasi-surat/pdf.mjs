import { downloadLetter } from "../../lib/letter-pdf.ts";

const button = document.querySelector("#download");
if (button)
  button.addEventListener("click", async () => {
    button.disabled = true;
    const status = document.querySelector("#pdf-status");
    status.textContent = "Menyiapkan PDF…";
    try {
      const response = await fetch(location.pathname + "/pdf-data");
      if (!response.ok) throw Error("Surat belum dapat diunduh.");
      const { letter, verificationOrigin } = await response.json();
      await downloadLetter({ letter }, verificationOrigin);
      status.textContent = "PDF siap diunduh.";
    } catch {
      status.textContent = "PDF gagal dibuat. Coba unduh kembali.";
    } finally {
      button.disabled = false;
    }
  });
