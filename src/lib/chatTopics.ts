import type { ChatChannelSlug } from '@/types/database';

export const CHAT_CHANNEL_ORDER: ChatChannelSlug[] = ['negociacion', 'legal', 'ingenieria'];

export const CHAT_TOPIC_LABELS: Record<ChatChannelSlug, string> = {
  negociacion: 'Negociación',
  legal: 'Legal',
  ingenieria: 'Ingeniería',
};

export function getNextChatSlug(current: ChatChannelSlug): ChatChannelSlug {
  const idx = CHAT_CHANNEL_ORDER.indexOf(current);
  return CHAT_CHANNEL_ORDER[(idx + 1) % CHAT_CHANNEL_ORDER.length];
}
