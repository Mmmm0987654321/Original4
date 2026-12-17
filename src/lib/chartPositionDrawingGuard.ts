/**
 * An exchange position adds interactive entry / TP / SL badges ON TOP of the
 * native VibeChart pane. During a drawing-tool gesture those badge elements
 * must be non-hit-testable, so the actual pane receives touchstart/touchend.
 * No exchange orders or positions are changed here.
 */
export function installPositionDrawingInteractionGuard(
  host:HTMLElement|null,
  chart:{
    readonly activeTool:string|null;
    readonly drawings:{creating:unknown};
    subscribe(event:"toolChanged",listener:()=>void):()=>void;
  },
  onBackToNavigation:()=>void,
):()=>void{
  if(!host)return()=>{};
  let lastDrawing=false;
  const sync=()=>{
    const drawing=Boolean(chart.activeTool||chart.drawings.creating);
    host.setAttribute("data-chart-tool-active",String(drawing));
    if(lastDrawing&&!drawing)onBackToNavigation();
    lastDrawing=drawing;
  };
  const stop=chart.subscribe("toolChanged",sync);
  sync();
  return()=>{
    stop();
    host.removeAttribute("data-chart-tool-active");
  };
}
