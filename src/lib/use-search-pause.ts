import { useEffect, useRef, useState } from "react";
import { SearchGate } from "./search-gate";
export function useSearchPause() {
  const holder = useRef(new SearchGate());
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const gate = (holder.current = new SearchGate());
    return () => gate.close();
  }, []);
  function resumeSearch() {
    holder.current.resume();
    setPaused(false);
  }
  function toggleSearch() {
    if (paused) return resumeSearch();
    holder.current.pause();
    setPaused(true);
  }
  return {
    paused,
    resumeSearch,
    toggleSearch,
    beforeBatch: () => holder.current.wait(),
  };
}
