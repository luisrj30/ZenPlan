
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Task, Habit, AppTab, Priority } from './types';
import { Icons, CATEGORIES, PRIORITIES, HABIT_COLORS } from './constants';
import { optimizeRoutine } from './services/geminiService';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.DASHBOARD);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [userName] = useState("Campeão");
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('zenplan_theme') === 'dark');

  // Monetization State
  const [isPaid, setIsPaid] = useState(() => localStorage.getItem('zenplan_is_paid') === 'true');
  const [showPaywall, setShowPaywall] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // Load persistence
  useEffect(() => {
    const savedTasks = localStorage.getItem('zenplan_tasks_v2');
    const savedHabits = localStorage.getItem('zenplan_habits_v2');
    const savedXp = localStorage.getItem('zenplan_xp');
    const savedInstallDate = localStorage.getItem('zenplan_install_date');
    const savedIsPaid = localStorage.getItem('zenplan_is_paid') === 'true';

    if (savedTasks) setTasks(JSON.parse(savedTasks));
    if (savedHabits) setHabits(JSON.parse(savedHabits));
    if (savedXp) setXp(parseInt(savedXp));
    
    let effectiveInstallDate: number;
    if (!savedInstallDate) {
      effectiveInstallDate = Date.now();
      localStorage.setItem('zenplan_install_date', effectiveInstallDate.toString());
    } else {
      effectiveInstallDate = parseInt(savedInstallDate);
    }
    
    setIsPaid(savedIsPaid);

    const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
    const hasExpired = (Date.now() - effectiveInstallDate) > sevenDaysInMs;

    if (hasExpired && !savedIsPaid) {
      setShowPaywall(true);
    }
  }, []);

  // Theme effect
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('zenplan_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('zenplan_theme', 'light');
    }
  }, [isDarkMode]);

  useEffect(() => {
    localStorage.setItem('zenplan_tasks_v2', JSON.stringify(tasks));
    localStorage.setItem('zenplan_habits_v2', JSON.stringify(habits));
    localStorage.setItem('zenplan_xp', xp.toString());
    localStorage.setItem('zenplan_is_paid', isPaid.toString());
    
    const newLevel = Math.floor(xp / 500) + 1;
    if (newLevel !== level) setLevel(newLevel);
  }, [tasks, habits, xp, isPaid]);

  // Payment Handler
  const handlePurchase = async () => {
    setIsProcessingPayment(true);
    
    try {
      // --- LOCAL PARA INTEGRAÇÃO COM GOOGLE PLAY BILLING ---
      // Exemplo conceitual:
      // const purchase = await PlayBilling.purchase('zenplan_premium');
      // if (purchase.success) { ... }
      
      // Simulação de delay de rede
      await new Promise(resolve => setTimeout(resolve, 2000));

      if (confirm("Simular aprovação do Google Play para o item 'zenplan_premium' (R$ 10,00)?")) {
        setIsPaid(true);
        setShowPaywall(false);
        localStorage.setItem('zenplan_is_paid', 'true');
        alert("🎉 Acesso Vitalício Ativado! Parabéns por investir na sua produtividade.");
      }
    } catch (error) {
      alert("Houve um erro ao processar o pagamento. Tente novamente.");
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const addXP = (amount: number) => setXp(prev => prev + amount);

  const addTask = (title: string, priority: Priority = 'medium') => {
    const newTask: Task = {
      id: Math.random().toString(36).substr(2, 9),
      title,
      completed: false,
      priority,
      category: 'Pessoal',
      dueDate: new Date().toISOString()
    };
    setTasks([newTask, ...tasks]);
    addXP(10);
  };

  const toggleTask = (id: string) => {
    setTasks(tasks.map(t => {
      if (t.id === id) {
        if (!t.completed) addXP(50);
        return { ...t, completed: !t.completed };
      }
      return t;
    }));
  };

  const toggleHabit = (id: string) => {
    const today = new Date().toISOString().split('T')[0];
    setHabits(habits.map(h => {
      if (h.id === id) {
        const isDone = !!h.history[today];
        if (!isDone) addXP(100);
        const newHistory = { ...h.history, [today]: !isDone };
        return {
          ...h,
          history: newHistory,
          streak: !isDone ? h.streak + 1 : Math.max(0, h.streak - 1),
          lastCompleted: !isDone ? today : h.lastCompleted
        };
      }
      return h;
    }));
  };

  const handleExportBackup = () => {
    const data = { tasks, habits, xp, level, isPaid, version: '1.2.0', exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zenplan_backup_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleShareBackup = async () => {
    const data = { tasks, habits, xp, level, isPaid, version: '1.2.0' };
    const text = JSON.stringify(data);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'ZenPlan Backup', text: text });
      } catch (err) { console.error("Erro ao compartilhar:", err); }
    } else {
      navigator.clipboard.writeText(text);
      alert("Backup copiado para a área de transferência!");
    }
  };

  const handleImportBackup = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (data.tasks && data.habits) {
          setTasks(data.tasks);
          setHabits(data.habits);
          setXp(data.xp || 0);
          setLevel(data.level || 1);
          if (data.isPaid) setIsPaid(true);
          alert("Backup restaurado com sucesso!");
        } else { alert("Arquivo de backup inválido."); }
      } catch (err) { alert("Erro ao ler o arquivo de backup."); }
    };
    reader.readAsText(file);
  };

  const xpProgress = ((xp % 500) / 500) * 100;

  if (showPaywall) {
    return (
      <div className={`fixed inset-0 z-[100] flex items-center justify-center p-6 ${isDarkMode ? 'bg-slate-950' : 'bg-slate-50'} transition-all duration-500`}>
        <div className={`w-full max-w-md p-8 rounded-[3rem] border shadow-2xl space-y-8 text-center transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-indigo-500/10' : 'bg-white border-slate-100 shadow-slate-200'}`}>
          <div className="w-20 h-20 bg-indigo-600 rounded-[2rem] flex items-center justify-center text-white text-3xl mx-auto shadow-2xl shadow-indigo-500/40 animate-bounce">
            {isProcessingPayment ? <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin"></div> : '✨'}
          </div>
          <div className="space-y-2">
            <h2 className={`text-3xl font-black leading-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Seu teste de 7 dias <br/> chegou ao fim!</h2>
            <p className="text-slate-500 text-sm font-medium">Espero que o ZenPlan tenha ajudado você a dominar a sua rotina.</p>
          </div>
          
          <div className="space-y-4">
            {[
              "Acesso vitalício ilimitado",
              "Inteligência Artificial Premium",
              "Backup e Sincronização em Nuvem"
            ].map((benefit, i) => (
              <div key={i} className={`p-5 rounded-3xl flex items-center gap-4 text-left transition-colors border ${isDarkMode ? 'bg-slate-800 border-slate-700/50' : 'bg-slate-50 border-slate-100'}`}>
                <div className="w-6 h-6 rounded-full bg-indigo-600/10 flex items-center justify-center text-indigo-500 font-black">
                  <Icons.CheckCircle />
                </div>
                <p className={`text-xs font-bold uppercase tracking-wide ${isDarkMode ? 'text-slate-200' : 'text-slate-700'}`}>{benefit}</p>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pagamento Único</span>
              <span className="text-4xl font-black text-indigo-600">R$ 10,00</span>
            </div>
            <button 
              onClick={handlePurchase}
              disabled={isProcessingPayment}
              className={`w-full py-5 rounded-3xl bg-indigo-600 text-white font-black text-sm uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl shadow-indigo-500/30 flex items-center justify-center gap-3 ${isProcessingPayment ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {isProcessingPayment ? 'PROCESSANDO...' : 'DESBLOQUEAR TUDO AGORA'}
            </button>
            <button 
              onClick={() => { if(confirm("Deseja restaurar dados? Você pode importar um backup se já pagou anteriormente.")) setActiveTab(AppTab.SETTINGS); setShowPaywall(false); }}
              className={`text-xs font-bold transition-colors ${isDarkMode ? 'text-slate-500 hover:text-indigo-400' : 'text-slate-400 hover:text-indigo-600'}`}
            >
              Já paguei / Restaurar Backup
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col min-h-screen ${isDarkMode ? 'bg-slate-950 text-white' : 'bg-[#F8FAFC] text-slate-900'} transition-colors duration-300`}>
      {/* Header */}
      <div className={`px-6 pt-12 pb-6 shadow-sm sticky top-0 z-40 transition-colors ${isDarkMode ? 'bg-slate-900 border-b border-slate-800' : 'bg-white border-b border-slate-100'}`}>
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-3">
             <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-lg font-bold">
               {level}
             </div>
             <div>
               <h2 className="font-bold leading-tight">Nível {level}</h2>
               <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{xp} XP TOTAL</p>
             </div>
          </div>
          <div className="flex gap-2">
            {!isPaid && (
              <button 
                onClick={() => setShowPaywall(true)}
                className="px-3 py-2 bg-amber-500 text-white text-[10px] font-black rounded-xl animate-pulse uppercase tracking-tighter"
              >
                TESTE ATIVO
              </button>
            )}
            <button onClick={() => setActiveTab(AppTab.SETTINGS)} className={`p-2 rounded-xl transition-colors ${isDarkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-50 text-slate-400'}`}>
              <Icons.Settings />
            </button>
          </div>
        </div>
        <div className={`w-full h-2.5 rounded-full overflow-hidden shadow-inner ${isDarkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
          <div 
            className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 h-full transition-all duration-1000" 
            style={{ width: `${xpProgress}%` }}
          ></div>
        </div>
      </div>

      <main className="flex-1 pb-32 px-5 pt-6 max-w-lg mx-auto w-full space-y-8 animate-in fade-in duration-700">
        {activeTab === AppTab.DASHBOARD && (
          <div className="space-y-8">
            <section>
              <h1 className="text-3xl font-black mb-1 text-slate-900 dark:text-white">Olá, {userName}!</h1>
              <p className="text-slate-500 text-sm font-medium">Você tem {tasks.filter(t => !t.completed).length} metas para hoje.</p>
            </section>

            <div className="grid grid-cols-2 gap-4">
               <div className={`p-5 rounded-[2rem] border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100 shadow-xl shadow-slate-200/50'}`}>
                 <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500 mb-3">
                   <Icons.CheckCircle />
                 </div>
                 <span className={`block text-2xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{tasks.filter(t => t.completed).length}</span>
                 <span className="text-[10px] font-bold text-slate-400 uppercase">Feitas</span>
               </div>
               <div className={`p-5 rounded-[2rem] border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100 shadow-xl shadow-slate-200/50'}`}>
                 <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-500 mb-3">
                   <Icons.Trophy />
                 </div>
                 <span className={`block text-2xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{habits.reduce((acc, h) => acc + h.streak, 0)}</span>
                 <span className="text-[10px] font-bold text-slate-400 uppercase">Streak Total</span>
               </div>
            </div>

            <div className="bg-slate-900 dark:bg-indigo-950 rounded-[2.5rem] p-7 text-white relative overflow-hidden shadow-2xl group transition-colors">
               <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/20 blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-indigo-500/40 transition-all duration-700"></div>
               <div className="relative z-10">
                 <div className="flex items-center gap-2 text-indigo-400 mb-2">
                   <Icons.Sparkles />
                   <span className="text-[10px] font-black uppercase tracking-[0.2em]">IA Premium</span>
                 </div>
                 <h3 className="text-xl font-bold mb-4 leading-tight">Otimize seu dia com <br/>Inteligência Artificial</h3>
                 <button 
                  onClick={() => setActiveTab(AppTab.AI)}
                  className="bg-white text-slate-900 px-6 py-3 rounded-2xl text-xs font-black shadow-lg flex items-center gap-2 hover:scale-105 active:scale-95 transition-all"
                 >
                   ANÁLISE DE ROTINA
                 </button>
               </div>
            </div>

            <section>
              <div className="flex justify-between items-end mb-4 px-2">
                <h3 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Próximas Metas</h3>
                <button onClick={() => setActiveTab(AppTab.TASKS)} className="text-xs font-bold text-indigo-600">Ver Todas</button>
              </div>
              <div className="space-y-3">
                {tasks.filter(t => !t.completed).slice(0, 3).map(task => (
                  <div key={task.id} onClick={() => toggleTask(task.id)} className={`p-5 rounded-3xl border flex items-center gap-4 cursor-pointer active:scale-95 transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-50 shadow-sm'}`}>
                    <div className="w-6 h-6 rounded-lg border-2 border-slate-200 dark:border-slate-700 flex items-center justify-center">
                      {task.completed && <div className="w-3 h-3 bg-indigo-600 rounded-sm animate-in zoom-in"></div>}
                    </div>
                    <span className={`flex-1 font-bold text-sm ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>{task.title}</span>
                    <span className={`text-[9px] px-2 py-1 rounded-lg font-black uppercase ${PRIORITIES[task.priority].color}`}>
                      {PRIORITIES[task.priority].label}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === AppTab.TASKS && (
          <div className="space-y-6 animate-in slide-in-from-bottom-8 duration-500">
             <h2 className={`text-3xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Minhas Tarefas</h2>
             <div className="relative group">
              <input 
                type="text" 
                placeholder="Qual o foco de agora?" 
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const target = e.target as HTMLInputElement;
                    if (target.value.trim()) {
                      addTask(target.value);
                      target.value = '';
                    }
                  }
                }}
                className={`w-full pl-6 pr-14 py-5 rounded-3xl border-none shadow-xl transition-all text-sm font-medium ${isDarkMode ? 'bg-slate-900 text-white focus:ring-indigo-500' : 'bg-white text-slate-900 shadow-slate-200/50 focus:ring-indigo-500'}`}
              />
              <div className="absolute right-5 top-1/2 -translate-y-1/2 w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                <Icons.Plus />
              </div>
            </div>
            
            <div className="space-y-4">
               {tasks.map(task => (
                 <div key={task.id} className={`p-5 rounded-[2rem] border transition-all flex items-center gap-4 ${task.completed ? 'bg-slate-50 dark:bg-slate-900/50 border-transparent opacity-50' : isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100 shadow-md'}`}>
                   <button onClick={() => toggleTask(task.id)} className={`w-8 h-8 rounded-xl border-2 flex items-center justify-center transition-colors ${task.completed ? 'bg-indigo-600 border-indigo-600' : 'border-slate-200 dark:border-slate-700'}`}>
                      {task.completed && <Icons.CheckCircle />}
                   </button>
                   <div className="flex-1">
                     <p className={`font-bold text-sm ${task.completed ? 'line-through text-slate-400' : isDarkMode ? 'text-white' : 'text-slate-900'}`}>{task.title}</p>
                     <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">{task.category}</p>
                   </div>
                 </div>
               ))}
            </div>
          </div>
        )}

        {activeTab === AppTab.HABITS && (
          <div className="space-y-6 animate-in slide-in-from-bottom-8 duration-500">
             <div className="flex justify-between items-center">
              <h2 className={`text-3xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Hábitos</h2>
              <button 
                onClick={() => {
                  const name = prompt("Nome do novo hábito:");
                  if (name) {
                    const newHabit: Habit = {
                      id: Math.random().toString(36).substr(2, 9),
                      name,
                      streak: 0,
                      lastCompleted: null,
                      history: {},
                      color: HABIT_COLORS[Math.floor(Math.random() * HABIT_COLORS.length)]
                    };
                    setHabits([...habits, newHabit]);
                  }
                }}
                className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg"
              >
                <Icons.Plus />
              </button>
            </div>
            <div className="grid gap-5">
              {habits.map(h => (
                <div key={h.id} className={`p-6 rounded-[2.5rem] border flex items-center justify-between transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100 shadow-xl shadow-slate-200/40'}`}>
                   <div className="flex items-center gap-5">
                      <div className={`w-14 h-14 rounded-[1.25rem] ${h.color} flex items-center justify-center text-white text-xl shadow-lg`}>
                        🔥
                      </div>
                      <div>
                        <h4 className={`font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{h.name}</h4>
                        <p className="text-xs font-bold text-orange-500 uppercase tracking-tighter">{h.streak} dias seguidos</p>
                      </div>
                   </div>
                   <button 
                    onClick={() => toggleHabit(h.id)}
                    className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${!!h.history[new Date().toISOString().split('T')[0]] ? 'bg-emerald-500 text-white' : isDarkMode ? 'bg-slate-800 text-slate-500' : 'bg-slate-100 text-slate-400'}`}
                   >
                     {!!h.history[new Date().toISOString().split('T')[0]] ? 'FEITO' : 'MARCAR'}
                   </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === AppTab.AI && (
          <div className="space-y-8 animate-in zoom-in-95 duration-500">
            <div className="text-center">
              <h2 className={`text-3xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Consultoria ZenPlan</h2>
              <p className="text-slate-500 text-sm mt-2">Nossa inteligência artificial analisa seu perfil.</p>
            </div>

            {isAiLoading ? (
               <div className="flex flex-col items-center justify-center py-24 space-y-6">
                 <div className="relative">
                    <div className="w-20 h-20 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center text-2xl animate-pulse">✨</div>
                 </div>
                 <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Sincronizando neurônios...</p>
               </div>
            ) : aiAdvice ? (
               <div className={`rounded-[3rem] p-10 prose dark:prose-invert max-w-none transition-all ${isDarkMode ? 'bg-slate-900 border border-slate-800 shadow-indigo-500/5' : 'bg-white border border-slate-100 shadow-2xl shadow-slate-200'}`}>
                 <div className={`whitespace-pre-wrap leading-relaxed font-medium ${isDarkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                   {aiAdvice}
                 </div>
                 <button 
                  onClick={() => { setIsAiLoading(true); optimizeRoutine(tasks, habits).then(res => { setAiAdvice(res); setIsAiLoading(false); }) }}
                  className="mt-10 w-full py-5 rounded-3xl bg-slate-900 dark:bg-indigo-600 text-white font-black text-xs uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl"
                 >
                   RECALCULAR ESTRATÉGIA
                 </button>
               </div>
            ) : (
              <div className={`p-10 rounded-[3rem] text-center border-2 border-dashed transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <Icons.Sparkles />
                <p className="mt-4 text-slate-400 font-medium mb-8">Nenhuma análise pendente. Vamos otimizar sua rotina?</p>
                <button 
                  onClick={() => { setIsAiLoading(true); optimizeRoutine(tasks, habits).then(res => { setAiAdvice(res); setIsAiLoading(false); }) }}
                  className="bg-indigo-600 text-white px-10 py-5 rounded-3xl font-black text-xs uppercase tracking-[0.2em] shadow-2xl"
                >
                  GERAR INSIGHTS
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === AppTab.SETTINGS && (
          <div className="space-y-8 animate-in fade-in duration-500 pb-20">
            <h2 className={`text-3xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Configurações</h2>
            
            <section className={`rounded-[2.5rem] p-8 space-y-6 transition-all ${isDarkMode ? 'bg-slate-900 border border-slate-800' : 'bg-white shadow-xl shadow-slate-200/50'}`}>
              <h3 className="font-black uppercase tracking-widest text-xs text-slate-400">Aparência</h3>
              <div className={`flex items-center justify-between p-4 rounded-3xl transition-colors ${isDarkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                <div className="flex items-center gap-3">
                  <span className="text-xl">{isDarkMode ? '🌙' : '☀️'}</span>
                  <span className={`font-bold text-sm ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>Modo Escuro</span>
                </div>
                <button 
                  onClick={() => setIsDarkMode(!isDarkMode)}
                  className={`w-14 h-8 rounded-full transition-all relative ${isDarkMode ? 'bg-indigo-600' : 'bg-slate-200'}`}
                >
                  <div className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-md transition-all ${isDarkMode ? 'left-7' : 'left-1'}`}></div>
                </button>
              </div>
            </section>

            <section className={`rounded-[2.5rem] p-8 space-y-6 transition-all ${isDarkMode ? 'bg-slate-900 border border-slate-800' : 'bg-white shadow-xl shadow-slate-200/50'}`}>
              <h3 className="font-black uppercase tracking-widest text-xs text-slate-400">Assinatura</h3>
              <div className={`p-5 rounded-3xl transition-colors border ${isPaid ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-amber-500/10 border-amber-500/30'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`font-black text-sm ${isPaid ? 'text-emerald-500' : 'text-amber-500'}`}>
                      {isPaid ? 'ACESSO VITALÍCIO ATIVO' : 'MODO TESTE (7 DIAS)'}
                    </p>
                    {!isPaid && <p className={`text-[10px] font-bold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Expira em breve. Apoie o app!</p>}
                  </div>
                  {!isPaid && (
                    <button 
                      onClick={() => setShowPaywall(true)}
                      className="px-4 py-2 bg-indigo-600 text-white text-[10px] font-black rounded-xl shadow-lg shadow-indigo-500/20"
                    >
                      ATIVAR
                    </button>
                  )}
                </div>
              </div>
            </section>

            <section className={`rounded-[2.5rem] p-8 space-y-6 transition-all ${isDarkMode ? 'bg-slate-900 border border-slate-800' : 'bg-white shadow-xl shadow-slate-200/50'}`}>
              <h3 className="font-black uppercase tracking-widest text-xs text-slate-400">Backup e Dados</h3>
              
              <div className="grid grid-cols-1 gap-3">
                {[
                  { icon: '💾', title: 'Fazer Backup Local', desc: 'Salva um arquivo JSON no seu dispositivo.', action: handleExportBackup },
                  { icon: '📤', title: 'Compartilhar Backup', desc: 'Envia os dados via WhatsApp ou E-mail.', action: handleShareBackup },
                ].map((item, idx) => (
                  <button 
                    key={idx}
                    onClick={item.action}
                    className={`flex items-center gap-4 p-4 rounded-3xl transition-all text-left border ${isDarkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700' : 'bg-slate-50 border-slate-100 hover:bg-slate-100'}`}
                  >
                    <span className="text-xl">{item.icon}</span>
                    <div>
                      <p className={`font-bold text-sm ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>{item.title}</p>
                      <p className="text-[10px] text-slate-400">{item.desc}</p>
                    </div>
                  </button>
                ))}

                <label className={`flex items-center gap-4 p-4 rounded-3xl transition-all text-left cursor-pointer border ${isDarkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700' : 'bg-slate-50 border-slate-100 hover:bg-slate-100'}`}>
                  <span className="text-xl">📥</span>
                  <div>
                    <p className={`font-bold text-sm ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>Restaurar Backup</p>
                    <p className="text-[10px] text-slate-400">Carrega dados de um arquivo anterior.</p>
                  </div>
                  <input type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
                </label>
              </div>

              <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                <button 
                  onClick={() => { if(confirm("Você deseja realmente restaurar as configurações de fabrica do aplicativo?")) { localStorage.clear(); window.location.reload(); } }}
                  className="w-full py-4 text-xs font-black text-rose-500 uppercase tracking-widest hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-2xl transition-all"
                >
                  CONFIGURAÇÕES DE FÁBRICA
                </button>
              </div>
            </section>

            <section className={`rounded-[2.5rem] p-8 space-y-6 transition-all ${isDarkMode ? 'bg-slate-900 border border-slate-800' : 'bg-white shadow-xl shadow-slate-200/50'}`}>
              <h3 className="font-black uppercase tracking-widest text-xs text-slate-400">Sobre</h3>
              <div className="space-y-4">
                <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-slate-300' : 'text-slate-500'}`}>
                  <b>ZenPlan</b> é seu companheiro de produtividade definitivo, combinando gestão de tarefas, rastreio de hábitos e inteligência artificial para otimizar sua rotina diária.
                </p>
                <div className={`p-5 rounded-3xl space-y-3 transition-colors border ${isDarkMode ? 'bg-slate-800 border-slate-700/50' : 'bg-slate-50 border-slate-100'}`}>
                  <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Informações Técnicas</p>
                  <div className="flex justify-between items-center">
                    <span className={`text-xs font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>Versão:</span>
                    <span className={`text-xs font-black ${isDarkMode ? 'text-white' : 'text-indigo-600'}`}>1.2.0</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className={`text-xs font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>Desenvolvedor:</span>
                    <span className={`text-sm font-black ${isDarkMode ? 'text-indigo-400' : 'text-indigo-600'}`}>LUIS CLAUDIO E GOMES</span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <button 
        onClick={() => {
          setIsVoiceActive(!isVoiceActive);
          if(!isVoiceActive) alert("Assistente de Voz Gemini Live iniciando... Fale suas tarefas!");
        }}
        className={`fixed right-6 bottom-32 w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all duration-500 z-50 ${isVoiceActive ? 'bg-rose-500 scale-125 animate-pulse text-white ring-8 ring-rose-500/20' : isDarkMode ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-indigo-400 hover:scale-110'}`}
      >
        <Icons.Mic />
      </button>

      <div className="fixed bottom-8 left-6 right-6 z-50">
        <nav className={`glass h-20 rounded-[2.5rem] shadow-2xl flex items-center justify-around px-4 border transition-colors ${isDarkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-white/80 border-white/40'}`}>
          <NavButton active={activeTab === AppTab.DASHBOARD} isDarkMode={isDarkMode} onClick={() => setActiveTab(AppTab.DASHBOARD)} icon={<Icons.Home />} />
          <NavButton active={activeTab === AppTab.TASKS} isDarkMode={isDarkMode} onClick={() => setActiveTab(AppTab.TASKS)} icon={<Icons.CheckCircle />} />
          <div className="w-12 h-12 flex items-center justify-center opacity-0"></div>
          <NavButton active={activeTab === AppTab.HABITS} isDarkMode={isDarkMode} onClick={() => setActiveTab(AppTab.HABITS)} icon={<Icons.Activity />} />
          <NavButton active={activeTab === AppTab.AI} isDarkMode={isDarkMode} onClick={() => setActiveTab(AppTab.AI)} icon={<Icons.Sparkles />} />
        </nav>
      </div>
    </div>
  );
};

const NavButton = ({ active, onClick, icon, isDarkMode }: { active: boolean, onClick: () => void, icon: React.ReactNode, isDarkMode: boolean }) => (
  <button 
    onClick={onClick}
    className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 ${active ? (isDarkMode ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-white') + ' shadow-xl scale-110' : 'text-slate-400 hover:text-slate-600'}`}
  >
    {icon}
  </button>
);

export default App;
