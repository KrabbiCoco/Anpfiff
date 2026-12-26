// Lädt eine Datei der zuletzt veröffentlichten Ausgabe, damit nicht alles jedes Mal neu geholt werden muss.
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? 'KrabbiCoco/Anpfiff').split('/');
export async function previous(file) {
  try {
    const r = await fetch(`https://${owner.toLowerCase()}.github.io/${repo}/${file}?t=${Date.now()}`, { signal: AbortSignal.timeout(15000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
