'use client';

import { useState } from 'react';
import { Icon } from '@/components/Icon';

export function PasswordInput({
  id,
  name,
  autoComplete,
  minLength = 8,
  maxLength = 128,
  required = true,
}: {
  id: string;
  name: string;
  autoComplete: string;
  minLength?: number;
  maxLength?: number;
  required?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        minLength={minLength}
        maxLength={maxLength}
        required={required}
      />
      <button
        type="button"
        className="password-toggle"
        aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        <Icon name="eye" size={18} />
      </button>
    </div>
  );
}
