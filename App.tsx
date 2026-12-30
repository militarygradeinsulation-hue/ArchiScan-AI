import React, { useState, useEffect } from 'react';
import { 
  Eraser, 
  Wand2, 
  Layers, 
  ArrowRight,
  Info,
  CreditCard,
  ScanEye,
  Settings2,
  Image as ImageIcon,
  Edit,
  BrainCircuit,
  Globe,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Grid,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { motion } from 'motion/react';
import { AppState, ProcessMode, RenderStyle, AspectRatio, ImageResolution, AnalysisResult } from './types';
import { checkApiKey, promptApiKeySelection, generateRender, editImage, analyzeImage } from './services/geminiService';
import { ImageUploader } from './components/ImageUploader';
import { Button } from './components/Button';
import { ComparisonView } from './components/ComparisonView';
import { Chatbot } from './components/Chatbot';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.UPLOAD);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [processedImages, setProcessedImages] = useState<string[]>([]);
  const [selectedResultIndex, setSelectedResultIndex] = useState(0);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadingMsg, setLoadingMsg] = useState<string>("Processing...");
  
  // Settings
  const [mode, setMode] = useState<ProcessMode>(ProcessMode.RENDER);
  const [renderStyle, setRenderStyle] = useState<RenderStyle>('photorealistic');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('4:3');
  const [resolution, setResolution] = useState<ImageResolution>('1K');
  const [promptInput, setPromptInput] = useState("");
  const [rotation, setRotation] = useState(0);
  const [variations, setVariations] = useState(1);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const init = async () => {
      try {
        await checkApiKey();
      } catch (e) {
        console.warn("Failed to check API key status", e);
      }
    };
    init();
  }, []);

  const handleImageSelect = (base64: string) => {
    setOriginalImage(base64);
    setRotation(0);
    setZoom(1);
    setState(AppState.PREVIEW);
    setErrorMsg(null);
    setProcessedImages([]);
    setSelectedResultIndex(0);
    setAnalysisResult(null);
  };

  const rotateImage = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const getRotatedBase64 = async (base64: string, degrees: number): Promise<string> => {
    if (degrees === 0) return base64;
    
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(base64);
          return;
        }

        if (degrees % 180 !== 0) {
          canvas.width = img.height;
          canvas.height = img.width;
        } else {
          canvas.width = img.width;
          canvas.height = img.height;
        }

        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((degrees * Math.PI) / 180);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = base64;
    });
  };

  const handleProcess = async () => {
    if (!originalImage) return;
    
    setErrorMsg(null);
    setState(AppState.PROCESSING);

    try {
      const hasKey = await checkApiKey();
      if (!hasKey) {
        setLoadingMsg("Waiting for API Key selection...");
        await promptApiKeySelection();
      }

      const imageToProcess = await getRotatedBase64(originalImage, rotation);

      if (mode === ProcessMode.RENDER) {
        setLoadingMsg(`Generating ${variations} visualization${variations > 1 ? 's' : ''}... This usually takes 15-30 seconds.`);
        
        const results: string[] = [];
        // Process in parallel for bulk
        const promises = Array.from({ length: variations }).map(() => 
          generateRender(imageToProcess, {
            style: renderStyle,
            aspectRatio,
            resolution,
            prompt: promptInput
          })
        );
        
        const renderedImages = await Promise.all(promises);
        setProcessedImages(renderedImages);
        setSelectedResultIndex(0);
        setState(AppState.RESULT);
      } 
      else if (mode === ProcessMode.EDIT) {
        setLoadingMsg("Refining image details... Hang tight.");
        // If we already have a processed image, edit that one, otherwise edit original
        const sourceImage = processedImages[selectedResultIndex] || imageToProcess;
        const result = await editImage(sourceImage, {
          prompt: promptInput || "Improve the image"
        });
        setProcessedImages([result]);
        setSelectedResultIndex(0);
        setState(AppState.RESULT);
      }
      else if (mode === ProcessMode.ANALYZE) {
        setLoadingMsg("Analyzing design (Thinking)...");
        const result = await analyzeImage(imageToProcess, promptInput);
        setAnalysisResult(result);
        setState(AppState.RESULT);
      }

    } catch (err: any) {
      console.error(err);
      if (err.message === "API_KEY_INVALID") {
         setErrorMsg("API Key invalid or not selected. Please try again.");
      } else {
        setErrorMsg("Failed to process. The model might be busy. Please try again.");
      }
      setState(AppState.PREVIEW); // Go back to preview on error
    }
  };

  const handleDownload = () => {
    const imageToDownload = processedImages[selectedResultIndex];
    if (!imageToDownload) return;
    const link = document.createElement('a');
    link.href = imageToDownload;
    link.download = `archiscan-${mode.toLowerCase()}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const reset = () => {
    setOriginalImage(null);
    setProcessedImages([]);
    setSelectedResultIndex(0);
    setAnalysisResult(null);
    setPromptInput("");
    setErrorMsg(null);
    setZoom(1);
    setState(AppState.UPLOAD);
  };

  const softReset = () => {
    setState(AppState.PREVIEW);
    setAnalysisResult(null);
    // We keep processedImage so user can edit it further if they switch to edit mode
  };

  const renderAnalysisResult = () => {
    if (!analysisResult) return null;
    return (
      <div className="w-full max-w-4xl mx-auto bg-card rounded-xl shadow-lg border border-border overflow-hidden">
        <div className="p-6 border-b border-border flex justify-between items-center bg-muted/20">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-6 h-6 text-primary" />
            <h2 className="text-xl font-bold text-foreground">Analysis Report</h2>
          </div>
           <Button variant="ghost" onClick={softReset} icon={<ArrowRight className="w-4 h-4 rotate-180"/>}>
             Back
           </Button>
        </div>
        <div className="p-6 sm:p-8 space-y-6">
          <div className="prose prose-invert max-w-none text-muted-foreground leading-relaxed whitespace-pre-wrap">
            {analysisResult.text}
          </div>
          
          {analysisResult.groundingMetadata?.groundingChunks && (
            <div className="mt-8 pt-6 border-t border-border">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Globe className="w-4 h-4" />
                Sources & References
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {analysisResult.groundingMetadata.groundingChunks.map((chunk: any, i: number) => {
                  if (chunk.web) {
                    return (
                      <li key={i}>
                        <a 
                          href={chunk.web.uri} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors border border-border group"
                        >
                          <div className="w-2 h-2 rounded-full bg-primary group-hover:scale-125 transition-transform" />
                          <span className="text-sm text-muted-foreground group-hover:text-primary truncate">
                            {chunk.web.title || chunk.web.uri}
                          </span>
                        </a>
                      </li>
                    );
                  }
                  return null;
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col font-sans bg-background text-foreground">
      <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={reset}>
            <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
              <Layers className="w-5 h-5" />
            </div>
            <span className="font-display font-bold text-xl tracking-tight text-foreground">ArchiScan</span>
          </div>
        </div>
      </header>

      <main className="flex-grow flex flex-col p-4 sm:p-6 lg:p-8">
        {state === AppState.UPLOAD && (
          <div className="flex-grow flex flex-col items-center justify-center animate-fade-in">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h1 className="text-4xl sm:text-5xl font-display font-bold text-foreground tracking-tight mb-4">
                Architectural Intelligence
              </h1>
              <p className="text-lg text-muted-foreground">
                Visualize, Edit, and Analyze your designs with Google's most advanced AI models.
              </p>
            </div>
            <ImageUploader onImageSelected={handleImageSelect} />
            
            {/* How It Works Section */}
            <div className="mt-20 w-full max-w-5xl mx-auto">
              <div className="text-center mb-10">
                <h2 className="text-2xl font-display font-bold text-foreground mb-2">Bring Your Sketches to Life</h2>
                <p className="text-muted-foreground">A seamless workflow designed for architectural visualization</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Step 1 */}
                <div className="bg-card/60 backdrop-blur-sm p-6 rounded-xl border border-border shadow-sm hover:shadow-md transition-all group">
                  <div className="w-12 h-12 bg-primary/10 text-primary rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">1. Upload Sketch</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Start with a rough hand-drawn sketch, a massing model, or a basic floor plan. The AI understands architectural intent.
                  </p>
                </div>

                {/* Step 2 */}
                <div className="bg-card/60 backdrop-blur-sm p-6 rounded-xl border border-border shadow-sm hover:shadow-md transition-all group">
                  <div className="w-12 h-12 bg-primary/10 text-primary rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Settings2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">2. Configure Style</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Choose from styles like Photorealistic, Watercolor, or Blueprint. Adjust lighting, season, and materials with simple prompts.
                  </p>
                </div>

                {/* Step 3 */}
                <div className="bg-card/60 backdrop-blur-sm p-6 rounded-xl border border-border shadow-sm hover:shadow-md transition-all group">
                  <div className="w-12 h-12 bg-primary/10 text-primary rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Wand2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">3. Generate & Refine</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Generate high-fidelity renders in seconds. Use the <strong>Edit</strong> mode to tweak details or <strong>Analyze</strong> to get design feedback.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {(state === AppState.PREVIEW || (state === AppState.RESULT && !analysisResult)) && originalImage && (
          <div className="max-w-7xl mx-auto w-full flex flex-col xl:flex-row gap-8 items-start animate-fade-in">
            
            {/* Left: Viewport */}
            <div className="w-full xl:w-2/3 space-y-4">
              {state === AppState.RESULT && processedImages.length > 0 ? (
                <div className="space-y-4">
                  <ComparisonView 
                    original={originalImage} 
                    processed={processedImages[selectedResultIndex]} 
                    onDownload={handleDownload}
                    onReset={reset}
                    zoom={zoom}
                  />
                  
                  {processedImages.length > 1 && (
                    <div className="bg-card p-4 rounded-xl shadow-sm border border-border">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                          <Grid className="w-4 h-4" />
                          Variations ({processedImages.length})
                        </h3>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => setSelectedResultIndex(prev => Math.max(0, prev - 1))}
                            disabled={selectedResultIndex === 0}
                            className="p-1 rounded hover:bg-muted disabled:opacity-30 text-foreground"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => setSelectedResultIndex(prev => Math.min(processedImages.length - 1, prev + 1))}
                            disabled={selectedResultIndex === processedImages.length - 1}
                            className="p-1 rounded hover:bg-muted disabled:opacity-30 text-foreground"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                        {processedImages.map((img, idx) => (
                          <button
                            key={idx}
                            onClick={() => setSelectedResultIndex(idx)}
                            className={`aspect-square rounded-lg overflow-hidden border-2 transition-all ${selectedResultIndex === idx ? 'border-primary ring-2 ring-primary/20' : 'border-transparent hover:border-border'}`}
                          >
                            <img src={img} alt={`Variation ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-card p-4 rounded-xl shadow-sm border border-border">
                  <div className="aspect-[4/3] bg-muted/30 rounded-lg overflow-hidden flex items-center justify-center border border-border relative group">
                     <div 
                        className="w-full h-full flex items-center justify-center transition-transform duration-300 ease-out cursor-zoom-in"
                        style={{ 
                          transform: `rotate(${rotation}deg) scale(${zoom})`,
                        }}
                     >
                        <img 
                          src={originalImage} 
                          alt="Input" 
                          className="max-w-full max-h-full object-contain" 
                          referrerPolicy="no-referrer"
                        />
                     </div>
                     
                     <div className="absolute top-4 left-4 bg-black/50 text-white px-3 py-1 rounded-full text-xs">
                       INPUT SOURCE
                     </div>

                     {/* Zoom Controls Overlay */}
                     <div className="absolute top-4 right-4 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => setZoom(prev => Math.min(prev + 0.5, 5))}
                          className="bg-card/90 hover:bg-card text-foreground p-2 rounded-full shadow-lg border border-border transition-all"
                          title="Zoom In"
                        >
                          <ZoomIn className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => setZoom(prev => Math.max(prev - 0.5, 0.5))}
                          className="bg-card/90 hover:bg-card text-foreground p-2 rounded-full shadow-lg border border-border transition-all"
                          title="Zoom Out"
                        >
                          <ZoomOut className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => setZoom(1)}
                          className="bg-card/90 hover:bg-card text-foreground p-2 rounded-full shadow-lg border border-border transition-all text-[10px] font-bold"
                          title="Reset Zoom"
                        >
                          1:1
                        </button>
                     </div>

                     <button 
                        onClick={rotateImage}
                        className="absolute bottom-4 right-4 bg-card/90 hover:bg-card text-foreground p-2 rounded-full shadow-lg border border-border transition-all hover:scale-110 active:scale-95"
                        title="Rotate Image"
                     >
                        <RotateCw className="w-5 h-5" />
                     </button>
                  </div>
                  <div className="mt-4 flex justify-between items-center">
                     <p className="text-sm text-muted-foreground">Ready to process</p>
                     <button onClick={reset} className="text-sm text-destructive hover:text-destructive/80">Remove</button>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Controls */}
            <div className="w-full xl:w-1/3 space-y-6">
              <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
                {/* Tabs */}
                <div className="flex border-b border-border">
                   <button 
                      onClick={() => setMode(ProcessMode.RENDER)}
                      className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${mode === ProcessMode.RENDER ? 'text-primary bg-primary/10 border-b-2 border-primary' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'}`}
                   >
                     <Wand2 className="w-4 h-4" /> Render
                   </button>
                   <button 
                      onClick={() => setMode(ProcessMode.EDIT)}
                      className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${mode === ProcessMode.EDIT ? 'text-primary bg-primary/10 border-b-2 border-primary' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'}`}
                   >
                     <Edit className="w-4 h-4" /> Edit
                   </button>
                   <button 
                      onClick={() => setMode(ProcessMode.ANALYZE)}
                      className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${mode === ProcessMode.ANALYZE ? 'text-primary bg-primary/10 border-b-2 border-primary' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'}`}
                   >
                     <ScanEye className="w-4 h-4" /> Analyze
                   </button>
                </div>

                <div className="p-6 space-y-6">
                  {/* Render Controls */}
                  {mode === ProcessMode.RENDER && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-top-2 duration-300">
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 block">Render Style</label>
                        <div className="grid grid-cols-2 gap-2">
                          {['photorealistic', 'blueprint', 'sketch', 'watercolor', 'minimalist'].map((s) => (
                            <button
                              key={s}
                              onClick={() => setRenderStyle(s as RenderStyle)}
                              className={`px-3 py-2 rounded-lg text-sm border transition-all ${renderStyle === s ? 'border-primary bg-primary/10 text-primary font-medium ring-1 ring-primary/20' : 'border-border text-muted-foreground hover:border-muted-foreground/50'}`}
                            >
                              {s.charAt(0).toUpperCase() + s.slice(1)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                           <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Aspect Ratio</label>
                           <select 
                              value={aspectRatio} 
                              onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                              className="w-full p-2 bg-muted/30 border border-border rounded-lg text-sm text-foreground focus:ring-2 focus:ring-primary outline-none"
                           >
                              <option value="1:1">1:1 (Square)</option>
                              <option value="2:3">2:3 (Portrait)</option>
                              <option value="3:2">3:2 (Landscape)</option>
                              <option value="3:4">3:4 (Portrait)</option>
                              <option value="4:3">4:3 (Standard)</option>
                              <option value="9:16">9:16 (Story)</option>
                              <option value="16:9">16:9 (Cinema)</option>
                              <option value="21:9">21:9 (Ultrawide)</option>
                           </select>
                        </div>
                        <div>
                           <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Resolution</label>
                           <select 
                              value={resolution}
                              onChange={(e) => setResolution(e.target.value as ImageResolution)}
                              className="w-full p-2 bg-muted/30 border border-border rounded-lg text-sm text-foreground focus:ring-2 focus:ring-primary outline-none"
                           >
                              <option value="1K">1K (Fastest)</option>
                              <option value="2K">2K (High Quality)</option>
                              <option value="4K">4K (Ultra Detail - Slowest)</option>
                           </select>
                           <p className="text-[10px] text-muted-foreground italic mt-1.5">Higher resolutions significantly increase processing time.</p>
                        </div>
                      </div>

                      <div>
                         <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Additional Details (Optional)</label>
                         <textarea
                            value={promptInput}
                            onChange={(e) => setPromptInput(e.target.value)}
                            placeholder="E.g., 'Make it look like a snowy evening', 'Add a pool in front'..."
                            className="w-full p-3 text-sm border border-border rounded-lg focus:ring-2 focus:ring-primary outline-none resize-none h-20 bg-muted/30 text-foreground placeholder:text-muted-foreground"
                         />
                      </div>

                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Variations</label>
                          <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">{variations}</span>
                        </div>
                        <input 
                          type="range" 
                          min="1" 
                          max="4" 
                          step="1" 
                          value={variations}
                          onChange={(e) => setVariations(parseInt(e.target.value))}
                          className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                        />
                        <div className="flex justify-between mt-1">
                          <span className="text-[10px] text-muted-foreground">1</span>
                          <span className="text-[10px] text-muted-foreground">4</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Edit Controls */}
                  {mode === ProcessMode.EDIT && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="bg-primary/10 p-3 rounded-lg border border-primary/20 flex gap-2 text-sm text-primary">
                        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <p>Use natural language to modify the image. E.g., "Add a retro filter", "Remove the tree".</p>
                      </div>
                      <div>
                         <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Edit Instruction</label>
                         <textarea
                            value={promptInput}
                            onChange={(e) => setPromptInput(e.target.value)}
                            placeholder="What would you like to change?"
                            className="w-full p-3 text-sm border border-border rounded-lg focus:ring-2 focus:ring-primary outline-none resize-none h-32 bg-muted/30 text-foreground placeholder:text-muted-foreground"
                         />
                      </div>
                    </div>
                  )}

                  {/* Analyze Controls */}
                  {mode === ProcessMode.ANALYZE && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="bg-accent/10 p-3 rounded-lg border border-accent/20 flex gap-2 text-sm text-accent">
                        <BrainCircuit className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <p>Deep thinking analysis with Google Search enabled. This may take longer.</p>
                      </div>
                      <div>
                         <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Specific Questions (Optional)</label>
                         <textarea
                            value={promptInput}
                            onChange={(e) => setPromptInput(e.target.value)}
                            placeholder="E.g., 'What architectural style is this?', 'Is this structurally sound?'..."
                            className="w-full p-3 text-sm border border-border rounded-lg focus:ring-2 focus:ring-primary outline-none resize-none h-32 bg-muted/30 text-foreground placeholder:text-muted-foreground"
                         />
                      </div>
                    </div>
                  )}

                  {/* Error Message */}
                  {errorMsg && (
                    <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-lg border border-destructive/20 flex items-start gap-2">
                      <Info className="w-4 h-4 mt-0.5 shrink-0" />
                      <p>{errorMsg}</p>
                    </div>
                  )}

                  {/* Action Button */}
                  <Button 
                    variant="primary" 
                    className="w-full h-12"
                    onClick={handleProcess}
                  >
                    {mode === ProcessMode.RENDER && 'Generate Render'}
                    {mode === ProcessMode.EDIT && 'Apply Edit'}
                    {mode === ProcessMode.ANALYZE && 'Analyze Sketch'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Loading State */}
        {state === AppState.PROCESSING && (
           <div className="flex-grow flex flex-col items-center justify-center animate-fade-in text-center">
              <div className="relative w-24 h-24 mb-8">
                 <div className="absolute inset-0 border-4 border-muted rounded-full"></div>
                 <div className="absolute inset-0 border-4 border-primary rounded-full border-t-transparent animate-spin"></div>
                 {mode === ProcessMode.ANALYZE ? (
                    <BrainCircuit className="absolute inset-0 m-auto w-8 h-8 text-primary animate-pulse" />
                 ) : (
                    <Wand2 className="absolute inset-0 m-auto w-8 h-8 text-primary animate-pulse" />
                 )}
              </div>
              <h2 className="text-2xl font-bold text-foreground mb-2">
                {mode === ProcessMode.ANALYZE ? 'Thinking...' : 'Creating...'}
              </h2>
              <p className="text-muted-foreground max-w-md">{loadingMsg}</p>
           </div>
        )}

        {/* Analysis Result View */}
        {state === AppState.RESULT && analysisResult && (
           <div className="animate-fade-in">
             {renderAnalysisResult()}
           </div>
        )}

      </main>
      <Chatbot />
    </div>
  );
};

export default App;
