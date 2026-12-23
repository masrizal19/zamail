export type MailCategory = 'otp' | 'upd' | 'fin' | 'sent';

export type BoardCategory = 'otp' | 'upd' | 'fin';

export type ViewKey =
  | 'inbox'
  | 'otp'
  | 'upd'
  | 'fin'
  | 'star'
  | 'sent'
  | 'arc'
  | 'trash';

export interface MailItem {
  id: number;
  cat: MailCategory;
  app: string;
  title: string;
  body: string;
  t: number;
  unread: boolean;
  code?: string;
  p?: number;
  amt?: number;
  star?: boolean;
  arc?: boolean;
  del?: boolean;
  spam?: boolean;
  like?: boolean;
}

export interface AuthUser {
  id?: number | string;
  name?: string;
  email?: string;
}

export type ModalState =
  | { type: 'none' }
  | { type: 'compose'; to: string; subject: string; body: string }
  | { type: 'move'; id: number }
  | { type: 'aria' }
  | { type: 'account'; tab?: 'auth' | 'ingest' };
