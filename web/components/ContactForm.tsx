'use client';

import { useEffect, useState } from 'react';

import { useI18n } from './I18n';

export default function ContactForm() {
  const { t } = useI18n();

  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [ok, setOk] = useState<boolean | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [hp, setHp] = useState('');

  useEffect(() => setStartedAt(Date.now()), []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;

    setSending(true);
    setOk(null);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
          hp,
          elapsed: startedAt === null ? null : Date.now() - startedAt,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setOk(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setOk(false);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="page">
      <div className="mx-auto max-w-xl">
        <h1 className="rise page-title mb-3">{t.nav.contact}</h1>
        <p className="rise mb-6 text-muted">{t.contact.intro}</p>

        <form
          onSubmit={onSubmit}
          className="rise panel grid gap-5 p-5 sm:p-8"
          style={{ '--i': 1 } as React.CSSProperties}
        >
          {/* Honeypot field (hidden) */}
          <div className="hidden" aria-hidden>
            <label htmlFor="website">Website</label>
            <input
              id="website"
              tabIndex={-1}
              autoComplete="off"
              value={hp}
              onChange={(e) => setHp(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="name" className="text-sm font-medium">
              {t.contact.name}
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field"
              autoComplete="name"
              required
            />
          </div>

          <div>
            <label htmlFor="email" className="text-sm font-medium">
              {t.contact.email}
            </label>
            <input
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field"
              type="email"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label htmlFor="subject" className="text-sm font-medium">
              {t.contact.subject}
            </label>
            <input
              id="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="field"
            />
          </div>

          <div>
            <label htmlFor="message" className="text-sm font-medium">
              {t.contact.message}
            </label>
            <textarea
              id="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="field resize-y"
              rows={6}
              required
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={sending} className="button">
              {sending ? t.contact.sending : t.contact.send}
            </button>
            <p role="status" className="text-sm">
              {ok && t.contact.sent}
              {ok === false && (
                <span className="text-red-700 dark:text-red-400">{t.contact.failed}</span>
              )}
            </p>
          </div>
        </form>
      </div>
    </section>
  );
}
