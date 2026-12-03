import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

/**
 * Reusable password input with an integrated eye visibility toggle.
 * Password stays hidden by default.
 */
export const PasswordInput = ({
  value,
  onChange,
  placeholder = '••••••••',
  required = false,
  minLength,
  showLeftIcon = true,
  className = '',
  id,
  name,
  autoComplete,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative rounded-xl">
      {showLeftIcon && (
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
          <Lock className="w-4 h-4" />
        </div>
      )}
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        required={required}
        minLength={minLength}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`block w-full ${showLeftIcon ? 'pl-10' : 'pl-3'} pr-10 ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
};
