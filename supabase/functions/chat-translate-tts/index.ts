import { handleOptions, jsonResponse } from '../_shared/cors.ts';
import { getAdminClient, requireAuthenticatedProfile, ResponseError } from '../_shared/supabase.ts';

interface GlossaryRow {
  term_es: string;
  term_en: string;
  term_zh: string;
  category: string;
  notes?: string | null;
}

const FALLBACK_GLOSSARY: GlossaryRow[] = [
  { term_es: 'reivindicación', term_en: 'patent claim', term_zh: '权利要求', category: 'ip' },
  { term_es: 'prioridad PCT', term_en: 'PCT priority date', term_zh: 'PCT优先权', category: 'ip' },
  { term_es: 'modelo de utilidad', term_en: 'utility model patent', term_zh: '实用新型专利', category: 'ip' },
  { term_es: 'retranqueo', term_en: 'stepped recess / setback', term_zh: '后退间隙/阶梯位', category: 'engineering' },
  { term_es: 'holgura', term_en: 'mechanical clearance / tolerance gap', term_zh: '配合间隙/公差间隙', category: 'engineering' },
  { term_es: 'arbitraje CIETAC', term_en: 'CIETAC arbitration', term_zh: '中国国际经济贸易仲裁委员会(CIETAC)仲裁', category: 'legal' },
  { term_es: 'doble eje hueco', term_en: 'double hollow shaft', term_zh: '双空心轴', category: 'engineering' },
  { term_es: 'subrogación', term_en: 'contract assignment / subrogation', term_zh: '合同转让', category: 'legal' },
  { term_es: 'fregadero enrasado', term_en: 'flush-mounted sink', term_zh: '齐平水槽', category: 'engineering' },
  { term_es: 'royalty', term_en: 'royalty', term_zh: '特许权使用费', category: 'legal' },
  { term_es: 'acuerdo NNN', term_en: 'NNN Agreement (Non-Use, Non-Disclosure, Non-Circumvention)', term_zh: 'NNN保密防规避协议', category: 'legal' },
];

interface TranslationResult {
  texto_original: string;
  texto_traducido: string;
  idioma_detectado: string;
  traduccion_es: string;
  traduccion_en: string;
  traduccion_zh: string;
}

async function loadDynamicGlossary(admin: ReturnType<typeof getAdminClient>): Promise<GlossaryRow[]> {
  try {
    const { data, error } = await admin
      .from('glossary_terms')
      .select('term_es, term_en, term_zh, category, notes')
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('term_es', { ascending: true })
      .limit(200);

    if (!error && Array.isArray(data) && data.length > 0) {
      return data as GlossaryRow[];
    }
  } catch {
    // Fallback to built-in glossary if table not yet migrated
  }
  return FALLBACK_GLOSSARY;
}

function buildSystemPrompt(glossary: GlossaryRow[]): string {
  const glossaryLines = glossary
    .map((g) => {
      const noteSuffix = g.notes ? ` [${g.notes}]` : '';
      return `- [${g.category.toUpperCase()}] ES: "${g.term_es}" <=> EN: "${g.term_en}" <=> ZH: "${g.term_zh}"${noteSuffix}`;
    })
    .join('\n');

  return [
    'Eres el motor oficial de comprensión, transcripción y traducción técnico-jurídica trilingüe (Español <-> Inglés <-> Chino Simplificado) de iCLOM / NNNiCLOM.',
    'Debes responder EXCLUSIVAMENTE con un objeto JSON válido con la estructura exacta:',
    '{ "texto_original": string, "texto_traducido": string, "idioma_detectado": "es" | "zh" | "en" | "other", "traduccion_es": string, "traduccion_en": string, "traduccion_zh": string }',
    'Reglas estrictas e inquebrantables:',
    '1. Si la entrada es audio, transcribe fielmente el habla en su idioma original en "texto_original" antes de traducir.',
    '2. Si "idioma_detectado" es "es" (Español), "texto_traducido" debe ir en Chino Simplificado (简体中文).',
    '3. Si "idioma_detectado" es "zh" (Chino), "texto_traducido" debe ir en Español profesional.',
    '4. Si "idioma_detectado" es "en" (Inglés) u otro idioma, "texto_traducido" debe ir en Chino Simplificado (简体中文).',
    '5. Rellena SIEMPRE los tres campos "traduccion_es" (Español), "traduccion_en" (Inglés) y "traduccion_zh" (Chino Simplificado), preservando exactamente cifras, unidades (mm, %, EUR, RMB, USD) y cláusulas.',
    '6. GLOSARIO TÉCNICO-LEGAL OBLIGATORIO (CONTRATO DE TERMINOLOGÍA ESTRICTA):',
    '   Cuando aparezca cualquiera de los siguientes términos (o sus variantes plurales/flexionadas), DEBES utilizar EXACTAMENTE la equivalencia definida en el glosario. Prohibido parafrasear o sustituir por sinónimos genéricos:',
    glossaryLines,
    '7. No añadas explicaciones, encabezados ni bloques markdown fuera del objeto JSON.',
  ].join('\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').trim();
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function wrapPcmAsWav(pcmBytes: Uint8Array, sampleRate = 24000, channels = 1, bitsPerSample = 16): Uint8Array {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes.byteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmBytes.byteLength, true);

  const out = new Uint8Array(44 + pcmBytes.byteLength);
  out.set(new Uint8Array(header), 0);
  out.set(pcmBytes, 44);
  return out;
}

async function callGeminiTranslate(
  apiKey: string,
  systemPrompt: string,
  parts: Array<Record<string, unknown>>
): Promise<{ result: TranslationResult; modelUsed: string }> {
  const models = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  let lastError = 'Gemini translation unavailable';

  for (let idx = 0; idx < models.length; idx++) {
    const model = models[idx];
    if (idx > 0) await sleep(250);

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: 0.05,
              responseMimeType: 'application/json',
              responseSchema: {
                type: 'OBJECT',
                properties: {
                  texto_original: { type: 'STRING' },
                  texto_traducido: { type: 'STRING' },
                  idioma_detectado: { type: 'STRING' },
                  traduccion_es: { type: 'STRING' },
                  traduccion_en: { type: 'STRING' },
                  traduccion_zh: { type: 'STRING' },
                },
                required: [
                  'texto_original',
                  'texto_traducido',
                  'idioma_detectado',
                  'traduccion_es',
                  'traduccion_en',
                  'traduccion_zh',
                ],
              },
            },
          }),
          signal: AbortSignal.timeout(12000),
        }
      );

      if (res.status === 503 || res.status === 429) {
        lastError = `${model} HTTP ${res.status}`;
        continue;
      }

      if (!res.ok) {
        const errBody = await res.text();
        lastError = `${model} HTTP ${res.status}: ${errBody.slice(0, 240)}`;
        continue;
      }

      const payload = await res.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof rawText !== 'string' || !rawText.trim()) {
        lastError = `${model} empty response`;
        continue;
      }

      const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(cleaned) as TranslationResult;
      if (parsed.texto_original && parsed.texto_traducido) {
        const det = String(parsed.idioma_detectado || 'es').trim().toLowerCase();
        const orig = String(parsed.texto_original).trim();
        const trad = String(parsed.texto_traducido).trim();
        return {
          result: {
            texto_original: orig,
            texto_traducido: trad,
            idioma_detectado: det,
            traduccion_es: String(parsed.traduccion_es || (det.startsWith('es') ? orig : trad)).trim(),
            traduccion_en: String(parsed.traduccion_en || (det.startsWith('en') ? orig : trad)).trim(),
            traduccion_zh: String(parsed.traduccion_zh || (det.startsWith('zh') ? orig : trad)).trim(),
          },
          modelUsed: model,
        };
      }
    } catch (err) {
      lastError = `${model} ${err instanceof Error ? err.message : 'timeout'}`;
      continue;
    }
  }

  throw new Error(lastError);
}

async function callGeminiTts(
  apiKey: string,
  textToSpeak: string,
  voiceName: 'Kore' | 'Zephyr'
): Promise<{ wavBytes: Uint8Array; mimeType: string }> {
  const models = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
  let lastError = 'Gemini TTS unavailable';

  for (let idx = 0; idx < models.length; idx++) {
    const model = models[idx];
    if (idx > 0) await sleep(250);

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: textToSpeak }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
          }),
          signal: AbortSignal.timeout(15000),
        }
      );

      if (res.status === 503 || res.status === 429) {
        lastError = `${model} HTTP ${res.status}`;
        continue;
      }

      if (!res.ok) {
        const errBody = await res.text();
        lastError = `${model} HTTP ${res.status}: ${errBody.slice(0, 240)}`;
        continue;
      }

      const payload = await res.json();
      const part = payload?.candidates?.[0]?.content?.parts?.find(
        (p: { inlineData?: { data?: string; mimeType?: string } }) => p?.inlineData?.data
      );
      if (!part?.inlineData?.data) {
        lastError = `${model} returned no audio inlineData`;
        continue;
      }

      const rawMime = String(part.inlineData.mimeType || 'audio/wav').toLowerCase();
      const rawBytes = base64ToUint8Array(part.inlineData.data);

      if (rawMime.includes('wav')) {
        return { wavBytes: rawBytes, mimeType: 'audio/wav' };
      }
      if (rawMime.includes('pcm') || rawMime.includes('l16')) {
        return { wavBytes: wrapPcmAsWav(rawBytes, 24000, 1, 16), mimeType: 'audio/wav' };
      }
      return { wavBytes: rawBytes, mimeType: rawMime };
    } catch (err) {
      lastError = `${model} ${err instanceof Error ? err.message : 'timeout'}`;
      continue;
    }
  }

  throw new Error(lastError);
}

async function processMessageAsync(params: {
  admin: ReturnType<typeof getAdminClient>;
  geminiKey: string;
  messageId: string;
  channelSlug: string;
  senderId: string;
  inputType: 'text' | 'audio';
  rawText: string;
  audioBase64?: string;
  audioMimeType?: string;
  voiceName: 'Kore' | 'Zephyr';
}) {
  const {
    admin,
    geminiKey,
    messageId,
    channelSlug,
    senderId,
    inputType,
    rawText,
    audioBase64,
    audioMimeType,
    voiceName,
  } = params;

  try {
    await admin
      .from('chat_messages')
      .update({ translation_status: 'processing', translation_error: null })
      .eq('id', messageId);

    await admin
      .from('translation_jobs')
      .update({ status: 'processing', updated_at: new Date().toISOString() })
      .eq('message_id', messageId);

    const glossary = await loadDynamicGlossary(admin);
    const systemPrompt = buildSystemPrompt(glossary);

    const promptParts: Array<Record<string, unknown>> = [];
    if (inputType === 'audio' && audioBase64) {
      const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
      promptParts.push({
        text: 'Transcribe el siguiente audio en su idioma original y tradúcelo estrictamente siguiendo el glosario técnico-legal iCLOM.',
      });
      promptParts.push({
        inlineData: {
          mimeType: (audioMimeType || 'audio/webm').split(';')[0],
          data: cleanBase64,
        },
      });
    } else {
      promptParts.push({ text: rawText });
    }

    const { result: translated, modelUsed } = await callGeminiTranslate(geminiKey, systemPrompt, promptParts);
    const detected = translated.idioma_detectado.startsWith('zh')
      ? 'zh'
      : translated.idioma_detectado.startsWith('es')
        ? 'es'
        : translated.idioma_detectado.startsWith('en')
          ? 'en'
          : 'other';
    const targetLanguage = detected === 'es' ? 'zh' : 'es';

    // Synthesize TTS without failing translation if TTS has transient latency
    let translatedAudioPath: string | null = null;
    let translatedAudioMime = 'audio/wav';

    try {
      const tts = await callGeminiTts(geminiKey, translated.texto_traducido, voiceName);
      translatedAudioPath = `${channelSlug}/${senderId}/${messageId}_tts.wav`;
      translatedAudioMime = tts.mimeType;

      const { error: upTtsErr } = await admin.storage
        .from('chat-audio')
        .upload(translatedAudioPath, tts.wavBytes, { contentType: tts.mimeType, upsert: true });

      if (upTtsErr) {
        translatedAudioPath = null;
      }
    } catch {
      translatedAudioPath = null;
    }

    await admin
      .from('chat_messages')
      .update({
        idioma_detectado: detected,
        target_language: targetLanguage,
        texto_original: translated.texto_original || rawText,
        texto_traducido: translated.texto_traducido,
        translations: {
          es: translated.traduccion_es,
          en: translated.traduccion_en,
          zh: translated.traduccion_zh,
        },
        translated_audio_path: translatedAudioPath,
        translated_audio_mime: translatedAudioMime,
        tts_voice: voiceName,
        ai_model_used: modelUsed,
        ai_assisted: true,
        translation_status: 'completed',
        translation_error: null,
      })
      .eq('id', messageId);

    await admin
      .from('translation_jobs')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_error: null,
      })
      .eq('message_id', messageId);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Error de traducción asíncrona';
    await admin
      .from('chat_messages')
      .update({
        translation_status: 'failed',
        translation_error: errMsg.slice(0, 280),
      })
      .eq('id', messageId);

    await admin
      .from('translation_jobs')
      .update({
        status: 'failed',
        last_error: errMsg.slice(0, 280),
        updated_at: new Date().toISOString(),
      })
      .eq('message_id', messageId);
  }
}

function scheduleBackgroundTask(promise: Promise<void>) {
  const runtime = (globalThis as unknown as {
    EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void };
  }).EdgeRuntime;

  if (runtime?.waitUntil) {
    runtime.waitUntil(promise);
  } else {
    void promise;
  }
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Método no permitido' }, 405);
  }

  try {
    const geminiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
    if (!geminiKey) {
      return jsonResponse(req, { ok: false, error: 'GEMINI_API_KEY no configurada en el servidor.' }, 503);
    }

    const admin = getAdminClient();
    const body = await req.json();

    // =========================================================================
    // MODE A: Background worker / Postgres trigger (`mode: 'process_message'`)
    // Dispatched by pg_net trigger on INSERT into chat_messages or by the sender's client
    // =========================================================================
    if (body?.mode === 'process_message') {
      const messageId = String(body?.message_id ?? '').trim();
      if (!messageId) {
        return jsonResponse(req, { ok: false, error: 'Falta message_id.' }, 400);
      }

      const expectedWorkerSecret = Deno.env.get('INTERNAL_WORKER_SECRET') ?? '';
      const providedWorkerSecret = req.headers.get('x-internal-worker-secret') ?? '';
      const isInternalWorker =
        Boolean(expectedWorkerSecret) && providedWorkerSecret === expectedWorkerSecret;

      let callerUserId: string | null = null;
      if (!isInternalWorker) {
        const authCtx = await requireAuthenticatedProfile(req, admin);
        callerUserId = authCtx.userId;
      }

      const { data: msg, error: msgErr } = await admin
        .from('chat_messages')
        .select('id, channel_id, sender_id, input_type, texto_original, tts_voice, translation_status')
        .eq('id', messageId)
        .single();

      if (msgErr || !msg) {
        return jsonResponse(req, { ok: false, error: 'Mensaje no encontrado.' }, 404);
      }

      if (!isInternalWorker && msg.sender_id !== callerUserId) {
        return jsonResponse(req, { ok: false, error: 'Solo el remitente o el worker interno puede procesar este mensaje.' }, 403);
      }

      if (msg.translation_status === 'completed') {
        return jsonResponse(req, { ok: true, status: 'completed', message_id: messageId });
      }

      const { data: channel } = await admin
        .from('channels')
        .select('slug')
        .eq('id', msg.channel_id)
        .single();

      const voiceName: 'Kore' | 'Zephyr' = msg.tts_voice === 'Zephyr' ? 'Zephyr' : 'Kore';

      scheduleBackgroundTask(
        processMessageAsync({
          admin,
          geminiKey,
          messageId: msg.id,
          channelSlug: channel?.slug ?? 'negociacion',
          senderId: msg.sender_id,
          inputType: msg.input_type === 'audio' ? 'audio' : 'text',
          rawText: msg.texto_original ?? '',
          voiceName,
        })
      );

      return jsonResponse(
        req,
        {
          ok: true,
          queued: true,
          message_id: msg.id,
          translation_status: 'pending',
        },
        202
      );
    }

    // =========================================================================
    // MODE B: Direct non-blocking submission (Audio or Text)
    // Inserts immediately with translation_status='pending' and processes Gemini in background.
    // =========================================================================
    const { userId, profile } = await requireAuthenticatedProfile(req, admin);

    const channelSlug = String(body?.channel_slug ?? '').trim();
    const inputType = body?.input_type === 'audio' ? 'audio' : 'text';
    const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
    const audioBase64 = typeof body?.audio_base64 === 'string' ? body.audio_base64.trim() : '';
    const audioMimeType = typeof body?.audio_mime_type === 'string' ? body.audio_mime_type.trim() : 'audio/webm';
    const voiceName: 'Kore' | 'Zephyr' =
      body?.voice_name === 'Zephyr' || (body?.voice_name !== 'Kore' && profile.preferred_voice === 'Zephyr')
        ? 'Zephyr'
        : 'Kore';

    if (!['negociacion', 'legal', 'ingenieria'].includes(channelSlug)) {
      return jsonResponse(req, { ok: false, error: 'Canal inválido.' }, 400);
    }

    if (inputType === 'text' && !rawText) {
      return jsonResponse(req, { ok: false, error: 'El mensaje de texto está vacío.' }, 400);
    }
    if (inputType === 'audio' && !audioBase64) {
      return jsonResponse(req, { ok: false, error: 'Falta el audio grabado.' }, 400);
    }

    const { data: channel, error: chErr } = await admin
      .from('channels')
      .select('id, slug')
      .eq('slug', channelSlug)
      .single();

    if (chErr || !channel) {
      return jsonResponse(req, { ok: false, error: 'Canal no encontrado.' }, 404);
    }

    const { data: canChannel, error: chPermErr } = await admin.rpc('can_access_channel', {
      uid: userId,
      p_channel_id: channel.id,
    });
    if (chPermErr || !canChannel) {
      return jsonResponse(req, { ok: false, error: 'Sin permiso para acceder a este canal.' }, 403);
    }

    const msgId = crypto.randomUUID();
    let originalAudioPath: string | null = null;

    if (inputType === 'audio') {
      const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const origBytes = base64ToUint8Array(cleanBase64);
      const ext = audioMimeType.includes('mp4')
        ? 'm4a'
        : audioMimeType.includes('ogg')
          ? 'ogg'
          : audioMimeType.includes('wav')
            ? 'wav'
            : 'webm';
      originalAudioPath = `${channelSlug}/${userId}/${msgId}_orig.${ext}`;

      const { error: upOrigErr } = await admin.storage
        .from('chat-audio')
        .upload(originalAudioPath, origBytes, { contentType: audioMimeType, upsert: false });

      if (upOrigErr) {
        return jsonResponse(req, { ok: false, error: `Error subiendo audio original: ${upOrigErr.message}` }, 500);
      }
    }

    // 1. Insert message IMMEDIATELY with translation_status = 'pending' so UI renders instantly via Realtime
    const initialLang = profile.preferred_language || 'es';
    const { data: insertedMsg, error: insErr } = await admin
      .from('chat_messages')
      .insert({
        id: msgId,
        channel_id: channel.id,
        sender_id: userId,
        input_type: inputType,
        idioma_detectado: initialLang,
        target_language: initialLang === 'es' ? 'zh' : 'es',
        texto_original: inputType === 'audio' ? '[Transcribiendo nota de voz...]' : rawText,
        texto_traducido: '',
        translations: {},
        original_audio_path: originalAudioPath,
        translated_audio_path: null,
        translated_audio_mime: 'audio/wav',
        tts_voice: voiceName,
        ai_model_used: 'gemini-4-hydrogen',
        ai_assisted: true,
        translation_status: 'pending',
      })
      .select('*')
      .single();

    if (insErr) {
      return jsonResponse(req, { ok: false, error: `Error guardando mensaje: ${insErr.message}` }, 500);
    }

    // 2. Dispatch non-blocking Gemini translation + TTS in background via EdgeRuntime.waitUntil
    scheduleBackgroundTask(
      processMessageAsync({
        admin,
        geminiKey,
        messageId: msgId,
        channelSlug,
        senderId: userId,
        inputType,
        rawText,
        audioBase64: inputType === 'audio' ? audioBase64 : undefined,
        audioMimeType: inputType === 'audio' ? audioMimeType : undefined,
        voiceName,
      })
    );

    return jsonResponse(
      req,
      {
        ok: true,
        queued: true,
        message: insertedMsg,
        translation_status: 'pending',
      },
      202
    );
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      req,
      { ok: false, error: err instanceof Error ? err.message : 'Error interno en chat-translate-tts' },
      500
    );
  }
});
