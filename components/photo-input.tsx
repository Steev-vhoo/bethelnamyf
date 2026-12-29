"use client";

import { useState } from "react";

const MOST = 900_000;

/** Shrinks the photo and drops hidden details such as where it was taken. */
async function shrink(file: File) {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  for (const [side, quality] of [[1600, 0.82], [1400, 0.72], [1100, 0.65], [900, 0.55]]) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    const ink = canvas.getContext("2d")!;
    ink.fillStyle = "#fff";
    ink.fillRect(0, 0, canvas.width, canvas.height);
    ink.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= MOST) return new File([blob], "photo.jpg", { type: "image/jpeg" });
  }
  throw new Error("Too large");
}

export function PhotoInput({ required, onPick }: { required?: boolean; onPick?: (file: File | null) => void }) {
  const [note, setNote] = useState("");
  return (
    <>
      <input name="photo" type="file" accept="image/*" required={required} onChange={async (e) => {
        const input = e.currentTarget;
        const file = input.files?.[0];
        setNote("");
        onPick?.(null);
        if (!file) return;
        // Holds the form back until the smaller photo is ready.
        input.setCustomValidity("Preparing the photo. Try again in a moment.");
        try {
          const list = new DataTransfer();
          list.items.add(await shrink(file));
          input.files = list.files;
          setNote("Photo ready.");
          onPick?.(list.files[0]);
        } catch {
          input.value = "";
          setNote("That picture couldn’t be read. Choose a JPG or PNG.");
        }
        input.setCustomValidity("");
      }} />
      <small role="status">{note}</small>
    </>
  );
}
