import React, { useRef, useState } from 'react';
import { Upload, Image as ImageIcon, AlertCircle } from 'lucide-react';

interface ImageUploaderProps {
  onImageSelected: (base64: string) => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageSelected }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError("Please upload a valid image file (JPG, PNG).");
      return;
    }

    // Limit size to roughly 5MB to avoid browser freezing on base64 conv
    if (file.size > 5 * 1024 * 1024) {
      setError("Image is too large. Please keep it under 5MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      onImageSelected(result);
    };
    reader.readAsDataURL(file);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div 
        onClick={() => inputRef.current?.click()}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`
          relative border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all duration-300
          flex flex-col items-center justify-center gap-4 group overflow-hidden
          ${isDragging 
            ? 'border-primary bg-primary/10 scale-[1.02]' 
            : 'border-border hover:border-muted-foreground hover:bg-card bg-muted/20'
          }
        `}
      >
        <div className={`
          p-4 rounded-full transition-colors duration-300
          ${isDragging ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground group-hover:bg-muted/80 group-hover:text-foreground'}
        `}>
          <Upload className="w-8 h-8" />
        </div>
        
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-foreground">Upload your sketch</h3>
          <p className="text-sm text-muted-foreground">Drag & drop or click to browse</p>
        </div>

        <p className="text-xs text-muted-foreground font-mono">Supports JPG, PNG (Max 5MB)</p>

        <input 
          type="file" 
          ref={inputRef} 
          className="hidden" 
          accept="image/png, image/jpeg"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleFile(e.target.files[0]);
            }
          }}
        />
      </div>

      {error && (
        <div className="mt-4 p-3 bg-destructive/10 text-destructive rounded-lg flex items-center gap-2 text-sm border border-destructive/20">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
        {[
          { icon: ImageIcon, title: "Raw Sketch", desc: "Upload any rough drawing" },
          { icon: Upload, title: "AI Analysis", desc: "Intelligent geometry recognition" },
          { icon: ImageIcon, title: "HQ Render", desc: "Photorealistic output up to 4K" },
        ].map((item, idx) => (
          <div key={idx} className="p-4 rounded-lg bg-card border border-border shadow-sm flex flex-col items-center">
            <item.icon className="w-5 h-5 mb-2 text-muted-foreground" />
            <h4 className="text-sm font-medium text-foreground">{item.title}</h4>
            <p className="text-xs text-muted-foreground mt-1">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};