export type MailCategory = 'otp' | 'upd' | 'fin' | 'sent';

export type BoardCategory = 'otp' | 'upd' | 'fin';

export type MailFolder = 'inbox' | 'sent' | 'trash' | 'archive';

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
  id?: number | string;
  k: string;
  name: string;
  type: string;
  size: number;
  url?: string;
}

export interface DraftAttachmentFile {
  id?: number | string;
  k?: string;
  name: string;
  type: string;
  size: number;
  blob?: Blob;
  url?: string;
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
  folder?: MailFolder;
  recipient?: string;
  delivered_internal?: boolean;
  files?: AttachmentFileMeta[];
  attachments?: AttachmentFileMeta[];
  links?: string[];
}

export interface AuthUser {
  id?: number | string;
  name?: string;
  display_name?: string;
  username?: string;
  email?: string;
  phone?: string;
  avatar_url?: string;
  has_avatar?: boolean;
  avatar_updated_at?: string | number;
  is_private?: boolean;
}

export interface ProfileSettings {
  nama: string;
  user: string;
  foto: string;
  privat: boolean;
  hideotp: boolean;
  notif: boolean;
  calm: boolean;
}

export interface PublicUserProfile {
  id?: number | string;
  display_name: string;
  username?: string;
  email?: string;
  avatar_url?: string;
  is_private: boolean;
  bio?: string;
  joined_at?: string;
}

export type SettingsTab = 'umum' | 'profil' | 'aman' | 'notif' | 'paket';

export interface ApiKeyRecord {
  id: number | string;
  name: string;
  key?: string;
  prefix?: string;
  is_active: boolean;
  created_at?: string;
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
  | {
      type: 'edit';
      id: number;
      subject: string;
      body: string;
    }
  | { type: 'move'; id: number }
  | { type: 'aria' }
  | { type: 'account'; tab?: 'auth' | 'ingest' }
  | { type: 'confirmLogout' };
