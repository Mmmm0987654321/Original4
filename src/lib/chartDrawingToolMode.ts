/**
 * VibeChart clears its active tool when a drawing completes unless its native
 * stay-in-drawing-mode option is set. Enable this only for an explicit drawing
 * tool selection, not on chart startup or when switching to Cursor modes.
 */
export function keepDrawingToolActiveAfterPlacement(
  drawings: {stayInDrawingMode:boolean},
  selectedTool: string|null,
):boolean{
  if(!selectedTool||drawings.stayInDrawingMode)return false;
  drawings.stayInDrawingMode=true;
  return true;
}
