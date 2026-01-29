import React from 'react';
import { AppState, INITIAL_STATE, QuestionState } from '../types';

interface SidebarProps {
  state: AppState;
  score: number;
  maxScore: number;
  scrollTo: (id: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ state, score, maxScore, scrollTo }) => {
  const qList = Object.keys(INITIAL_STATE.questions);
  
  const completion = Math.round((Object.values(state.questions).filter((q: QuestionState) => q.done).length / qList.length) * 100);

  return (
    <div className="w-full lg:w-64 bg-slate-850 border-r border-slate-700 flex flex-col h-full lg:fixed lg:left-0 lg:top-0 lg:bottom-0 z-20">
      <div className="p-6 border-b border-slate-700">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          Phiếu Học Tập
        </h1>
        <p className="text-xs text-slate-400 mt-1">Nguyễn Trãi - Văn 10</p>
      </div>

      <div className="p-6 overflow-y-auto flex-1">
        <div className="mb-6">
          <div className="flex justify-between text-sm text-slate-300 mb-2">
            <span>Tiến độ</span>
            <span>{completion}%</span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-2.5">
            <div 
              className="bg-cyan-500 h-2.5 rounded-full transition-all duration-500" 
              style={{ width: `${completion}%` }}
            ></div>
          </div>
        </div>

        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Danh sách câu hỏi</h3>
        <div className="grid grid-cols-4 gap-2">
          {qList.map((qid) => {
            const isDone = state.questions[qid].done;
            const hasError = state.questions[qid].feedback?.type === 'error';
            return (
              <button
                key={qid}
                onClick={() => scrollTo(qid)}
                className={`
                  aspect-square rounded-lg flex items-center justify-center text-sm font-bold transition-all
                  ${isDone 
                    ? (hasError ? 'bg-red-500/20 text-red-400 border border-red-500/50' : 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/50') 
                    : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}
                `}
              >
                {qid.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-t border-slate-700 bg-slate-900/50">
         <div className="flex items-center gap-3">
             <div className={`w-3 h-3 rounded-full ${completion === 100 ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'}`}></div>
             <span className="text-sm text-slate-300">
               {completion === 100 ? "Đã hoàn thành" : "Đang làm bài"}
             </span>
         </div>
      </div>
    </div>
  );
};

export default Sidebar;