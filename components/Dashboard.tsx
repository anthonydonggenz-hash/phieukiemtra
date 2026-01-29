import React from 'react';
import { AppState } from '../types';

interface DashboardProps {
  score: number;
  maxScore: number;
  onCheckAll: () => void;
  onReset: () => void;
  onCopyReport: () => void;
  teacherNote: string;
  setTeacherNote: (s: string) => void;
  onAiSuggestNote: () => void;
  isAiSuggesting: boolean;
}

const Dashboard: React.FC<DashboardProps> = ({ 
  score, maxScore, onCheckAll, onReset, onCopyReport, teacherNote, setTeacherNote, onAiSuggestNote, isAiSuggesting
}) => {
  const percentage = Math.round((score / maxScore) * 100) || 0;

  return (
    <div className="bg-slate-850 border border-slate-700 rounded-2xl p-6 shadow-xl sticky top-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-bold text-white">Kết quả tổng quan</h2>
        <span className="text-xs font-mono bg-slate-700 px-2 py-1 rounded text-cyan-400">LIVE</span>
      </div>

      <div className="flex justify-center mb-8 relative">
        <div className="w-32 h-32 rounded-full border-8 border-slate-700 flex items-center justify-center relative">
           <svg className="w-full h-full absolute top-0 left-0 transform -rotate-90">
             <circle
               cx="64" cy="64" r="58"
               fill="transparent"
               stroke="currentColor"
               strokeWidth="8"
               className="text-cyan-500 transition-all duration-1000 ease-out"
               strokeDasharray="365"
               strokeDashoffset={365 - (365 * percentage) / 100}
             />
           </svg>
           <div className="text-center">
             <span className="text-3xl font-bold text-white block">{score}</span>
             <span className="text-xs text-slate-400">trên {maxScore}</span>
           </div>
        </div>
      </div>

      <div className="space-y-3">
        <button 
          onClick={onCheckAll}
          className="w-full py-3 bg-gradient-to-r from-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400 text-white rounded-xl font-semibold shadow-lg shadow-cyan-500/20 transition-all transform active:scale-95 flex items-center justify-center gap-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          Chấm Nhanh
        </button>
        
        <div className="grid grid-cols-2 gap-3">
             <button 
                onClick={onCopyReport}
                className="py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-sm transition-colors"
            >
                Sao chép báo cáo
            </button>
            <button 
                onClick={onReset}
                className="py-2 bg-slate-700 hover:bg-red-500/20 hover:text-red-400 text-slate-200 rounded-lg text-sm transition-colors"
            >
                Làm lại
            </button>
        </div>
      </div>

      <div className="mt-6 pt-6 border-t border-slate-700">
        <div className="flex justify-between items-center mb-2">
            <h3 className="text-sm font-semibold text-slate-400">Ghi chú giáo viên</h3>
            <button 
                onClick={onAiSuggestNote}
                disabled={isAiSuggesting}
                className="text-xs bg-purple-600/20 hover:bg-purple-600/40 text-purple-300 border border-purple-500/30 px-2 py-1 rounded flex items-center gap-1 transition-colors disabled:opacity-50"
            >
                {isAiSuggesting ? 'Đang viết...' : '✨ AI Nhận xét'}
            </button>
        </div>
        <textarea 
            value={teacherNote}
            onChange={(e) => setTeacherNote(e.target.value)}
            placeholder="Nhập nhận xét hoặc dùng AI..."
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 resize-none h-24"
        />
      </div>
    </div>
  );
};

export default Dashboard;