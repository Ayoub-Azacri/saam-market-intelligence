'use client';
import { useEffect, useRef } from 'react';
import { Icon } from './Icon';

type Props = { title: string; items?: string[]; tone?: 'bad' | 'warn' | 'ok'; children?: React.ReactNode; onItemClick?: (item: string) => void; focusOnShow?: boolean };

/** Message d'erreur : titre qui dit ce qui s'est passé, liste de ce qu'il faut faire, annoncé aux lecteurs d'écran. */
export function ErrorBox({ title, items = [], tone = 'bad', children, onItemClick, focusOnShow = true }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (focusOnShow) ref.current?.focus(); }, [focusOnShow, title, items.join('|')]);
  return (
    <div ref={ref} tabIndex={-1} className={'alert ' + tone} role={tone === 'bad' ? 'alert' : 'status'}>
      <strong style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Icon name={tone === 'bad' ? 'error' : tone === 'warn' ? 'warning' : 'check'} size={18} />{title}</strong>
      {items.length > 0 && (
        <ul>{items.map((m) => <li key={m}>{onItemClick ? <button type="button" className="link-btn" onClick={() => onItemClick(m)}>{m}</button> : m}</li>)}</ul>
      )}
      {children}
    </div>
  );
}
