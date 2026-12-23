import {useEffect, useState} from 'react';
import {CATEGORY_META, formatRupiah} from '../data';
import {BoardCategory, MailItem, ModalState} from '../types';

interface ModalsProps {
  modal: ModalState;
  mail: MailItem[];
  onClose: () => void;
  onSend: (to: string, subject: string, body: string) => void;
  onMove: (id: number, target: BoardCategory) => void;
}

export function Modals({modal, mail, onClose, onSend, onMove}: ModalsProps) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  useEffect(() => {
    if (modal.type === 'compose') {
      setTo(modal.to);
      setSubject(modal.subject);
      setBody(modal.body);
    }
  }, [modal]);

  const activeMail = mail.filter((m) => !m.del);
  const finMail = activeMail.filter((m) => m.cat === 'fin');
  const income = finMail.filter((m) => (m.amt ?? 0) > 0).reduce((s, m) => s + (m.amt ?? 0), 0);
  const expense = finMail.filter((m) => (m.amt ?? 0) < 0).reduce((s, m) => s + (m.amt ?? 0), 0);
  const balance = income + expense;
  const unreadCount = activeMail.filter((m) => m.unread).length;

  return (
    <div
      className={`zm-veil ${modal.type !== 'none' ? 'show' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="zm-modal" role="dialog" aria-modal="true">
        {modal.type === 'compose' && (
          <>
            <h2>Tulis email</h2>
            <input
              placeholder="Kepada"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              autoFocus
            />
            <input
              placeholder="Subjek"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <textarea
              rows={7}
              placeholder="Tulis pesan"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <div className="zm-acts">
              <button
                type="button"
                className="zm-add"
                onClick={() => onSend(to.trim(), subject.trim(), body)}
              >
                Kirim
              </button>
              <button type="button" onClick={onClose}>
                Batal
              </button>
            </div>
          </>
        )}

        {modal.type === 'move' && (
          <>
            <h2>Pindahkan ke</h2>
            <div className="zm-acts">
              {(Object.keys(CATEGORY_META) as BoardCategory[]).map((key) => (
                <button key={key} type="button" onClick={() => onMove(modal.id, key)}>
                  {CATEGORY_META[key].name}
                </button>
              ))}
              <button type="button" onClick={onClose}>
                Batal
              </button>
            </div>
          </>
        )}

        {modal.type === 'aria' && (
          <>
            <h2>Ringkasan Aria</h2>
            <div className="zm-body">
              {`Belum dibaca: ${unreadCount} email\nPemasukan: ${formatRupiah(income)}\nPengeluaran: ${formatRupiah(expense)}\nSaldo: ${formatRupiah(balance)}`}
            </div>
            <div className="zm-acts">
              <button type="button" onClick={onClose}>
                Tutup
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
