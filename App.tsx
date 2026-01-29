import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import { AppState, INITIAL_STATE, QUIZ_CONTENT, DragItem } from './types';
import { checkEssayWithAI, getHintForQuestion, generateTeacherReview } from './services/geminiService';
import { playSound } from './services/soundService';

function App() {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const [score, setScore] = useState(0);
  const [maxScore] = useState(11); // Total logical points
  const [isLoaded, setIsLoaded] = useState(false);
  
  // AI States
  const [aiFeedback, setAiFeedback] = useState<string>("");
  const [essayAiLoading, setEssayAiLoading] = useState(false);
  const [c2Hint, setC2Hint] = useState<string>("");
  const [c2HintLoading, setC2HintLoading] = useState(false);
  const [teacherNoteLoading, setTeacherNoteLoading] = useState(false);

  // Touch Drag State
  const [touchDragItem, setTouchDragItem] = useState<{id: string, type: 'item' | 'chip', content: string, x: number, y: number} | null>(null);

  // Load from local storage on mount
  useEffect(() => {
    const saved = localStorage.getItem('worksheet_data');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setState(prev => ({ ...prev, ...parsed }));
      } catch (e) {
        console.error("Failed to load save", e);
      }
    }
    setIsLoaded(true);
  }, []);

  // Save to local storage on change
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('worksheet_data', JSON.stringify(state));
    }
  }, [state, isLoaded]);

  // Touch Drag Logic
  useEffect(() => {
    if (!touchDragItem) return;

    const handleTouchMove = (e: TouchEvent) => {
        if (e.cancelable) e.preventDefault(); // Prevent scrolling while dragging
        const t = e.touches[0];
        setTouchDragItem(prev => prev ? ({ ...prev, x: t.clientX, y: t.clientY }) : null);
    };

    const handleTouchEnd = (e: TouchEvent) => {
        const t = e.changedTouches[0];
        const el = document.elementFromPoint(t.clientX, t.clientY);
        
        // Check A2 Drop Zone
        const zoneA2 = el?.closest('[data-drop-zone="a2"]');
        if (zoneA2 && touchDragItem.type === 'item') {
            const zoneId = zoneA2.getAttribute('data-zone-id');
            if (zoneId) {
                playSound('drop');
                setState(prev => {
                    const currentDragMap = { ...prev.questions.a2.dragMap! };
                    Object.keys(currentDragMap).forEach(key => {
                        currentDragMap[key] = currentDragMap[key].filter(id => id !== touchDragItem.id);
                    });
                    if (!currentDragMap[zoneId]) currentDragMap[zoneId] = [];
                    currentDragMap[zoneId].push(touchDragItem.id);
                    
                    return {
                        ...prev,
                        questions: {
                            ...prev.questions,
                            a2: { ...prev.questions.a2, dragMap: currentDragMap, done: true }
                        }
                    };
                });
            }
        }

        // Check C1 Drop Zone
        const zoneC1 = el?.closest('[data-drop-zone="c1"]');
        if (zoneC1 && touchDragItem.type === 'chip') {
            const cellId = zoneC1.getAttribute('data-cell-id');
            if (cellId) {
                playSound('drop');
                setState(prev => {
                    const currentCells = { ...(prev.questions.c1.dragCells || {}) };
                    Object.keys(currentCells).forEach(key => {
                        if (currentCells[key] === touchDragItem.id) delete currentCells[key];
                    });
                    currentCells[cellId] = touchDragItem.id;
                    
                    return {
                        ...prev,
                        questions: {
                            ...prev.questions,
                            c1: { ...prev.questions.c1, dragCells: currentCells, done: true }
                        }
                    };
                });
            }
        }
        
        setTouchDragItem(null);
    };

    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);
    return () => {
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [touchDragItem]);

  const updateQuestion = (qid: string, updates: Partial<typeof state.questions.a1>) => {
    // Play sound if question becomes done
    if (updates.done === true && !state.questions[qid].done) {
        playSound('done');
    }

    setState(prev => ({
      ...prev,
      questions: {
        ...prev.questions,
        [qid]: { ...prev.questions[qid], ...updates }
      }
    }));
  };

  const handleDragStart = (e: React.DragEvent, data: string, type: 'item' | 'chip') => {
    playSound('drag');
    e.dataTransfer.setData(type === 'item' ? 'text/item' : 'text/chip', data);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleTouchStart = (e: React.TouchEvent, id: string, type: 'item' | 'chip', content: string) => {
    const touch = e.touches[0];
    setTouchDragItem({ id, type, content, x: touch.clientX, y: touch.clientY });
    playSound('drag');
  };

  const handleDropA2 = (e: React.DragEvent, zoneId: string) => {
    e.preventDefault();
    const itemId = e.dataTransfer.getData('text/item');
    if (!itemId) return;

    playSound('drop');

    // Remove from other zones first
    const currentDragMap = { ...state.questions.a2.dragMap! };
    Object.keys(currentDragMap).forEach(key => {
        currentDragMap[key] = currentDragMap[key].filter(id => id !== itemId);
    });

    // Add to new zone
    if (!currentDragMap[zoneId]) currentDragMap[zoneId] = [];
    currentDragMap[zoneId].push(itemId);

    updateQuestion('a2', { dragMap: currentDragMap, done: true });
  };

  const handleDropC1 = (e: React.DragEvent, cellId: string) => {
    e.preventDefault();
    const chipContent = e.dataTransfer.getData('text/chip');
    if (!chipContent) return;

    playSound('drop');

    const currentCells = { ...(state.questions.c1.dragCells || {}) };
    
    // Check if this chip is already elsewhere and remove it
    Object.keys(currentCells).forEach(key => {
        if (currentCells[key] === chipContent) delete currentCells[key];
    });

    currentCells[cellId] = chipContent;
    updateQuestion('c1', { dragCells: currentCells, done: true });
  };

  const calculateScore = useCallback(() => {
    let newScore = 0;
    const { questions } = state;
    const { a1, a2, a3, b1, b2, c1, c2 } = QUIZ_CONTENT;

    // A1
    if (questions.a1.value === a1.correct) {
      newScore += 1;
      updateQuestion('a1', { feedback: { type: 'success', message: a1.explain.ok } });
    } else if (questions.a1.value) {
      updateQuestion('a1', { feedback: { type: 'error', message: a1.explain.bad } });
    }

    // A2
    const hist = questions.a2.dragMap?.history || [];
    const cult = questions.a2.dragMap?.culture || [];
    const okHist = hist.length === 2 && hist.every(i => a2.correctMap.history.includes(i));
    const okCult = cult.length === 2 && cult.every(i => a2.correctMap.culture.includes(i));
    if (okHist && okCult) {
      newScore += 2;
      updateQuestion('a2', { feedback: { type: 'success', message: "Tuyệt vời! Bạn đã phân loại chính xác." } });
    } else if (hist.length > 0 || cult.length > 0) {
      updateQuestion('a2', { feedback: { type: 'error', message: "Chưa chính xác hoàn toàn. Hãy xem lại gợi ý." } });
    }

    // A3
    if (questions.a3.value === a3.correct) {
      newScore += 1;
      updateQuestion('a3', { feedback: { type: 'success', message: a3.explain.ok } });
    } else if (questions.a3.value) {
      updateQuestion('a3', { feedback: { type: 'error', message: a3.explain.bad } });
    }

    // B1
    if (questions.b1.value === b1.correct) {
      newScore += 1;
      updateQuestion('b1', { feedback: { type: 'success', message: b1.explain.ok } });
    } else if (questions.b1.value) {
      updateQuestion('b1', { feedback: { type: 'error', message: b1.explain.bad } });
    }

    // B2
    const b2Vals = Array.isArray(questions.b2.value) ? questions.b2.value : [];
    const b2Correct = b2.correct.every(v => b2Vals.includes(v)) && !b2Vals.some(v => b2.forbid.includes(v)) && b2Vals.length === b2.correct.length;
    if (b2Correct) {
      newScore += 2;
      updateQuestion('b2', { feedback: { type: 'success', message: "Chính xác! Nguyễn Trãi vừa thanh cao vừa nặng lòng vì dân." } });
    } else if (b2Vals.length > 0) {
      updateQuestion('b2', { feedback: { type: 'error', message: "Chưa đúng. Tránh chọn ý 'danh lợi'." } });
    }

    // C1
    const c1Cells = questions.c1.dragCells || {};
    let c1Correct = true;
    let c1Filled = 0;
    Object.entries(c1.correctCells).forEach(([key, val]) => {
        if (c1Cells[key] !== val) c1Correct = false;
        if (c1Cells[key]) c1Filled++;
    });
    if (c1Correct && c1Filled === 4) {
        newScore += 2;
        updateQuestion('c1', { feedback: { type: 'success', message: "Tuyệt vời. Bạn đã khái quát rất tốt." } });
    } else if (c1Filled > 0) {
        updateQuestion('c1', { feedback: { type: 'error', message: "Một số ô chưa đúng vị trí." } });
    }

    // C2 (Heuristic scoring for essay)
    const text = (questions.c2.value as string) || "";
    const wc = text.trim().split(/\s+/).length;
    if (wc >= c2.minWords - 20) {
        // Basic length check gives 1 point
        let pt = 1;
        // Basic keyword check
        if (text.toLowerCase().includes("trách nhiệm") && text.toLowerCase().includes("truyền thống")) pt += 1;
        newScore += pt;
        updateQuestion('c2', { feedback: { type: pt === 2 ? 'success' : 'info', message: `Độ dài: ${wc} từ. ${pt === 2 ? 'Đủ ý.' : 'Cần bổ sung từ khóa.'}` } });
    }

    setScore(newScore);
  }, [state]);

  const handleReset = () => {
    if (window.confirm("Bạn có chắc muốn làm lại từ đầu?")) {
      setState(INITIAL_STATE);
      setScore(0);
      setAiFeedback("");
      setC2Hint("");
    }
  };

  const scrollToQuestion = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // AI Functionality Handlers
  const handleAiEssayCheck = async () => {
      const text = state.questions.c2.value as string;
      // Lowered limit for easier testing (min 5 chars)
      if (!text || text.trim().length < 5) {
          alert("Vui lòng nhập nội dung (tối thiểu 5 ký tự) để AI chấm thử.");
          return;
      }
      setAiFeedback(""); // Clear previous feedback
      setEssayAiLoading(true);
      const res = await checkEssayWithAI(text);
      setAiFeedback(res);
      setEssayAiLoading(false);
  };

  const handleGetHintC2 = async () => {
    if (c2Hint) return; // Already loaded
    setC2HintLoading(true);
    const hint = await getHintForQuestion(QUIZ_CONTENT.c2.question);
    setC2Hint(hint);
    setC2HintLoading(false);
  };

  const handleGenerateTeacherNote = async () => {
    setTeacherNoteLoading(true);
    // Recalculate score ensures we have latest state
    calculateScore(); 
    const note = await generateTeacherReview(
        state.studentName,
        state.studentClass,
        score,
        maxScore,
        state.questions.c2.value as string
    );
    setState(prev => ({...prev, teacherNote: note}));
    setTeacherNoteLoading(false);
  };


  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-slate-900 text-slate-200 font-sans">
      <Sidebar state={state} score={score} maxScore={maxScore} scrollTo={scrollToQuestion} />

      <div className="flex-1 lg:ml-64 p-4 lg:p-8">
        <div className="max-w-5xl mx-auto grid grid-cols-1 xl:grid-cols-3 gap-8">
          
          {/* Main Content Column */}
          <div className="xl:col-span-2 space-y-8">
            {/* Header Card */}
            <div className="bg-slate-850 p-6 rounded-2xl border border-slate-700 shadow-lg">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Họ và tên</label>
                        <input 
                            type="text" 
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-cyan-500 outline-none text-white"
                            placeholder="Nhập họ tên..."
                            value={state.studentName}
                            onChange={e => setState(p => ({...p, studentName: e.target.value}))}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">Lớp</label>
                        <input 
                            type="text" 
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-cyan-500 outline-none text-white"
                            placeholder="VD: 10A1"
                            value={state.studentClass}
                            onChange={e => setState(p => ({...p, studentClass: e.target.value}))}
                        />
                    </div>
                </div>
            </div>

            {/* Section A */}
            <div className="space-y-6">
                <div className="flex items-center gap-3 mb-4">
                    <span className="px-3 py-1 bg-cyan-500/10 text-cyan-400 rounded-full text-xs font-bold border border-cyan-500/20">PHẦN A</span>
                    <h2 className="text-lg font-bold text-white">Bạch Đằng Hải Khẩu</h2>
                </div>

                {/* A1 */}
                <QuestionCard id="a1" state={state}>
                    <h3 className="text-md font-semibold text-white mb-4">{QUIZ_CONTENT.a1.question}</h3>
                    <div className="space-y-2">
                        {QUIZ_CONTENT.a1.options.map(opt => (
                            <label key={opt.id} className={`flex items-center p-3 rounded-xl border cursor-pointer transition-all ${state.questions.a1.value === opt.id ? 'bg-cyan-500/20 border-cyan-500' : 'bg-slate-900 border-slate-700 hover:bg-slate-800'}`}>
                                <input 
                                    type="radio" 
                                    name="a1" 
                                    className="w-4 h-4 text-cyan-500 focus:ring-cyan-500 bg-slate-800 border-slate-600"
                                    checked={state.questions.a1.value === opt.id}
                                    onChange={() => updateQuestion('a1', { value: opt.id, done: true })}
                                />
                                <span className="ml-3 text-sm">{opt.text}</span>
                            </label>
                        ))}
                    </div>
                </QuestionCard>

                {/* A2 Drag Drop */}
                <QuestionCard id="a2" state={state}>
                     <h3 className="text-md font-semibold text-white mb-4">{QUIZ_CONTENT.a2.question}</h3>
                     
                     <div className="bg-slate-900 p-4 rounded-xl border border-slate-700 mb-4 flex flex-wrap gap-2 min-h-[60px]">
                        {QUIZ_CONTENT.a2.items.map(item => {
                            // Only show if not in a zone
                            const isPlaced = Object.values(state.questions.a2.dragMap || {}).flat().includes(item.id);
                            if (isPlaced) return null;
                            return (
                                <div 
                                    key={item.id}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, item.id, 'item')}
                                    onTouchStart={(e) => handleTouchStart(e, item.id, 'item', item.content)}
                                    className="px-3 py-1.5 bg-slate-800 border border-slate-600 rounded-full text-xs font-medium cursor-grab active:cursor-grabbing hover:bg-slate-700 hover:border-cyan-500/50 transition-colors shadow-sm select-none touch-none"
                                >
                                    {item.content}
                                </div>
                            );
                        })}
                        {Object.values(state.questions.a2.dragMap || {}).flat().length === 0 && (
                            <span className="text-slate-500 text-xs italic self-center">Kéo các thẻ dưới đây vào ô tương ứng...</span>
                        )}
                     </div>

                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {QUIZ_CONTENT.a2.zones.map(zone => (
                            <div 
                                key={zone.id}
                                data-drop-zone="a2"
                                data-zone-id={zone.id}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => handleDropA2(e, zone.id)}
                                className={`border-2 border-dashed rounded-xl p-4 min-h-[120px] transition-colors ${state.questions.a2.dragMap?.[zone.id]?.length ? 'border-cyan-500/50 bg-cyan-500/5' : 'border-slate-700 bg-slate-900/50'}`}
                            >
                                <strong className="block text-cyan-400 text-sm mb-1">{zone.label}</strong>
                                <p className="text-xs text-slate-500 mb-3">{zone.hint}</p>
                                <div className="flex flex-wrap gap-2">
                                    {(state.questions.a2.dragMap?.[zone.id] || []).map(itemId => {
                                        const item = QUIZ_CONTENT.a2.items.find(i => i.id === itemId);
                                        return (
                                            <div key={itemId} className="px-2 py-1 bg-cyan-500 text-white rounded-md text-xs font-bold shadow-sm">
                                                {item?.content}
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        ))}
                     </div>
                </QuestionCard>

                {/* A3 Timeline */}
                <QuestionCard id="a3" state={state}>
                    <h3 className="text-md font-semibold text-white mb-4">A3. Lịch sử Bạch Đằng</h3>
                    <div className="relative border-l-2 border-slate-700 ml-3 mb-6 space-y-6">
                        {QUIZ_CONTENT.a3.timeline.map((t, idx) => (
                            <div key={idx} className="ml-6 relative">
                                <span className="absolute -left-[31px] top-1 w-3 h-3 rounded-full bg-cyan-500 ring-4 ring-slate-900"></span>
                                <h4 className="text-cyan-400 font-bold text-sm">{t.year}</h4>
                                <p className="text-slate-400 text-sm">{t.event}</p>
                            </div>
                        ))}
                    </div>
                    <p className="font-semibold text-white mb-3 text-sm">{QUIZ_CONTENT.a3.question}</p>
                    <div className="space-y-2">
                        {QUIZ_CONTENT.a3.options.map(opt => (
                            <label key={opt.id} className={`flex items-center p-3 rounded-xl border cursor-pointer transition-all ${state.questions.a3.value === opt.id ? 'bg-cyan-500/20 border-cyan-500' : 'bg-slate-900 border-slate-700 hover:bg-slate-800'}`}>
                                <input 
                                    type="radio" 
                                    name="a3"
                                    className="w-4 h-4 text-cyan-500 focus:ring-cyan-500 bg-slate-800 border-slate-600"
                                    checked={state.questions.a3.value === opt.id}
                                    onChange={() => updateQuestion('a3', { value: opt.id, done: true })}
                                />
                                <span className="ml-3 text-sm">{opt.text}</span>
                            </label>
                        ))}
                    </div>
                </QuestionCard>
            </div>

            {/* Section B */}
            <div className="space-y-6 pt-6 border-t border-slate-800">
                <div className="flex items-center gap-3 mb-4">
                    <span className="px-3 py-1 bg-purple-500/10 text-purple-400 rounded-full text-xs font-bold border border-purple-500/20">PHẦN B</span>
                    <h2 className="text-lg font-bold text-white">Ngôn Chí (Bài 3)</h2>
                </div>

                <QuestionCard id="b1" state={state}>
                    <h3 className="text-md font-semibold text-white mb-4">{QUIZ_CONTENT.b1.question}</h3>
                    <div className="space-y-2">
                        {QUIZ_CONTENT.b1.options.map(opt => (
                            <label key={opt.id} className={`flex items-center p-3 rounded-xl border cursor-pointer transition-all ${state.questions.b1.value === opt.id ? 'bg-cyan-500/20 border-cyan-500' : 'bg-slate-900 border-slate-700 hover:bg-slate-800'}`}>
                                <input 
                                    type="radio" 
                                    name="b1"
                                    className="w-4 h-4 text-cyan-500 focus:ring-cyan-500 bg-slate-800 border-slate-600"
                                    checked={state.questions.b1.value === opt.id}
                                    onChange={() => updateQuestion('b1', { value: opt.id, done: true })}
                                />
                                <span className="ml-3 text-sm">{opt.text}</span>
                            </label>
                        ))}
                    </div>
                </QuestionCard>

                <QuestionCard id="b2" state={state}>
                     <h3 className="text-md font-semibold text-white mb-4">{QUIZ_CONTENT.b2.question}</h3>
                     <div className="space-y-2">
                        {QUIZ_CONTENT.b2.options.map(opt => {
                            const currentVals = (state.questions.b2.value as string[]) || [];
                            const isChecked = currentVals.includes(opt.id);
                            return (
                                <label key={opt.id} className={`flex items-center p-3 rounded-xl border cursor-pointer transition-all ${isChecked ? 'bg-cyan-500/20 border-cyan-500' : 'bg-slate-900 border-slate-700 hover:bg-slate-800'}`}>
                                    <input 
                                        type="checkbox" 
                                        className="w-4 h-4 text-cyan-500 rounded focus:ring-cyan-500 bg-slate-800 border-slate-600"
                                        checked={isChecked}
                                        onChange={() => {
                                            const newVals = isChecked 
                                                ? currentVals.filter(v => v !== opt.id)
                                                : [...currentVals, opt.id];
                                            updateQuestion('b2', { value: newVals, done: newVals.length > 0 });
                                        }}
                                    />
                                    <span className="ml-3 text-sm">{opt.text}</span>
                                </label>
                            );
                        })}
                    </div>
                </QuestionCard>
            </div>

             {/* Section C */}
             <div className="space-y-6 pt-6 border-t border-slate-800">
                <div className="flex items-center gap-3 mb-4">
                    <span className="px-3 py-1 bg-yellow-500/10 text-yellow-400 rounded-full text-xs font-bold border border-yellow-500/20">PHẦN C</span>
                    <h2 className="text-lg font-bold text-white">Vận Dụng</h2>
                </div>

                <QuestionCard id="c1" state={state}>
                    <h3 className="text-md font-semibold text-white mb-4">{QUIZ_CONTENT.c1.question}</h3>
                    
                    {/* Chip Bank */}
                    <div className="bg-slate-900 p-3 rounded-xl border border-slate-700 mb-4 flex flex-wrap gap-2">
                        {QUIZ_CONTENT.c1.items.map(txt => {
                             const isPlaced = Object.values(state.questions.c1.dragCells || {}).includes(txt);
                             if (isPlaced) return null;
                             return (
                                 <div 
                                    key={txt}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, txt, 'chip')}
                                    onTouchStart={(e) => handleTouchStart(e, txt, 'chip', txt)}
                                    className="px-3 py-1 bg-slate-800 border border-slate-600 rounded-full text-xs font-medium cursor-grab shadow-sm select-none touch-none"
                                 >
                                     {txt}
                                 </div>
                             )
                        })}
                         {Object.values(state.questions.c1.dragCells || {}).length === 0 && (
                            <span className="text-slate-500 text-xs italic">Ngân hàng từ khóa...</span>
                        )}
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left text-slate-400 border border-slate-700 rounded-lg overflow-hidden">
                            <thead className="text-xs uppercase bg-slate-900 text-slate-400">
                                <tr>
                                    <th className="px-4 py-3 border-b border-r border-slate-700">Nội dung</th>
                                    {QUIZ_CONTENT.c1.cols.map(c => (
                                        <th key={c.id} className="px-4 py-3 border-b border-slate-700">{c.label}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {QUIZ_CONTENT.c1.rows.map(row => (
                                    <tr key={row.id} className="border-b border-slate-700 last:border-b-0 bg-slate-800/50">
                                        <td className="px-4 py-3 font-medium text-white border-r border-slate-700">{row.label}</td>
                                        {QUIZ_CONTENT.c1.cols.map(col => {
                                            const cellId = `${col.id}-${row.id}`;
                                            const val = state.questions.c1.dragCells?.[cellId];
                                            return (
                                                <td 
                                                    key={cellId} 
                                                    data-drop-zone="c1"
                                                    data-cell-id={cellId}
                                                    onDragOver={(e) => e.preventDefault()}
                                                    onDrop={(e) => handleDropC1(e, cellId)}
                                                    className={`px-2 py-2 border-r border-slate-700 last:border-r-0 min-w-[140px] transition-colors ${val ? 'bg-cyan-500/10' : 'hover:bg-slate-800'}`}
                                                >
                                                    <div className={`w-full min-h-[40px] rounded border-2 border-dashed flex items-center justify-center text-xs p-1 text-center ${val ? 'border-cyan-500/50 text-cyan-300' : 'border-slate-700 text-slate-600'}`}>
                                                        {val || "Thả vào đây"}
                                                    </div>
                                                </td>
                                            )
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </QuestionCard>

                <QuestionCard id="c2" state={state}>
                     <div className="flex justify-between items-start mb-4">
                        <h3 className="text-md font-semibold text-white">{QUIZ_CONTENT.c2.question}</h3>
                        <button 
                            onClick={handleGetHintC2}
                            disabled={c2HintLoading}
                            className="text-xs bg-slate-700 hover:bg-slate-600 text-cyan-400 px-3 py-1 rounded-full transition-colors flex items-center gap-1 disabled:opacity-50"
                        >
                            {c2HintLoading ? (
                                <span className="animate-spin h-3 w-3 border-2 border-cyan-400 border-t-transparent rounded-full"></span>
                            ) : (
                                <span>✨</span>
                            )}
                            Gợi ý AI
                        </button>
                     </div>

                     {c2Hint && (
                         <div className="mb-4 p-3 bg-cyan-900/20 border border-cyan-500/30 rounded-xl relative">
                             <button onClick={() => setC2Hint("")} className="absolute top-2 right-2 text-cyan-500 hover:text-cyan-300">✕</button>
                             <h4 className="text-xs font-bold text-cyan-400 uppercase mb-1">Gợi ý từ AI</h4>
                             <p className="text-sm text-slate-300 whitespace-pre-line">{c2Hint}</p>
                         </div>
                     )}
                     
                     <div className="relative">
                         <textarea 
                            className="w-full h-40 bg-slate-900 border border-slate-700 rounded-xl p-4 text-white text-sm focus:ring-2 focus:ring-cyan-500 outline-none resize-none"
                            placeholder="Nhập bài làm của bạn (tối thiểu 5 ký tự để chấm thử)..."
                            value={state.questions.c2.value as string}
                            onChange={(e) => {
                                const text = e.target.value;
                                updateQuestion('c2', { value: text, done: text.trim().split(/\s+/).length > 10 });
                            }}
                         />
                         <div className="absolute bottom-3 right-3 text-xs text-slate-500">
                             {(state.questions.c2.value as string || "").trim().split(/\s+/).filter(w => w).length} từ
                         </div>
                     </div>
                     
                     {/* AI Feedback Section */}
                     <div className="mt-4 flex gap-3">
                         <button 
                            onClick={handleAiEssayCheck}
                            disabled={essayAiLoading}
                            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
                         >
                            {essayAiLoading ? (
                                <>
                                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                    Đang phân tích...
                                </>
                            ) : (
                                <>🤖 Chấm thử bằng AI</>
                            )}
                         </button>
                     </div>
                     
                     {aiFeedback && (
                         <div className="mt-4 p-4 bg-purple-900/20 border border-purple-500/30 rounded-xl animate-fade-in">
                             <div className="flex items-start gap-3">
                                 <div className="p-2 bg-purple-500/20 rounded-lg">✨</div>
                                 <div className="flex-1">
                                     <h4 className="text-sm font-bold text-purple-400 mb-1">Nhận xét từ AI</h4>
                                     <p className="text-sm text-slate-300 whitespace-pre-line leading-relaxed">{aiFeedback}</p>
                                 </div>
                                 <button onClick={() => setAiFeedback("")} className="text-slate-500 hover:text-white">✕</button>
                             </div>
                         </div>
                     )}
                </QuestionCard>
             </div>

          </div>

          {/* Right Dashboard Column */}
          <div className="xl:col-span-1">
            <Dashboard 
                score={score} 
                maxScore={maxScore} 
                onCheckAll={calculateScore}
                onReset={handleReset}
                teacherNote={state.teacherNote}
                setTeacherNote={(s) => setState(p => ({...p, teacherNote: s}))}
                onAiSuggestNote={handleGenerateTeacherNote}
                isAiSuggesting={teacherNoteLoading}
                onCopyReport={() => {
                    const report = `Học sinh: ${state.studentName} (${state.studentClass})\nĐiểm: ${score}/${maxScore}\nGhi chú: ${state.teacherNote}`;
                    navigator.clipboard.writeText(report);
                    alert("Đã sao chép báo cáo!");
                }}
            />
          </div>

        </div>
        
        {/* Touch Drag Overlay */}
        {touchDragItem && (
            <div 
                className="fixed z-50 px-3 py-1 bg-cyan-500 text-white rounded-full text-xs font-bold shadow-xl pointer-events-none transform -translate-x-1/2 -translate-y-1/2 opacity-90"
                style={{ left: touchDragItem.x, top: touchDragItem.y }}
            >
                {touchDragItem.content}
            </div>
        )}
      </div>
    </div>
  );
}

const QuestionCard: React.FC<{ id: string, state: AppState, children: React.ReactNode }> = ({ id, state, children }) => {
    const feedback = state.questions[id].feedback;
    
    return (
        <div id={id} className="bg-slate-850 p-6 rounded-2xl border border-slate-700 shadow-lg relative overflow-hidden transition-all hover:border-slate-600 group">
            <div className="absolute top-0 left-0 w-1 h-full bg-slate-700 group-hover:bg-cyan-500 transition-colors"></div>
            {children}
            {feedback && (
                <div className={`mt-4 p-3 rounded-lg text-sm border flex items-start gap-3 ${feedback.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : feedback.type === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-blue-500/10 border-blue-500/20 text-blue-400'}`}>
                    <span className="text-lg">
                        {feedback.type === 'success' ? '✓' : feedback.type === 'error' ? '✕' : 'ℹ'}
                    </span>
                    <span>{feedback.message}</span>
                </div>
            )}
        </div>
    )
}

export default App;