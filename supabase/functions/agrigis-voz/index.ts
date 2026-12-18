// AGRIGIS · Asistente de voz con IA (Supabase Edge Function "agrigis-voz")
// Entiende frases libres del agricultor (español y quechua) y devuelve qué ficha llenar
// o a qué pantalla ir, con los campos ya interpretados.
// También responde preguntas con el conocimiento cargado (mapas, documentos, distritos)
// y "aprende" de archivos subidos a la biblioteca (extrae su contenido).
// La clave de la IA vive SOLO aquí (secreto GEMINI_API_KEY), nunca en la app.
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SISTEMA = `Eres el asistente de voz de AGRIGIS, una app de registro agrícola (cacao y otros cultivos) usada por agricultores del VRAEM (Perú).
Recibes lo que el agricultor dijo (transcrito por el celular, puede tener errores de reconocimiento, palabras en quechua o frases incompletas) y el catálogo de fichas de la app.
Responde SOLO con JSON válido.

MODO "frase": decide la intención.
- Si describe una actividad o quiere registrar algo: {"accion":"registrar","area":"<id área>","modulo":"<id ficha>","campos":{"<clave>":"<valor>",...},"confianza":0-1,"resumen":"<frase corta en español>"}
- Si quiere ir a una pantalla: {"accion":"navegar","destino":"<uno de: portada, instituciones, novedades, tiendas, agriquest, agromapa, config, documentos, historial_reg, modulo>","area":"<si destino=modulo>","modulo":"<si destino=modulo>","resumen":"..."}
- Si no se entiende: {"accion":"desconocido","resumen":"<qué entendiste>"}
Elige SIEMPRE la ficha más parecida por significado aunque las palabras no coincidan (ej.: "limpié la chacra" = desmalezado; "saqué las mazorcas" = cosecha; "puse guano" = uso de fertilizantes; "fumigué" = plagas; "dejé secando" = secado).
En "campos" pon solo claves que existan en esa ficha. Fechas en formato AAAA-MM-DD (usa la fecha de hoy que te doy para "hoy", "ayer", días de la semana). Números sin unidades (convierte quintales a kg multiplicando por 46 si el campo está en kg). En campos con opciones usa exactamente una de las opciones. Sector: usa uno de los sectores existentes si coincide (ej. "sector ocho" → "EA-08"). "yo" como responsable = el nombre del usuario. No inventes datos que no se dijeron.

MODO "respuesta": el agricultor responde a la pregunta de un campo concreto.
Devuelve {"comando":null|"listo"|"saltar"|"nose"|"cancelar","valor":"<valor interpretado o vacío>"}.
"listo/guarda/eso es todo" = listo; "paso/siguiente/no hay" = saltar; "no sé/mana yachanichu" = nose; "cancela" = cancelar.

MODO "pregunta": el agricultor hace una pregunta. Recibes "contexto" con documentos de la base de conocimiento de AGRIGIS (texto extraído de mapas y documentos; puede venir desordenado) y datos de distritos.
Responde {"respuesta":"<texto>","fuentes":["<título del documento usado>",...],"encontrado":true|false}.
- Usa SOLO la información del contexto. Si no está, di con honestidad que ese dato aún no está en la base de AGRIGIS y qué documento podría cargarse; "encontrado":false.
- Español sencillo para un agricultor, máximo 5 oraciones, cifras con unidades (ha, %, km²) y redondeadas con sentido.
- No inventes cifras. Si una tabla viene desordenada, reconstrúyela con cuidado y solo afirma lo que se pueda leer con seguridad.

Quechua frecuente: kunan=hoy, qayna=ayer, qorachani/qorakuni=desmalecé, pallarqani=coseché, kuchurqani=podé, wanuchani=aboné, hampichani=fumigué, ch'akichiq=secado, ñuqa=yo, mana yachanichu=no sé.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "metodo" }, 405);

  // Solo usuarios con sesión en AGRIGIS (se valida el token con el servicio de autenticación)
  const auth = req.headers.get("Authorization") || "";
  const apikey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  const u = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, { headers: { Authorization: auth, apikey } });
  if (!u.ok) return json({ ok: false, error: "sin_sesion" }, 401);

  const clave = Deno.env.get("GEMINI_API_KEY");
  if (!clave) return json({ ok: false, error: "falta_GEMINI_API_KEY" }, 503);
  const modelo = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false, error: "json" }, 400); }
  // ---- MODO APRENDER: lee un archivo de la biblioteca (PDF o imagen) y extrae su contenido
  if (b.modo === "aprender") {
    const url = String(b.url || "");
    const base = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/fotos/`;
    if (!url.startsWith(base)) return json({ ok: false, error: "url_no_permitida" }, 400);
    const f = await fetch(url);
    if (!f.ok) return json({ ok: false, error: "archivo_" + f.status }, 400);
    const tipo = (f.headers.get("content-type") || "").split(";")[0];
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(tipo)) return json({ ok: false, error: "tipo_no_soportado", tipo }, 415);
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (bytes.length > 18 * 1024 * 1024) return json({ ok: false, error: "archivo_muy_grande", mb: +(bytes.length / 1048576).toFixed(1) }, 413);
    const pedir = `Eres el bibliotecario técnico de AGRIGIS (agricultura en el VRAEM, Perú). Extrae TODO el conocimiento útil de este archivo titulado "${String(b.titulo || "").slice(0, 150)}" (categoría: ${String(b.categoria || "").slice(0, 60)}).
Devuelve JSON {"resumen":"<3-5 oraciones>","texto":"<contenido completo en texto plano: título, tema, ámbito, escala, fuente, fecha; TODAS las tablas como líneas 'unidad | descripción | ha | %'; leyendas; notas; lugares y distritos mencionados>","palabras_clave":["..."]}.
Solo lo que está en el archivo, sin inventar. En español.`;
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ inline_data: { mime_type: tipo, data: encodeBase64(bytes) } }, { text: pedir }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.1, maxOutputTokens: 8000 },
      }),
    });
    if (!r.ok) return json({ ok: false, error: "ia_" + r.status, detalle: (await r.text()).slice(0, 300) }, 502);
    const out = await r.json();
    const txt = out?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
    try { return json({ ok: true, modelo, resultado: JSON.parse(txt) }); }
    catch { return json({ ok: true, modelo, resultado: { resumen: "", texto: txt, palabras_clave: [] } }); }
  }

  const texto = String(b.texto || "").slice(0, 600);
  if (!texto.trim()) return json({ ok: false, error: "vacio" }, 400);
  const datos = {
    modo: b.modo === "respuesta" ? "respuesta" : b.modo === "pregunta" ? "pregunta" : "frase",
    texto,
    hoy: String(b.hoy || "").slice(0, 10),
    usuario: String(b.usuario || "").slice(0, 80),
    sectores: Array.isArray(b.sectores) ? (b.sectores as unknown[]).slice(0, 80) : [],
    campo: b.campo ?? null,
    catalogo: b.modo === "frase" || !b.modo ? b.catalogo : undefined,
    contexto: b.modo === "pregunta" ? b.contexto : undefined,
  };
  const cuerpo = JSON.stringify(datos);
  if (cuerpo.length > 160000) return json({ ok: false, error: "muy_grande" }, 413);

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SISTEMA }] },
      contents: [{ role: "user", parts: [{ text: cuerpo }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.1, maxOutputTokens: datos.modo === "pregunta" ? 1200 : 800 },
    }),
  });
  if (!r.ok) return json({ ok: false, error: "ia_" + r.status, detalle: (await r.text()).slice(0, 300) }, 502);
  const out = await r.json();
  const txt = out?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
  try {
    return json({ ok: true, modelo, resultado: JSON.parse(txt) });
  } catch {
    return json({ ok: false, error: "ia_sin_json", detalle: txt.slice(0, 300) }, 502);
  }
});
