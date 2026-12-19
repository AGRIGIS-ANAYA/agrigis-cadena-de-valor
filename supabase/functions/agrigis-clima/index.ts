// AGRIGIS · agrigis-clima
// Lee los datos horarios PÚBLICOS que SENAMHI publica en el gráfico de una estación
// (temperatura y precipitación) y los devuelve en JSON para la portada de la app.
// Solo lectura. No usa claves ni toca la base de datos. No pasa la verificación anti-robot
// de SENAMHI: lo que está detrás de ella (tabla con humedad y viento) NO se lee.
// Desplegar con "Verify JWT" desactivado (la portada se ve sin iniciar sesión).

const ESTACIONES: Record<string, { nom: string; estado: string; ico: string; cate: string; cod_old: string }> = {
  "47E880E2": { nom: "PICHARI", estado: "AUTOMATICA", ico: "M", cate: "EMA", cod_old: "" },
  "112269": { nom: "COCHABAMBA GRANDE", estado: "AUTOMATICA", ico: "M", cate: "EMA", cod_old: "" },
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const cache = new Map<string, { t: number; datos: unknown }>();
const DIEZ_MIN = 10 * 60 * 1000;

function num(v: string): number | null {
  const s = v.trim();
  if (s === "" || s.toLowerCase() === "null") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function serie(html: string, nombre: RegExp): (number | null)[] {
  const re = /name:\s*'([^']+)'[\s\S]*?data:\s*\[([^\]]*)\]/g;
  let m;
  while ((m = re.exec(html))) {
    const n = m[1].replace(/\\u00([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
    if (nombre.test(n)) return m[2].split(",").filter((x) => x.trim() !== "").map(num);
  }
  return [];
}

async function leer(cod: string) {
  const e = ESTACIONES[cod];
  const url = `https://www.senamhi.gob.pe/mapas/mapa-estaciones-2/map_red_graf.php?cod=${cod}&estado=${e.estado}&tipo_esta=${e.ico}&cate=${e.cate}&cod_old=${e.cod_old}`;
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (AGRIGIS; +https://agrigis-anaya.github.io)", "Accept-Language": "es-PE,es" }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error("SENAMHI respondió " + r.status);
  const html = await r.text();
  const cats = ((html.match(/categories:\s*\[([^\]]*)\]/) || [])[1] || "")
    .split(",").map((x) => x.trim().replace(/^'|'$/g, "")).filter(Boolean);
  const temp = serie(html, /temperatura/i);
  const pp = serie(html, /precipitaci/i);
  if (!cats.length || (!temp.length && !pp.length)) throw new Error("SENAMHI no publicó datos en el gráfico");
  // último registro con temperatura
  let i = cats.length - 1;
  while (i > 0 && (temp[i] === null || temp[i] === undefined)) i--;
  const p24 = pp.reduce((s: number, v) => s + (v ?? 0), 0);
  return {
    estacion: e.nom, cod,
    hora: cats[i],                       // "dd/mm HH:MM" (hora local de Perú)
    temp: temp[i] ?? null,               // °C
    precip: pp[i] ?? null,               // mm en el último registro
    precip_24h: Math.round(p24 * 10) / 10,
    serie: cats.map((c, k) => ({ hora: c, temp: temp[k] ?? null, precip: pp[k] ?? null })),
    fuente: "SENAMHI – gráfico público de la estación",
    url,
    leido: new Date().toISOString(),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const u = new URL(req.url);
  let cod = u.searchParams.get("cod") || "";
  if (!cod && req.method === "POST") { try { cod = (await req.json()).cod || ""; } catch { /* sin cuerpo */ } }
  cod = cod || "47E880E2";
  if (!ESTACIONES[cod]) return new Response(JSON.stringify({ error: "Estación no permitida" }), { status: 400, headers: { ...CORS, "Content-Type": "application/json" } });
  const c = cache.get(cod);
  if (c && Date.now() - c.t < DIEZ_MIN) return new Response(JSON.stringify(c.datos), { headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } });
  try {
    const datos = await leer(cod);
    cache.set(cod, { t: Date.now(), datos });
    return new Response(JSON.stringify(datos), { headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } });
  } catch (err) {
    if (c) return new Response(JSON.stringify({ ...(c.datos as object), aviso: "dato anterior" }), { headers: { ...CORS, "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ error: String((err as Error).message || err) }), { status: 502, headers: { ...CORS, "Content-Type": "application/json" } });
  }
});
