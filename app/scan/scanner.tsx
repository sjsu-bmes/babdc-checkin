"use client";

import jsQR from "jsqr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function Scanner() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Point the camera at the attendee's code.");

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const canvas = document.createElement("canvas");

    function look() {
      const v = video.current;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (stopped || !v || !context) return;
      if (v.videoWidth) {
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        context.drawImage(v, 0, 0);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(image.data, image.width, image.height);
        if (code && ID.test(code.data)) {
          router.push(`/attendees/${code.data.toLowerCase()}`);
          return;
        }
        if (code) setMessage("That is not a BABDC check-in code.");
      }
      timer = setTimeout(look, 200);
    }

    async function start() {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (stopped || !video.current) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = media;
        video.current.srcObject = media;
        await video.current.play();
        look();
      } catch {
        if (!stopped) setMessage("The camera could not start. Allow camera access, or search by name.");
      }
    }

    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [router]);

  return (
    <>
      <video ref={video} className="camera" muted playsInline />
      <p role="status">{message}</p>
      <Link href="/">Search by name instead</Link>
    </>
  );
}
