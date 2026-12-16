import { T } from '@/components/Preferences';
import { useEffect, useRef, useState } from 'react';
import { Camera as CameraIcon } from 'lucide-react';

export function Camera({ onRead }: { onRead: (value: string) => void }) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!active) return;
    let closed = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => {
      closed = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    async function start() {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
      if (closed || !video.current) return stop();
      const player = video.current;
      player.srcObject = stream;
      await player.play();
      const { default: decode } = await import('jsqr');
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      function scan() {
        if (closed) return;
        if (player.readyState >= 2 && player.videoWidth) {
          canvas.width = Math.min(900, player.videoWidth);
          canvas.height = Math.round((canvas.width * player.videoHeight) / player.videoWidth);
          ctx.drawImage(player, 0, 0, canvas.width, canvas.height);
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const qr = decode(pixels.data, pixels.width, pixels.height);
          if (qr) {
            stop();
            setActive(false);
            onRead(qr.data);
            return;
          }
        }
        timer = setTimeout(scan, 220);
      }
      scan();
    }
    start().catch(() => {
      if (!closed) {
        setError(true);
        setActive(false);
        stop();
      }
    });
    return stop;
  }, [active, onRead]);

  return (
    <div className="space-y-2">
      {active && <video ref={video} muted playsInline className="max-h-64 w-full rounded-xl bg-black" />}
      <button
        type="button"
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-bold"
        onClick={() => {
          setError(false);
          setActive(!active);
        }}
      >
        <CameraIcon size={18} />
        <T>{active ? 'Stop camera' : 'Scan with camera'}</T>
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          <T>{'Camera unavailable. Allow camera access or choose an image.'}</T>
        </p>
      )}
    </div>
  );
}
