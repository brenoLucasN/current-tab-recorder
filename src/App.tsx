import React, { useState, useRef } from 'react';
import { Video, Square, Download } from 'lucide-react';

const App = () => {
  // Estados da gravação
  const [isRecording, setIsRecording] = useState(false);
  const [recordedChunks, setRecordedChunks] = useState([]);
  const [error, setError] = useState('');
  const [showInstructions] = useState(false);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);

  // Iniciar gravação com foco na aba atual
  const startRecording = async () => {
    try {
      // Configuração otimizada para captura de aba
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          mediaSource: 'tab',
          displaySurface: 'browser',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30 },
          cursor: 'always'
        },
        audio: false,
        preferCurrentTab: true
      });

      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=h264') 
          ? 'video/webm;codecs=h264' 
          : 'video/webm;codecs=vp9'
      });

      mediaRecorderRef.current = mediaRecorder;
      setRecordedChunks([]);

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          setRecordedChunks(prev => [...prev, event.data]);
        }
      };

      mediaRecorder.onstop = () => setIsRecording(false);
      
      // Parar quando usuário encerra compartilhamento
      stream.getVideoTracks()[0].onended = () => {
        setIsRecording(false);
      };

      mediaRecorder.start(1000);
      setIsRecording(true);
      setError('');

    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setError('Permissão negada. Selecione "Permitir" quando solicitado.');
      } else {
        setError('Erro ao iniciar gravação: ' + err.message);
      }
    }
  };

  // Parar gravação
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
  };

  // Download da gravação em MP4
  const downloadRecording = async () => {
    if (recordedChunks.length === 0) return;

    try {
      // Criar blob WebM primeiro
      const webmBlob = new Blob(recordedChunks, { type: 'video/webm' });
      
      // Converter WebM para MP4 usando canvas e MediaRecorder com codec H.264
      const video = document.createElement('video');
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      video.src = URL.createObjectURL(webmBlob);
      video.muted = true;
      
      await new Promise((resolve) => {
        video.onloadedmetadata = resolve;
      });
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const stream = canvas.captureStream(30);
      
      // Tentar MP4 com H.264, fallback para WebM
      let mimeType = 'video/mp4;codecs=h264';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm;codecs=h264';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          // Fallback: download direto como WebM
          downloadWebM(webmBlob);
          return;
        }
      }
      
      const mp4Recorder = new MediaRecorder(stream, { mimeType });
      const mp4Chunks = [];
      
      mp4Recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          mp4Chunks.push(event.data);
        }
      };
      
      mp4Recorder.onstop = () => {
        const mp4Blob = new Blob(mp4Chunks, { type: 'video/mp4' });
        const url = URL.createObjectURL(mp4Blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `gravacao-aba-${Date.now()}.mp4`;
        a.click();
        URL.revokeObjectURL(url);
        URL.revokeObjectURL(video.src);
      };
      
      mp4Recorder.start();
      video.play();
      
      const drawFrame = () => {
        if (!video.paused && !video.ended) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          requestAnimationFrame(drawFrame);
        } else {
          mp4Recorder.stop();
        }
      };
      
      drawFrame();
      
    } catch (error) {
      console.error('Erro na conversão para MP4:', error);
      // Fallback: download como WebM
      const webmBlob = new Blob(recordedChunks, { type: 'video/webm' });
      downloadWebM(webmBlob);
    }
  };

  // Função auxiliar para download WebM (fallback)
  const downloadWebM = (blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gravacao-aba-${Date.now()}.webm`;
    a.click();
    URL.revokeObjectURL(url);
    setError('MP4 não suportado, baixado como WebM');
  };

  // Logout
  const handleLogout = () => {
    stopRecording();
    setIsLoggedIn(false);
    setEmail('');
    setPassword('');
    setRecordedChunks([]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 p-4">
      {/* Instruções iniciais */}
      {showInstructions && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md mx-4">
            <h3 className="text-lg font-bold mb-4 text-center">Importante</h3>
            <div className="text-center space-y-2">
              <p>Quando solicitado, selecione:</p>
              <p className="text-xl font-bold text-blue-600">"Permitir"</p>
              <p className="text-sm text-gray-600">A gravação iniciará automaticamente em 3 segundos...</p>
            </div>
            <div className="mt-4 bg-blue-50 p-3 rounded text-sm">
              <strong>NÃO</strong> selecione "Tela inteira" ou "Janela"
            </div>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold">Aplicação com Gravação da Aba</h1>
              <p className="text-gray-600">Sistema de captura automática</p>
            </div>
            <button
              onClick={handleLogout}
              className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600"
            >
              Sair
            </button>
          </div>
        </div>

        {/* Controles de Gravação */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold flex items-center">
              <Video className="w-6 h-6 mr-2" />
              Gravação da Aba
            </h2>
            <div className="flex items-center space-x-4">
              <div className={`flex items-center ${isRecording ? 'text-red-600' : 'text-gray-500'}`}>
                <div className={`w-3 h-3 rounded-full mr-2 ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-gray-400'}`}></div>
                {isRecording ? 'Gravando...' : 'Parado'}
              </div>
            </div>
          </div>

          <div className="flex gap-4">
            {!isRecording && (
              <button
                onClick={startRecording}
                className="bg-green-500 text-white px-6 py-2 rounded-lg hover:bg-green-600 flex items-center"
              >
                <Video className="w-5 h-5 mr-2" />
                Iniciar Gravação
              </button>
            )}

            {isRecording && (
              <button
                onClick={stopRecording}
                className="bg-red-500 text-white px-6 py-2 rounded-lg hover:bg-red-600 flex items-center"
              >
                <Square className="w-5 h-5 mr-2" />
                Parar Gravação
              </button>
            )}

            {recordedChunks.length > 0 && (
              <button
                onClick={downloadRecording}
                className="bg-indigo-500 text-white px-6 py-2 rounded-lg hover:bg-indigo-600 flex items-center"
              >
                <Download className="w-5 h-5 mr-2" />
                Baixar MP4 ({recordedChunks.length} chunks)
              </button>
            )}
          </div>

          {error && (
            <div className="mt-4 bg-red-50 text-red-600 p-3 rounded-lg">
              {error}
            </div>
          )}
        </div>

        {/* Conteúdo da aplicação - será gravado */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h3 className="text-lg font-bold mb-4">Formulário</h3>
            <div className="space-y-4">
              <input type="text" placeholder="Nome" className="w-full p-3 border rounded-lg" />
              <input type="email" placeholder="Email" className="w-full p-3 border rounded-lg" />
              <textarea placeholder="Mensagem" className="w-full p-3 border rounded-lg" rows="3" />
              <button className="bg-blue-600 text-white px-6 py-2 rounded-lg">Enviar</button>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h3 className="text-lg font-bold mb-4">Configurações</h3>
            <div className="space-y-3">
              <label className="flex items-center space-x-2">
                <input type="checkbox" />
                <span>Notificações</span>
              </label>
              <label className="flex items-center space-x-2">
                <input type="checkbox" />
                <span>Newsletter</span>
              </label>
              <select className="w-full p-3 border rounded-lg">
                <option>Selecione tema</option>
                <option>Claro</option>
                <option>Escuro</option>
              </select>
              <button className="bg-green-600 text-white px-6 py-2 rounded-lg">Salvar</button>
            </div>
          </div>
        </div>

        {/* Indicador visual durante gravação */}
        {isRecording && (
          <div className="mt-6 bg-red-50 border-2 border-red-200 rounded-2xl p-6">
            <div className="text-center">
              <div className="w-4 h-4 bg-red-500 rounded-full animate-pulse mx-auto mb-2"></div>
              <h3 className="text-lg font-bold text-red-900">🔴 Gravando Esta Aba</h3>
              <p className="text-red-700">
                Todos os cliques e ações nesta aba estão sendo gravados.
                Execute seu fluxo de trabalho normalmente.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;