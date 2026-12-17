/**
 * A drawing tool must be a ONE-SHOT selection. VibeChart's native
 * _finishCreation() calls setTool(null) when stayInDrawingMode is false.
 * In particular a selected one-point Long/Short tool otherwise intercepts
 * every following touch/pan and makes the chart appear frozen.
 */
export function ensureSingleUseDrawingMode(drawings:{stayInDrawingMode:boolean}):boolean{
  if(!drawings.stayInDrawingMode)return false;
  drawings.stayInDrawingMode=false;
  return true;
}
