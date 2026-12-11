# NNNiCLOM — iCLOM Executive Vault (PWA)

Plataforma empresarial bilingüe (**Español / 简体中文**) para la gestión confidencial de acuerdos NNN, bóveda documental técnica y comercial, chat multilingüe en tiempo real con traducción técnica y síntesis de voz en servidor, y actas inmutables.

---

## URLs de Producción
- **Aplicación Web (PWA):** `https://nnniclom.gestarian.com` (Cloudflare Proxy → Firebase Hosting `nnniclom-gestarian.web.app`)
- **Proxy Inverso Supabase (optimizado para China, coste 0 €):** `https://api-nnniclom.gestarian.com` (Cloudflare Worker `nnniclom-supabase-proxy` → `ukfixpvrfdmgsxhwklsk.supabase.co`)

---

## Arquitectura y Stack
- **Frontend:** Next.js 15 (App Router, `output: 'export'` estático a `out/`), Tailwind CSS v4, Lucide Icons, `pdfjs-dist` (worker local `/pdf.worker.min.mjs`), `next/font/google` (`Inter` empaquetada localmente sin peticiones externas a `fonts.googleapis.com`).
- **Backend / DB / Auth / Storage:** Supabase (proyecto `NNNiCLOM`, ref `ukfixpvrfdmgsxhwklsk`, región `eu-central-1` Fráncfort).
- **IA y Audio (solo en servidor):** Google Gemini API (`gemini-3.8-flash` con fallback automático + `gemini-3.8-flash-tts`) ejecutada exclusivamente en Supabase Edge Functions con glosario técnico fijo de iCLOM.
- **Email transaccional:** Resend (`notificaciones@gestarian.com`) desde Edge Functions.
- **Despliegue:** Firebase Hosting (`gen-lang-client-0987770705`, sitio `nnniclom-gestarian`) + Cloudflare DNS/Proxy + Cloudflare Worker (`cloudflare-worker/`).

---

## Controles de Seguridad (Nivel Pentest)
1. **RLS activo en 10/10 tablas** (`profiles`, `invitations`, `nda_acceptances`, `folder_permissions`, `documents`, `rd_file_permissions`, `document_access_logs`, `channels`, `chat_messages`, `pinned_agreements`), sin políticas para `anon`.
2. **Revocación total de `EXECUTE` a `PUBLIC` y `anon`** sobre todas las funciones de `public` (`ALTER DEFAULT PRIVILEGES` incluido) y protección contra oráculos de UUID en funciones `SECURITY DEFINER`.
3. **Aislamiento de canales por Rol (`can_access_channel`):**
   - `owner` y `partner`: `Negociación`, `Legal`, `Ingeniería`.
   - `legal`: `Negociación`, `Legal`.
   - `engineer`: **únicamente `Ingeniería`** (bloqueado en RLS y Edge Functions para `Negociación` y `Legal`).
4. **Storage 100 % privado (5/5 buckets `public: false`):**
   - URLs firmadas con caducidad estricta: **300 s (5 min)** para documentos/planos y **600 s (10 min)** para audios del chat.
   - Vista previa PDF con marca de agua dinámica (`NNNiCLOM · Usuario · Email · Fecha UTC`) y registro de auditoría en `document_access_logs`.
   - Módulo `I+D (Futuro)` oculto e inaccesible salvo autorización explícita por archivo (`rd_file_permissions`).
5. **CORS estricto:** limitado exclusivamente a `https://nnniclom.gestarian.com` y `https://nnniclom-gestarian.web.app` (sin comodines) tanto en el Cloudflare Worker como en `_shared/cors.ts`.
6. **Cero secretos en frontend:** `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY` y `RESEND_API_KEY` residen únicamente en secretos de Supabase Edge Functions.

---

## Estructura del Proyecto
- `src/app/` — Rutas App Router (`/`, `/login`, `/nda`, `/chat`, `/vault/negotiation`, `/vault/legal`, `/vault/engineering`, `/vault/rd`, `/admin`).
- `src/components/` — `AppShell`, `IclomLogo`, `SignaturePad`, `WatermarkedPdfViewer`, `DocumentUploadModal`, `RdAccessModal`, `AudioPlayer`, `VoiceRecorder`, `NdaGateBanner`.
- `supabase/migrations/` — Migraciones incrementales (`001_initial_schema.sql`, `002_fix_profiles_rls.sql`, `003_security_hardening.sql`) y `supabase/schema.sql` consolidado.
- `supabase/functions/` — Edge Functions (`chat-translate-tts`, `vault-signed-url`, `send-notification`, `invite-collaborator`, `auth-onboarding`).
- `cloudflare-worker/` — Worker proxy inverso transparente (`src/index.ts`, `wrangler.toml`).

---

## Comandos de Compilación y Despliegue (Windows PowerShell)
```powershell
Set-Location E:\ANTIGRAVITY\NNN
npx.cmd tsc --noEmit
npm.cmd run lint
npm.cmd run build
npx.cmd --yes firebase-tools deploy --only hosting --project gen-lang-client-0987770705
```

Para redesplegar el Cloudflare Worker proxy:
```powershell
Set-Location E:\ANTIGRAVITY\NNN\cloudflare-worker
npx.cmd --yes wrangler@4 deploy
```
