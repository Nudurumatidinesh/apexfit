/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ChallengeSpec } from '../types';
import { Target, Trophy, CheckCircle, Users, Activity, Flame } from 'lucide-react';

interface ChallengesPanelProps {
  challenges: ChallengeSpec[];
  onJoinChallenge: (challengeId: string) => Promise<any>;
  userId: string;
}

export default function ChallengesPanel({ challenges, onJoinChallenge, userId }: ChallengesPanelProps) {
  const [loading, setLoading] = useState<string | null>(null);

  const handleJoin = async (id: string) => {
    setLoading(id);
    try {
      await onJoinChallenge(id);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-8" id="challenges-tab-page">
      {/* Introduction banner */}
      <section className="bg-zinc-950 border border-zinc-800 p-6 rounded-3xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div>
            <span className="text-orange text-[10px] font-mono font-bold uppercase tracking-widest bg-orange/10 px-2.5 py-1 rounded-full inline-block">
              GLOBAL ATHLETE COMPETITIONS
            </span>
            <h3 className="font-display text-2xl font-black text-white mt-2">Active Challenge Arenas</h3>
            <p className="text-xs text-zinc-400 mt-1 max-w-xl">
              Join live community-wide events. Pacing progress on GPS trails and lifting sessions update your leaderboard metrics instantly in real-time.
            </p>
          </div>
          <Trophy className="w-12 h-12 text-orange/80 animate-bounce" />
        </div>
      </section>

      {/* Challenges list grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {challenges.map(chal => {
          const isMember = chal.leaderboard.some(p => p.userId === userId);
          
          // Sort participants by progress score
          const sortedList = [...chal.leaderboard].sort((a, b) => b.value - a.value);

          return (
            <div key={chal.id} className="glass-panel p-6 rounded-2xl flex flex-col justify-between hover:border-orange/20 transition-all space-y-6">
              
              <div className="space-y-3">
                {/* Header */}
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-display text-lg font-bold text-white uppercase">{chal.title}</h4>
                    <p className="text-xs text-zinc-400 mt-0.5">{chal.description}</p>
                  </div>

                  {isMember ? (
                    <span className="text-[9px] font-mono bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/15 uppercase px-3 py-1 rounded-full flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> ACTIVE COMPETER
                    </span>
                  ) : (
                    <button
                      onClick={() => handleJoin(chal.id)}
                      disabled={loading === chal.id}
                      className="px-4 py-1.5 bg-orange hover:bg-orange/95 text-white font-bold text-xs uppercase tracking-wider rounded-lg transition-all cursor-pointer shadow-md"
                    >
                      {loading === chal.id ? "Entering..." : "Join"}
                    </button>
                  )}
                </div>

                <div className="flex gap-4 text-[10px] font-mono text-zinc-500 uppercase">
                  <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5 text-orange" /> {chal.participantsCount} Active athletes</span>
                  <span className="flex items-center gap-1"><Activity className="w-3.5 h-3.5 text-zinc-400" /> Goal: {chal.targetValue} {chal.unit}</span>
                </div>
              </div>

              {/* Leaderboard status standings */}
              <div className="space-y-2 border-t border-zinc-900 pt-4">
                <span className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-wider block">Standings Board</span>
                
                <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                  {sortedList.map((part, index) => {
                    const isSelf = part.userId === userId;
                    const percent = Math.min(100, Math.round((part.value / chal.targetValue) * 100));

                    return (
                      <div 
                        key={part.userId} 
                        className={`p-2.5 rounded-lg flex flex-col gap-1.5 border ${
                          isSelf ? 'bg-orange/15 border-orange/40' : 'bg-zinc-900/60 border-zinc-850'
                        }`}
                      >
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold flex items-center gap-2">
                            <span className="text-[10px] font-mono text-zinc-500">#{index + 1}</span>
                            {part.userName} {isSelf && <span className="text-[9px] font-mono text-orange">(YOU)</span>}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-white">
                            {part.value} / {chal.targetValue} ({percent}%)
                          </span>
                        </div>

                        {/* Progress Bar indicator */}
                        <div className="w-full h-1 bg-zinc-950 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${isSelf ? 'bg-orange' : 'bg-zinc-550'}`} 
                            style={{ width: `${percent}%` }} 
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          );
        })}
      </section>
    </div>
  );
}
