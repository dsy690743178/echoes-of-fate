import { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import Modal from './Modal';
import { useGameStore } from '../../store/useGameStore';
import { verifyDevPassword } from '../../utils/devAuth';

export default function DevUnlockModal() {
  const open = useGameStore((s) => s.devUnlockOpen);
  const setOpen = useGameStore((s) => s.setDevUnlockOpen);
  const setDevMode = useGameStore((s) => s.setDevMode);
  const [pwd, setPwd] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setPwd('');
      setError('');
    }
  }, [open]);

  const submit = () => {
    const res = verifyDevPassword(pwd);
    if (res.ok) {
      setDevMode(true);
      setOpen(false);
    } else {
      setError(res.message || '口令不正确');
      setPwd('');
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="开发者模式口令验证"
      subtitle="此入口仅对项目管理员开放，验证通过后显示测试工具"
      maxWidth="max-w-md"
    >
      <div data-dev-unlock-modal className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-gold/25 bg-gold/[0.06] px-3.5 py-3 text-xs leading-relaxed text-slate-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-light" />
          <span>为防止误触开启「速览此生」等测试功能，需输入管理员口令后方可开启。普通游玩无需此模式。</span>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs text-slate-300" htmlFor="dev-seal-input">
            <KeyRound className="h-3.5 w-3.5 text-gold" />
            管理员口令
          </label>
          <input
            id="dev-seal-input"
            type="password"
            value={pwd}
            onChange={(e) => {
              setPwd(e.target.value);
              if (error) setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="请输入口令"
            autoComplete="off"
            autoFocus
            className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm tracking-widest text-slate-100 placeholder:text-slate-600 focus:border-gold/50 focus:outline-none"
          />
          {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 transition hover:text-white"
          >
            取消
          </button>
          <button
            type="button"
            disabled={!pwd.trim()}
            onClick={submit}
            className="btn-gold rounded-xl px-5 py-2 text-xs font-bold tracking-wider disabled:opacity-40"
          >
            验证并开启
          </button>
        </div>
      </div>
    </Modal>
  );
}
