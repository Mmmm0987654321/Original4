import type {Chart} from "vibechart";
type Manager=Chart["drawings"];

/**
 * The native Long/Short drawing starts with arbitrary demo account/risk values.
 * Treat sizing as confirmed only when the user edits BOTH native Inputs fields.
 * Flags are saved with the drawing and restored by the native undo/cancel logic.
 * No trading orders or wallet balances are read or modified.
 */
export function installNativePositionSizingTracking(drawings:Manager,onChange:()=>void):()=>void{
  const original=drawings.updateStyle;
  drawings.updateStyle=function(drawing,patch,recordUndo){
    original.call(drawings,drawing,patch,recordUndo);
    if(drawing.type!=="long_position"&&drawing.type!=="short_position")return;
    const keys=Object.keys(patch);
    // Input field changes are one-key patches. Full-style patches are reset,
    // template application or Cancel: never silently confirm a fictitious size.
    if(keys.length!==1)return;
    const key=keys[0];
    const flag=key==="accountSize"?"hidedexAccountEntered":
      key==="risk"?"hidedexRiskEntered":null;
    if(!flag)return;
    const numeric=Number(drawing.style[key]);
    drawing.style[flag]=Number.isFinite(numeric)&&numeric>0;
    drawing.onChanged();
    drawings.changed.fire();
    onChange();
  };
  return()=>{drawings.updateStyle=original;};
}
