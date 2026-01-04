
import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  Image as ImageIcon, 
  Sparkles, 
  Loader2, 
  ArrowRight, 
  ShieldCheck, 
  Layers,
  CheckCircle2,
  Circle,
  AlertCircle,
  Copy,
  Share2,
  Download,
  ExternalLink,
  Bot,
  Zap,
  Languages,
  Monitor,
  Type as TypeIcon,
  FileArchive
} from 'lucide-react';
import JSZip from 'jszip';
import { NeumorphicButton } from './components/NeumorphicButton';
import { analyzeImage } from './services/imageAnalyzer';
import { generatePSD } from './services/psdGenerator';
import { ImageAnalysis, ProcessingState, ProcessingStep } from './types';

const INITIAL_STEPS: ProcessingStep[] = [
  { id: 'read', label: '引擎预热与图像加载', status: 'pending' },
  { id: 'analyze', label: '语义独立性深度分析', status: 'pending' },
  { id: 'extract', label: '矢量化文字图层重建', status: 'pending' },
  { id: 'segment', label: '语义对象分层释放', status: 'pending' },
  { id: 'build', label: '构建分层 PSD 容器', status: 'pending' },
  { id: 'package', label: '资产包 (ZIP) 封装', status: 'pending' },
];

const App: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ImageAnalysis | null>(null);
  const [currentPsdBlob, setCurrentPsdBlob] = useState<Blob | null>(null);
  const [showShareGuide, setShowShareGuide] = useState(false);
  const [activeTab, setActiveTab] = useState<'prompt' | 'agent'>('prompt');
  const [language, setLanguage] = useState<'zh' | 'en'>('zh');
  const [status, setStatus] = useState<ProcessingState>({
    isProcessing: false,
    error: null,
    progress: 0,
    steps: INITIAL_STEPS
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 当文件变更时，自动触发处理流程
  useEffect(() => {
    if (selectedFile && previewUrl) {
      processImage(selectedFile, previewUrl);
    }
  }, [selectedFile, previewUrl]);

  const updateStepStatus = (id: string, newStatus: 'pending' | 'active' | 'completed' | 'error') => {
    setStatus(prev => ({
      ...prev,
      steps: prev.steps.map(step => step.id === id ? { ...step, status: newStatus } : step)
    }));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 15 * 1024 * 1024) {
        setStatus(prev => ({ ...prev, error: "文件过大，请控制在 15MB 以内" }));
        return;
      }
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      setSelectedFile(file);
      setAnalysis(null);
      setCurrentPsdBlob(null);
      setStatus(prev => ({ ...prev, error: null, progress: 0, steps: INITIAL_STEPS, isProcessing: false }));
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    alert(`${label}已复制`);
  };

  const processImage = async (file: File, url: string) => {
    try {
      setStatus(prev => ({ ...prev, isProcessing: true, error: null, progress: 5, steps: INITIAL_STEPS.map((s, i) => i === 0 ? { ...s, status: 'active' } : s) }));
      
      await new Promise(r => setTimeout(r, 800));
      updateStepStatus('read', 'completed');
      updateStepStatus('analyze', 'active');
      setStatus(prev => ({ ...prev, progress: 20 }));

      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve) => {
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      const base64 = await base64Promise;

      const result = await analyzeImage(base64);
      setAnalysis(result);
      updateStepStatus('analyze', 'completed');
      updateStepStatus('extract', 'active');
      setStatus(prev => ({ ...prev, progress: 40 }));

      await new Promise(r => setTimeout(r, 1000));
      updateStepStatus('extract', 'completed');
      updateStepStatus('segment', 'active');
      setStatus(prev => ({ ...prev, progress: 60 }));

      await new Promise(r => setTimeout(r, 1000));
      updateStepStatus('segment', 'completed');
      updateStepStatus('build', 'active');
      setStatus(prev => ({ ...prev, progress: 80 }));

      const psdBlob = await generatePSD(url, result.regions, result.textLayers, result.dominantColor);
      setCurrentPsdBlob(psdBlob);
      updateStepStatus('build', 'completed');
      updateStepStatus('package', 'active');
      setStatus(prev => ({ ...prev, progress: 95 }));

      await new Promise(r => setTimeout(r, 600));
      updateStepStatus('package', 'completed');
      setStatus(prev => ({ ...prev, progress: 100 }));
      setTimeout(() => setStatus(prev => ({ ...prev, isProcessing: false })), 1000);
    } catch (err) {
      console.error(err);
      setStatus(prev => ({ ...prev, isProcessing: false, error: "自动转换中断，请手动重试。" }));
    }
  };

  const downloadZip = async () => {
    if (!currentPsdBlob || !analysis) return;
    
    const zip = new JSZip();
    const folderName = analysis.title || 'vision2psd_project';
    const folder = zip.folder(folderName);
    
    // 添加 PSD
    folder?.file(`${folderName}.psd`, currentPsdBlob);
    
    // 添加提示词清单
    const readme = `Vision2PSD AI 项目报告\n\n` +
      `标题: ${analysis.title}\n` +
      `描述: ${analysis.description}\n\n` +
      `--- [1:1 视觉还原提示词] ---\n${analysis.reversePrompt}\n\n` +
      `--- [智能体系统设定] ---\n${analysis.agentPrompt}`;
    folder?.file("项目报告.txt", readme);

    const content = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(content);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${folderName}_资产包.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getCurrentText = () => {
    if (!analysis) return "";
    if (activeTab === 'prompt') {
      return language === 'zh' ? analysis.reversePrompt : analysis.reversePrompt_en;
    } else {
      return language === 'zh' ? analysis.agentPrompt : analysis.agentPrompt_en;
    }
  };

  return (
    <div className="min-h-screen p-4 md:p-10 flex flex-col items-center justify-start overflow-y-auto bg-[#e0e5ec] text-gray-800">
      <header className="text-center mb-12 mt-4 animate-in fade-in slide-in-from-top duration-1000 w-full">
        <div className="flex items-center justify-center gap-6 mb-4">
          <div className="w-20 h-20 neu-button rounded-[2.5rem] flex items-center justify-center text-blue-600 shadow-2xl border border-white/40">
            <Layers size={44} />
          </div>
          <div className="text-left">
            <h1 className="text-6xl font-black tracking-tighter leading-tight">
              Vision2<span className="text-blue-600">PSD</span>
            </h1>
            <p className="text-gray-400 font-black uppercase tracking-[0.4em] text-[12px] opacity-70">Automated Semantic Layering Engine</p>
          </div>
        </div>
        <p className="text-gray-500 text-xl max-w-2xl mx-auto font-medium opacity-80">
          上传即分层 · 文字真实还原 · 智能体写词 · ZIP 资产包下载
        </p>
      </header>

      <main className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-24 px-4">
        {/* 左侧工作区 */}
        <section className="lg:col-span-5 flex flex-col gap-8 w-full">
          <div className="neu-flat rounded-[4rem] p-12 border border-white/20 relative overflow-hidden">
            {status.isProcessing && <div className="absolute top-0 left-0 w-full h-2 animate-shimmer"></div>}
            
            <div className="mb-8 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 neu-inset rounded-xl flex items-center justify-center text-blue-500">
                   <Upload size={20} />
                </div>
                <h2 className="text-2xl font-black text-gray-700">图像投放</h2>
              </div>
              <div className="flex gap-2">
                 <div className="w-3 h-3 rounded-full bg-red-400 shadow-inner"></div>
                 <div className="w-3 h-3 rounded-full bg-amber-400 shadow-inner"></div>
                 <div className="w-3 h-3 rounded-full bg-green-400 shadow-inner"></div>
              </div>
            </div>

            <div 
              onClick={() => !status.isProcessing && fileInputRef.current?.click()}
              className={`
                relative cursor-pointer neu-inset rounded-[3.5rem] h-[26rem] flex flex-col items-center justify-center border-4 border-dashed border-transparent
                hover:border-blue-300/40 transition-all duration-700 overflow-hidden
                ${status.isProcessing ? 'cursor-wait' : ''}
              `}
            >
              {previewUrl ? (
                <img src={previewUrl} alt="Preview" className="w-full h-full object-contain p-10 transition-transform hover:scale-[1.05] duration-1000" />
              ) : (
                <div className="flex flex-col items-center gap-6 text-gray-400">
                  <div className="w-28 h-28 neu-button rounded-full flex items-center justify-center mb-2 shadow-2xl">
                    <ImageIcon size={56} className="opacity-30" />
                  </div>
                  <div className="text-center">
                    <p className="font-black text-2xl text-gray-500">投放原始设计</p>
                    <p className="text-xs mt-3 opacity-40 uppercase tracking-[0.3em] font-bold">Smart Auto-Detect Active</p>
                  </div>
                </div>
              )}
              <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" accept="image/*" />
            </div>

            <div className="mt-12">
              {currentPsdBlob && (
                <div className="flex flex-col gap-4 animate-in slide-in-from-bottom-8">
                  <NeumorphicButton variant="primary" onClick={downloadZip} className="w-full h-20 rounded-[2rem] shadow-blue-500/10 border border-blue-200/50 text-xl font-black">
                    <FileArchive size={24} /> 下载资产包 (ZIP)
                  </NeumorphicButton>
                  <div className="grid grid-cols-2 gap-4">
                     <NeumorphicButton variant="secondary" onClick={downloadZip} className="h-16 rounded-2xl">
                       <Download size={20} /> 仅 PSD
                     </NeumorphicButton>
                     <NeumorphicButton variant="secondary" onClick={() => setShowShareGuide(true)} className="h-16 rounded-2xl">
                       <Share2 size={20} /> 分享链接
                     </NeumorphicButton>
                  </div>
                </div>
              )}
              
              {!selectedFile && !status.isProcessing && (
                 <div className="text-center p-6 neu-inset rounded-3xl opacity-50">
                    <p className="text-sm font-bold text-gray-400 italic">上传后系统将自动进行分层解析...</p>
                 </div>
              )}

              {status.error && (
                <div className="flex items-center gap-4 text-red-500 bg-red-50/30 border border-red-100 p-6 rounded-3xl mt-6">
                  <AlertCircle size={24} />
                  <p className="text-lg font-black">{status.error}</p>
                </div>
              )}
            </div>
          </div>

          {/* 图层树信息 */}
          {analysis && (
            <div className="neu-flat rounded-[3.5rem] p-10 animate-in fade-in slide-in-from-left-6 duration-1000 border border-white/20">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.4em] flex items-center gap-3">
                  <Monitor size={20} className="text-blue-500" /> Layer Hierarchy
                </h3>
                <span className="text-[10px] font-black text-blue-600 bg-blue-50/50 px-4 py-1.5 rounded-full border border-blue-100 uppercase">Pro Reconstruct</span>
              </div>
              <div className="space-y-6">
                <div className="neu-inset p-6 rounded-[2.5rem]">
                  <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-4 flex items-center gap-2">
                    <TypeIcon size={14} /> 文本对象 (可直接编辑)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.textLayers.length > 0 ? analysis.textLayers.map((t, i) => (
                      <div key={i} className="px-4 py-2 bg-purple-50/50 text-purple-600 rounded-2xl text-[11px] font-black border border-purple-100 shadow-sm">
                        {t.text.substring(0, 15)}
                      </div>
                    )) : <span className="text-xs text-gray-300 font-bold italic p-2">未发现显著文字</span>}
                  </div>
                </div>
                <div className="neu-inset p-6 rounded-[2.5rem]">
                  <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Layers size={14} /> 独立语义图层
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.regions.map((r, i) => (
                      <div key={i} className="px-4 py-2 bg-blue-50/50 text-blue-600 rounded-2xl text-[11px] font-black border border-blue-100 shadow-sm capitalize">
                        {r.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 右侧解析区 */}
        <section className="lg:col-span-7 flex flex-col gap-10 w-full">
          <div className="neu-flat rounded-[5rem] p-14 min-h-[52rem] flex flex-col border border-white/10 shadow-2xl relative">
            
            {/* 顶栏控制 */}
            <div className="flex flex-col gap-8 mb-12">
              <div className="flex gap-6">
                <button 
                  onClick={() => setActiveTab('prompt')}
                  className={`flex-1 h-20 rounded-[2.5rem] font-black transition-all flex items-center justify-center gap-4 text-xl ${
                    activeTab === 'prompt' ? 'neu-inset text-blue-600' : 'neu-button text-gray-400'
                  }`}
                >
                  <Zap size={26} /> 视觉反推提示词
                </button>
                <button 
                  onClick={() => setActiveTab('agent')}
                  className={`flex-1 h-20 rounded-[2.5rem] font-black transition-all flex items-center justify-center gap-4 text-xl ${
                    activeTab === 'agent' ? 'neu-inset text-purple-600' : 'neu-button text-gray-400'
                  }`}
                >
                  <Bot size={26} /> 智能体写词设定
                </button>
              </div>
              
              {analysis && (
                <div className="flex justify-center">
                  <div className="neu-inset p-2 rounded-3xl flex gap-2">
                    <button 
                      onClick={() => setLanguage('zh')}
                      className={`px-8 py-3 rounded-[1.2rem] text-sm font-black transition-all ${language === 'zh' ? 'neu-button text-blue-600' : 'text-gray-400 opacity-50 hover:opacity-100'}`}
                    >
                      中文呈现
                    </button>
                    <button 
                      onClick={() => setLanguage('en')}
                      className={`px-8 py-3 rounded-[1.2rem] text-sm font-black transition-all ${language === 'en' ? 'neu-button text-blue-600' : 'text-gray-400 opacity-50 hover:opacity-100'}`}
                    >
                      English
                    </button>
                  </div>
                </div>
              )}
            </div>

            {analysis ? (
              <div className="flex-1 flex flex-col gap-12 animate-in fade-in zoom-in-95 duration-1000">
                <div className="flex items-center justify-between px-6">
                  <div className="flex items-center gap-6">
                    <div className={`p-4 rounded-[1.5rem] shadow-xl ${activeTab === 'prompt' ? 'bg-blue-100 text-blue-600' : 'bg-purple-100 text-purple-600'}`}>
                      {activeTab === 'prompt' ? <Zap size={32} /> : <Bot size={32} />}
                    </div>
                    <div>
                      <h3 className="text-4xl font-black text-gray-800 tracking-tight">
                        {activeTab === 'prompt' ? '视觉还原咒语' : '智能体角色设定'}
                      </h3>
                      <p className="text-xs mt-2 font-black text-gray-400 uppercase tracking-widest opacity-60">Generated by Neural Vision Engine</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => copyToClipboard(getCurrentText(), activeTab === 'prompt' ? '反推词' : '设定词')}
                    className="neu-button w-24 h-24 rounded-[2.5rem] text-blue-500 flex items-center justify-center active:scale-90 transition-transform shadow-2xl border-2 border-white/50"
                  >
                    <Copy size={36} />
                  </button>
                </div>

                <div className="neu-inset p-14 rounded-[4.5rem] bg-white/40 flex-1 overflow-y-auto max-h-[40rem] border-4 border-white/60 shadow-inner group">
                  <p className="text-gray-700 text-2xl leading-[2] font-medium font-mono whitespace-pre-wrap select-all selection:bg-blue-300/50">
                    {getCurrentText()}
                  </p>
                </div>

                <div className="flex items-center justify-between p-8 neu-inset rounded-[3rem] border border-white/40 bg-gray-50/30">
                  <div className="flex items-center gap-6">
                    <div className={`w-6 h-6 rounded-full animate-pulse shadow-lg ${activeTab === 'prompt' ? 'bg-blue-500' : 'bg-purple-500'}`}></div>
                    <span className="text-sm font-black text-gray-400 uppercase tracking-[0.4em] font-mono">
                      {activeTab === 'prompt' ? 'Optimal: Flux / SDXL / Jimeng' : 'Optimal: Agent Setup Panel'}
                    </span>
                  </div>
                  <div className="flex -space-x-4">
                    {[1,2,3,4,5,6].map(i => <div key={i} className={`w-12 h-12 rounded-full border-4 border-[#e0e5ec] shadow-xl ${activeTab === 'prompt' ? 'bg-blue-200' : 'bg-purple-200'}`}></div>)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-300 gap-10 py-32 opacity-40">
                <div className="w-40 h-40 neu-inset rounded-[4.5rem] flex items-center justify-center shadow-2xl">
                  {activeTab === 'prompt' ? <Zap size={80} /> : <Bot size={80} />}
                </div>
                <div className="text-center">
                  <p className="text-4xl font-black text-gray-400 tracking-tighter">等待视觉资产解析...</p>
                  <p className="mt-5 text-[10px] font-black opacity-30 uppercase tracking-[0.6em] italic">Awaiting AI Reconstruction Pipeline...</p>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* 加载动画全屏 */}
      {status.isProcessing && (
        <div className="fixed inset-0 z-[200] glass-panel flex flex-col items-center justify-center p-10 animate-in fade-in duration-500 backdrop-blur-3xl">
          <div className="neu-flat w-full max-w-2xl rounded-[6rem] p-24 flex flex-col items-center gap-16 animate-in zoom-in-95 duration-1000 border-4 border-white/40 shadow-2xl">
            <div className="relative w-56 h-56">
              <div className="absolute inset-0 rounded-full border-[18px] border-blue-50/50 shadow-inner"></div>
              <div className="absolute inset-0 rounded-full border-[18px] border-blue-600 border-t-transparent animate-spin shadow-xl"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-28 h-28 neu-button rounded-full flex items-center justify-center shadow-2xl border-4 border-white">
                  <Zap className="text-blue-600 animate-pulse" size={64} />
                </div>
              </div>
            </div>
            <div className="text-center">
              <h3 className="text-5xl font-black text-gray-800 mb-6 tracking-tighter">正在释放分层结构</h3>
              <p className="text-gray-400 font-black italic tracking-[0.5em] uppercase text-xs opacity-60">Reconstructing Layered Geometry...</p>
            </div>
            <div className="w-full space-y-8">
              {status.steps.map((step) => (
                <div key={step.id} className="flex items-center gap-10 group">
                  <div className="shrink-0 transition-all group-hover:scale-125 duration-500">
                    {step.status === 'completed' ? <CheckCircle2 className="text-green-500" size={36} /> : 
                     step.status === 'active' ? <Loader2 className="text-blue-600 animate-spin" size={36} /> : 
                     <Circle className="text-gray-100" size={36} />}
                  </div>
                  <span className={`text-3xl font-black tracking-tight transition-all duration-500 ${step.status === 'active' ? 'text-blue-600 translate-x-4' : 'text-gray-200'}`}>
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
            <div className="w-full h-8 neu-inset rounded-full overflow-hidden p-2 shadow-inner border-2 border-white/20">
              <div className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 rounded-full transition-all duration-1000 shadow-xl" style={{ width: `${status.progress}%` }} />
            </div>
            <div className="font-mono text-lg font-black text-blue-400 tracking-[0.7em] animate-pulse">{status.progress}% SYNC</div>
          </div>
        </div>
      )}

      {/* 分享指引 */}
      {showShareGuide && (
        <div className="fixed inset-0 z-[150] glass-panel flex items-center justify-center p-6 animate-in fade-in duration-500" onClick={() => setShowShareGuide(false)}>
          <div className="neu-flat w-full max-w-lg rounded-[5rem] p-16 flex flex-col items-center gap-12 border border-white/40 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="w-32 h-32 neu-button rounded-[3rem] flex items-center justify-center text-blue-500 shadow-2xl border-4 border-white">
              <ExternalLink size={64} />
            </div>
            <div className="text-center px-6">
              <h3 className="text-4xl font-black text-gray-800 tracking-tight mb-4">手动分发引导</h3>
              <p className="text-gray-500 font-bold leading-relaxed text-xl">
                为确保分层完整性与文本可编辑性，请点击 <span className="text-blue-600 font-black">“下载 ZIP 资产包”</span>，然后在社交软件中通过 <span className="text-blue-600">“发送文件”</span> 分发给好友。
              </p>
            </div>
            <NeumorphicButton variant="primary" onClick={() => { downloadZip(); setShowShareGuide(false); }} className="w-full h-20 font-black rounded-[2.5rem] text-2xl">
              立即下载资产包
            </NeumorphicButton>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
