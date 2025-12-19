
import React from 'react';
import { Music, Megaphone, Trash2 } from 'lucide-react';
import { FileType } from '../types';

interface FileUploadProps {
  type: FileType;
  files: File[];
  onFilesAdded: (newFiles: File[]) => void;
  onRemoveFile: (index: number) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ type, files, onFilesAdded, onRemoveFile }) => {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      onFilesAdded(Array.from(e.target.files));
    }
  };

  const isMusic = type === 'music';

  return (
    <div className={`p-6 rounded-2xl border ${isMusic ? 'border-indigo-500/30 bg-indigo-500/5' : 'border-amber-500/30 bg-amber-500/5'} transition-all`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${isMusic ? 'bg-indigo-500 text-white' : 'bg-amber-500 text-white'}`}>
            {isMusic ? <Music size={20} /> : <Megaphone size={20} />}
          </div>
          <div>
            <h3 className="font-bold text-lg">{isMusic ? 'Canciones' : 'Pautas / Ads'}</h3>
            <p className="text-sm text-slate-400">{files.length} archivos cargados</p>
          </div>
        </div>
        <label className={`cursor-pointer px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${isMusic ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-amber-600 hover:bg-amber-500'}`}>
          Añadir {isMusic ? 'Música' : 'Pautas'}
          <input type="file" multiple accept="audio/*" className="hidden" onChange={handleFileChange} />
        </label>
      </div>

      <div className="max-h-64 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
        {files.length === 0 ? (
          <div className="py-10 text-center border-2 border-dashed border-slate-700 rounded-xl">
            <p className="text-slate-500 italic">No hay archivos seleccionados</p>
          </div>
        ) : (
          files.map((file, idx) => (
            <div key={`${file.name}-${idx}`} className="flex items-center justify-between bg-slate-800/50 p-3 rounded-lg border border-slate-700 hover:border-slate-600 transition-colors group">
              <span className="text-sm truncate max-w-[80%] text-slate-300">{file.name}</span>
              <button 
                onClick={() => onRemoveFile(idx)}
                className="text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default FileUpload;
