import { useEffect, useRef } from 'react';
import { Icon } from './shared';

// The window that opens over a room for a closer look. The left and right arrow keys go to the next thing.
const Peek = ({ label, className = '', style, top, onStep, onClose, children }) => {
  const dialog = useRef(null);
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);
  useEffect(() => { dialog.current.scrollTop = 0; }, [top]);

  const close = () => dialog.current.close();
  const onKeyDown = (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by && !e.target.closest('video')) onStep(by);   // in a video the arrows skip through the video
  };

  return (
    <dialog ref={dialog} className={`peek ${className}`} style={style} aria-label={label} onClose={onClose} onKeyDown={onKeyDown} onClick={(e) => { if (e.target === dialog.current) close(); }}>
      <button type="button" className="shut" aria-label="Close" onClick={close}><Icon name="close" /></button>
      {children}
    </dialog>
  );
};

export default Peek;
