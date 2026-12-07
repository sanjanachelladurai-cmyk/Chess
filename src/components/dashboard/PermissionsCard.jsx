import { Check, Lock, ShieldCheck } from 'lucide-react';
import { can } from '../../services/sessionService.js';

const LABELS = {
  playAI: 'Play against AI',
  playOnline: 'Play online against players',
  joinPublicRooms: 'Join public chess rooms',
  joinPrivateRooms: 'Join private rooms with a code',
  chatInMatch: 'Chat during permitted matches',
  viewSessionHistory: 'View session match history',
  saveStats: 'Permanent statistics',
  accessRankings: 'Global rankings',
  permanentProfile: 'Permanent profile',
  retainData: 'Data retained after expiry',
};

const ORDER = [
  'playAI',
  'playOnline',
  'joinPublicRooms',
  'joinPrivateRooms',
  'chatInMatch',
  'viewSessionHistory',
  'saveStats',
  'accessRankings',
  'permanentProfile',
  'retainData',
];

export default function PermissionsCard({ session }) {
  const allowed = ORDER.filter((key) => can(session, key));
  const restricted = ORDER.filter((key) => !can(session, key));

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="border border-white/10 bg-coal p-6">
        <div className="flex items-center gap-2 text-gold">
          <ShieldCheck className="h-4 w-4" />
          <p className="text-[10px] font-bold uppercase tracking-[0.28em]">Allowed</p>
        </div>
        <ul className="mt-4 space-y-3">
          {allowed.map((key) => (
            <li key={key} className="flex items-start gap-3 text-sm text-bone/75">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-gold/50 text-gold">
                <Check className="h-3 w-3" strokeWidth={2.5} />
              </span>
              {LABELS[key]}
            </li>
          ))}
        </ul>
      </div>
      <div className="border border-white/10 bg-coal p-6">
        <div className="flex items-center gap-2 text-fog">
          <Lock className="h-4 w-4" />
          <p className="text-[10px] font-bold uppercase tracking-[0.28em]">
            {restricted.length ? 'Not available to guests' : 'No restrictions'}
          </p>
        </div>
        {restricted.length ? (
          <ul className="mt-4 space-y-3">
            {restricted.map((key) => (
              <li key={key} className="flex items-start gap-3 text-sm text-bone/45">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-white/15 text-fog/70">
                  <Lock className="h-2.5 w-2.5" />
                </span>
                {LABELS[key]}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm leading-relaxed text-bone/55">
            This session has full member permissions. Statistics and history are
            stored against your account.
          </p>
        )}
        <p className="mt-6 border-t border-white/10 pt-4 text-[10px] leading-relaxed text-fog/70">
          Permissions are checked by the session service before every protected
          action — the interface is not the only gate.
        </p>
      </div>
    </div>
  );
}
