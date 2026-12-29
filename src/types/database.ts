export type AppRole = 'owner' | 'partner' | 'legal' | 'engineer';
export type LangCode = 'es' | 'en' | 'zh';
export type TtsVoice = 'Kore' | 'Zephyr';
export type ChatChannelSlug = 'negociacion' | 'legal' | 'ingenieria';
export type VaultModule = 'negotiation' | 'legal' | 'engineering' | 'rd';
export type EngineeringSubsection =
  | 'v1_0'
  | 'v2_0'
  | 'titanium_series'
  | 'peripherals'
  | 'pick_tea'
  | 'stone'
  | 'island'
  | 'full_kitchen'
  | 'caravan_yacht'
  | 'bath'
  | 'full_bath';

export type VaultSubsection =
  | 'drafts'
  | 'signed_contract'
  | 'nnn_agreements'
  | 'ip_patents'
  | EngineeringSubsection
  | 'future_rd';

export type TranslationStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type NegotiationCategory = 'Patente' | 'Royalties' | 'Salario' | 'Territorialidad';
export type NegotiationTermStatus = 'abierto' | 'aceptado' | 'rechazado';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  company: string;
  role: AppRole;
  preferred_language: LangCode;
  preferred_voice: TtsVoice;
  nda_accepted: boolean;
  nda_accepted_at: string | null;
  invited_by: string | null;
  is_active: boolean;
  mfa_enforced?: boolean;
  revoked_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Invitation {
  id: string;
  email: string;
  full_name: string;
  company: string;
  role: AppRole;
  default_folders: VaultSubsection[];
  invited_by: string | null;
  token: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expires_at: string;
  accepted_at: string | null;
  consumed_at?: string | null;
  consumed_by?: string | null;
  created_at: string;
}

export interface NdaAcceptance {
  id: string;
  user_id: string;
  nda_version: string;
  signer_full_name: string;
  signer_company: string;
  signer_id_document: string;
  signature_data_url: string;
  agreement_hash: string;
  language_signed: 'es' | 'zh' | 'dual';
  signed_at: string;
}

export interface FolderPermission {
  id: string;
  user_id: string;
  module: VaultModule;
  subsection: VaultSubsection;
  can_read: boolean;
  can_upload: boolean;
  can_delete: boolean;
  granted_by: string | null;
  created_at: string;
}

export interface VaultDocument {
  id: string;
  module: VaultModule;
  subsection: VaultSubsection;
  title: string;
  title_zh: string;
  description: string;
  file_name: string;
  file_extension: string;
  mime_type: string;
  file_size_bytes: number;
  storage_bucket: string;
  storage_path: string;
  version_group_id: string;
  version_number: number;
  is_latest: boolean;
  status: 'draft' | 'under_review' | 'approved' | 'signed' | 'archived' | 'active';
  change_notes: string;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface RdFilePermission {
  id: string;
  document_id: string;
  user_id: string;
  granted_by: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface DocumentAccessLog {
  id: string;
  document_id: string;
  user_id: string;
  action: 'preview_watermarked' | 'download_signed' | 'upload' | 'rd_grant' | 'rd_revoke';
  watermark_stamp: string;
  client_ip?: string | null;
  delivery_mode?: string | null;
  created_at: string;
}

export interface ChatChannel {
  id: string;
  slug: ChatChannelSlug;
  name_es: string;
  name_en: string;
  name_zh: string;
  description_es: string;
  description_en: string;
  description_zh: string;
}

export interface ChatMessage {
  id: string;
  channel_id: string;
  sender_id: string;
  input_type: 'text' | 'audio';
  idioma_detectado: string;
  target_language: string;
  texto_original: string;
  texto_traducido: string;
  translations?: Partial<Record<LangCode, string>>;
  original_audio_path: string | null;
  translated_audio_path: string | null;
  translated_audio_mime: string | null;
  tts_voice: TtsVoice;
  ai_model_used: string;
  is_pinned_agreement: boolean;
  translation_status?: TranslationStatus;
  translation_error?: string | null;
  ai_assisted?: boolean;
  created_at: string;
}

export interface PinnedAgreement {
  id: string;
  channel_id: string;
  message_id: string;
  pinned_by: string;
  agreement_number: number;
  snapshot_original: string;
  snapshot_translated: string;
  snapshot_language: string;
  content_sha256: string;
  note: string;
  pinned_at: string;
}

export interface GlossaryTerm {
  id: string;
  term_es: string;
  term_en: string;
  term_zh: string;
  category: 'engineering' | 'legal' | 'ip' | 'commercial';
  notes?: string;
  is_active: boolean;
  created_at?: string;
}

export interface NegotiationChangeEntry {
  timestamp: string;
  actor_id?: string | null;
  actor_name: string;
  party: string;
  action: string;
  note?: string;
  deed_sha256?: string;
}

export interface NegotiationTerm {
  id: string;
  id_clausula: string;
  titulo: string;
  categoria: NegotiationCategory;
  propuesta_titular: string;
  contrapropuesta_inversor: string;
  estado: NegotiationTermStatus;
  aprobado_titular: boolean;
  aprobado_titular_at: string | null;
  aprobado_inversor: boolean;
  aprobado_inversor_at: string | null;
  historial_cambios: NegotiationChangeEntry[];
  acta_inmutable_json: Record<string, unknown> | null;
  acta_sha256: string | null;
  locked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CadAnnotation {
  id: string;
  document_id: string;
  author_id: string;
  author_name?: string;
  label: string;
  note: string;
  pos_x: number;
  pos_y: number;
  pos_z: number;
  severity: 'info' | 'warning' | 'critical';
  created_at: string;
}

export interface ChannelMember {
  id: string;
  channel_id: string;
  user_id: string;
  invited_by: string | null;
  invited_at: string;
  expires_at: string | null;
  can_post: boolean;
  created_at: string;
}
