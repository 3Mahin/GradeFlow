import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import 'katex/dist/katex.min.css';
import { FileUp, FileCheck, BrainCircuit, RefreshCw, AlertCircle, Play } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';
import './index.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function App() {
  const [questionPaper, setQuestionPaper] = useState(null);
  const [studentScript, setStudentScript] = useState(null);
  const [markingScheme, setMarkingScheme] = useState(null);
  const [isGrading, setIsGrading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const onDropQuestion = useCallback(acceptedFiles => {
    if (acceptedFiles.length > 0) setQuestionPaper(acceptedFiles[0]);
  }, []);
  const onDropScript = useCallback(acceptedFiles => {
    if (acceptedFiles.length > 0) setStudentScript(acceptedFiles[0]);
  }, []);
  const onDropScheme = useCallback(acceptedFiles => {
    if (acceptedFiles.length > 0) setMarkingScheme(acceptedFiles[0]);
  }, []);

  const accept = { 'image/*': ['.png', '.jpg', '.jpeg'], 'application/pdf': ['.pdf'] };
  const { getRootProps: getQuestionProps, getInputProps: getQuestionInputProps, isDragActive: isQuestionActive } = useDropzone({ onDrop: onDropQuestion, accept });
  const { getRootProps: getScriptProps,   getInputProps: getScriptInputProps,   isDragActive: isScriptActive   } = useDropzone({ onDrop: onDropScript,   accept });
  const { getRootProps: getSchemeProps,   getInputProps: getSchemeInputProps,   isDragActive: isSchemeActive   } = useDropzone({ onDrop: onDropScheme,   accept });

  const processFileToImages = async (file) => {
    if (!file) return [];
    if (file.type === 'application/pdf') {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const images = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        await page.render({ canvasContext: context, viewport: viewport }).promise;
        images.push(canvas.toDataURL('image/jpeg', 0.8));
      }
      return images;
    } else {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve([reader.result]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }
  };

  const handleGradeScript = async () => {
    if (!studentScript) {
      setError('Student script is required for grading.');
      return;
    }

    setIsGrading(true);
    setError('');
    setFeedback('');

    try {
      const qpImages = await processFileToImages(questionPaper);
      const ssImages = await processFileToImages(studentScript);
      const msImages = await processFileToImages(markingScheme);

      const response = await axios.post('http://localhost:3001/api/grade', {
        questionPaper: qpImages,
        studentScript: ssImages,
        markingScheme: msImages,
      });

      setFeedback(response.data.feedback);
    } catch (err) {
      console.error(err);
      if (err.response) {
        setError(err.response?.data?.error || 'Failed to connect to the grading server. Is LM Studio running?');
      } else {
        setError(`Error: ${err.message || 'Failed to parse documents. Make sure they are valid images or PDFs.'}`);
      }
    } finally {
      setIsGrading(false);
    }
  };

  const handleReset = () => {
    setQuestionPaper(null);
    setStudentScript(null);
    setMarkingScheme(null);
    setFeedback('');
    setError('');
  };

  return (
    <div className="app-container">
      <header className="header">
        <div className="header-logo">
          <BrainCircuit size={32} color="#66fcf1" />
          Grade<span>Flow</span>
        </div>
        <div className="header-actions">
           <span className="badge">Local AI Powered</span>
        </div>
      </header>

      <main className="main-content">
        <section className="panel upload-section">
          <h2><FileUp size={24} style={{ verticalAlign: 'middle', marginRight: '8px' }} /> Upload Documents</h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Upload images (or PDFs) of the exams. The local multimodal model will read the text, math, and diagrams automatically.
          </p>

          {/* Student Script (Required) */}
          <div {...getScriptProps()} className={`dropzone ${isScriptActive ? 'active' : ''} ${studentScript ? 'has-file' : ''}`}>
            <input {...getScriptInputProps()} />
            <FileCheck className="icon" />
            <p><strong>Student Answer Script (Required)</strong></p>
            {studentScript ? (
              <div className="file-list"><FileCheck size={16} /> {studentScript.name}</div>
            ) : (
              <p>Drag &amp; drop or click to upload</p>
            )}
          </div>

          {/* Question Paper (Optional) */}
          <div {...getQuestionProps()} className={`dropzone ${isQuestionActive ? 'active' : ''}`}>
            <input {...getQuestionInputProps()} />
            <FileUp className="icon" />
            <p><strong>Question Paper (Optional)</strong></p>
            {questionPaper ? (
              <div className="file-list"><FileCheck size={16} /> {questionPaper.name}</div>
            ) : (
              <p>Drag &amp; drop or click to upload</p>
            )}
          </div>

          {/* Marking Scheme (Optional) */}
          <div {...getSchemeProps()} className={`dropzone ${isSchemeActive ? 'active' : ''}`}>
            <input {...getSchemeInputProps()} />
            <FileUp className="icon" />
            <p><strong>Marking Scheme (Optional)</strong></p>
            {markingScheme ? (
              <div className="file-list"><FileCheck size={16} /> {markingScheme.name}</div>
            ) : (
              <p>Drag &amp; drop or click to upload</p>
            )}
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button
              className="btn"
              onClick={handleGradeScript}
              disabled={!studentScript || isGrading}
              style={{ flex: 1 }}
            >
              {isGrading ? (
                <><span className="loading-spinner"></span> Analyzing...</>
              ) : (
                <><Play size={20} /> Start Grading</>
              )}
            </button>
            <button className="btn btn-secondary" onClick={handleReset} disabled={isGrading}>
              <RefreshCw size={20} /> Reset
            </button>
          </div>

          {error && (
            <div style={{ padding: '1rem', background: 'rgba(255, 75, 75, 0.1)', color: 'var(--error-color)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1rem' }}>
              <AlertCircle size={20} />
              {error}
            </div>
          )}
        </section>

        <section className="panel result-section">
          <h2>AI Grading Feedback</h2>
          {isGrading ? (
             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, gap: '1rem' }}>
                <span className="loading-spinner" style={{ width: '50px', height: '50px', borderWidth: '5px' }}></span>
                <p style={{ color: 'var(--text-highlight)', fontWeight: '600' }}>GradeFlow is processing the script with your local LLM...</p>
             </div>
          ) : feedback ? (
            <div className="markdown-body" style={{ overflowY: 'auto', flex: 1, marginTop: '1.5rem', paddingRight: '10px' }}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex, rehypeRaw]}
              >
                {feedback}
              </ReactMarkdown>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: 'var(--text-secondary)' }}>
              Upload a student script and click "Start Grading" to see the AI's feedback here.
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
