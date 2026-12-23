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

export interface AttachmentFileMeta {
  k: string;
  name: string;
  type: string;
  size: number;
}

export interface DraftAttachmentFile {
  k?: string;
  name: string;
  type: string;
  size: number;
  blob?: Blob;
}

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
  files?: AttachmentFileMeta[];
  links?: string[];
}

export interface AuthUser {
  id?: number | string;
  name?: string;
  email?: string;
}

export type ModalState =
  | { type: 'none' }
  | {
      type: 'compose';
      to: string;
      subject: string;
      body: string;
      files?: AttachmentFileMeta[];
      links?: string[];
    }
  | { type: 'move'; id: number }
  | { type: 'aria' }
  | { type: 'account'; tab?: 'auth' | 'ingest' };
