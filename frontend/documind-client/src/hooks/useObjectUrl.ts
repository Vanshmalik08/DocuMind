import { useEffect, useState } from "react";

/**
 * Turns a Blob into an object URL and revokes it when the blob changes or the
 * component unmounts. Creating and revoking happen in the same effect, so React
 * StrictMode's mount, unmount, mount cycle in development stays correct.
 */
export function useObjectUrl(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the object URL is an external resource owned by this effect
      setUrl(null);
      return;
    }
    const created = URL.createObjectURL(blob);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [blob]);

  return url;
}
