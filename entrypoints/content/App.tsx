import { ContextualPopover } from '../../components/ContextualPopover/ContextualPopover';
import { DragLabel, HoverOverlay, SelectionOverlay } from '../../components/SelectionOverlay/SelectionOverlay';
import { SpacingHandles } from '../../components/SpacingHandles/SpacingHandles';
import { Toolbar } from '../../components/Toolbar/Toolbar';
import { useEditor } from '../../store/editorStore';

export function App() {
  const active = useEditor((s) => s.active);
  if (!active) return null;
  return (
    <div className="lf-root">
      <HoverOverlay />
      <SpacingHandles />
      <SelectionOverlay />
      <ContextualPopover />
      <Toolbar />
      <DragLabel />
    </div>
  );
}
