"use client";

import { useState, useRef, ChangeEvent } from "react";
import { motion } from "framer-motion";
import { FolderUp, UploadCloud, FileCode2 } from "lucide-react";

export default function FolderUpload() {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Trigger the hidden file input when the dropzone is clicked
  const handleContainerClick = () => {
    fileInputRef.current?.click();
  };

  // Handle the actual folder selection
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArray = Array.from(e.target.files);
      setUploadedFiles(filesArray);
      console.log(`Uploaded ${filesArray.length} files for analysis.`);
      // In the next step, we will pass this array to your LLM API to generate the findings
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    
    // Note: Drag and drop for folders requires the File System Access API for deep parsing,
    // but standard drop works for flat files. For full folders, the click-to-upload 
    // with webkitdirectory is the most reliable fallback.
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setUploadedFiles(Array.from(e.dataTransfer.files));
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto mt-8">
      <motion.div
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
        onClick={handleContainerClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all ${
          isDragging
            ? "border-cyan-500 bg-cyan-500/10"
            : "border-zinc-700 bg-zinc-900/50 hover:border-cyan-500/50 hover:bg-zinc-800/50"
        }`}
      >
        <div className="flex flex-col items-center text-center p-6">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-400">
            {uploadedFiles.length > 0 ? (
              <FileCode2 size={40} />
            ) : (
              <FolderUp size={40} />
            )}
          </div>
          
          <h3 className="mb-2 text-xl font-semibold text-white">
            {uploadedFiles.length > 0
              ? `${uploadedFiles.length} files loaded`
              : "Upload Repository Folder"}
          </h3>
          
          <p className="max-w-md text-sm text-zinc-400">
            {uploadedFiles.length > 0
              ? "Ready to initiate code review and error resolution."
              : "Click or drag and drop your project folder here to begin the step-by-step code review process."}
          </p>

          {uploadedFiles.length > 0 && (
            <button 
              onClick={(e) => {
                e.stopPropagation(); // Prevent triggering the file input again
                // Trigger the analysis API here
              }}
              className="mt-6 rounded-lg bg-cyan-500 px-6 py-2.5 text-sm font-semibold text-black transition hover:bg-cyan-400"
            >
              Analyze Codebase
            </button>
          )}
        </div>

        {/* 
          The webkitdirectory attribute is crucial here. 
          It allows the user to select a folder and uploads all files recursively. 
        */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
          // @ts-ignore - React types sometimes complain about these attributes, but they are valid HTML5
          webkitdirectory="true"
          directory="true"
          multiple
        />
      </motion.div>
    </div>
  );
}