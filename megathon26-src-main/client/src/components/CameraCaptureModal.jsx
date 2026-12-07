import React, { useState, useRef, useEffect } from 'react';
import { Camera, X, RefreshCw, AlertTriangle, Check, FlipHorizontal } from 'lucide-react';
import { voiceService } from '../services/voiceService';

export default function CameraCaptureModal({
  isOpen,
  onClose,
  onCapture,
  lang = 'en',
  profile = 'visual'
}) {
  const [stream, setStream] = useState(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [facingMode, setFacingMode] = useState('environment'); // 'environment' | 'user'
  const videoRef = useRef(null);
  const fileFallbackRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      return;
    }

    startCameraStream();

    return () => {
      stopCameraStream();
    };
  }, [isOpen, facingMode]);

  const stopCameraStream = () => {
    if (stream) {
      console.log('[DRISHTI-VOICE] Stopping camera video stream tracks');
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const startCameraStream = async () => {
    setIsInitializing(true);
    setCameraError(null);
    console.log('[DRISHTI-VOICE] Executing camera action: requesting video stream (facingMode:', facingMode, ')');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const errMsg = 'Camera is not supported on this device/browser. Please upload an image file instead.';
      console.warn('[DRISHTI-VOICE] Camera error:', errMsg);
      setCameraError(errMsg);
      setIsInitializing(false);
      voiceService.speak('Camera is not supported on this device. You can upload an image file instead.', lang);
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      console.log('[DRISHTI-VOICE] Camera stream initialized successfully. Track:', mediaStream.getVideoTracks()[0]?.label);
      setStream(mediaStream);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play().catch((playErr) => {
          console.warn('[DRISHTI-VOICE] Video play warning:', playErr);
        });
      }

      setIsInitializing(false);
    } catch (err) {
      console.warn('[DRISHTI-VOICE] Camera error / permission denied:', err);
      let errMsg = 'Could not access camera.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        errMsg = 'Camera permission was denied. Please allow camera access in your browser address bar.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        errMsg = 'No camera found on this device. You can upload an image file instead.';
      } else {
        errMsg = `Camera error: ${err.message || 'Unable to open camera.'}`;
      }
      setCameraError(errMsg);
      setIsInitializing(false);
      voiceService.speak(errMsg, lang);
    }
  };

  const handleCapturePhoto = () => {
    if (!videoRef.current || !stream) {
      console.warn('[DRISHTI-VOICE] Capture attempted without active video stream');
      return;
    }

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      console.error('[DRISHTI-VOICE] Canvas context unavailable for camera capture');
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    console.log('[DRISHTI-VOICE] Frame captured to canvas:', canvas.width, 'x', canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          console.error('[DRISHTI-VOICE] Failed to generate JPEG blob from camera frame');
          return;
        }

        const fileName = `drishti-camera-${Date.now()}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });
        console.log('[DRISHTI-VOICE] Camera photo converted to File:', fileName, `${(blob.size / 1024).toFixed(1)} KB`);

        stopCameraStream();
        if (onCapture) {
          onCapture(file);
        }
        if (onClose) {
          onClose();
        }
      },
      'image/jpeg',
      0.92
    );
  };

  const handleToggleFacingMode = () => {
    stopCameraStream();
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleFileFallbackChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      console.log('[DRISHTI-VOICE] Camera fallback file selected:', file.name);
      stopCameraStream();
      if (onCapture) {
        onCapture(file);
      }
      if (onClose) {
        onClose();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Camera Document Scanner"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
    >
      <div className="relative w-full max-w-2xl bg-slate-900 border-2 border-amber-400 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-400 text-slate-950 rounded-xl font-bold">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Camera Document Scanner
              </h2>
              <p className="text-xs text-slate-400">
                Align menu, document, or sign to extract & clean text
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {stream && (
              <button
                onClick={handleToggleFacingMode}
                aria-label="Switch camera lens"
                title="Switch Camera (Front/Back)"
                className="p-2 text-slate-300 hover:text-white bg-slate-800 rounded-xl border border-slate-700"
              >
                <FlipHorizontal className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => {
                stopCameraStream();
                if (onClose) onClose();
              }}
              aria-label="Close camera modal"
              className="p-2 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewfinder Area */}
        <div className="relative flex-1 bg-black min-h-[300px] sm:min-h-[380px] flex items-center justify-center overflow-hidden">
          {isInitializing && (
            <div className="flex flex-col items-center gap-3 text-amber-300 text-sm font-semibold">
              <RefreshCw className="w-8 h-8 animate-spin" />
              <span>Starting camera feed...</span>
            </div>
          )}

          {cameraError ? (
            <div className="p-6 text-center max-w-md space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-red-300 leading-relaxed">
                {cameraError}
              </p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
                <button
                  onClick={startCameraStream}
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl text-xs"
                >
                  Retry Camera
                </button>
                <button
                  onClick={() => fileFallbackRef.current?.click()}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl text-xs"
                >
                  Choose File Instead
                </button>
              </div>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover max-h-[500px]"
              />

              {/* Viewfinder Target Overlay */}
              <div className="absolute inset-8 sm:inset-12 border-2 border-dashed border-amber-400/80 rounded-2xl pointer-events-none flex flex-col justify-between p-3">
                <div className="flex justify-between text-[11px] font-bold text-amber-300 bg-slate-950/80 px-2.5 py-1 rounded-lg w-fit border border-amber-400/30">
                  <span>Document Target Frame</span>
                </div>
                <div className="text-center text-[11px] font-medium text-slate-300 bg-slate-950/80 px-2 py-0.5 rounded-lg mx-auto border border-slate-800">
                  Keep document flat and text readable
                </div>
              </div>
            </>
          )}
        </div>

        {/* Action Dock */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
          <input
            type="file"
            ref={fileFallbackRef}
            accept="image/*"
            onChange={handleFileFallbackChange}
            className="hidden"
          />

          <button
            onClick={() => fileFallbackRef.current?.click()}
            className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700"
          >
            Choose File
          </button>

          <button
            onClick={handleCapturePhoto}
            disabled={!stream || isInitializing || Boolean(cameraError)}
            aria-label="Capture and extract text with Groq AI"
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:hover:bg-amber-400 text-slate-950 font-black rounded-2xl shadow-lg transition-transform active:scale-95 text-sm"
          >
            <Camera className="w-5 h-5 stroke-[2.5]" />
            <span>Capture Document</span>
          </button>

          <button
            onClick={() => {
              stopCameraStream();
              if (onClose) onClose();
            }}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

