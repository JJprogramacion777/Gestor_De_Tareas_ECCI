import tls from "node:tls";

// Confiar también en los certificados raíz de Windows/macOS. Necesario cuando un antivirus
// (p. ej. AVG Web Shield) o un proxy institucional inspecciona HTTPS: sin esto, las llamadas
// a Google del inicio de sesión fallan con UNABLE_TO_VERIFY_LEAF_SIGNATURE.
// API disponible desde Node 22.19 / 24.5 (aún no está en @types/node 20).
const api = tls as unknown as {
  getCACertificates(type: "default" | "system" | "extra"): string[];
  setDefaultCACertificates?(certs: string[]): void;
};

if (typeof api.setDefaultCACertificates === "function") {
  const certs = new Set([
    ...api.getCACertificates("default"),
    ...api.getCACertificates("system"),
    ...api.getCACertificates("extra"),
  ]);
  api.setDefaultCACertificates([...certs]);
}
