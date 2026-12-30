import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, CheckCircle2, AlertCircle } from 'lucide-react';
import { useLanguage } from '../LanguageContext';

/* Demande du dossier investisseur : envoie un e-mail à l'équipe, qui transmet le deck selon le profil. */
const PROFILES = ['angel', 'vc', 'corporate', 'public', 'other'] as const;

/* Repli si la requête AJAX est bloquée (extension, réseau) : envoi classique du formulaire, puis retour sur le site. */
function submitClassic(fields: Record<string, string>) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = 'https://formsubmit.co/studiopolymath.contact@gmail.com';
  form.style.display = 'none';
  const all = { ...fields, _next: `${window.location.origin}${window.location.pathname}?dossier=envoye` };
  Object.entries(all).forEach(([k, v]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = k;
    input.value = v;
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}

export function InvestorRequestModal({ open, onClose, onReopen }: { open: boolean; onClose: () => void; onReopen?: () => void }) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [org, setOrg] = useState('');
  const [email, setEmail] = useState('');
  const [profile, setProfile] = useState<string>('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorDetail, setErrorDetail] = useState('');

  // Retour après un envoi classique : on affiche la confirmation.
  React.useEffect(() => {
    if (open) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('dossier') === 'envoye') {
      setStatus('success');
      onReopen?.();
      params.delete('dossier');
      const q = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${q ? `?${q}` : ''}${window.location.hash}`);
    }
  }, []);

  const reset = () => {
    setName(''); setOrg(''); setEmail(''); setProfile(''); setMessage(''); setStatus('idle');
  };

  const close = () => {
    onClose();
    window.setTimeout(reset, 300);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !profile) return;
    setStatus('submitting');
    const fields: Record<string, string> = {
      name: name.trim(),
      email: 'contact@polymath-studio.eu',
      _subject: `[Polymath Studio] Demande de dossier investisseur : ${name.trim()}${org.trim() ? ` (${org.trim()})` : ''}`,
      message:
        `Demande de dossier investisseur\n\n` +
        `Nom : ${name.trim()}\n` +
        `Structure : ${org.trim() || '-'}\n` +
        `Profil : ${t(`inv.profile.${profile}`)}\n` +
        `E-mail : ${email.trim()}\n\n` +
        `Message : ${message.trim() || '-'}`,
      _template: 'table',
      _captcha: 'false',
    };
    try {
      const res = await fetch('https://formsubmit.co/ajax/studiopolymath.contact@gmail.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(fields),
      });
      const data = await res.json().catch(() => null);
      const ok = data && (data.success === true || data.success === 'true');
      const activation = data && typeof data.message === 'string' && data.message.toLowerCase().includes('activat');
      if (ok || activation || (res.ok && !data)) setStatus('success');
      else {
        console.error('Investor request failed:', res.status, data);
        setErrorDetail(data?.message || `HTTP ${res.status}`);
        setStatus('error');
      }
    } catch (err) {
      // Requête bloquée par le navigateur ou le réseau : on bascule sur l'envoi classique.
      console.warn('Investor request: AJAX blocked, falling back to classic submit', err);
      submitClassic(fields);
    }
  };

  const field =
    'w-full bg-transparent border border-white/20 px-4 py-3 text-sm text-white placeholder-white/35 focus:outline-none focus:border-white/60 transition-colors';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => { if (e.target === e.currentTarget) close(); }}
          role="dialog"
          aria-modal="true"
          aria-label={t('inv.title')}
        >
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-neutral-950 border border-white/15 p-6 sm:p-8"
          >
            <button onClick={close} aria-label={t('inv.close')} className="absolute top-4 right-4 text-white/60 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>

            {status === 'success' ? (
              <div className="py-8 text-center space-y-4">
                <CheckCircle2 className="w-10 h-10 text-white mx-auto" strokeWidth={1.5} />
                <h3 className="text-xl font-light text-white">{t('inv.success.title')}</h3>
                <p className="text-sm text-white/65 font-light leading-relaxed">{t('inv.success.desc')}</p>
                <button onClick={close} className="mt-2 border border-white/30 px-6 py-3 text-xs uppercase tracking-[0.15em] text-white hover:bg-white hover:text-black transition-colors cursor-pointer">
                  {t('inv.close')}
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div className="space-y-2 pr-6">
                  <div className="font-mono text-[11px] text-white/45 uppercase tracking-[0.2em]">{t('inv.badge')}</div>
                  <h3 className="text-2xl font-light text-white">{t('inv.title')}</h3>
                  <p className="text-sm text-white/65 font-light leading-relaxed">{t('inv.desc')}</p>
                </div>
                <input className={field} placeholder={t('inv.name')} value={name} onChange={(e) => setName(e.target.value)} required />
                <input className={field} placeholder={t('inv.org')} value={org} onChange={(e) => setOrg(e.target.value)} />
                <input className={field} type="email" placeholder={t('inv.email')} value={email} onChange={(e) => setEmail(e.target.value)} required />
                <select
                  className={`${field} bg-neutral-950 ${profile ? '' : 'text-white/35'}`}
                  value={profile}
                  onChange={(e) => setProfile(e.target.value)}
                  required
                >
                  <option value="" disabled>{t('inv.profile')}</option>
                  {PROFILES.map((p) => (
                    <option key={p} value={p} className="text-white">{t(`inv.profile.${p}`)}</option>
                  ))}
                </select>
                <textarea className={`${field} min-h-[90px] resize-y`} placeholder={t('inv.message')} value={message} onChange={(e) => setMessage(e.target.value)} />
                {status === 'error' && (
                  <p className="flex items-start gap-2 text-xs text-red-300">
                    <AlertCircle className="w-4 h-4 shrink-0" /> <span>{t('inv.error')}{errorDetail ? <span className="block text-red-300/60 mt-1">({errorDetail})</span> : null}</span>
                  </p>
                )}
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="w-full border border-white bg-white text-black px-6 py-3.5 text-xs uppercase tracking-[0.15em] hover:bg-transparent hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  {status === 'submitting' ? t('inv.sending') : t('inv.submit')}
                </button>
                <p className="text-[11px] text-white/40 font-light">{t('inv.note')}</p>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
